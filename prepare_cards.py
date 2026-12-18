"""Build a bounded metadata batch from the catalogue. Run in a clean checkout."""
from refresh import *
import base64, hashlib, tempfile

root=Path.cwd()
feed=root/'feed'
manifest=feed/'cards.json'
packs=json.loads(manifest.read_text()) if manifest.exists() else []
done={i for pack in packs for i in pack['ids']}
rows={}
for section in ['filmy','seriesss','cartoon','animeukr']:
    for folder in [feed,root/'db']:
        for line in (folder/(section+'.jsonl')).open():
            i,t,p,img,y,g,r=json.loads(line)
            if not re.fullmatch(r'/[a-z0-9_/-]+/\d+-[^/]+\.html',p) or not i.isdigit():continue
            rows.setdefault(i,dict(id=i,title=t,url=base+p,section=section,year=y,genre=g,rating=r,poster=base+img,voices=[]))
def one(i):
    m=enrich(rows[i])
    if not m['voices'] or not m['poster'].startswith('posters/'):return
    buf=io.BytesIO()
    with Image.open(m['poster']) as art:
        art.thumbnail((360,540));art.save(buf,'JPEG',quality=83,optimize=True)
    m['poster']='catalog.php?cover='+i
    return [m,base64.b64encode(buf.getvalue()).decode()]
used=done|{f.stem for f in (root/'details').glob('*.json')}
# Preserve the display order in each section, including cross-listed titles.
from itertools import zip_longest
lanes=[]
for section in ['filmy','seriesss','cartoon','animeukr']:
    ids={}
    for folder in [feed,root/'db']:
        for line in (folder/(section+'.jsonl')).open():
            row=json.loads(line)
            if row[0] in rows:
                ids.setdefault(row[0],int(row[4]) if str(row[4]).isdigit() else 0)
    lanes.extend([list(ids),sorted(ids,key=ids.get,reverse=True)])
# Alternate latest and newest by year across all sections. Skip completed
# items before interleaving so a long completed prefix cannot starve a lane.
retry=feed/'retry.json'
failed=json.loads(retry.read_text()) if retry.exists() else {}
now=int(time.time())
pending=[[i for i in lane if i not in used and failed.get(i,0)<now] for lane in lanes]
queue=[i for group in zip_longest(*pending) for i in group if i]
todo=list(dict.fromkeys(queue))[:32]
if not todo:sys.exit(0)
print('Queue',[(i,rows[i]['section'],rows[i]['year']) for i in todo],flush=True)
with tempfile.TemporaryDirectory() as wd:
    os.chdir(wd);Path('posters').mkdir()
    with ThreadPoolExecutor(3) as pool:results=list(pool.map(one,todo))
    os.chdir(root)
if not any(results):sys.exit('No complete cards')
for i,result in zip(todo,results):
    if not result:failed[i]=now+604800
    else:failed.pop(i,None)
retry.write_text(json.dumps(failed))
items=[x for x in results if x]
body=json.dumps(items,ensure_ascii=False,separators=(',',':')).encode()
if len(body)>7500000:sys.exit('Batch too large')
key=hashlib.sha256(body).hexdigest()
(feed/(key+'.json')).write_bytes(body)
packs.insert(0,dict(hash=key,ids=[x[0]['id'] for x in items]))
manifest.write_text(json.dumps(packs,indent=1))
print('Ready',len(items))

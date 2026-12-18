"""Build a bounded metadata batch from the catalogue. Run in a clean checkout."""
from refresh import *
import base64, hashlib, tempfile
from collections import defaultdict
root=Path.cwd()
feed=root/'feed'
manifest=feed/'cards.json'
packs=json.loads(manifest.read_text()) if manifest.exists() else []
done={i for pack in packs for i in pack['ids']}
rows={}; related=defaultdict(list); keys={}; priority=[]
for section in ['filmy','seriesss','cartoon','animeukr']:
    for folder in [feed,root/'db']:
        for line in (folder/(section+'.jsonl')).open():
            i,t,p,img,y,g,r=json.loads(line)
            if not re.fullmatch(r'/[a-z0-9_/-]+/\d+-[^/]+\.html',p) or not i.isdigit():continue
            if folder==feed:priority.append(i)
            rows.setdefault(i,dict(id=i,title=t,url=base+p,section=section,year=y,genre=g,rating=r,poster=base+img,voices=[]))
            match=re.fullmatch(r'(.+?)\s+\d+\s*сезон',t,re.I)
            if match:
                keys[i]=(section,match[1].casefold())
                related[keys[i]].append(i)
def one(i):
    m=enrich(rows[i])
    if not m['voices'] or not m['poster'].startswith('posters/'):return
    buf=io.BytesIO()
    with Image.open(m['poster']) as art:
        art.thumbnail((360,540));art.save(buf,'JPEG',quality=83,optimize=True)
    m['poster']='catalog.php?cover='+i
    return [m,base64.b64encode(buf.getvalue()).decode()]
used=done|{f.stem for f in (root/'details').glob('*.json')}
queue=[]
for offset in range(0,160):
    for section in ['filmy','seriesss','cartoon','animeukr']:
        ids=[i for i in priority if rows[i]['section']==section]
        if offset<len(ids):queue.append(ids[offset])
for i in queue[:80]:
    queue.extend(related.get(keys.get(i),[]))
queue+=list(rows)
retry=feed/'retry.json'
failed=json.loads(retry.read_text()) if retry.exists() else {}
now=int(time.time())
todo=[i for i in dict.fromkeys(queue) if i not in used and failed.get(i,0)<now][:32]
if not todo:sys.exit(0)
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

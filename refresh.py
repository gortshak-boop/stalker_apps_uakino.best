"""Python 3.9+, lxml, Pillow. Run from the app directory."""
import json,re,io,os,time,sys
from urllib.request import Request,urlopen
from urllib.parse import urljoin,urlsplit
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from lxml import html
from PIL import Image,ImageOps
base='https://uakino.best'
def fetch(url,ajax=False):
    if urlsplit(url).netloc!='uakino.best' or not url.startswith('https:'): raise ValueError(url)
    h={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'}
    if ajax:h.update({'X-Requested-With':'XMLHttpRequest','Accept':'application/json, text/javascript, */*; q=0.01'})
    with urlopen(Request(url,headers=h),timeout=12) as f:return f.read(4500000)
def clean(s):return ' '.join(s.split())
def dom(raw):return html.fromstring(raw.decode('utf8','replace'))
def field(node,cls):
    return clean(' '.join(n.text_content() for n in node.find_class(cls)))
def scan(raw):
    for n in dom(raw).find_class('movie-item'):
        if not n.find_class('movie-title'):continue
        a=n.find_class('movie-title')[0]
        url=urljoin(base,a.get('href'))
        match=re.search('/(\\d+)-[^/]+[.]html$',url)
        if not match or not n.xpath('.//img'):continue
        ident=match[1]
        text=clean(n.text_content())
        def part(pattern):
            m=re.search(pattern,text)
            return clean(m[1]) if m else ''
        yield dict(id=ident,title=field(n,'deck-title') or clean(a.text_content()),url=url,
          section=urlsplit(url).path.split('/')[1],year=part(r'Рік виходу:\s*(\d{4})'),genre=part(r'Жанр:\s*(.*?)Рік виходу').replace(' ,',','),
          cast=field(n,'deck-cast1') or part('Актори:(.*?)(?:Короткий опис|$)'),rating=part(r'IMDB:\s*([\d.]+)'),
          poster=urljoin(base,n.xpath('.//img')[0].get('src')),voices=[])
def poster(m,page):
    path=Path('posters/'+m['id']+'.jpg')
    urls=page.xpath('//meta[@property="og:image"]/@content')+page.xpath('//img[@itemprop="image"]/@src')+[m['poster']]
    for url in urls:
        try:
            data=fetch(urljoin(base,url))
            with Image.open(io.BytesIO(data)) as image:
                w,h=image.size
                if w*h>20000000 or h<w or w<220:continue
                size=min(512,w,int(h*2/3))
                if size<220:continue
                art=ImageOps.fit(image.convert('RGB'),(size,size*3//2),method=Image.Resampling.LANCZOS)
                art.save(path,quality=93,subsampling=0,optimize=True)
                m['poster']=str(path)
                return (w,h,size)
        except Exception as e:print(m['id'],str(e)[:50])
    if path.is_file():m['poster']=str(path)
def enrich(m):
    key=m['id']
    try:
        raw=fetch(m['url'])
        page=dom(raw)
        m['title']=field(page,'solototle') or m['title']
        poster(m,page)
        text=page.xpath('//*[@itemprop="description"]')
        m['desc']=clean(' '.join(text[0].itertext())) if text else ''
        m['original']=field(page,'origintitle')
        for x in page.find_class('fi-label'):
            name={'Країна':'country','Режисер':'director','Актори':'cast','Жанр':'genre','Рік виходу':'year'}.get(clean(x.text_content()).strip(':'))
            if name and x.getnext() is not None:m[name]=clean(x.getnext().text_content()).replace(' ,',',')
        for u in page.xpath('//iframe/@src'):
            if re.fullmatch('https://ashdi[.]vip/vod/[0-9]+',u):
                m['voices']=[[u.split('/')[-1],'Українська']]
                return m
        edit=re.search(rb"dle_edittime\s*=\s*'(\d*)'",raw)[1].decode()
        data=json.loads(fetch(base+'/engine/ajax/playlists.php?news_id='+key+'&xfield=playlist&time='+edit,True))
        for item in html.fromstring(data['response']).xpath('//*[@data-file]'):
            src=item.get('data-file')
            if not re.fullmatch(r'(?:https:)?//ashdi\.vip/vod/\d+/?',src):continue
            voice=item.get('data-voice') or ''
            title=clean(item.text_content())
            label=title if voice in title else clean(voice+' '+title)
            m['voices'].append([src.rstrip('/').split('/')[-1],label or 'Оригінал'])
        print(key,len(m['voices']),flush=True)
    except Exception as e:print(key,'page',e,flush=True)
    return m
if __name__=='__main__':
    Path('posters').mkdir(exist_ok=True)
    rows={}
    for path in sys.argv[1:] or ['/ua/','/filmy/','/cartoon/','/seriesss/','/animeukr/']:
        try:
            for m in scan(fetch(urljoin(base,path))):
                if m['section'] in ('filmy','cartoon','seriesss','animeukr'):rows.setdefault(m['id'],m)
        except Exception as e:print(path,e)
    with ThreadPoolExecutor(5) as pool: result=list(pool.map(enrich,rows.values()))
    if not any(m['voices'] for m in result):sys.exit('Немає джерел')
    result=[m for m in result if m['voices'] and m['poster'].startswith('posters/')]
    if not result:sys.exit('Немає постерів')
    result.sort(key=lambda m:m['id']!='37805')
    Path('sources.tmp').write_text('\n'.join(sorted({v[0] for m in result for v in m['voices']})))
    Path('catalog.tmp').write_text('window.movies='+json.dumps(result,ensure_ascii=False)+';\n')
    os.replace('sources.tmp','sources.txt')
    os.replace('catalog.tmp','catalog.js')

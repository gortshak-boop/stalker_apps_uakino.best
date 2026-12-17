"""Build a static TV catalogue. Run from the command line."""
import json, re, sys, os, tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen, Request
from time import sleep

HOME='https://uakino.best/ua/'
def local(url):
    return urlsplit(url).scheme=='https' and urlsplit(url).netloc in ('uakino.best','www.uakino.best')

class Parser(HTMLParser):
    def __init__(self,base):
        super().__init__()
        self.poster,self.images='',{}
        self.base,self.links,self.current,self.stream=base,{},None,''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='img':
            src=urljoin(self.base,a.get('src') or '')
            self.poster=src if local(src) and '/uploads/' in src else ''
        if tag=='a':
            self.current=None
            url=urljoin(self.base,a.get('href') or '').split('#')[0]
            if 'movie-title' in (a.get('class') or '').split() and local(url) and urlsplit(url).path.startswith('/filmy/') and re.search(r'/\d+[-_][^/]+\.html$',urlsplit(url).path):
                self.images[url]=self.poster
                self.current=url
                self.links.setdefault(url, a.get('title') or '')
        if tag=='img' and self.current and not self.links[self.current]:
            self.links[self.current]=a.get('alt') or ''
        if tag in ('video','source') and a.get('src') and not self.stream:
            url=urljoin(self.base,a['src'])
            if local(url) and urlsplit(url).path.lower().endswith(('.mp4','.m3u8')):
                self.stream=url
    def handle_data(self,data):
        if self.current and len(data.strip())>len(self.links[self.current]):
            self.links[self.current]=data.strip()
    def handle_endtag(self,tag):
        if tag=='a': self.current=None

def read(url):
    if not local(url): raise ValueError(url)
    with urlopen(Request(url,headers={'User-Agent':'UAKino-TV/0.1'}),timeout=15) as r:
        if not local(r.url): raise ValueError(r.url)
        p=Parser(r.url)
        p.feed(r.read(4000000).decode(r.headers.get_content_charset() or 'utf-8','replace'))
        return p

def main():
    sources=[a for a in sys.argv[1:] if a!='--video'] or [HOME]
    links,images={},{}
    for url in sources:
        page=read(url)
        links.update(page.links)
        images.update(page.images)
    rows=[]
    for url,title in list(links.items())[:100]:
        stream=''
        if '--video' in sys.argv:
            sleep(1)
            try: stream=read(url).stream
            except (OSError,ValueError) as e: print(e,file=sys.stderr)
        rows.append(dict(title=' '.join(title.split())[:120] or url.split('/')[-1],url=url,stream=stream,poster=images[url]))
    if not rows: sys.exit('Посилань на фільми не знайдено. Попередній каталог збережено.')
    dest=Path(__file__).resolve().with_name('catalog.js')
    with tempfile.NamedTemporaryFile('w',dir=dest.parent,delete=False) as f:
        f.write('window.movies='+json.dumps(rows)+';\n')
    os.chmod(f.name,0o644)
    os.replace(f.name,dest)
    print('Записів',len(rows),'Прямих відео',sum(bool(r['stream']) for r in rows))
if __name__=='__main__':
    try: main()
    except (OSError,ValueError) as e: sys.exit('Каталог не змінено. '+str(e))

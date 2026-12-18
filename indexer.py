"""Build menu, collection links and URL index from public UAKino sitemaps."""
from refresh import *
import unicodedata
def label(s):
    return clean(''.join(c for c in s if unicodedata.category(c) not in ('So','Mn','Cf') and c!='⠀'))
def build(get):
    header=dom(get('/ua/'))
    groups={}
    for li in header.xpath('//header//nav//li[not(ancestor::li)]'):
        anchors=li.xpath('.//a')
        name=label(anchors[0].text_content()).replace('ФІЛЬМИ','Фільми')
        entries=groups[name]={}
        for a in anchors:
            path=a.get('href','').replace(base,'')
            if not path.startswith('/') or path in ('/find/year/','/colections/','/top100all.html'):continue
            entries[path]=label(a.text_content())
    for path in re.findall('<loc>https://uakino.best(/colections/[^<]+)</loc>',get('/collections.xml').decode()):
        groups['Підбірки'].setdefault(path,path.split('/')[-2].replace('-',' ').capitalize())
    paths=groups['Підбірки']
    for i in range(1,9):
        page=dom(get('/colections/'+('page/%d/'%i if i>1 else '')))
        for node in page.find_class('col-item'):
            urls=node.xpath('.//a/@href')
            if not urls:continue
            path=urls[0].replace(base,'')
            title=label(field(node,'news-title'))
            if title and path.startswith('/colections/'):paths[path]=title
    groups['Підбірки']=dict(sorted(paths.items(),key=lambda pair:pair[1].lower()))
    groups['Роки']=groups.pop(next(k for k in groups if k.isdigit()))
    for year in range(2026,1894,-1):groups['Роки'].setdefault('/find/year/%d/'%year,str(year))
    out=[dict(name=name,items=[[title,path] for path,title in entries.items() if '/online/' not in path]) for name,entries in groups.items()]
    out=[g for g in out if g['name']!='Спільнота']
    if len(out)!=7:sys.exit('Перевірте нову структуру меню сайту')
    Path('menu.json').write_text(json.dumps(out,ensure_ascii=False,indent=1))
    Path('menu.js').write_text('window.sections='+json.dumps(out,ensure_ascii=False)+';')
    urls=re.findall(r'<loc>https://uakino.best(/(?:filmy|seriesss|cartoon|animeukr)/[^<]+[.]html)</loc>',get('/news_pages.xml').decode())
    Path('library.txt').write_text('\n'.join(dict.fromkeys(urls)))
    print(len(set(urls)),[(x['name'],len(x['items'])) for x in out])
if __name__=='__main__':
    build(lambda path:urlopen(Request(base+path,headers={'User-Agent':'UAKino-TV/0.3'}),timeout=40).read(16000000))

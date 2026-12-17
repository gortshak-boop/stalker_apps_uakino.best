function el(id){return document.getElementById(id);}
function esc(t){return String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function read(k,d){try{return JSON.parse(localStorage.getItem('uakino.'+k))||d;}catch(e){return d;}}
function save(k,v){try{localStorage.setItem('uakino.'+k,JSON.stringify(v));}catch(e){}}
var query='',letter=0,keys='АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ0123456789'.split('').concat(['Пробіл','Стерти','Знайти']),
mag,playing=false,video=el('video'),hls=null,request=null,seq=0,timer,paused=false,digits="",digitTime=0,watch=null;
try{mag=window.gSTB||parent.gSTB;}catch(ignore){}
function scale(){
 var s='scale('+Math.min(innerWidth/1280,innerHeight/720)+')';
 el('tv').style.webkitTransform=el('tv').style.transform=s;
}
function loop(v,n){return (v+n)%n;}
function footer(items){
 var html='';
 for(var i=0;i<items.length;i++){
  var a=items[i];html+='<span onclick="key('+a[0]+')"><b>'+a[1]+'</b>'+a[2]+'</span>';
 }
 el('foot').innerHTML=html;
}
var mode='grid',tab=0,nav=0,pos=0,list=movies,local={},fav=read('fav',{}),saved=read('cards',{}),
 menu=['Головна'],group=-1,item=0,pg=1,pages=1,loading=null,stamp=0,query='',search='',heading='Рекомендуємо',
 movie=null,voice=0,quality=read('quality',1),
 row=0,controls=[],pop='',pick=0,options=[],tracks=[],track=0,episode=0,season=0,serial=[],numbers='',notice='';
for(var i=0;i<movies.length;i++)local[movies[i].url]=movies[i];
for(i=0;i<sections.length;i++)menu.push(sections[i].name);
menu.push('Ваші останні перегляди','Обране','Пошук');
function fit(node,h,min){
 if(!node)return;
 var n=parseInt(window.getComputedStyle(node,null).fontSize,10);
 while(n>min&&(node.scrollHeight>h||node.scrollWidth>node.clientWidth+1)){node.style.fontSize=(--n)+'px';}
}
function clamp(v,n){return Math.max(0,Math.min(n-1,v));}
function path(m){return m.url.replace('https://uakino.best','');}
function get(url,done){
 var xhr=new XMLHttpRequest();
 xhr.open('GET','catalog.php?'+url,true);
 xhr.timeout=43000;
 xhr.onreadystatechange=function(){
  if(xhr.readyState!==4)return;
  var r;
  try{r=JSON.parse(xhr.responseText);}catch(e){r={error:'Помилка каталогу HTTP '+xhr.status};}
  done(r);
 };
 xhr.send(null);return xhr;
}
function fetchTV(url,done){
 cancel();var id=stamp;
 el('heading').textContent='Завантаження...';
 if(el('status'))statusTV('Завантаження...');if(mode==='popup')el('popup').getElementsByTagName('p')[0].textContent='Завантаження...';
 loading=get(url,function(r){
  if(id!==stamp)return;loading=null;
  if(r.error){notice=r.error;if(mode==='keyboard')mode='grid';draw();return;}
  done(r);
 });
}
function cancel(){clearPending();source="";stamp++;if(loading){var x=loading;loading=null;x.abort();}}
function home(){
 numbers='';
 cancel();group=-1;search='';pg=pages=1;heading='Рекомендуємо';tab=nav=pos=0;list=movies;mode='grid';draw();
}
function favorites(){
 cancel();group=-1;search='';pg=pages=1;heading='Обране';tab=nav=9;pos=0;mode='grid';list=[];
 for(var u in fav)if(fav[u]&&(local[u]||saved[u]))list.push(local[u]||saved[u]);
 draw();
}
function toggle(m){gridList=null;
 if(fav[m.url]){delete fav[m.url];delete saved[m.url];}
 else{fav[m.url]=true;saved[m.url]={title:m.title,url:m.url,poster:m.poster,id:m.id,original:m.original};}
 save('fav',fav);save('cards',saved);
 if(mode==='grid'&&tab===9)favorites();else draw();
}
function latin(s){
 var letters='абвгґдеєжзиіїйклмнопрстуфхцчшщьюя',map='a b v h g d e ie zh z y i i i k l m n o p r s t u f kh ts ch sh shch _ iu ia'.split(' ');
 return s.toLowerCase().replace(/[а-яіїєґ]/g,function(c){return map[letters.indexOf(c)]||'';}).replace(/_/g,'').replace(/[^a-z0-9]+/g,'-');
}
var sorts=['Останні додані','Дивляться зараз','Найкращі','Новинки'],suffix=['','online/','best/','novynky/'];
var sort=0,side=0,sortFocus=0,byId={},cache={},order=[],gridList=null,gridStart=-1,prev=-1;
var recent=read('recent',[]),pending=null,turn=0,offlineUntil=0,source='',browseTimer;
movies.forEach(function(m){byId[m.id]=m;});
function remember(){
 if(!movie)return;
 var m=movie;
 recent=recent.filter(function(x){return x.url!==m.url;});
 recent.unshift({url:m.url,title:m.title,original:m.original,poster:m.poster,id:m.id});
 recent=recent.slice(0,50);save('recent',recent);
}
function showRecent(){
 cancel();group=-1;search='';pg=pages=1;heading='Ваші останні перегляди';tab=nav=8;pos=0;mode='grid';
 list=recent.map(function(m){return local[m.url]||m;});draw();
}
function reserveRows(g,j,s){
 var path=sections[g].items[j][1],all=window.reserve||{},seen={},out=[];
 function add(m){if(m&&!seen[m.id]){out.push(m);seen[m.id]=true;}}
 (all[path+suffix[s]]||[]).forEach(function(id){add(byId[id]);});
 var exact=out.length>0;
 if(!exact&&s)(all[path]||[]).forEach(function(id){add(byId[id]);});
 if(!s||!out.length)movies.forEach(function(m){
  if(path.indexOf('/find/year/')===0&&String(m.year)===path.split('/')[3])add(m);
  else if(g<4&&path.indexOf('/'+m.section+'/')===0&&m.url.indexOf('https://uakino.best'+path)===0)add(m);
 });
 if(s&&!exact){
  if(s===2)out.sort(function(a,b){return Number(b.rating||0)-Number(a.rating||0);});
  if(s===3)out.sort(function(a,b){return Number(b.year||0)-Number(a.year||0);});
 }
 return {rows:out,exact:exact||s!==1};
}
function clearPending(){
 turn++;clearTimeout(browseTimer);
 if(pending){var x=pending;pending=null;x.abort();}
}
function storePage(q,r){
 if(!cache[q])order.push(q);
 cache[q]=r;if(order.length>14)delete cache[order.shift()];
}
function loadPage(g,j,n,term,last,focus){
 cancel();numbers='';var serialID=turn;
 var qs=(term?'q='+encodeURIComponent(latin(term)):'group='+g+'&item='+j+'&sort='+sort)+'&page='+n;
 var baseRows=term?{rows:[],exact:true}:reserveRows(g,j,sort);

 function display(r,from){
  var a=[],seen={};
  function add(m){if(m&&!seen[m.url]){a.push(local[m.url]||m);seen[m.url]=true;}}
  if(term&&n===1)movies.forEach(function(m){if([m.title,m.original,m.cast,m.genre,m.year,m.director].join(' ').toUpperCase().indexOf(term.toUpperCase())>=0)add(m);});
  r.rows.forEach(add);
  list=a;group=g;item=side=j;pg=n;pages=Math.max(1,r.pages||1);search=term;
  tab=nav=term?10:g+1;heading=term?'Пошук: '+term:sections[g].items[j][0];source=from;
  pos=last?Math.max(0,list.length-1):0;mode=focus||'grid';draw();
 }
 if(cache[qs]){display(cache[qs],cache[qs].cached?'Кеш':'');return;}
 if(n===1)display(baseRows,'Оновлення...');
 else{source='Оновлення...';caption();}
 var active=list;
 function done(r){
  if(turn!==serialID)return;
  pending=null;
  if(r.rows&&r.rows.length)storePage(qs,r);
  if(r.error&&/HTTP 403/.test(r.error))offlineUntil=Date.now()+90000;
  if(mode==='detail'||mode==='keyboard'||mode==='popup'||active!==list)return;
  if(!r.rows||!r.rows.length){
   source=term?'':n>1?'Сторінка недоступна':!list.length?'Немає локальних записів':baseRows.exact?'Локальна добірка':'Немає даних онлайн • локальні назви';
   caption();return;
  }
  if(n===1&&(pos!==0||mode!==(focus||'grid')||side!==j)){
   var seen={};list.forEach(function(m){seen[m.url]=true;});
   r.rows.forEach(function(m){if(!seen[m.url])list.push(local[m.url]||m);});
   pages=Math.max(1,r.pages||1);source='';gridList=null;draw();return;
  }
  display(r,r.cached?'Кеш':'');
 }
 if(Date.now()<offlineUntil){done({});return;}
 browseTimer=setTimeout(function(){if(turn===serialID)pending=get(qs,done);},120);
}
function find(){if(query.replace(/\s/g,''))loadPage(-1,0,1,query,false);}
function choose(n){
 if(n===0){home();return;}
 if(n===8){showRecent();return;}
 if(n===9){favorites();return;}
 if(n===10){clearPending();mode='keyboard';draw();return;}
 sort=sortFocus=0;loadPage(n-1,0,1,'',false,'side');
}
function selectSide(n){
 side=n;sortFocus=sort;loadPage(group,n,1,'',false,'grid');
}
function selectSort(n){
 sort=sortFocus=n;loadPage(group,item,1,'',false,'grid');
}
function popup(k,values,index){pop=k;pick=index;options=values;mode='popup';numbers='';draw();}
function paintMenu(){
 var h='';
 for(var i=0;i<menu.length;i++)h+='<span class="'+(i===tab?'current ':'')+(i===nav&&mode==='nav'?'on':'')+'" onclick="choose('+i+')">'+esc(menu[i])+'</span>';
 el('tabs').innerHTML=h;
}
function photo(m){
 return m.poster?'<img src="'+esc(m.poster)+'" alt="" onerror="this.style.display=\'none\'">':'';
}
function caption(){
 var m=list[pos],c=el('caption');
 el('heading').textContent=notice||heading;
 el('count').textContent=(source?source+'   ':'')+(pages>1?'Стор. '+pg+'/'+pages+'   ':'')+(list.length?pos+1:0)+' / '+list.length;
 c.style.fontSize='18px';
 c.textContent=m?(m.title+(m.original?'   /   '+m.original:'')):tab===8?'Тут з’являться фільми, які ви почали дивитися.':source==='Оновлення...'?'Завантаження...':'Немає записів';
 fit(c,39,12);
}
function cardHTML(m){return '<div class="pic">'+photo(m)+(fav[m.url]?'<small>Обране</small>':'')+'</div><b>'+esc(m.title)+'</b>';}
function columns(){return group>=0?6:8;}
function sidebar(){
 var h='',i,entries,start;
 if(group>=0){
  entries=sections[group].items;start=clamp(side-5,Math.max(1,entries.length-11));
  h='<div id="legend">'+esc(sections[group].name)+' <small>'+(side+1)+' / '+entries.length+'</small></div>';
  for(i=start;i<Math.min(entries.length,start+12);i++){
   h+='<div class="genre '+(mode==='side'&&side===i?'on':item===i?'chosen':'')+'" onclick="selectSide('+i+')">'+esc(entries[i][0])+'</div>';
  }
 }
 el('side').innerHTML=h;
 h='';
 if(group>=0&&group<4)for(i=0;i<4;i++)h+='<span onclick="selectSort('+i+')" class="'+(mode==='sort'&&i===sortFocus?'on':i===sort?'chosen':'')+'">'+sorts[i]+'</span>';
 el('sorts').innerHTML=h;
}
function renderGrid(){
 var size=columns()*2,start=pos-pos%size,html='',current=list;
 el('catalog').className=group>=0?'withSide':'';
 sidebar();
 if(gridList!==list||gridStart!==start){
  gridList=list;gridStart=start;prev=-1;
  for(var i=start;i<Math.min(start+size,list.length);i++){
   var m=list[i];
   html+='<div id="c'+i+'" class="card" onclick="pos='+i+';openFilm()">'+cardHTML(m)+'</div>';
   if(m.brief&&!m.busy)(function(m,i){
    m.busy=true;get('brief=1&film='+encodeURIComponent(path(m)),function(r){
     m.busy=false;if(!r.title)return;
     m.title=r.title;m.original=r.original;m.poster=r.poster;m.brief=false;
     if(current===list&&el('c'+i)){el('c'+i).innerHTML=cardHTML(m);if(pos===i)caption();}
    });
   })(m,i);
  }
  el('grid').innerHTML=html;
 }
 highlight();
 footer([[403,'F1',list[pos]&&fav[list[pos].url]?'Прибрати':'В обране'],[404,'F2','Обране'],[405,'F3','Пошук'],[406,'F4','Категорії'],[34,'CH +/-','Сторінка'],[27,'BACK','Назад'],[122,'MENU','Вихід']]);
}
function highlight(){
 if(el('c'+prev))el('c'+prev).className='card';
 if(mode==='grid'&&el('c'+pos))el('c'+pos).className='card active';
 prev=pos;caption();
 var f=el('foot').firstChild;
 if(f&&mode==='grid')f.innerHTML='<b>F1</b>'+(list[pos]&&fav[list[pos].url]?'Прибрати':'В обране');
}
function draw(){
 paintMenu();
 var detailMode=mode==='detail'||(mode==='popup'&&pop!=='group');
 el('detail').style.display=detailMode?'block':'none';
 el('keyboard').style.display=mode==='keyboard'?'block':'none';
 el('popup').style.display=mode==='popup'?'block':'none';
 if(mode==='popup')paintPopup();
 else if(mode==='keyboard')keyboard();
 else if(mode==='detail')detail();
 else renderGrid();
 notice='';
}
function openFilm(){
 if(!list[pos])return;
 clearPending();if(source==='Оновлення...')source='';
 var m=list[pos];
 if(local[m.url]){
  setMovie(local[m.url]);
  if(/сезон/i.test(m.title)||m.voices.length>5){
   var id=stamp;
   get('film='+encodeURIComponent(path(m)),function(r){
    if(id!==stamp||mode!=='detail'||!movie||movie.url!==m.url||!r.seasons||!r.seasons.length)return;
    m.seasons=r.seasons;setSeasons();detail();
   });
  }
 }else loadFilm(path(m));
}
function loadFilm(u){
 fetchTV('film='+encodeURIComponent(u),function(m){
  if(!m.title){notice='Картка недоступна';draw();return;}
  if(local[m.url])m.poster=local[m.url].poster;
  setMovie(m);
 });
}
function setSeasons(){
 serial=movie.seasons||[];season=0;
 for(var i=0;i<serial.length;i++)if(serial[i][1]===path(movie))season=i;
 if(!serial.length&&/сезон/i.test(movie.title))serial=[[movie.title.match(/\d+\s*сезон/i)||'Поточний',path(movie)]];
}
function setMovie(m){
 movie=m;mode='detail';row=track=episode=voice=0;tracks=[];setSeasons();
 var last=read('last.'+m.id,''),names={};
 m.voices.forEach(function(v,i){
  var a=v[1].match(/^(.*?)\s*(Серія\s*\d+.*)$/i),label=a?(a[1]||'Українська'):v[1],title=a?a[2]:'Фільм';
  var j=names['v'+label];
  if(j===undefined){j=tracks.length;names['v'+label]=j;tracks.push({name:label,items:[]});}
  if(v[0]===last){track=j;episode=tracks[j].items.length;}
  tracks[j].items.push({name:title,index:i});
 });
 draw();
}
function control(k,name,values,n,width){
 controls.push({key:k,name:name,values:values,n:n,width:width});
}
function detail(){
 var m=movie,t=tracks[track],html='';
 controls=[];
 control('play','Дивитися',[],0,199);
 control('audio','Озвучення',tracks.map(function(x){return x.name;}),track,385);
 control('quality','Якість',['480p','720p','1080p'],quality,205);
 if(serial.length||t&&t.items.length>1){
  control('season','Сезон',serial.map(function(x){return String(x[0]);}),season,199);
  control('episode','Серія',t?t.items.map(function(x){return x.name;}):[],episode,385);

 }
 row=clamp(row,controls.length);
 function value(v){return esc(v)||'—';}
 html='<div id="cover">'+photo(m)+'</div><div id="info"><div id="copy"><h1 id="name">'+esc(m.title)+'</h1><div id="original">'+value(m.original)+'</div><div id="facts">'+
 '<span><b>Рік випуску</b>'+value(m.year)+'</span><b>Країна</b>'+value(m.country)+
 '<br><b>Жанр</b>'+value(m.genre)+'<br><b>Режисер</b>'+value(m.director)+'<br><b>Актори</b>'+value(m.cast)+'</div><p id="plot">'+esc(m.desc)+'</p></div>'+
 '<div id="actions"><div id="status"></div>';
 controls.forEach(function(c,i){
  html+='<div style="width:'+c.width+'px" class="control '+(i===row?'on ':'')+(i===0?'play':'')+'" onclick="row='+i+';selectControl()">'+(i?'<small>'+c.name+'</small><div class="val">'+value(c.values[c.n])+'</div>':'Дивитися')+'</div>';
 });
 el('detail').innerHTML=html+'</div></div>';
 fit(el('name'),82,18);fit(el('original'),48,14);
 var box=el('copy'),plot=el('plot');
 plot.style.display='none';
 var room=controls.length===3?404:330;fit(box,room,14);
 var full=m.desc||'',text=full,limit=room-4;
 plot.style.display='block';
 while(text&&box.scrollHeight>limit){
  text=text.replace(/[.!?…«»”"’\s]+$/,'');
  var end=text.search(/[.!?…](?:[»”"])?\s+[^.!?…]*$/);
  text=end<0?'':text.slice(0,end+1);
  plot.textContent=text;
 }
 if(!text)plot.style.display='none';
 if(text!==full){
  plot.onclick=function(){popup('about',[],0);};
  plot.style.cursor='pointer';
 }
 var vs=document.querySelectorAll('.val');for(var j=0;j<vs.length;j++)fit(vs[j],25,12);
 statusTV(notice||(m.voices.length?'':'Сумісного джерела немає'));
 footer([[13,'OK','Вибрати'],[403,'F1',fav[m.url]?'Прибрати':'В обране'],[405,'F3','Повний опис'],[406,'F4','Озвучення'],[27,'BACK','Назад'],[122,'MENU','Вихід']]);
}
function selectControl(){
 var c=controls[row];
 if(!c)return;
 if(!row){
  if(!tracks.length){statusTV('Сумісного джерела немає');return;}
  voice=tracks[track].items[episode].index;play();return;
 }
 if(c.values.length)popup(c.key,c.values,c.n);
}
function updateRead(){
 var r=el('reading'),remain=r.scrollHeight-r.clientHeight-r.scrollTop;
 footer([[38,'Вгору',''],[40,'Вниз',remain>2?'Читати далі':'Кінець опису'],[34,'CH +/-','Сторінка'],[27,'BACK','Назад'],[122,'MENU','Вихід']]);
}
function paintPopup(){
 var title=pop==='group'?menu[nav]:pop==='about'?movie.title:controls[row].name;
 var h='<h2 id="popTitle">'+esc(title)+'</h2>';
 if(pop==='about'){
  h+='<div id="reading"><div class="accent">'+esc(movie.original)+'</div><p>'+esc(movie.desc||'Сайт не надав опис.')+'</p></div>';
  el('popup').innerHTML=h;
  fit(el('popTitle'),78,17);
  updateRead();
  return;
 }else{
  h+='<p>'+esc(notice||((pick+1)+' / '+options.length+'     '+options[pick]))+'</p><div id="choices">';
  for(var i=pick-pick%21;i<Math.min(options.length,pick-pick%21+21);i++)h+='<div class="option '+(i===pick?'on':'')+'" onclick="pick='+i+';accept()">'+esc(options[i])+'</div>';
  h+='</div>';
 }
 el('popup').innerHTML=h;
 fit(el('popTitle'),67,16);
 var nodes=document.querySelectorAll('.option');
 for(var j=0;j<nodes.length;j++)fit(nodes[j],53,12);
 footer([[13,'OK','Вибрати'],[34,'CH +/-','Сторінка'],[27,'BACK','Назад'],[122,'MENU','Вихід']]);
}
function accept(){
 numbers='';
 if(pop==='group'){
  var g=nav-1;

  loadPage(g,pick,1,'',false);return;
 }
 if(pop==='season'&&pick!==season){loadFilm(serial[pick][1]);return;}
 if(pop==='audio'){
  var old=tracks[track].items[episode].name;
  track=pick;episode=0;
  tracks[track].items.forEach(function(it,i){if(it.name===old)episode=i;});
 }
 if(pop==='episode')episode=pick;
 if(pop==='quality'){quality=pick;save('quality',quality);}

 mode='detail';row=0;draw();
}
function keyboard(){
 var h='<h2>'+esc(query||'Введіть українську назву')+'</h2>';
 for(var i=0;i<keys.length;i++)h+=(i===43?'<br>':'')+'<span onclick="letter='+i+';typeKey()" class="'+(i===letter?'on ':'')+(i>=43?'wide':'')+'">'+keys[i]+'</span>';
 el('keyboard').innerHTML=h;
 footer([[13,'OK','Ввести'],[403,'F1','Стерти'],[404,'F2','Знайти'],[27,'BACK','Назад']]);
}
function typeKey(){
 var k=keys[letter];
 if(k==='Знайти'){find();return;}
 else if(k==='Стерти')query=query.slice(0,-1);
 else if(query.length<26)query+=k==='Пробіл'?' ':k;
 draw();
}
function statusTV(msg){if(el('status'))el('status').textContent=msg;}
function stop(){
 clearTimeout(magSeekTimer);clearTimeout(magLoadTimer);magRestart=false;magBase='';magOffset=magDuration=0;magCuts=[];
 clearInterval(adTimer);clearTimeout(hudTimer);el('hud').style.display='none';seekTime=0;
 seq++;clearTimeout(timer);clearInterval(watch);
 if(request){request.abort();request=null;}
 if(playing){
  playing=false;
  try{if(mag)mag.Stop();}catch(ignore){}
  if(hls){hls.destroy();hls=null;}
  video.onerror=null;video.pause();video.removeAttribute('src');video.load();
  video.style.display='none';el('tv').style.visibility='visible';document.body.style.background='';
 }
 statusTV('');
}
var adRanges=[],adTimer;
function skipAd(){
 if(!playing||paused||magRestart)return;
 var t=positionTV();
 for(var i=0;i<adRanges.length;i++){
  var a=adRanges[i];
  if(t>=a[0]&&t<a[1]&&a[1]>a[0]&&a[1]-a[0]<=300&&(t>0||confirmed)){
   adRanges.splice(i,1);seekTime=0;seek(Math.ceil(a[1])-t);return;
  }
 }
}
var hudTimer,route='portal',confirmed=false,seekAt=0,seekTime=0;
function timeLabel(v){
 var n=Math.floor(v||0);
 function two(x){return (x<10?'0':'')+x;}
 return Math.floor(n/3600)+':'+two(Math.floor(n/60)%60)+':'+two(n%60);
}
function positionTV(){
 try{return Math.max(0,Number(mag?magOffset+Number(mag.GetPosTime()):video.currentTime)||0);}catch(e){return 0;}
}
function lengthTV(){
 try{var n=Number(mag?(magDuration||mag.GetMediaLen()):video.duration);return isFinite(n)&&n>0?n:0;}catch(e){return 0;}
}
function hud(msg,at){
 var bar=el('hud'),total=lengthTV();
 if(at===undefined)at=positionTV();
 bar.innerHTML='<span>'+timeLabel(at)+(total?' / '+timeLabel(total):'')+'</span>'+esc(msg)+
 '<div><i style="width:'+(total?Math.min(100,100*at/total):0)+'%"></i></div><small>OK &nbsp; Пауза / Продовжити &nbsp; • &nbsp; &lt; &gt; &nbsp; 10 с &nbsp; • &nbsp; REW / FF &nbsp; 60 с &nbsp; • &nbsp; F3 &nbsp; +30 с &nbsp; • &nbsp; BACK &nbsp; Назад</small>';
 bar.style.display='block';clearTimeout(hudTimer);
 hudTimer=setTimeout(function(){bar.style.display='none';},3500);
}
var magBase='',magOffset=0,magDuration=0,magSeekTimer=0,magLoadTimer=0,magRestart=false,magCuts=[];
function restartMAG(dest,id){
 if(!playing||id!==seq)return;
 var i=0;
 while(i+1<magCuts.length&&magCuts[i+1]<=dest)i++;
 var at=magCuts.length?magCuts[i]:dest;
 var url=magBase.replace('&f=.m3u8','')+'&from='+Math.floor(at*1000)+'&f=.m3u8';
 if(!mag.GetPosTime){hud('Немає позиції відео');return;}
 magRestart=true;clearInterval(watch);
 try{mag.Stop();}catch(ignore){}
 magLoadTimer=setTimeout(function(){
  if(!playing||seq!==id)return;
  try{
   if(mag.Play('ffmpeg '+url)===false)throw Error();
   magOffset=at;paused=false;
   var tries=0;
   watch=setInterval(function(){
    if(!playing||seq!==id)return;
    try{
     var sec=Number(mag.GetPosTime());
     if(magRestart&&sec>0){magRestart=false;confirmed=true;remember();hud('Відтворення');}
     else if(magRestart&&++tries>=18)fail('Не вдалося відновити відтворення. Натисніть «Дивитися».');
     else if(!magRestart&&magDuration&&positionTV()>=magDuration-0.5)stop();
    }catch(ignore){clearInterval(watch);}
   },1000);
  }catch(ignore){fail('Приставка не відкрила фрагмент');}
 },220);
}
function seek(delta){
 try{
  var now=+new Date(),at=now-seekTime<900||magRestart?seekAt:positionTV(),total=lengthTV();
  var dest=Math.max(0,at+delta);
  if(total)dest=Math.min(dest,Math.max(0,total-1));
  dest=Math.floor(dest);
  if(mag){
   if(!mag.GetPosTime)throw Error();
   if(route==='portal'&&magBase){
    clearTimeout(magSeekTimer);clearTimeout(magLoadTimer);clearInterval(watch);
    var id=seq;magRestart=true;
    magSeekTimer=setTimeout(function(){restartMAG(dest,id);},400);
   }else{
    if(!mag.SetPosTime)throw Error();
    clearTimeout(magSeekTimer);
    magSeekTimer=setTimeout(function(){
     try{if(mag.SetPosTime(dest)===false)throw Error();}catch(ignore){hud('Перемотування недоступне');}
    },350);
   }
  }else video.currentTime=dest;
  seekTime=now;seekAt=dest;hud((delta>0?'+':'')+Math.round(delta)+' с',dest);
 }catch(ignore){hud('Перемотування недоступне');}
}
function fail(msg){
 if(route==='portal'&&!confirmed){play(true);return;}
 stop();statusTV(msg||'Помилка відео. Виберіть іншу якість або озвучення.');
}
function start(url,id){
 if(id!==seq)return;
 playing=true;paused=false;el('tv').style.visibility='hidden';document.body.style.background='transparent';
 if(mag){
  try{
   magBase=url;if(mag.Play('ffmpeg '+url)===false){fail();return;}
   if(mag.GetPosTime){
    var elapsed=0,started=false,previous=0;
    watch=setInterval(function(){
     if(seq!==id)return;
     try{
      var now=Number(mag.GetPosTime());
      if(now>0&&!started){remember();started=confirmed=true;hud('Відтворення');}
      if(!paused&&!started&&++elapsed>=18){fail('Відео не стартувало. Спробуйте іншу якість.');return;}
      if(previous>5&&now===0&&!paused)stop();
      previous=now;
     }catch(ignore){clearInterval(watch);}
    },1000);
   }
  }catch(e){fail();}
  return;
 }
 video.style.display='block';
 video.onerror=function(){if(id===seq)fail();};
 video.onended=stop;
 video.onplaying=function(){if(id===seq){clearTimeout(timer);if(!confirmed){hud('Відтворення');remember();}confirmed=true;}};
 timer=setTimeout(function(){if(id===seq)fail();},32000);
 function run(){
  if(id!==seq)return;
  var p=video.play();if(p&&p.catch)p.catch(function(){if(id===seq)fail();});
 }
 function attach(){
  if(id!==seq)return;
  if(!window.Hls||!Hls.isSupported()){fail('Браузер не підтримує HLS');return;}
  hls=new Hls({maxBufferLength:20});
  hls.on(Hls.Events.ERROR,function(e,data){if(id===seq&&data.fatal)fail();});
  hls.on(Hls.Events.MANIFEST_PARSED,run);hls.loadSource(url);hls.attachMedia(video);
 }
 if(video.canPlayType('application/vnd.apple.mpegurl')){video.src=url;run();}
 else if(window.Hls)attach();
 else{
  var script=document.createElement('script');script.src='vendor/hls.light.min.js';
  script.onload=attach;script.onerror=function(){if(id===seq)fail();};document.body.appendChild(script);
 }
}
function play(retry){
 stop();route=retry?'direct':'portal';confirmed=false;
 var id=seq,m=movie;
 var xhr=request=new XMLHttpRequest();
 statusTV(retry?'Повторне підключення...':'Завантаження відео... BACK для скасування');
 xhr.open('GET','media.php?id='+m.voices[voice][0]+'&film='+encodeURIComponent(path(m))+'&q='+[480,720,1080][quality]+'&relay='+(route==='portal'?1:0),true);
 xhr.onreadystatechange=function(){
  if(xhr.readyState!==4||id!==seq)return;
  request=null;clearTimeout(timer);
  try{
   var res=JSON.parse(xhr.responseText);
   if(res.error){fail(res.error);return;}
   if(!/^(media\.php\?list=[a-f0-9]{64}&f=\.m3u8|https:\/\/ashdi\.vip\/[^\s]+)$/.test(res.url))throw Error();
   magDuration=Number(res.seconds)||0;magCuts=res.cuts||[];adRanges=res.breaks||[];if(adRanges.length)adTimer=setInterval(skipAd,500);
   save('last.'+m.id,m.voices[voice][0]);var a=document.createElement('a');a.href=res.url;start(a.href,id);
  }catch(e){fail('Перевірте PHP на порталі. HTTP '+xhr.status);}
 };
 timer=setTimeout(function(){if(id===seq)fail('Відеосервер не відповідає');},65000);
 xhr.send(null);
}
function exitTV(){
 cancel();stop();
 try{
  if(parent!==window&&parent.worldRadioClose&&parent.worldRadioClose(window))return;
  if(parent!==window&&parent.main_menu&&parent.main_menu.show){
   parent.main_menu.show();parent.focus();
   if(window.frameElement)window.frameElement.style.display='none';
   return;
  }
 }catch(ignore){}
 var a=document.createElement('a'),r=location.search.match(/[?&](?:referrer|return_url|back_url)=([^&]+)/i);
 try{a.href=r?decodeURIComponent(r[1]):document.referrer;}catch(ignore){}
 if(a.host===location.host&&a.protocol===location.protocol&&a.pathname!==location.pathname&&/^https?:$/.test(a.protocol)){location.replace(a.href);return;}
 if(location.pathname.indexOf('/stalker_apps/')!==-1){location.replace(location.pathname.split('/stalker_apps/')[0]+'/stalker_portal/c/');return;}
 if(history.length>1)history.back();else home();
}
function key(k){
 if(k===122||k===93){exitTV();return;}
 if(!playing&&!request&&mode==='grid'&&pages>1&&k>=48&&k<=57){
  var now=+new Date();numbers=(now-digitTime<1500?numbers:'')+(k-48);digitTime=now;
  el('count').textContent='Сторінка '+numbers+'   OK для переходу';return;
 }
 if(mode==='grid'&&numbers&&pages>1){
  var target=Math.min(pages,Math.max(1,Number(numbers)));numbers='';
  if(k===13){loadPage(group,item,target,search,false);return;}
 }
 var back=k===27||k===8||k===116||k===461||k===10009||k===10182||k===413||k===2083;
 var d=k===37?-1:k===39?1:0,v=k===38?-1:k===40?1:0,page=k===33||k===427?-1:k===34||k===428?1:0;
 if(k===29443)k=13;if(k>=96&&k<=105)k-=48;
 if(loading){if(back){cancel();draw();}return;}
 if(playing){
  if(back){stop();return;}
  try{
   if(k===13||k===19||k===415||k===179||k===2082){
    if(magRestart)return;
    if(mag){if(paused)mag.Continue();else mag.Pause();paused=!paused;}
    else{if(video.paused)video.play();else video.pause();paused=video.paused;}
    hud(paused?'Пауза':'Відтворення');
   }
   if(d)seek(d*10);
   if(k===2066||k===412||k===227)seek(-60);
   if(k===2070||k===417||k===228)seek(60);
   if(k===405)seek(30);
   if(k===404)seek(-30);
   if(k===457||k===105)hud('Відтворення');
  }catch(ignore){}
  return;
 }
 if(request){if(back)stop();return;}
 if(mode==='keyboard'){
  if(back){mode='grid';draw();return;}
  if(k===403)query=query.slice(0,-1);
  else if(k===404){find();return;}
  else if(k===13){typeKey();return;}
  else if(v){
   if(letter>=43&&v>0)return;
   if(letter>=43&&v<0)letter=40+letter-43;
   else if(letter>=40&&v>0)letter=Math.min(45,43+letter-40);
   else letter=Math.max(0,Math.min(42,letter+v*10));
  }
  else letter=loop(letter+d,keys.length);
  keyboard();return;
 }
 if(mode==='popup'){
  if(pop==='about'&&!back&&k!==13&&k!==405){
   el('reading').scrollTop+=v*66+(d||page)*396;updateRead();return;
  }
  if(back||pop==='about'){numbers='';mode=pop==='group'?'nav':'detail';draw();return;}
  if(k===13){accept();return;}
  if(k>=48&&k<=57){
   var now=+new Date();numbers=(now-digitTime<1700?numbers:'')+(k-48);digitTime=now;
   pick=clamp(Number(numbers)-1,options.length);
  }else pick=clamp(pick+d+v*3+page*21,options.length);
  draw();return;
 }
 if(mode==='detail'){
  if(back){cancel();mode='grid';draw();return;}
  if(k===13){selectControl();return;}
  if(k===403){toggle(movie);return;}
  if(k===405){popup('about',[],0);return;}
  if(k===406){row=1;selectControl();return;}
  if(v<0&&row<3)row=0;
  else if(v>0&&row<3&&controls.length>3)row=clamp(row+3,controls.length);
  else if(d)row=loop(row+d,controls.length);
  detail();return;
 }
 if(k===405){choose(10);return;}
 if(k===404){if(tab===9)home();else favorites();return;}
 if(mode==='nav'){
  if(d)nav=loop(nav+d,menu.length);
  if(k===13){choose(nav);return;}
  if(back||k===406||v>0){mode='grid';nav=tab;}
 }else if(mode==='side'){
  if(back||k===406||v<0&&side===0){mode='nav';nav=tab;}
  else if(d>0&&group<4&&side===item){mode='sort';sortFocus=sort;}
  else if(d>0||k===13){if(side===item&&list.length)mode='grid';else{selectSide(side);return;}}
  else if(v||page){side=clamp(side+v+page*12,sections[group].items.length);sidebar();return;}
 }else if(mode==='sort'){
  if(back||d<0&&sortFocus===0){mode='side';side=item;}
  else if(v<0||k===406){mode='nav';nav=tab;}
  else if(v>0)mode='grid';
  else if(k===13){selectSort(sortFocus);return;}
  else if(d){sortFocus=loop(sortFocus+d,4);sidebar();return;}
 }else if(back){
  if(group>=0){mode='side';side=item;}
  else if(tab){home();return;}
  else{mode='nav';nav=0;}
 }else if(k===406){mode='nav';nav=tab;}
 else if(group>=0&&d<0&&pos%columns()===0){side=item;mode='side';}
 else if(pos<columns()&&v<0){
  if(group>=0&&group<4){mode='sort';sortFocus=sort;}
  else{mode='nav';nav=tab;}
 }
 else if(k===13){openFilm();return;}
 else if(k===403&&list[pos]){toggle(list[pos]);return;}
 else{
  var cols=columns(),next=pos+d+v*cols+page*cols*2;
  if(next>=list.length&&pg<pages&&(page||pos===list.length-1||v>0&&pos>=list.length-cols)){loadPage(group,item,pg+1,search,false);return;}
  if(next<0&&pg>1){loadPage(group,item,pg-1,search,true);return;}
  pos=clamp(next,list.length);
  if(gridList===list&&pos-pos%(cols*2)===gridStart){highlight();return;}
 }
 draw();
}
function remote(e){
 var k=e.keyCode||e.which||0;
 if(e.key==='GoBack'||e.key==='Back'||e.key==='BrowserBack'||e.key==='Exit')k=8;
 if(e.key==='Menu'||e.key==='ContextMenu')k=122;
 try{
  if(parent.key&&k&&k!==8&&k!==27&&k!==116&&k===Number(parent.key.MENU))k=122;
  else if(parent.key&&k&&(k===Number(parent.key.BACK)||k===Number(parent.key.EXIT)))k=8;
 }catch(ignore){}
 if(e.altKey&&[66,70,82,83].indexOf(k)>=0)k+=2000;
 if(k>=112&&k<=115)k+=291;
 if(e.preventDefault)e.preventDefault();e.returnValue=false;e.cancelBubble=true;
 if(e.stopImmediatePropagation)e.stopImmediatePropagation();
 if(e.repeat&&[8,27,116,461,10009,10182].indexOf(k)>=0)return;
 if(mode==='keyboard'&&e.key&&e.key.length===1&&query.length<26){query+=e.key.toUpperCase();keyboard();}
 else key(k);
}
function cancelBack(e){
 if([8,27,116,461,10009,10182].indexOf(e.keyCode)<0)return;
 e.preventDefault();e.stopPropagation();e.returnValue=false;
}
window.addEventListener('keyup',cancelBack,true);
window.addEventListener('keypress',cancelBack,true);
function parentKey(e){if(e.keyCode===122||e.keyCode===8||e.keyCode===27||e.keyCode===116||e.keyCode===93)remote(e);}
function closeRadio(){exitTV();return true;}
window.addEventListener('keydown',remote,true);
try{if(parent!==window)parent.addEventListener('keydown',parentKey,true);}catch(ignore){}
window.onresize=scale;window.onpagehide=stop;
window.onunload=function(){stop();try{if(parent!==window)parent.removeEventListener('keydown',parentKey,true);}catch(ignore){}};
scale();draw();

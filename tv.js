function el(id){return document.getElementById(id);}
function esc(t){return String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function read(k,d){try{return JSON.parse(localStorage.getItem('uakino.'+k))||d;}catch(e){return d;}}
function save(k,v){try{localStorage.setItem('uakino.'+k,JSON.stringify(v));}catch(e){}}
var tabs=['Головна','Фільми','Серіали','Мультфільми','Аніме','Обране','Пошук'],
sections=['','filmy','seriesss','cartoon','animeukr'],tab=0,pos=0,list=[],fav=read('fav',{}),
mode='grid',voice=0,quality=read('quality',1),route=read('route','portal'),web=null,row=0,
query='',letter=0,keys='АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ0123456789'.split('').concat(['Пробіл','Стерти','Знайти']),
mag,playing=false,video=el('video'),hls=null,request=null,seq=0,timer,paused=false,digits="",digitTime=0,watch=null;
try{mag=window.gSTB||parent.gSTB;}catch(ignore){}
function scale(){
 var s='scale('+Math.min(innerWidth/1280,innerHeight/720)+')';
 el('tv').style.webkitTransform=el('tv').style.transform=s;
}
function loop(v,n){return (v+n)%n;}
function filter(){
 list=window.movies.filter(function(m){
  if(tab===5)return !!fav[m.url];
  if(tab===6)return [m.title,m.cast,m.genre,m.year].join(' ').toUpperCase().indexOf(query.toUpperCase())>=0;
  return !tab||m.section===sections[tab];
 });
 pos=Math.max(0,Math.min(pos,list.length-1));
}
function footer(items){
 var html='';
 for(var i=0;i<items.length;i++){
  var a=items[i];html+='<span onclick="key('+a[0]+')"><b>'+a[1]+'</b>'+a[2]+'</span>';
 }
 el('foot').innerHTML=html;
}
function cut(s,n){s=s||'';return esc(s.length>n?s.slice(0,n-3)+'...':s);}
function poster(m){return '<img src="'+esc(m.poster)+'" alt="'+esc(m.title)+'">';}
function draw(){
 var i,m,html='';
 for(i=0;i<tabs.length;i++)html+='<span class="'+(i===tab?(mode==='nav'?'current on':'current'):'')+'" onclick="choose('+i+')">'+tabs[i]+'</span>';
 el('tabs').innerHTML=html;
 el('detail').style.display=mode==='detail'?'block':'none';
 el('keyboard').style.display=mode==='keyboard'?'block':'none';
 if(mode==='keyboard'){keyboard();return;}
 if(mode==='detail'){detail();return;}
 filter();
 m=list[pos];
 el('heading').textContent=tab===0?'Рекомендуємо':tab===6?'Пошук — '+query:tabs[tab];
 el('count').textContent=list.length?(pos+1)+' / '+list.length:'0';
 el('feature').innerHTML=m?poster(m)+'<div id="facts"><b>'+esc(m.year)+'</b><br>'+esc(m.genre)+(m.rating?'<br><span class="accent">IMDb '+esc(m.rating)+'</span>':'')+'</div><h1>'+cut(m.title,41)+'</h1><p>'+cut(m.desc,112)+'</p><div class="btn" onclick="openFilm()">OK &nbsp; Дивитися</div>':'<h2>Список порожній</h2><br><p>'+(tab===5?'Додайте фільм червоною кнопкою F1.':'Спробуйте іншу назву або жанр.')+'</p>';
 html='';
 for(i=pos-pos%10;i<Math.min(list.length,pos-pos%10+10);i++){
  m=list[i];
  html+='<div class="card '+(i===pos&&mode==='grid'?'active':'')+'" onclick="pos='+i+';openFilm()">'+poster(m)+(fav[m.url]?'<small>Обране</small>':'')+'<b>'+esc(m.title)+'</b></div>';
 }
 el('grid').innerHTML=html;
 footer([[13,'OK','Вибрати'],[403,'F1',list[pos]&&fav[list[pos].url]?'Прибрати':'В обране'],[404,'F2','Обране'],[405,'F3','Пошук'],[406,'F4','Розділи'],[34,'CH +/-','Сторінка'],[27,'BACK','Назад']]);
}
function choose(i){
 tab=i;pos=0;mode=i===6?'keyboard':'grid';draw();
}
function openFilm(){
 if(!list[pos])return;
 mode='detail';row=0;voice=0;digits='';
 var voices=list[pos].voices,last=read('last.'+list[pos].id,'');
 for(var i=0;i<voices.length;i++)if(voices[i][0]===last)voice=i;
 draw();
}
function detail(){
 var m=list[pos],v=m.voices[voice];
 var rows=['Дивитися','Озвучення / серія    '+(voice+1)+' з '+m.voices.length+'  ·  '+v[1],route==='web'?'Якість задає вебплеєр':'Якість    '+[480,720,1080][quality]+'p','Потік    '+(route==='portal'?'Через портал':route==='direct'?'Прямий HTTPS':'Вебплеєр без PHP')];
 var html=poster(m)+'<h1>'+cut(m.title,77)+'</h1><div class="meta">'+esc([m.year,m.genre,m.rating?'IMDb '+m.rating:''].join('   '))+'</div><p>'+cut(m.desc,235)+'</p><div id="actions"><div id="status"></div>';
 for(var i=0;i<4;i++)html+='<div onclick="row='+i+';key(13)" class="row '+(row===i?'on':'')+'">'+(i?'<strong>&lt; &nbsp; &gt;</strong>':'')+esc(rows[i])+'</div>';
 el('detail').innerHTML=html+'</div>';
 footer([[13,'OK','Вибрати'],[37,'< >','Змінити'],[405,'F3','Вебплеєр'],[403,'F1',fav[m.url]?'Прибрати':'В обране'],[406,'F4','Потік'],[27,'BACK','Назад']]);
}
function keyboard(){
 var h='<h2>'+esc(query||'Назва, жанр, рік або актор')+'</h2>';
 for(var i=0;i<keys.length;i++)h+=(i===43?'<br>':'')+'<span onclick="letter='+i+';typeKey()" class="'+(i===letter?'on ':'')+(i>=43?'wide':'')+'">'+keys[i]+'</span>';
 el('keyboard').innerHTML=h;
 footer([[13,'OK','Ввести'],[403,'F1','Стерти'],[404,'F2','Знайти'],[27,'BACK','Назад']]);
}
function typeKey(){
 var k=keys[letter];
 if(k==='Знайти'){tab=6;pos=0;mode='grid';}
 else if(k==='Стерти')query=query.slice(0,-1);
 else if(query.length<26)query+=k==='Пробіл'?' ':k;
 draw();
}
function statusTV(msg){if(el('status'))el('status').textContent=msg;}
function nextRoute(){
 route=route==='portal'?'direct':route==='direct'?'web':'portal';
}
function webPlay(m){
 var code=m.voices[voice][0];
 if(!/^[0-9]+$/.test(code)){fail('Немає адреси плеєра');return;}
 web=document.createElement('div');web.id='web';
 web.innerHTML='<iframe title="Вебплеєр" sandbox="allow-scripts allow-same-origin allow-presentation" allow="autoplay; fullscreen" allowfullscreen src="https://ashdi.vip/vod/'+code+'"></iframe><button onclick="stop()">BACK &nbsp; Закрити</button>';
 document.body.appendChild(web);
 save('last.'+m.id,code);
}
function stop(){
 if(web){document.body.removeChild(web);web=null;window.focus();}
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
function fail(msg){stop();statusTV(msg||'Помилка відео. Змініть потік кнопкою F4 або виберіть іншу якість.');}
function start(url,id){
 if(id!==seq)return;
 playing=true;paused=false;el('tv').style.visibility='hidden';document.body.style.background='transparent';
 if(mag){
  try{
   if(mag.Play('ffmpeg '+url)===false){fail();return;}
   if(mag.GetPosTime){
    var elapsed=0,started=false,previous=0;
    watch=setInterval(function(){
     if(seq!==id)return;
     try{
      var now=Number(mag.GetPosTime());
      if(now>0)started=true;
      if(!paused&&!started&&++elapsed>=35){fail('Відео не стартувало. Змініть потік кнопкою F4.');return;}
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
 video.onplaying=function(){if(id===seq)clearTimeout(timer);};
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
function play(){
 stop();
 var id=seq,m=list[pos];
 if(route==='web'){webPlay(m);return;}
 var xhr=request=new XMLHttpRequest();
 statusTV('Завантаження відео... BACK для скасування');
 xhr.open('GET','media.php?id='+m.voices[voice][0]+'&q='+[480,720,1080][quality]+'&relay='+(route==='portal'?1:0),true);
 xhr.onreadystatechange=function(){
  if(xhr.readyState!==4||id!==seq)return;
  request=null;clearTimeout(timer);
  try{
   var res=JSON.parse(xhr.responseText);
   if(res.error){fail(res.error+'  |  F3: вебплеєр');return;}
   if(!/^(media\.php\?list=[a-f0-9]{64}&f=\.m3u8|https:\/\/ashdi\.vip\/[^\s]+)$/.test(res.url))throw Error();
   save('last.'+m.id,m.voices[voice][0]);var a=document.createElement('a');a.href=res.url;start(a.href,id);
  }catch(e){fail('Перевірте PHP на порталі. HTTP '+xhr.status);}
 };
 timer=setTimeout(function(){if(id===seq)fail('Відеосервер не відповідає');},65000);
 xhr.send(null);
}
function exitTV(){
 stop();
 var a=document.createElement('a'),r=location.search.match(/[?&]referrer=([^&]+)/);
 try{a.href=r?decodeURIComponent(r[1]):document.referrer;}catch(ignore){}
 if(a.host===location.host&&a.protocol===location.protocol&&a.pathname!==location.pathname&&/^https?:$/.test(a.protocol))location.replace(a.href);
 else if(history.length>1)history.back();
 else el('heading').textContent='Для виходу відкрийте меню порталу.';
}
function key(k){
 if(k===122||k===93){exitTV();return;}
 var back=k===27||k===8||k===461||k===10009||k===10182||k===413;
 var d=k===37?-1:k===39?1:0,v=k===38?-1:k===40?1:0,page=k===33||k===427?-1:k===34||k===428?1:0;
 if(web){
  if(back||k===405){stop();return;}
  if(k===13)web.getElementsByTagName('iframe')[0].focus();
  return;
 }
 if(k===29443)k=13;if(k>=96&&k<=105)k-=48;
 if(playing){
  if(back){stop();return;}
  try{
   if(k===13||k===19||k===415||k===179){
    if(mag){if(paused)mag.Continue();else mag.Pause();paused=!paused;}
    else if(video.paused)video.play();else video.pause();
   }
   if(d){if(mag)mag.SetPosTime(Math.max(0,Number(mag.GetPosTime())+d*30));else video.currentTime+=d*30;}
  }catch(ignore){}
  return;
 }
 if(request){if(back)stop();return;}
 if(mode==='keyboard'){
  if(back){choose(0);return;}
  if(k===403)query=query.slice(0,-1);
  else if(k===404){mode='grid';pos=0;draw();return;}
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
 var m=list[pos];
 if(k===403&&m&&mode!=='nav'){
  if(fav[m.url])delete fav[m.url];else fav[m.url]=true;
  save('fav',fav);draw();return;
 }
 if(mode==='detail'){
  if(back){mode='grid';draw();return;}
  if(k===405){webPlay(m);return;}
  if(k===13&&row===0){play();return;}
  if(k>=48&&k<=57){
   var now=+new Date();
   digits=(now-digitTime<1800?digits:'')+(k-48);digitTime=now;
   row=1;voice=Math.min(m.voices.length-1,Math.max(0,Number(digits)-1));
  }else if(k===406){nextRoute();row=3;}
  else if(v)row=loop(row+v,4);
  else if(page){row=1;voice=Math.min(m.voices.length-1,Math.max(0,voice+page*10));}
  else if(d||k===13){
   if(row===1)voice=loop(voice+(d||1),m.voices.length);
   if(row===2&&route!=='web')quality=loop(quality+(d||1),3);
   if(row===3)nextRoute();
  }
  save('quality',quality);save('route',route);detail();return;
 }
 if(k===405){choose(6);return;}
 if(k===404){choose(tab===5?0:5);return;}
 if(mode==='nav'){
  if(d){tab=loop(tab+d,tabs.length);pos=0;}
  if(k===13||v===1){choose(tab);return;}
  if(back||k===406)mode='grid';
 }else if(back){
  if(tab){choose(0);return;}exitTV();return;
 }else if(k===406||(pos<5&&v<0))mode='nav';
 else if(k===13){openFilm();return;}
 else pos+=d+v*5+page*10;
 draw();
}
document.onkeydown=function(e){
 var k=e.keyCode||e.which;
 if(k>=112&&k<=115)k+=291;
 if(mode==='keyboard'&&e.key&&e.key.length===1&&query.length<26){query+=e.key.toUpperCase();keyboard();}
 else key(k);
 e.preventDefault();
};
window.onresize=scale;window.onpagehide=stop;window.onunload=stop;scale();draw();

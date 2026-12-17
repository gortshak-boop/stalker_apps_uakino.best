function el(id){return document.getElementById(id);}
var home='https://uakino.best/ua/', fav={}, only=false, pos=0, list=[], playing=false, mag, video=el('video');
try{mag=window.gSTB||parent.gSTB;}catch(ignore){}
try{
 fav=JSON.parse(localStorage.getItem('uakino.fav')||'{}');
 pos=Number(sessionStorage.getItem('uakino.pos'))||0;
 only=sessionStorage.getItem('uakino.only')==='1';
}catch(ignore){}
function scale(){
 var s='scale('+Math.min(innerWidth/1280,innerHeight/720)+')';
 el('tv').style.webkitTransform=el('tv').style.transform=s;
}
function card(m,n){
 var d=document.createElement('div'), img=new Image(), label=document.createElement('small');
 d.className='card'+(pos===n?' active':'');
 img.onerror=function(){this.style.display='none';};
 if(m.poster){img.src=m.poster;d.appendChild(img);}
 label.textContent=m.title;d.appendChild(label);
 if(fav[m.url]){var star=document.createElement('i');star.textContent='★';d.appendChild(star);}
 d.onclick=function(){pos=n;draw();key(13);};
 el('grid').appendChild(d);
}
function draw(){
 list=(window.movies||[]).filter(function(m){return !only||fav[m.url];});
 pos=Math.max(0,Math.min(pos,list.length-1));
 var start=Math.floor(pos/12)*12;
 el('grid').innerHTML='';
 for(var j=start;j<Math.min(start+12,list.length);j++)card(list[j],j);
 el('count').textContent=(list.length?pos+1:0)+' / '+list.length;
 el('section').textContent=only?'Обране':'Фільми';
 el('title').textContent=list.length?list[pos].title:only?'Обране порожнє. Натисніть F2, потім F1 на картці фільму.':'Каталог порожній. Натисніть F3 для переходу на UAKino.';
 try{sessionStorage.setItem('uakino.pos',pos);sessionStorage.setItem('uakino.only',only?'1':'0');}catch(ignore){}
}
function stop(){
 if(!playing)return;
 playing=false;
 try{if(mag)mag.Stop();else{video.pause();video.removeAttribute('src');video.load();}}catch(ignore){}
 video.style.display='none';el('tv').style.visibility='visible';document.body.style.background='';
}
function play(m){
 if(!m.stream){location.href=m.url+'#pre';return;}
 playing=true;el('tv').style.visibility='hidden';document.body.style.background='transparent';
 try{
  if(mag){if(mag.Play('ffmpeg '+m.stream)===false)throw Error();}
  else{video.style.display='block';video.src=m.stream;var p=video.play();if(p&&p.catch)p.catch(failed);}
 }catch(e){failed();}
}
function failed(){if(playing){stop();el('title').textContent='Помилка відтворення. F3 відкриє сторінку фільму.';}}
video.onerror=failed;video.onended=stop;
function exitTV(){
 stop();
 var a=document.createElement('a'),r=location.search.match(/[?&]referrer=([^&]+)/);
 try{a.href=r?decodeURIComponent(r[1]):document.referrer;}catch(ignore){}
 if(a.host===location.host&&a.protocol===location.protocol&&a.pathname!==location.pathname&&/^https?:$/.test(a.protocol))location.replace(a.href);
 else if(history.length>1)history.back();
 else el('title').textContent='Для виходу відкрийте меню порталу.';
}
function key(k){
 if(k===122||k===93){exitTV();return;}
 var back=k===27||k===8||k===461||k===10009||k===10182;
 if(playing){if(back)stop();else if(k===13&&!mag){if(video.paused)video.play();else video.pause();}return;}
 var m=list[pos];
 if(back&&!only){exitTV();return;}
 if(k===404||back){only=!only;pos=0;}
 else if(k===405){location.href=m?m.url+'#pre':home;return;}
 else if(!m)return;
 else if(k===13||k===29443){play(m);return;}
 else if(k===403){
  if(fav[m.url])delete fav[m.url];else fav[m.url]=true;
  try{localStorage.setItem('uakino.fav',JSON.stringify(fav));}catch(ignore){}
 }else pos+=({37:-1,39:1,38:-6,40:6,33:-12,34:12})[k]||0;
 draw();
}
document.onkeydown=function(e){
 var k=e.keyCode||e.which;
 if(k>=112&&k<=114)k+=291;
 e.preventDefault();key(k);
};
window.onresize=scale;window.onpagehide=stop;window.onpageshow=draw;scale();draw();

<?php
require_once __DIR__.'/network.php';
function sendResult($data){
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);exit;
}
function cleanTV($s){
    return trim(preg_replace('/\s+/u',' ',html_entity_decode(strip_tags($s),ENT_QUOTES,'UTF-8')));
}
function one($re,$s){return preg_match($re,$s,$m)?$m[1]:'';}
function pathTV($u){return preg_replace('~^https://uakino\.best/~','/',html_entity_decode($u,ENT_QUOTES,'UTF-8'));}
function filmID($u){
    return one('~^/(?:filmy|cartoon|animeukr|seriesss)/(?:[a-zA-Z0-9_-]+/)*([0-9]+)-[a-zA-Z0-9_.%-]+\.html$~D',$u);
}
function site($path,$ajax=false){
    if(substr($path,0,1)!=='/'||strpos($path,'..')!==false)failTV('Адреса недоступна');
    return tvFetch('https://uakino.best'.$path,6000000,true,$ajax);
}
function artURL($u){
    $path=pathTV($u);
    if(!preg_match('~^/uploads/(?:mini|posts)/[a-zA-Z0-9._%/-]+\.(?:jpe?g|webp|png)$~iD',$path))return '';
    return 'catalog.php?art='.rawurlencode($path);
}
function cover($path){
    if(!artURL($path))failTV('Постер недоступний');
    if(strpos($path,'/uploads/mini/')===0 && !function_exists('imagecreatefromwebp'))$path=preg_replace('/[.]webp$/i','.jpg',$path);
    $data=site($path);
    $mime=substr($data,0,2)==="\xff\xd8"?'jpeg':(substr($data,0,4)==="\x89PNG"?'png':(substr($data,8,4)==='WEBP'?'webp':''));
    if(!$mime)failTV('Формат постера');
    if($mime==='webp'&&function_exists('imagecreatefromwebp')&&function_exists('imagecreatefromstring')){
        $info=@getimagesizefromstring($data);
        if($info&&$info[0]*$info[1]<5000000&&($pic=@imagecreatefromstring($data))){
            ob_start();imagejpeg($pic,null,90);$data=ob_get_clean();$mime='jpeg';
        }
    }
    header('Content-Type: image/'.$mime);header('Cache-Control: private, max-age=604800');echo $data;exit;
}
function cards($html){
    $rows=array();
    $blocks=preg_split('~<div class="movie-item short-item"|<div class="swiper-slide movie-item"|(?=<a [^>]*class="list-top__body")~',$html);
    array_shift($blocks);
    foreach($blocks as $s){
        $path=pathTV(one('~class="movie-title"\s+href="([^"]+)"~',$s));
        if(!$path)$path=pathTV(one('~href="([^"]+)" class="list-top__body"~',$s));
        $id=filmID($path);if(!$id)continue;
        $title=one('~class="deck-title">([^<]+)~',$s);
        if(!$title)$title=one('~<h4>(.*?)</h4>~s',$s);
        if(!$title)$title=one('~class="movie-title"[^>]*>(.*?)</a>~s',$s);
        $rows[$id]=array('id'=>$id,'url'=>'https://uakino.best'.$path,'title'=>cleanTV($title),
            'poster'=>artURL(one('~<img [^>]*?src="([^"]+)"~',$s)));
    }
    return array_values($rows);
}
function movie($path,$brief=false){
    $id=filmID($path);if(!$id)failTV('Невідома картка');
    $p=site($path);
    $m=array('id'=>$id,'url'=>'https://uakino.best'.$path,'voices'=>array(),'seasons'=>array(),
       'title'=>cleanTV(one('~<h1[^>]*>(.*?)</h1>~s',$p)),
       'original'=>cleanTV(one('~class="origintitle"[^>]*>(.*?)</span>~s',$p)),
       'poster'=>artURL(one('~property="og:image" content="([^"]+)"~',$p)),
       'desc'=>cleanTV(preg_replace('~<br[^>]*>~i',' ',one('~<div[^>]*itemprop="description"[^>]*>(.*?)</div>~s',$p))));
    if(!$m['title'])failTV('Картка недоступна');
    if($brief)return $m;
    $fields=array('Рік виходу'=>'year','Країна'=>'country','Жанр'=>'genre','Режисер'=>'director','Актори'=>'cast');
    preg_match_all('~class="fi-label">(.*?)</div>\s*<div class="fi-desc"[^>]*>(.*?)</div>~s',$p,$matches,PREG_SET_ORDER);
    foreach($matches as $pair){
        $k=rtrim(cleanTV($pair[1]),': ');
        if(isset($fields[$k]))$m[$fields[$k]]=str_replace(' ,',',',cleanTV($pair[2]));
    }
    $seasons=one('~<ul class="seasons[^"]*">(.*?)</ul>~s',$p);
    preg_match_all('~<li[^>]*>(.*?)</li>~s',$seasons,$parts);
    foreach($parts[1] as $part){
        $u=pathTV(one('~href="([^"]+)"~',$part));if(!$u)$u=$path;
        if(filmID($u))$m['seasons'][]=array(cleanTV($part),$u);
    }
    $single=one('~<iframe[^>]+src="https://ashdi\.vip/vod/(\d+)~',$p);
    if($single)$m['voices'][]=array($single,'Українська');
    elseif(strpos($p,'playlists-ajax')!==false){
        $date=one("~dle_edittime\\s*=\\s*'(\\d*)'~",$p);
        $r=json_decode(site('/engine/ajax/playlists.php?news_id='.$id.'&xfield=playlist&time='.$date,true),true);
        if(isset($r['response'])){
            preg_match_all('~<li([^>]*data-file="(?:https:)?//ashdi\.vip/vod/(\d+)/?"[^>]*)>(.*?)</li>~s',$r['response'],$items,PREG_SET_ORDER);
            foreach($items as $line){
                $v=cleanTV(one('~data-voice="([^"]+)"~',$line[1]));$title=cleanTV($line[3]);
                $m['voices'][]=array($line[2],trim(($v!==''&&strpos($title,$v)===false?$v.' ':'').$title)?:'Оригінал');
            }
        }
    }
    return $m;
}
function findTV($term,$page){
    $words=preg_split('/[^a-z0-9]+/',strtolower($term),-1,PREG_SPLIT_NO_EMPTY);
    if(!$words||count($words)>15)failTV('Уточніть назву');
    $hits=array();
    foreach(file(__DIR__.'/library.txt',FILE_IGNORE_NEW_LINES) as $path){
        $slug=basename($path,'.html');
        foreach($words as $w)if(strpos(str_replace('h','g',$slug),str_replace('h','g',$w))===false)continue 2;
        $id=filmID($path);
        if($id)$hits[]=array('url'=>'https://uakino.best'.$path,'id'=>$id,'title'=>str_replace('-',' ',preg_replace('/^\d+-/','',$slug)),'brief'=>true);
    }
    sendResult(array('rows'=>array_slice($hits,($page-1)*21,21),'pages'=>ceil(count($hits)/21),'total'=>count($hits)));
}
if(argTV('art')!=='')cover(argTV('art'));
if(argTV('film')!==''){
    $path=argTV('film');$brief=argTV('brief')==='1';
    if(!filmID($path))failTV('Невідомий фільм');
    $file=filmCache($path);
    if(is_file($file)&&filemtime($file)>time()-21600){
        $m=json_decode(file_get_contents($file),true);
        if(isset($m['complete'],$m['url'])&&$m['url']==='https://uakino.best'.$path)sendResult($m);
    }
    $m=movie($path,$brief);$m['complete']=true;
    if(!$brief&&$m['voices'])file_put_contents($file,json_encode($m),LOCK_EX);
    sendResult($m);
}
$page=max(1,min(2000,(int)argTV('page')));
if(argTV('q')!=='')findTV(substr(argTV('q'),0,160),$page);
$groups=json_decode(file_get_contents(__DIR__.'/menu.json'),true);
$g=(int)argTV('group');$i=(int)argTV('item');
if(!isset($groups[$g]['items'][$i]))failTV('Розділ недоступний');
$path=$groups[$g]['items'][$i][1];
$sorting=array('','online/','best/','novynky/');
$sort=(int)argTV('sort');
if($g<4&&isset($sorting[$sort])&&$sort>0&&substr($path,-1)==='/'&&!preg_match('~/(?:best|online|novynky)/~',$path))$path.=$sorting[$sort];
if($page>1)$path=rtrim($path,'/').'/page/'.$page.'/';
$cacheFile=$dir.'/cat-'.substr(hash('sha256',$path),0,3);
if(is_file($cacheFile)){
    $stored=json_decode(@file_get_contents($cacheFile),true);
    if(isset($stored['path'])&&$stored['path']===$path&&!empty($stored['rows'])){
        if(filemtime($cacheFile)>time()-1800)sendResult($stored);
        $staleTV=$stored;
    }
}
$html=site($path);
$nav=one('~class="navigation">(.*?)</span>\s*</div>~s',$html);
preg_match_all('~/page/(\d+)/~',$nav?:$html,$nums);
$result=array('path'=>$path,'rows'=>cards($html),'pages'=>$nums[1]?max($page,max(array_map('intval',$nums[1]))):$page);
if(!$result['rows'])failTV('Список недоступний');
@file_put_contents($cacheFile,json_encode($result),LOCK_EX);
sendResult($result);

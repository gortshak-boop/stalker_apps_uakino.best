<?php
require_once __DIR__.'/network.php';
$token=argTV('list');
if($token!==''){
    if(!preg_match('/^[0-9a-f]{64}$/D',$token))failTV('Невідомий список');
    $path=$dir.'/'.substr($token,0,4);
    $raw=@file_get_contents($path);
    if(!$raw||hash('sha256',$raw)!==$token||filemtime($path)<time()-21600)failTV('Відкрийте відео повторно');
    $lines=explode("\n",$raw);
    $n=argTV('part');
    if($n!==''){
        if(!preg_match('/^[0-9]{1,6}$/D',$n)||!isset($lines[$n]))failTV('Немає фрагмента');
        $data=tvFetch(trim($lines[$n]),8388608);
        header('Content-Type: video/mp2t');
        header('Content-Length: '.strlen($data));
        echo $data;
    }else{
        header('Content-Type: application/vnd.apple.mpegurl');
        require_once __DIR__.'/seek.php';
        $manifest=tvWindow($lines,max(0,(int)argTV('from'))/1000+0.001,$token);
        header('Content-Length: '.strlen($manifest));
        echo $manifest;
    }
    exit;
}
$id=argTV('id');
$allowed=in_array($id,explode("\n",trim(file_get_contents(__DIR__.'/sources.txt'))),true);
if(!$allowed&&argTV('film')!==''){
    require_once __DIR__.'/library.php';
    if(preg_match('~/(\d+)-[^/]+[.]html$~D',argTV('film'),$match)){
        $card=json_decode(@file_get_contents(extraPath($match[1],'json')),true);
        if(isset($card['url'])&&$card['url']==='https://uakino.best'.argTV('film'))foreach($card['voices'] as $v)if($v[0]===$id)$allowed=true;
    }
}
if(!$allowed&&argTV('film')!==''){
    $path=argTV('film');$m=json_decode(@file_get_contents(filmCache($path)),true);
    if(isset($m['url'])&&$m['url']==='https://uakino.best'.$path)
        foreach($m['voices'] as $voice)if($voice[0]===$id)$allowed=true;
}
if(!$allowed||!preg_match('/^[0-9]{1,10}$/D',$id))failTV('Відкрийте картку ще раз');
$html=tvFetch('https://ashdi.vip/vod/'.$id,1500000);
if(!preg_match('~\bfile\s*:\s*["\x27](https://ashdi\.vip/[^"\x27]+\.m3u8[^"\x27]*)~i',$html,$m))failTV('Плеєр не надав HLS. Виберіть інше озвучення');
$master=tvFetch($m[1],1500000);
preg_match_all('~RESOLUTION=(\d+)x\d+[^\n]*\n(https://[^\s]+)~',$master,$matches,PREG_SET_ORDER);
if(!$matches)failTV('Немає доступних варіантів якості');
$want=array('480'=>854,'720'=>1280,'1080'=>1920);
$width=isset($want[argTV('q')])?$want[argTV('q')]:1280;
$best=99999;
foreach($matches as $row){
    $d=abs($width-intval($row[1]));
    if($d<$best){$best=$d;$url=$row[2];$height=(int)explode('x',explode("\n",$row[0])[0])[1];}
}
require_once __DIR__.'/cues.php';
$breaks=array();$seconds=0;$cuts=array();
$stream=$url;
if(argTV('relay')==='1'){
    $raw=tvFetch($url,3000000);
    if(strpos($raw,'#EXTM3U')!==0||strpos($raw,'#EXTINF')===false||strpos($raw,'URI=')!==false)failTV('Несумісний формат HLS');
    $breaks=adBreaksTV($raw);
    preg_match_all('/^#EXTINF:([0-9.]+)/m',$raw,$durations);
    foreach($durations[1] as $d){$cuts[]=round($seconds,3);$seconds+=(float)$d;}
    $token=hash('sha256',$raw);
    $path=$dir.'/'.substr($token,0,4);
    if(!is_file($path)||filemtime($path)<time()-18000){
        if(!file_put_contents($path,$raw,LOCK_EX))failTV('Помилка кешу PHP');
    }
    // Periodically remove expired manifests. Video segments are never saved.
    if(mt_rand(1,20)===1)foreach(glob($dir.'/????') as $f)if(@filemtime($f)<time()-21600)@unlink($f);
    $stream='media.php?list='.$token.'&f=.m3u8';
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode(array('url'=>$stream,'height'=>$height,'breaks'=>$breaks,'seconds'=>$seconds,'cuts'=>$cuts));

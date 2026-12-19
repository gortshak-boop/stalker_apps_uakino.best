<?php
define('UA_SYNC',true);
require __DIR__.'/catalog.php';
$cache=$dir.'/home-film-cartoon.json';
$check=$cache.'.check';
$live=is_file($cache)?json_decode(file_get_contents($cache),true):array();
if(!is_array($live))$live=array();
$paths=array('/filmy/novynky/','/cartoon/novynky/','/filmy/','/cartoon/');
if(argTV('refresh')==='1'){
    $lock=fopen($cache.'.lock','c');
    if($lock&&flock($lock,LOCK_EX|LOCK_NB)){
        clearstatcache();
        if(!is_file($check)||filemtime($check)<time()-60){
            touch($check);
            foreach($paths as $path){
                try{
                    $section=explode('/',$path)[1];
                    $fresh=array();
                    $parts=explode('<div class="movie-item short-item"',site($path));
                    array_shift($parts);
                    foreach($parts as $block){
                        $url=pathTV(one('~class="movie-title"\s+href="([^"]+)"~',$block));
                        $id=filmID($url);
                        $title=cleanTV(one('~class="deck-title">(.*?)</div>~s',$block));
                        if($id&&$title&&strpos($url,'/'.$section.'/')===0)
                            $fresh[$id]=array('id'=>$id,'title'=>$title,'url'=>'https://uakino.best'.$url);
                    }
                    if(count($fresh)>=4)$live[$path]=array(time(),array_values($fresh));
                }catch(Exception $e){if(strpos($e->getMessage(),'403')!==false)break;}
            }
            $json=json_encode($live);
            if($json&&file_put_contents($cache.'.new',$json)===strlen($json))rename($cache.'.new',$cache);
        }
        flock($lock,LOCK_UN);
    }
}
$lanes=array();
foreach(array('filmy','cartoon') as $section){
    $base='/'.$section.'/';
    $file=updatesTV($section);
    $latest=is_readable($file)?filemtime($file):0;
    $local=array();$years=array();
    foreach(array($file,__DIR__.'/feed/'.$section.'.jsonl',__DIR__.'/db/'.$section.'.jsonl') as $source){
        if(count($local)>=160||!is_readable($source))continue;
        $fp=fopen($source,'rb');
        while(count($local)<160&&($line=fgets($fp))!==false){
            $r=json_decode($line,true);
            if(!isset($r[4])||!$r[1]||strpos($r[2],$base)!==0||filmID($r[2])!==$r[0]||isset($local[$r[0]]))continue;
            $local[$r[0]]=array('id'=>$r[0],'title'=>$r[1],'url'=>'https://uakino.best'.$r[2]);
            $years[(int)$r[4]][]=$local[$r[0]];
        }
        fclose($fp);
    }
    krsort($years,SORT_NUMERIC);
    $new=array();
    foreach($years as $group)$new=array_merge($new,$group);
    foreach(array($base=>$local,$base.'novynky/'=>$new) as $path=>$fallback){
        $lanes[$path]=isset($live[$path])&&$live[$path][0]>=max($latest,time()-14400)
            ?$live[$path][1]:array_slice(array_values($fallback),0,40);
    }
}
// Take one distinct title per lane, even if several lists start identically.
$rows=$seen=array();
for($i=0;$i<40;$i++){
    foreach($paths as $path){
        while($row=array_shift($lanes[$path])){
            $id=$row['id'];
            if(isset($seen[$id]))continue;
            $seen[$id]=true;
            $row['poster']=coverURL($id,'');
            $rows[]=$row;
            break;
        }
    }
}
sendResult(array('rows'=>$rows,'refresh'=>!is_file($check)||filemtime($check)<time()-60));

<?php
// Read the four current lists on every launch. A shared short-lived cache
// limits upstream traffic when many STBs start together.
define('UA_SYNC',true);
require __DIR__.'/catalog.php';
$cache=$dir.'/home.json';
$check=$dir.'/home.check';
$live=is_file($cache)?json_decode(file_get_contents($cache),true):array();
if(argTV('refresh')==='1'){
    $lock=fopen($dir.'/home.lock','c');
    if($lock&&flock($lock,LOCK_EX|LOCK_NB)){
        clearstatcache();
        if(!is_file($check)||filemtime($check)<time()-60){
            touch($check);
            try{
                $fresh=cards(site('/ua/'));
                if(count($fresh)>=8){
                    $live=array_slice($fresh,0,64);
                    $json=json_encode($live);
                    if($json&&file_put_contents($cache.'.new',$json)===strlen($json))rename($cache.'.new',$cache);
                }
            }catch(Exception $e){/* The synchronized lists remain available. */}
        }
        flock($lock,LOCK_UN);
    }
}
$lanes=array();$latest=0;
foreach(sectionsTV() as $section){
    $lane=array();
    foreach(array(updatesTV($section),__DIR__.'/feed/'.$section.'.jsonl',__DIR__.'/db/'.$section.'.jsonl') as $file){
        if(count($lane)>=40||!is_readable($file))continue;
        if($file===updatesTV($section))$latest=max($latest,filemtime($file));
        $fp=fopen($file,'rb');
        while(count($lane)<40&&($line=fgets($fp))!==false){
            $r=json_decode($line,true);
            if(!isset($r[2])||!$r[1]||filmID($r[2])!==$r[0])continue;
            $lane[$r[0]]=array('id'=>$r[0],'title'=>$r[1],'url'=>'https://uakino.best'.$r[2]);
        }
        fclose($fp);
    }
    $lanes[]=array_values($lane);
}
$ordered=array();
if($live&&is_file($cache)&&filemtime($cache)>=max($latest,time()-14400))$ordered=$live;
for($i=0;$i<40;$i++)foreach($lanes as $lane)if(isset($lane[$i]))$ordered[]=$lane[$i];
$ready=$pending=$seen=array();
foreach($ordered as $row){
    $id=$row['id'];
    if(isset($seen[$id])||!$row['title'])continue;
    $seen[$id]=true;
    $row['poster']=coverURL($id,'');
    if($row['poster'])$ready[]=$row;
    else $pending[]=$row;
}
sendResult(array('rows'=>array_merge($ready,$pending),'refresh'=>!is_file($check)||filemtime($check)<time()-60));

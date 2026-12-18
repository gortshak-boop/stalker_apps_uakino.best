<?php
// Only read files named by a validated catalogue id.
function extraPath($id,$ext){
    return '/var/lib/stalker-uakino/cards/'.(preg_match('~^[0-9]+$~D',(string)$id)?$id:'invalid').'.'.$ext;
}
function storedCard($path){
    $id=filmID($path);
    if(!$id)return null;
    foreach(array(extraPath($id,'json'),__DIR__.'/details/'.$id.'.json',filmCache($path)) as $f){
        if(!is_readable($f))continue;
        $m=json_decode(file_get_contents($f),true);
        if(isset($m['url'])&&$m['url']==='https://uakino.best'.$path&&!empty($m['voices']))return $m;
    }
    return null;
}
function coverURL($id,$img){
    if(is_file(extraPath($id,'jpg')))return 'catalog.php?cover='.$id;
    if(is_file(__DIR__.'/posters/'.$id.'.jpg'))return 'posters/'.$id.'.jpg';
    return artURL($img);
}
function indexedCard($path){
    $id=filmID($path);
    if(!$id)failTV('Невідома картка');
    $m=storedCard($path);
    $sec=explode('/',$path)[1];
    $groups=in_array($sec,sectionsTV(),true)?array($sec):sectionsTV();
    $seasons=array();$pattern=null;
    foreach($groups as $group){
        $files=array(updatesTV($group),__DIR__.'/db/'.$group.'.jsonl');
        if(!$m)foreach($files as $file){
            if(!is_readable($file))continue;
            $fp=fopen($file,'rb');
            while(($line=fgets($fp))!==false){
                if(strpos($line,$path)===false)continue;
                $r=json_decode($line,true);
                if($r[2]!==$path)continue;
                $m=array('id'=>$id,'url'=>'https://uakino.best'.$path,'title'=>$r[1],'poster'=>coverURL($id,$r[3]),
                    'year'=>$r[4],'genre'=>$r[5],'rating'=>$r[6],'voices'=>array());
                break;
            }
            fclose($fp);
            if($m)break;
        }
        if(!$m)continue;
        if(!preg_match('~^(.+?)\s+(\d+)\s*сезон\s*$~iu',$m['title'],$parts))break;
        $pattern='~^'.preg_quote($parts[1],'~').'\s+(\d+)\s*сезон\s*$~iu';
        foreach($files as $file){
            if(!is_readable($file))continue;
            $fp=fopen($file,'rb');
            while(($line=fgets($fp))!==false){
                $r=json_decode($line,true);
                if(preg_match($pattern,$r[1],$num)&&!isset($seasons[(int)$num[1]]))
                    $seasons[(int)$num[1]]=array('Сезон '.(int)$num[1],$r[2]);
            }
            fclose($fp);
        }
        $seasons[(int)$parts[2]]=array('Сезон '.(int)$parts[2],$path);
        ksort($seasons,SORT_NUMERIC);
        $m['seasons']=array_values($seasons);
        break;
    }
    if(!$m)failTV('Запис відсутній у базі');
    return $m;
}

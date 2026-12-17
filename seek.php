<?php
// Keep original part IDs when serving a shorter VOD playlist to a MAG.
function tvWindow($lines,$offset,$token){
    $time=0.0;$skip=0;$seq=0;$dur=0.0;$parts=array();$end=false;
    $head=array();$tags=array();
    foreach($lines as $i=>$raw){
        $line=trim($raw);
        if(preg_match('/^#EXT-X-MEDIA-SEQUENCE:(\d+)/',$line,$m)){$seq=(int)$m[1];continue;}
        if(preg_match('/^#EXTINF:([0-9.]+)/',$line,$m))$dur=(float)$m[1];
        if($line==='#EXT-X-ENDLIST'){$end=true;continue;}
        if(strpos($line,'https://')===0){
            if($dur<=0)continue;
            $parts[]=array($time,$i,$tags);
            $time+=$dur;$tags=array();$dur=0.0;
        }elseif(substr($line,0,1)==='#'){
            if(!$parts&&!$dur)$head[]=$line;else $tags[]=$line;
        }
    }
    if(!$parts)return '';
    while(isset($parts[$skip+1])&&$parts[$skip+1][0]<=$offset)$skip++;
    $head[]='#EXT-X-MEDIA-SEQUENCE:'.($seq+$skip);
    $out=implode("\n",$head)."\n";
    for($j=$skip;$j<count($parts);$j++){
        $out.=implode("\n",$parts[$j][2])."\nmedia.php?list=".$token.'&part='.$parts[$j][1]."&f=.ts\n";
    }
    return $out.($end?"#EXT-X-ENDLIST\n":'');
}

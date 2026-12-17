<?php
// Only paired HLS cue markers identify a skippable break.
function adBreaksTV($manifest){
    $t=0;$start=null;$ranges=array();
    foreach(explode("\n",$manifest) as $line){
        $line=trim($line);
        if(preg_match('/^#EXTINF:([0-9.]+)/',$line,$match))$t+=(float)$match[1];
        elseif(preg_match('/^#EXT-X-CUE-OUT(:|$)/',$line))$start=$t;
        elseif(preg_match('/^#EXT-X-CUE-IN(:|$)/',$line)&&$start!==null){
            if($t>$start&&$t-$start<=300)$ranges[]=array($start,$t);
            $start=null;
        }
    }
    return $ranges;
}

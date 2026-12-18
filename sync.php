<?php
if(PHP_SAPI!=='cli')exit;
define('UA_SYNC',true);
require __DIR__.'/catalog.php';
$lock=fopen('/var/lib/stalker-uakino/sync.lock','c');
if(!$lock||!flock($lock,LOCK_EX|LOCK_NB))exit(1);
$error=0;
foreach(sectionsTV() as $section){
    try{
        $out=updatesTV($section);$rows=array();
        for($page=1;$page<=4;$page++){
            $html=site('/'.$section.'/'.($page===1?'':'page/'.$page.'/'));
            $blocks=explode('<div class="movie-item short-item"',$html);
            array_shift($blocks);
            if(count($blocks)<30)throw new RuntimeException('Порожня сторінка');
            foreach($blocks as $block){
                $path=pathTV(one('~class="movie-title"\s+href="([^"]+)"~',$block));
                $id=filmID($path);$title=cleanTV(one('~class="deck-title">(.*?)</div>~s',$block));
                if(!$id||!$title)continue;
                $text=cleanTV(str_replace('<',' <',$block));
                $img=pathTV(one('~<img [^>]*?src="([^"]+)"~',$block));
                $rows[$id]=array($id,$title,$path,$img,one('~Рік виходу:\s*(\d{4})~u',$text),
                    trim(one('~Жанр:\s*(.*?)Рік виходу~u',$text)),one('~IMDB:\s*([\d.]+)~',$text));
            }
        }
        if(count($rows)<100)throw new RuntimeException('Замало даних');
        if(is_file($out))foreach(file($out) as $line){
            $r=json_decode($line,true);
            if(isset($r[6])&&!isset($rows[$r[0]]))$rows[$r[0]]=$r;
        }
        $body='';
        foreach($rows as $r)$body.=json_encode($r,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)."\n";
        if(file_put_contents($out.'.new',$body)!==strlen($body)||!rename($out.'.new',$out))throw new RuntimeException('Помилка запису');
        echo $section.' '.count($rows)."\n";
    }catch(Exception $e){$error=1;fwrite(STDERR,$section.' '.$e->getMessage()."\n");}
}
exit($error);

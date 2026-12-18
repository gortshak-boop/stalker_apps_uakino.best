<?php
if(PHP_SAPI!=='cli')exit;
define('UA_SYNC',true);
require __DIR__.'/catalog.php';
function githubTV($name){
    $url='https://raw.githubusercontent.com/gortshak-boop/stalker_apps_uakino.best/master/feed/'.$name;
    $ch=curl_init($url);
    $data='';
    curl_setopt_array($ch,array(CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>25,
        CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
        CURLOPT_USERAGENT=>'UAKino-catalog/0.5.0',CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use(&$data){
            if(strlen($data)+strlen($chunk)>8000000)return 0;
            $data.=$chunk;return strlen($chunk);
        }));
    $ok=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);
    if(!$ok||$code!==200)throw new RuntimeException('GitHub HTTP '.$code.' cURL '.curl_errno($ch));
    return trim($data);
}
function reserveTV($section,$out){
    static $time=0;
    if(!$time)$time=(int)githubTV('time.txt');
    if($time<1700000000||$time>time()+86400)throw new RuntimeException('Некоректна дата копії');
    $when=gmdate('Y-m-d H:i',$time).' UTC';
    if(is_file($out)&&filemtime($out)>=$time){
        echo "$section — збережено локальну версію, копія GitHub $when не новіша\n";
        return;
    }
    $rows=array();
    foreach(explode("\n",githubTV($section.'.jsonl')) as $line){
        $r=json_decode($line,true);
        if(!is_array($r)||count($r)!==7||count(array_filter($r,'is_string'))!==7||
           !isset($r[6])||!$r[1]||!$r[0]||filmID($r[2])!==$r[0]||strpos($r[2],'..')!==false||
           ($r[3]!==''&&!artURL($r[3])))throw new RuntimeException('Некоректний запис GitHub');
        $rows[$r[0]]=$r;
    }
    if(count($rows)<100)throw new RuntimeException('Неповна копія GitHub');
    storeTV($rows,$out,$section,'GitHub '.$when,$time);
}
function storeTV($rows,$out,$section,$source,$timestamp){
    if(is_file($out))foreach(file($out) as $line){
        $r=json_decode($line,true);
        if(isset($r[6])&&!isset($rows[$r[0]]))$rows[$r[0]]=$r;
    }
    $body='';
    foreach($rows as $r)$body.=json_encode($r,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)."\n";
    if(file_put_contents($out.'.new',$body)!==strlen($body)||!touch($out.'.new',$timestamp)||!rename($out.'.new',$out))throw new RuntimeException('Помилка запису');
    echo $section.' '.count($rows).' — '.$source."\n";
}
$publish=isset($argv[1])&&$argv[1]==='--publish';
$lock=fopen($publish?__DIR__.'/feed/.lock':'/var/lib/stalker-uakino/sync.lock','c');
if(!$lock||!flock($lock,LOCK_EX|LOCK_NB))exit(1);
$error=0;
foreach(sectionsTV() as $section){
    try{
        $out=$publish?__DIR__.'/feed/'.$section.'.jsonl':updatesTV($section);$rows=array();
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
        storeTV($rows,$out,$section,'UAKino',time());
    }catch(Exception $e){
        fwrite(STDERR,$section.' '.$e->getMessage()."\n");
        if($publish){$error=1;continue;}
        try{reserveTV($section,$out);}
        catch(Exception $ex){$error=1;fwrite(STDERR,$section.' '.$ex->getMessage()."\n");}
    }
}
if($publish&&!$error&&file_put_contents(__DIR__.'/feed/time.txt',time()."\n")===false)$error=1;
if(!$publish){require __DIR__."/batches.php";try{importCards();}catch(Exception $e){fwrite(STDERR,$e->getMessage()."\n");$error=1;}}
exit($error);

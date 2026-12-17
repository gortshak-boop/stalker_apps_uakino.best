<?php
// Only catalogue identifiers are accepted. Never fetch a client-supplied URL.
ini_set('display_errors','0');
header('Cache-Control: private, no-store');
function failTV($msg) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array('error'=>$msg));
    exit;
}
if (!function_exists('curl_init')) failTV('На порталі потрібен PHP cURL');
function tvFetch($url,$limit) {
    if (!preg_match('~^https://(?:[a-z0-9-]+\.)*ashdi\.vip/[^\s"<>\\\\]+$~iD',$url)) failTV('Джерело не підтримується');
    $stage=strpos($url,'/vod/')!==false?'Плеєр':(strpos($url,'.m3u8')!==false?'HLS':'Фрагмент');
    $bundle=false;
    $ipv4=false;
    $retry=false;
    for($attempt=0;$attempt<3;$attempt++){
        $ch=curl_init($url);
        $data='';
        $opts=array(CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>14,
            CURLOPT_FOLLOWLOCATION=>false,CURLOPT_ENCODING=>'',
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_HTTP_VERSION=>CURL_HTTP_VERSION_1_1,
            CURLOPT_USERAGENT=>'UAKino-TV/0.2.1',
            CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use(&$data,$limit){
                if(strlen($data)+strlen($chunk)>$limit)return 0;
                $data.=$chunk;
                return strlen($chunk);
            });
        if($bundle)$opts[CURLOPT_CAINFO]=__DIR__.'/cacert.pem';
        if($ipv4)$opts[CURLOPT_IPRESOLVE]=CURL_IPRESOLVE_V4;
        if($retry&&defined('CURL_SSLVERSION_TLSv1_2'))$opts[CURLOPT_SSLVERSION]=CURL_SSLVERSION_TLSv1_2;
        curl_setopt_array($ch,$opts);
        $ok=curl_exec($ch);
        $status=curl_getinfo($ch,CURLINFO_HTTP_CODE);
        $err=curl_errno($ch);
        if($ok&&$status===200)return $data;
        if(!$err)failTV($stage.' '.parse_url($url,PHP_URL_HOST).' HTTP '.$status);
        if(!$bundle&&in_array($err,array(51,60,77))&&is_readable(__DIR__.'/cacert.pem')){
            $bundle=true;
        }elseif(!$ipv4&&in_array($err,array(6,7,28,35,52,55,56,92))){
            $ipv4=true;
            $retry=($err===35);
        }else break;
    }
    $labels=array(5=>'DNS proxy',6=>'DNS',7=>'порт 443',23=>'ліміт розміру',28=>'тайм-аут',35=>'TLS',51=>'сертифікат',52=>'порожня відповідь',55=>'надсилання',56=>'обрив',60=>'сертифікат / дата',77=>'файл CA',92=>'HTTP/2');
    $label=isset($labels[$err])?$labels[$err]:'мережа';
    failTV($stage.' '.parse_url($url,PHP_URL_HOST).' cURL '.$err.' ('.$label.')');
}
function argTV($name){
    return isset($_GET[$name]) && is_string($_GET[$name]) ? $_GET[$name] : '';
}
$dir=sys_get_temp_dir().'/ua-tv-'.substr(hash('sha256',__DIR__),0,16);
if(!is_dir($dir))@mkdir($dir,0700);
if((argTV('list')!==''||argTV('relay')==='1')&&(is_link($dir)||!is_dir($dir)||!is_writable($dir)))failTV('Недоступний тимчасовий каталог PHP');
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
        ob_start();
        foreach($lines as $i=>$line){
            if(strpos($line,'https://')===0)echo 'media.php?list='.$token.'&part='.$i.'&f=.ts'."\n";
            elseif(substr($line,0,1)==='#')echo trim($line)."\n";
        }
        $manifest=ob_get_clean();
        header('Content-Length: '.strlen($manifest));
        echo $manifest;
    }
    exit;
}
$id=argTV('id');
if(!preg_match('/^[0-9]{1,10}$/D',$id)||!in_array($id,explode("\n",trim(file_get_contents(__DIR__.'/sources.txt'))),true))failTV('Виберіть іншу серію чи озвучення');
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
    if($d<$best){$best=$d;$url=$row[2];}
}
$stream=$url;
if(argTV('relay')==='1'){
    $raw=tvFetch($url,3000000);
    if(strpos($raw,'#EXTM3U')!==0||strpos($raw,'#EXTINF')===false||strpos($raw,'URI=')!==false)failTV('Спробуйте прямий режим');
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
echo json_encode(array('url'=>$stream));

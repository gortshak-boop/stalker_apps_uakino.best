<?php
// Only catalogue identifiers are accepted. Never fetch a client-supplied URL.
ini_set('display_errors','0');
header('Cache-Control: private, no-store');
function failTV($msg) {
    if(defined("UA_SYNC"))throw new RuntimeException($msg);
    global $staleTV;
    if(!empty($staleTV)){
        $staleTV['cached']=true;
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($staleTV);exit;
    }
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array('error'=>$msg));
    exit;
}
// The bundled catalogue also works without cURL.
function tvFetch($url,$limit,$site=false,$ajax=false) {
    if (!function_exists('curl_init')) failTV('На порталі потрібен PHP cURL');
    if (!$site&&!preg_match('~^https://(?:[a-z0-9-]+\.)*ashdi\.vip/[^\s"<>\\\\]+$~iD',$url)) failTV('Джерело не підтримується');
    $stage=strpos($url,'/vod/')!==false?'Плеєр':(strpos($url,'.m3u8')!==false?'HLS':'Фрагмент');
    if($site)$stage='Каталог';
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
        if($site){
            $opts[CURLOPT_USERAGENT]='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
            if($ajax)$opts[CURLOPT_HTTPHEADER]=array('X-Requested-With: XMLHttpRequest','Accept: application/json, text/javascript, */*; q=0.01');
        }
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
if((is_link($dir)||!is_dir($dir)||!is_writable($dir)))failTV('Недоступний тимчасовий каталог PHP');
function filmCache($path){
    global $dir;
    return $dir.'/film-'.substr(hash('sha256',$path),0,4);
}

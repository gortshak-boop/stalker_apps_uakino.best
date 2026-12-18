<?php
function importCards(){
    $dir='/var/lib/stalker-uakino/cards';
    if(!is_dir($dir)&&!mkdir($dir,0750,true))throw new RuntimeException('Каталог карток');
    $packs=json_decode(githubTV('cards.json'),true);
    if(!is_array($packs))throw new RuntimeException('Список пакунків');
    $limit=3;
    foreach($packs as $pack){
        $hash=$pack['hash'];
        if(!preg_match('~^[a-f0-9]{64}$~D',$hash))throw new RuntimeException('Ідентифікатор');
        if(is_file($dir.'/'.$hash.'.ok'))continue;
        $raw=githubTV($hash.'.json');
        if(hash('sha256',$raw)!==$hash)throw new RuntimeException('Контрольна сума');
        $items=json_decode($raw,true);
        if(!$items||count($items)>32)throw new RuntimeException('Розмір пакунка');
        foreach($items as $item){
            $m=$item[0];$id=$m['id'];$jpg=base64_decode($item[1],true);
            if(!preg_match('~^[0-9]{1,10}$~D',$id)||filmID(pathTV($m['url']))!==$id||
                $m['poster']!=='catalog.php?cover='.$id||!$m['title']||empty($m['voices'])||
                substr($jpg,0,2)!=="\xff\xd8"||strlen($jpg)>500000)throw new RuntimeException('Помилка картки');
            foreach($m['voices'] as $v)if(!preg_match('~^[0-9]{1,10}$~D',$v[0])||!is_string($v[1]))throw new RuntimeException('Помилка серії');
            foreach(array('jpg'=>$jpg,'json'=>json_encode($m)) as $ext=>$data){
                $file=extraPath($id,$ext);
                if(!$data||file_put_contents($file.'.new',$data)!==strlen($data)||!rename($file.'.new',$file))throw new RuntimeException('Запис картки');
            }
        }
        touch($dir.'/'.$hash.'.ok');
        echo 'Карток додано: '.count($items)."\n";
        if(!--$limit)break;
    }
}

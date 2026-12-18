"""Run as root from the version installed by Stalker."""
import os, re, sys, subprocess, tempfile, hashlib, pwd
from pathlib import Path
app=Path(__file__).resolve().parent
if app==Path('/root') or not (app/'launcher.js').is_file():
    app=Path('/var/www/miptv.in.ua/stalker_apps/uakino/0.5.0')
portal=app.parents[2]/'stalker_portal/server/api/ext_module.php'
state=Path('/var/lib/stalker-uakino')
cron=Path('/etc/cron.d/stalker-uakino')
backup=Path('/root/uakino-ext-050.bak')
digest=Path('/root/uakino-ext-050.sha256')
def verified_launcher():
    launcher=(app/'launcher.js').read_bytes()
    if hashlib.sha256(launcher).hexdigest()!='25c842c9469ac5c190fe896a78cf6920c784600c770b1d3c16f5eb52985d79af':
        raise SystemExit('Перевірте launcher.js версії 0.5.0')
    return launcher
def patched(data):
    if b'UAKINO_FRAME_5' in data:return data
    # The legacy portal generates an inline destination using PHP.
    # Scope the change to that assignment, preserving the original RHS.
    direct=list(re.finditer(rb'window\.location(?:\.href)?[ \t]*=(?!=)[ \t]*([^\r\n]*app_url[^\r\n]*?)[ \t]*;?[ \t]*\r?$',data,re.M))
    if len(direct)==1 and b'main_menu' in data:
        m=direct[0]
        before=data[:m.start()]
        if before.rfind(b'add_referrer')>max(before.rfind(b'worldRadioFrame'),before.rfind(b'main_menu')):
            rhs=m[1].strip()
            if b'?>' in rhs or re.fullmatch(rb'[\w.+ /"\x27()]+',rhs):
                launcher=verified_launcher()
                wrapper=(b'(function(destination){\n'
                    b'var params="",url=String(destination).replace(/(\\/uakino\\/\\d+\\.\\d+\\.\\d+)(?=[?#]|$)/,"$1/");\n'
                    +launcher+b'\nwindow.location=destination;\n})('+rhs+b');')
                print('UAKino: app_url, рядок',before.count(b'\n')+1)
                return before+wrapper+data[m.end():]
    # Match the menu callback itself. Custom radio branches can have
    # their own referrer statements or omit them altogether.
    menu=rb'(?m)^[ \t]*main_menu\s*\.\s*add\s*\('
    callback=menu+rb'[^;]{0,1200}?\bfunction\s*\([^()]*\)\s*\{'
    masked=re.sub(rb'<\?.*?\?>',lambda m:b' '*len(m[0]),data,flags=re.S)
    matches=list(re.finditer(callback,masked))
    candidates=[]
    for match in matches:
        tail=re.split(menu,data[match.end():],maxsplit=1)[0]
        if re.search(rb"""\$app\s*\[\s*['"]app_url['"]\s*\]""",tail) and re.search(rb'\b(?:window\.)?location\b|worldRadioFrame',tail):
            candidates.append(match.end())
    if len(candidates)!=1 or data.count(b'<?')==0:
        print('SHA256',hashlib.sha256(data).hexdigest())
        for token in (b'main_menu',b'app_url',b'add_referrer',b'worldRadioFrame',b'window.location'):
            print(token.decode(),[i for i,line in enumerate(data.splitlines(),1) if token in line])
        raise SystemExit('Не визначено єдиний обробник запуску. Надішліть цей результат. Змін не внесено.')
    i=candidates[0]
    launcher=verified_launcher()
    # Keep local JS variables isolated from the original callback.
    block=b"""
<?php if (isset($app['alias']) && $app['alias']==='uakino') { ?>
if ((function(url,params){
""" + launcher.replace(b'    return;\n}',b'    return true;\n}') + b"""
})(<?php echo json_encode($app['app_url']); ?>,'')) return;
<?php } ?>
"""
    return data[:i]+block+data[i:]
def replace(data,apply):
    s=portal.stat()
    with tempfile.NamedTemporaryFile(dir=portal.parent,delete=False) as f:
        f.write(data)
    p=Path(f.name)
    try:
        subprocess.run(['/usr/bin/php','-l',str(p)],check=True)
        if apply:
            os.chown(p,s.st_uid,s.st_gid)
            os.chmod(p,s.st_mode & 0o777)
            os.replace(p,portal)
    finally:
        if p.exists():p.unlink()
def main(cmd):
    if cmd not in ('check','apply','rollback'):raise SystemExit('check | apply | rollback')
    if portal.is_symlink() or not portal.is_file():raise SystemExit('Перевірте шлях '+str(portal))
    old=portal.read_bytes()
    if cmd=='rollback':
        if hashlib.sha256(old).hexdigest()!=digest.read_text():raise SystemExit('Файл порталу змінився. Автоматичний відкат зупинено.')
        replace(backup.read_bytes(),True)
        if cron.exists() and str(app) in cron.read_text():cron.unlink()
        return
    data=patched(old)
    if not re.fullmatch(r'/[a-zA-Z0-9_./-]+',str(app)):raise SystemExit('Unsupported path')
    subprocess.run(['/usr/bin/php','-r','exit(extension_loaded("curl")?0:1);'],check=True)
    replace(data,False)
    if cmd=='check':print('OK',portal);return
    user=pwd.getpwnam('www-data')
    state.mkdir(exist_ok=True)
    os.chown(state,user.pw_uid,user.pw_gid)
    if old!=data:
        backup.write_bytes(old)
        digest.write_text(hashlib.sha256(data).hexdigest())
        replace(data,True)
    cron.write_text('15 4,16 * * * www-data /usr/bin/php '+str(app)+'/sync.php\n')
    cron.chmod(0o644)
    print('UAKino 0.5.0 OK',portal,cron)
if __name__=='__main__':main(sys.argv[1] if len(sys.argv)==2 else '')

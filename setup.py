"""Run as root from the version installed by Stalker."""
import os, re, sys, subprocess, tempfile, hashlib, pwd
from pathlib import Path
app=Path(__file__).resolve().parent
portal=app.parents[2]/'stalker_portal/server/api/ext_module.php'
state=Path('/var/lib/stalker-uakino')
cron=Path('/etc/cron.d/stalker-uakino')
backup=Path('/root/uakino-ext-050.bak')
digest=Path('/root/uakino-ext-050.sha256')
def patched(data):
    if b'UAKINO_FRAME_5' in data:return data
    anchors=list(re.finditer(rb'params\s*=\s*stb\.add_referrer\([^;]+;',data))
    if len(anchors)!=1 or b'main_menu.add' not in data or b'window.location' not in data:
        raise SystemExit('Невідома структура ext_module.php. Змін не внесено.')
    i=anchors[0].end()
    return data[:i]+b'\n'+(app/'launcher.js').read_bytes()+data[i:]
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

/* UAKINO_FRAME_5 */
if (/\/uakino\/(?:\d+\.\d+\.\d+\/)?(?:index\.html)?(?:\?|$)/i.test(url)) {
    (function(src){
        if(document.getElementById('uaFrame'))return;
        var f=document.createElement('iframe'),style=document.createElement('style'),timer;
        f.id='uaFrame';
        f.allowTransparency=true;
        f.style.cssText='position:fixed;top:0;left:0;width:100%;height:100%;border:0;z-index:2147483647;background:transparent;visibility:visible';
        style.textContent='html,body{background:transparent!important}body>*:not(#uaFrame){visibility:hidden!important}';
        window.uakinoVideo=function(win,on){
            if(!f||f.contentWindow!==win)return;
            if(on)document.head.appendChild(style);
            else if(style.parentNode)style.parentNode.removeChild(style);
        };
        window.uakinoClose=function(win){
            if(!f||f.contentWindow!==win)return false;
            clearTimeout(timer);
            window.uakinoVideo(win,false);
            var old=f;f=null;
            old.parentNode.removeChild(old);
            window.focus();
            main_menu.show();
            return true;
        };
        f.onload=function(){if(f){clearTimeout(timer);f.contentWindow.focus();}};
        f.src=src.replace(/\/(?=\?|$)/,'/index.html');
        main_menu.hide();
        document.body.appendChild(f);
        timer=setTimeout(function(){if(f)window.uakinoClose(f.contentWindow);},30000);
    })(url+params);
    return;
}

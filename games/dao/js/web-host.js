// Use only the host's public client version/platform flags, never tokens or user data.
(function(){
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has('tgWebAppVersion')&&hash.has('tgWebAppPlatform')){
  const s=document.createElement('script');s.src='https://telegram.org/js/telegram-web-app.js?65';
  s.onload=()=>{const t=window.Telegram?.WebApp;if(!t)return;try{t.ready?.();t.expand?.()}catch{}const el=document.getElementById('fullscreen');if(!el)return;el.addEventListener('click',e=>{if(typeof t.requestFullscreen!=='function')return;try{e.stopImmediatePropagation();if(t.isFullscreen)t.exitFullscreen?.();else t.requestFullscreen()}catch{}},true)};
  document.head.append(s);
 }
})();

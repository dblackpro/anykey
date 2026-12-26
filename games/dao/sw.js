/* Network-first shell. Never cache/version game code or partial audio; leave HTTP caching to the browser. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||event.request.method!=='GET')return;
 event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ДАО-ПЕЗДЫН</title><body style="background:#080d15;color:white;font:16px system-ui;padding:24px">Для загрузки игры требуется интернет. <button onclick="location.reload()">Повторить</button></body>',{headers:{'Content-Type':'text/html; charset=utf-8'},status:503})));
});

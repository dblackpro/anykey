/* Minimal first-paint loading screen; technical diagnostics stay in the console. */
(function(global){
'use strict';
const doc=global.document;if(!doc)return;
let finished=false,failed=false;
let en=false;try{en=global.localStorage?.getItem('dao-language')==='en'}catch{}
const box=()=>doc.getElementById('boot-message'),title=()=>doc.getElementById('boot-title');
const write=message=>{if(title())title().textContent=message};
const clearBusy=()=>doc.getElementById('stage')?.setAttribute('aria-busy','false');
const loading=()=>{if(!finished&&!failed)write(en?'LOADING':'ЗАГРУЗКА')};
global.DAO_BOOT={
 progress:loading,
 asset(){},
 note(message){global.console?.warn?.('[DAO]',message)},
 ready(){finished=true;if(box())box().hidden=true;clearBusy()},
 error(message){if(finished||failed)return;failed=true;global.console?.error?.('[DAO]',message);if(box())box().setAttribute('data-error','true');write(en?'LOADING ERROR':'ОШИБКА ЗАГРУЗКИ');clearBusy()}
};
doc.getElementById('stage')?.setAttribute('aria-busy','true');loading();
global.addEventListener?.('error',e=>{if(e.message)global.DAO_BOOT.error(e.message)});
global.addEventListener?.('unhandledrejection',e=>global.DAO_BOOT.error(e.reason?.message||String(e.reason||'Loading error')));
})(window);

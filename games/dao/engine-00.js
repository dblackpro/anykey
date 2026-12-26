/* Visible first-paint diagnostics. If the file viewer suppresses JavaScript the
   static message in index.html remains instead of an unexplained empty canvas. */
(function(global){
'use strict';
const doc=global.document;if(!doc)return;
let loaded=0,finished=false,noteText='',watchdog;
const box=()=>doc.getElementById('boot-message'),title=()=>doc.getElementById('boot-title'),detail=()=>doc.getElementById('boot-detail');
function write(a,b){if(title())title().textContent=a;if(detail())detail().textContent=b}
function clearBusy(){doc.getElementById('stage')?.setAttribute('aria-busy','false')}
const boot={progress(message){if(!finished)write(message,'Подготавливаем изображения и интерфейс.')},
 asset(){if(!finished){loaded++;write('Загрузка прототипа…','Загружено изображений: '+loaded+(noteText?' · '+noteText:''));}},
 note(message){noteText=message;if(!finished&&detail())detail().textContent=message},
 ready(){finished=true;if(watchdog)global.clearTimeout?.(watchdog);if(box())box().hidden=true;clearBusy()},
 error(message){if(finished)return;if(box())box().setAttribute('data-error','true');write('Не удалось запустить прототип',String(message||'Ошибка загрузки').slice(0,200)+'. Откройте закрытую браузерную версию.');clearBusy()}
};
global.DAO_BOOT=boot;doc.getElementById('stage')?.setAttribute('aria-busy','true');
global.addEventListener?.('error',e=>{if(e.message)boot.error(e.message)});
global.addEventListener?.('unhandledrejection',e=>boot.error(e.reason?.message||String(e.reason||'Не удалось выполнить сценарий')));
if(box())watchdog=global.setTimeout?.(()=>{if(!finished&&box()?.getAttribute('data-error')!=='true')write('Запуск занимает больше времени','Если изображение не появилось, откройте закрытую браузерную версию.');},18000);
})(window);

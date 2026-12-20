(() => {
'use strict';
const b=document.getElementById('offline-button'), hint=document.getElementById('offline-status'), install=document.getElementById('add-home');
let reg=null,busy=false,saved=false,prompt=null,channel=null;
const disabled=(label)=>{b.textContent=label;b.disabled=true;};
function refreshInstall(){install.hidden=!saved||!prompt;}
function show(m){
 if(m.type==='progress'){if(!busy){b.textContent='Сохранение начато…';return;}disabled('Сохраняю · '+m.percent+'%');hint.textContent='Оставь эту вкладку открытой до конца загрузки.';return;}
 busy=false;
 if(m.type==='ready'){
  saved=true;disabled('Готово к офлайну');hint.textContent='Монтаж и MP4 работают без сети на этом устройстве.';refreshInstall();return;
 }
 saved=false;refreshInstall();b.disabled=!navigator.onLine;b.textContent='Скачать для офлайна';
 hint.textContent=m.type==='error'?(m.message||'Проверь интернет и попробуй ещё раз.'):'Один раз скачать около 32 МБ.';
}
async function worker(){
 const r=reg||await navigator.serviceWorker.ready;
 if(r.active)return r.active;
 return (await navigator.serviceWorker.ready).active;
}
async function status(){
 if(busy||!reg)return;
 try{const w=await worker();if(!w)return;const c=new MessageChannel();c.port1.onmessage=e=>{show(e.data);c.port1.close();};w.postMessage({type:'status'},[c.port2]);}catch{}
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;refreshInstall();});
window.addEventListener('appinstalled',()=>{prompt=null;refreshInstall();});
install.onclick=async()=>{if(!prompt)return;const p=prompt;prompt=null;refreshInstall();try{await p.prompt();}catch{}};
b.onclick=async()=>{
 if(busy||saved)return;
 if(!navigator.onLine){hint.textContent='Подключись к интернету для первой загрузки.';return;}
 busy=true;show({type:'progress',percent:0});
 if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
 try{
  const w=await worker();if(!w)throw Error('Не удалось открыть офлайн-модуль.');
  channel?.port1.close();channel=new MessageChannel();
  channel.port1.onmessage=e=>{show(e.data);if(e.data.type!=='progress')channel?.port1.close();};
  w.postMessage({type:'prepare'},[channel.port2]);
 }catch(e){show({type:'error',message:e.message});}
};
if(!('serviceWorker' in navigator)||!('caches' in window)){
 disabled('Офлайн недоступен');hint.textContent='Открой «Кадр» в обычной вкладке браузера.';return;
}
navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{reg=r;return status();}).catch(()=>{disabled('Офлайн недоступен');hint.textContent='Этот браузер не сохранил редактор. Попробуй обычную вкладку.';});
window.addEventListener('online',status);window.addEventListener('offline',status);
navigator.serviceWorker.addEventListener('controllerchange',status);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)status();});
})();

(function(root){
'use strict';
let opening=null;
const db=()=>{
 if(opening)return opening;
 opening=new Promise((resolve,reject)=>{
  const r=indexedDB.open('kadr-local-media',1);
  r.onupgradeneeded=()=>{const base=r.result;base.createObjectStore('meta',{keyPath:'id'});base.createObjectStore('files');};
  r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();opening=null;};resolve(r.result);};
  r.onerror=()=>reject(r.error||new Error('Галерея недоступна.'));
  r.onblocked=()=>reject(new Error('Закрой другие вкладки «Кадра» и попробуй ещё раз.'));
 }).catch(e=>{opening=null;throw e;});return opening;
};
async function tx(stores,mode,command){
 const b=await db();
 return new Promise((resolve,reject)=>{const t=b.transaction(stores,mode);let r=null;t.oncomplete=()=>resolve(r?.result);t.onabort=t.onerror=()=>reject(t.error||new Error('Не удалось записать файл.'));try{r=command(t);}catch(e){try{t.abort();}catch{}reject(e);}});
}
function kind(file){const n=file.name||'';if(file.type==='image/svg+xml'||/\.svgz?$/i.test(n))return null;if(file.type?.startsWith('image/')||/\.(png|jpg|jpeg|webp|gif|bmp|heic|heif|avif|tiff?)$/i.test(n))return 'photo';if(file.type?.startsWith('video/')||/\.(mp4|mov|m4v|webm|mkv|avi|3gp|mpeg|mpg)$/i.test(n))return 'video';return null;}
function category(file,path=''){
 const p=(path||file.webkitRelativePath||'').normalize('NFC');
 if(kind(file)==='video'&&(/(?:^|\/)(?:screen[ _-]?record(?:ing|er|s)?s?|запис[ьи] экрана|запис[и]? екрана)(?:\/|$)/i.test(p)||/^(?:screen[ _-]?record(?:ing|er)?|запис[ьи]? экрана|запис[и]? екрана|rpreplay[_-]?final)/i.test(file.name||'')))return 'record';
 if(/(?:^|\/)(?:screenshots?|screen captures?|скриншот[ыи]?|знімки екрана)(?:\/|$)/i.test(p)||/^(?:screenshot|screen[ _-]?shot|снимок экрана|скриншот|знімок екрана)/i.test(file.name||''))return 'screen';
 if(/(?:^|\/)(?:downloads?|загрузки|завантаження)(?:\/|$)/i.test(p))return 'download';
 return 'ordinary';
}
root.kadrMedia={
 kind,category,
 list:()=>tx(['meta'],'readonly',t=>t.objectStore('meta').getAll()),
 get:id=>tx(['files'],'readonly',t=>t.objectStore('files').get(id)),
 put:(m,file)=>tx(['meta','files'],'readwrite',t=>{t.objectStore('files').put(file,m.id);return t.objectStore('meta').put(m);}),
 remove:id=>tx(['meta','files'],'readwrite',t=>{t.objectStore('files').delete(id);return t.objectStore('meta').delete(id);})
};
})(typeof window==='object'?window:globalThis);

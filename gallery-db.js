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
const screenWords=/(?:screens?[ _.-]*shots?|screen[ _.-]*captures?|screencaps?|snip(?:ping tool)?|сним[окки]*[ _.-]+экрана|скрин[ _.-]*шот[ыи]?|знім[окки]*[ _.-]+екрана|скрін[ _.-]*шот[и]?|bildschirmfoto|capture[ _.-]*d[’' _.-]*écran|captura[ _.-]*de[ _.-]*pantalla|截屏|截图|スクリーンショット)/iu;
const recordWords=/(?:screen[ _.-]*rec(?:ord(?:ing|er|s)?s?)?|запис[ьи]?[ _.-]+[эе]крана|rpreplay[_-]?final|bildschirmaufnahme|enregistrement[ _.-]*de[ _.-]*l[’' _.-]*écran|录屏|画面収録)/iu;
function category(file,path=''){
 const label=((path||file.webkitRelativePath||'')+'/'+(file.name||'')).normalize('NFC');
 if(kind(file)==='video')return recordWords.test(label)||screenWords.test(label)?'record':'ordinary';
 return kind(file)==='photo'&&screenWords.test(label)?'screen':'ordinary';
}
function parseDate(y,m,d,h=0,i=0,s=0){
 y=+y;m=+m;d=+d;h=+h;i=+i;s=+s;
 if(y<1970||y>2100||m<1||m>12||d<1||d>31||h>23||i>59||s>59)return 0;
 const t=new Date(y,m-1,d,h,i,s);
 return t.getMonth()===m-1&&t.getDate()===d?t.getTime():0;
}
function nameDate(name=''){
 const x=/(?:^|\D)((?:19[7-9]|20\d)\d)[-_. ]?(\d{2})[-_. ]?(\d{2})(?:(?:[T_ .-]+)(\d{2})[:_.-]?(\d{2})[:_.-]?(\d{2}))?(?=\D|$)/.exec(name);
 return x?parseDate(...x.slice(1).map(v=>v||0)):0;
}
function photoDate(bytes){
 const v=new DataView(bytes),limit=v.byteLength;
 if(limit<16||v.getUint16(0)!==0xffd8)return 0;
 let pointer=2;
 while(pointer+4<limit&&v.getUint8(pointer)===255){
  const tag=v.getUint8(pointer+1);if(tag===0xda||tag===0xd9)break;
  const len=v.getUint16(pointer+2);if(len<2||pointer+2+len>limit)break;
  if(tag===0xe1&&len>=16&&v.getUint32(pointer+4)===0x45786966&&v.getUint16(pointer+8)===0){
   const base=pointer+10,end=pointer+2+len,endian=v.getUint16(base),le=endian===0x4949;
   if((le||endian===0x4d4d)&&v.getUint16(base+2,le)===42){
    function tags(off){
     const addr=base+off,found={};if(addr<base||addr+2>end)return found;
     const count=Math.min(v.getUint16(addr,le),512);
     for(let j=0;j<count&&addr+2+(j+1)*12<=end;j++){
      const p=addr+2+j*12,tag=v.getUint16(p,le),type=v.getUint16(p+2,le),count=v.getUint32(p+4,le),value=v.getUint32(p+8,le);
      if(tag===0x8769&&type===4&&count===1)found.exif=value;
      if((tag===0x0132||tag===0x9003||tag===0x9004)&&type===2&&count>=19&&base+value+19<=end){
       const raw=String.fromCharCode(...new Uint8Array(bytes,base+value,19));
       const m=/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(raw);
       if(m)found[tag]=parseDate(...m.slice(1));
      }
     }return found;
    }
    const first=tags(v.getUint32(base+4,le)),extra=first.exif?tags(first.exif):{};
    const result=extra[0x9003]||extra[0x9004]||first[0x0132];if(result)return result;
   }
  }
  pointer+=2+len;
 }return 0;
}
async function mediaDate(file,name=file.name||''){
 const dated=nameDate(name);let original=0;
 if(/\.jpe?g$/i.test(name)||file.type==='image/jpeg')try{original=photoDate(await file.slice(0,160*1024).arrayBuffer());}catch{}
 return original||dated||(Number.isFinite(file.lastModified)&&file.lastModified>0?file.lastModified:0);
}
function dateKey(t){
 if(!(t>0))return 'unknown';const d=new Date(t);if(!Number.isFinite(d.getTime()))return 'unknown';
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
}
root.kadrMedia={
 kind,category,nameDate,mediaDate,dateKey,
 updateMeta:m=>tx(['meta'],'readwrite',t=>{const store=t.objectStore('meta'),current=store.get(m.id);current.onsuccess=()=>{if(current.result)store.put(m);};return current;}),
 migrateMeta:(id,fields)=>tx(['meta'],'readwrite',t=>{const store=t.objectStore('meta'),current=store.get(id);current.onsuccess=()=>{if(current.result&&!current.result.dateSchema)store.put({...current.result,...fields});};return current;}),
 list:()=>tx(['meta'],'readonly',t=>t.objectStore('meta').getAll()),
 get:id=>tx(['files'],'readonly',t=>t.objectStore('files').get(id)),
 put:(m,file)=>tx(['meta','files'],'readwrite',t=>{t.objectStore('files').put(file,m.id);return t.objectStore('meta').put(m);}),
 remove:id=>tx(['meta','files'],'readwrite',t=>{t.objectStore('files').delete(id);return t.objectStore('meta').delete(id);})
};
})(typeof window==='object'?window:globalThis);

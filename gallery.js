(()=>{
'use strict';
const $=id=>document.getElementById(id), db=window.kadrMedia, grid=$('gallery-grid'), modal=$('gallery-modal'), body=$('gallery-modal-body');
let longPress=null,ignoreTap=null;
let data=[],kind='all',picked=new Set(),selecting=false,loading=0,importing=false,previewURL=null,lastFolderSync=0;
const mk=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
const sized=n=>n>=1e6?(n/1e6).toFixed(1)+' МБ':Math.max(1,Math.round(n/1000))+' КБ';
function note(t){$('gallery-note').textContent=t;$('gallery-note').hidden=!t;}
function mode(key){
 const gallery=key==='gallery';
 $('editor-screen').hidden=gallery;$('gallery-screen').hidden=!gallery;$('export').hidden=gallery;
 $('mode-edit').ariaPressed=String(!gallery);$('mode-gallery').ariaPressed=String(gallery);
 if(gallery){window.dispatchEvent(new Event('kadr:gallery-open'));refresh();if(Date.now()-lastFolderSync>20000)refreshFolders();}
}
$('mode-edit').onclick=()=>mode('editor');$('mode-gallery').onclick=()=>mode('gallery');
window.kadrOpenGalleryForEdit=()=>{selecting=true;picked.clear();mode('gallery');redraw();};
async function refresh(){
 const n=++loading;
 try{const d=await db.list();if(n!==loading)return;
  const exists=new Set(d.map(x=>x.id));picked=new Set([...picked].filter(id=>exists.has(id)));
  data=d.sort((a,b)=>b.added-a.added||b.id.localeCompare(a.id));redraw();
 }catch(e){note(error(e));}
}
const error=e=>e?.name==='QuotaExceededError'?'Недостаточно места. Удали ненужные файлы из галереи или скачай их отдельно.':(e?.message||'Не удалось открыть локальное хранилище.');
$('gallery-select').onclick=()=>{selecting=!selecting;if(!selecting)picked.clear();redraw();};
document.querySelector('.gallery-filters').onclick=e=>{const b=e.target.closest('[data-kind]');if(!b)return;kind=b.dataset.kind;redraw();};
function redraw(){
 for(const b of document.querySelectorAll('[data-kind]'))b.ariaPressed=String(b.dataset.kind===kind);
 $('gallery-select').textContent=selecting?'Отмена':'Выбрать';$('gallery-select').ariaPressed=String(selecting);
 $('gallery-pick').hidden=!selecting;$('gallery-count').textContent='Выбрано: '+picked.size;$('gallery-open-picked').disabled=!picked.size;
 grid.replaceChildren();
 const visible=data.filter(m=>kind==='all'||m.kind===kind||m.category===kind);
 $('gallery-empty').hidden=!!visible.length;
 $('gallery-empty').querySelector('p').textContent=data.length?'В этой категории пока нет файлов.':'Добавь фото и видео с устройства или сохрани сюда готовый монтаж.';
 const staged=[...picked];const frag=document.createDocumentFragment();
 for(const m of visible){
  const b=mk('button',null,'gallery-tile');b.type='button';b.dataset.mediaId=m.id;b.title=m.name;b.setAttribute('aria-label',m.name);
  if(selecting)b.setAttribute('aria-pressed',String(picked.has(m.id)));
  const pic=mk('div',m.kind==='video'?'▶':'▧','gallery-thumb');
  if(m.thumb){const i=new Image();i.loading='lazy';i.alt='';i.src=m.thumb;pic.append(i);}
  if(m.kind==='video')pic.append(mk('span',m.duration?String(Math.floor(m.duration/60)).padStart(2,'0')+':'+String(Math.floor(m.duration%60)).padStart(2,'0'):'Видео','gallery-tag'));
  if(picked.has(m.id))pic.append(mk('span',String(staged.indexOf(m.id)+1),'gallery-number'));
  b.append(pic,mk('strong',m.name));
  b.onclick=()=>{if(ignoreTap?.id===m.id&&performance.now()<ignoreTap.until){ignoreTap=null;return;}if(selecting){if(picked.has(m.id))picked.delete(m.id);else picked.add(m.id);redraw();}else openPreview(m);};frag.append(b);
 }
 grid.append(frag);
}
function clearPress(){if(!longPress)return;clearTimeout(longPress.timer);longPress=null;}
grid.addEventListener('pointerdown',e=>{
 const tile=e.target.closest('[data-media-id]');if(!tile||selecting||e.button!==0)return;clearPress();
 const id=tile.dataset.mediaId,x=e.clientX,y=e.clientY;
 const timer=setTimeout(()=>{longPress=null;ignoreTap={id,until:performance.now()+1200};selecting=true;picked.add(id);redraw();note('Выбирай файлы одним касанием в нужном порядке.');},460);
 longPress={timer,x,y,pointer:e.pointerId};
});
window.addEventListener('pointermove',e=>{if(longPress?.pointer===e.pointerId&&Math.hypot(e.clientX-longPress.x,e.clientY-longPress.y)>9)clearPress();},{passive:true});
for(const events of ['pointerup','pointercancel'])window.addEventListener(events,clearPress,{passive:true});
grid.addEventListener('contextmenu',e=>{if(e.target.closest('[data-media-id]'))e.preventDefault();});
async function insert(ids){
 try{
  const all=await Promise.all(ids.map(async id=>{const blob=await db.get(id),m=data.find(x=>x.id===id);return blob&&m?new File([blob],m.name,{type:blob.type}):null;}));const source=all.filter(Boolean);
  if(!source.length)throw Error('Файлы больше не доступны в этой галерее.');
  closePreview();selecting=false;picked.clear();mode('editor');await window.kadrAppendFromGallery(source);
 }catch(e){note(error(e));}
}
$('gallery-open-picked').onclick=()=>insert([...picked]);
function closePreview(){if(modal.open)modal.close();modal.classList.remove('gallery-full','gallery-edit-full');body.replaceChildren();if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}}
modal.addEventListener('close',()=>{if(modal.open)return;if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}body.replaceChildren();});
async function openPreview(meta){
 try{
  const file=await db.get(meta.id);if(!file)throw Error('Этот файл больше не доступен.');
  closePreview();
  previewURL=URL.createObjectURL(file);
  const p=mk(meta.kind==='video'?'video':'img',null,'gallery-preview');
  if(meta.kind==='video'){p.controls=true;p.playsInline=true;}else p.alt=meta.name;
  p.src=previewURL;
  const row=mk('div',null,'chips'), edit=mk('button','Открыть в редакторе','primary'),down=mk('a','Скачать','secondary'), remove=mk('button','Удалить','secondary danger'),close=mk('button','Закрыть','secondary');
  edit.onclick=()=>insert([meta.id]);down.href=previewURL;down.download=meta.name;close.onclick=closePreview;
  remove.onclick=()=>{modal.classList.remove('gallery-full','gallery-edit-full');const confirm=mk('button','Удалить из «Кадра»','secondary danger'),back=mk('button','Отмена','secondary');
   confirm.onclick=async()=>{try{await db.remove(meta.id);closePreview();await refresh();note('Удалено только из галереи «Кадра».');}catch(e){note(error(e));}};
   back.onclick=()=>{closePreview();openPreview(meta);};
   body.replaceChildren(mk('h2','Удалить файл из «Кадра»?'),mk('p','Исходник на устройстве не изменится.'),confirm,back);
  };
  if(meta.kind==='photo'){const ret=mk('button','Редактировать фото','secondary');ret.onclick=()=>editPhoto(meta,p);row.append(ret);}
  row.append(edit,down,remove,close);
  const header=mk('header',null,'gallery-full-header');header.append(mk('h2',meta.name),mk('p',sized(meta.size)+(meta.exported?' · Монтаж из «Кадра»':'')));
  const view=mk('div',null,'gallery-media-view');view.append(p);
  row.classList.add('gallery-actions');
  modal.classList.add('gallery-full');body.replaceChildren(header,view,row);modal.showModal();
 }catch(e){note(error(e));}
}
async function editPhoto(meta,image){
 try{
  if(!image.naturalWidth)await image.decode();
  if(!modal.open)return;
  modal.classList.remove('gallery-full');modal.classList.add('gallery-edit-full');
  const opts={brightness:1,contrast:1,saturation:1,smooth:0,eyes:0,cheek:0,waist:0,blush:0,points:{eyes:[],cheek:[],waist:[],blush:[]}};
  const renderer=window.kadrPhotoEdit.makeRenderer(image,660);const canvas=renderer.canvas;canvas.className='gallery-preview portrait-canvas';
  canvas.setAttribute('aria-label','Фото. Для локальных правок укажи точки касанием.');
  const h=mk('h2','Редактировать фото'),modeRow=mk('div',null,'chips'),controls=mk('div',null,'photo-adjust'),hint=mk('p'),status=mk('p'),actions=mk('div',null,'chips');
  const saveCopy=mk('button','Сохранить копию','primary'),back=mk('button','Отмена','secondary');
  let tool='tone',raf=0,saved=false;
  const fmtName={tone:'Цвет',smooth:'Кожа',eyes:'Глаза',blush:'Румянец',cheek:'Скулы',waist:'Талия'};
  const detail={tone:'Яркость, контраст и насыщенность для всего кадра.',smooth:'Мягкое сглаживание участков с оттенком кожи.',eyes:'Коснись центра каждого глаза.',blush:'Коснись места для румянца на каждой щеке.',cheek:'Укажи точки на левой и правой скуле.',waist:'Коснись центра талии.'};
  function draw(){
   renderer.draw(opts);
   const p=opts.points[tool],ctx=canvas.getContext('2d');
   if(p?.length){ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=2;for(const pt of p){ctx.beginPath();ctx.arc(pt.x*canvas.width,pt.y*canvas.height,5,0,Math.PI*2);ctx.stroke();}ctx.restore();}
  }
  function request(){cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);}
  function tabs(){
   modeRow.replaceChildren();
   for(const [id,name] of Object.entries(fmtName)){const b=mk('button',name,'secondary');b.setAttribute('aria-pressed',String(tool===id));b.onclick=()=>{tool=id;tabs();request();};modeRow.append(b);}
   controls.replaceChildren();hint.textContent=detail[tool];
   const make=(id,name,min,max)=>{
    const l=mk('label',name),n=mk('output',Math.round(opts[id]*100)+'%'),r=document.createElement('input');
    r.type='range';r.min=min;r.max=max;r.value=Math.round(opts[id]*100);r.setAttribute('aria-label',name);
    r.oninput=()=>{opts[id]=Number(r.value)/100;n.textContent=r.value+'%';request();};l.append(n,r);controls.append(l);
   };
   if(tool==='tone'){make('brightness','Яркость',60,150);make('contrast','Контраст',50,165);make('saturation','Насыщенность',0,180);}
   else{
    make(tool,tool==='smooth'?'Сглаживание':'Сила правки',0,100);
    if(opts.points[tool]){const clear=mk('button','Убрать точки','secondary');clear.onclick=()=>{opts.points[tool]=[];request();};controls.append(clear);}
   }
  }
  canvas.onclick=e=>{
   if(!opts.points[tool]||saved)return;
   const p=canvas.getBoundingClientRect();if(!p.width||!p.height)return;
   const arr=opts.points[tool],lim=tool==='waist'?1:2;
   if(arr.length>=lim)arr.shift();
   arr.push({x:Math.max(0,Math.min(1,(e.clientX-p.left)/p.width)),y:Math.max(0,Math.min(1,(e.clientY-p.top)/p.height))});
   if(opts[tool]===0)opts[tool]=.42;
   tabs();request();
  };
  saveCopy.onclick=async()=>{
   if(saved)return;saved=true;saveCopy.disabled=true;saveCopy.textContent='Сохраняю…';status.textContent='';
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
   try{
    const full=window.kadrPhotoEdit.makeRenderer(image,3600).draw(opts);
    const png=/\.png$/i.test(meta.name),mime=png?'image/png':'image/jpeg';
    const blob=await new Promise(ok=>full.toBlob(ok,mime,.94));
    if(!blob)throw Error('Не удалось создать копию фото.');
    const name=meta.name.replace(/\.[^.]+$/,'')+' — правка '+new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'}).replace(':','-')+(png?'.png':'.jpg');
    const created=await save(new File([blob],name,{type:mime}));
    await refresh();note('Копия сохранена. Оригинал не изменён.');await openPreview(created);
   }catch(e){saved=false;saveCopy.disabled=false;saveCopy.textContent='Сохранить копию';status.textContent=error(e);}
  };
  back.onclick=()=>{cancelAnimationFrame(raf);openPreview(meta);};
  actions.append(saveCopy,back);tabs();draw();body.replaceChildren(h,canvas,modeRow,hint,controls,actions,status);
 }catch(e){note(error(e));}
}
function thumbnail(file,kind){
 return new Promise(resolve=>{
  const url=URL.createObjectURL(file),p=document.createElement(kind==='photo'?'img':'video');let finished=false,duration=0;
  const end=thumb=>{if(finished)return;finished=true;clearTimeout(timer);p.removeAttribute('src');if(kind==='video')p.load();URL.revokeObjectURL(url);resolve({thumb,duration});};
  const timer=setTimeout(()=>end(null),1800);
  const draw=()=>{const w=p.naturalWidth||p.videoWidth,h=p.naturalHeight||p.videoHeight;if(!w||!h){end(null);return;}
   try{const ca=document.createElement('canvas');ca.width=ca.height=192;const s=Math.max(192/w,192/h);ca.getContext('2d').drawImage(p,(192-w*s)/2,(192-h*s)/2,w*s,h*s);end(ca.toDataURL('image/jpeg',.78));}catch{end(null);}
  };
  p.onerror=()=>end(null);
  if(kind==='photo')p.onload=draw;
  else{p.muted=true;p.playsInline=true;p.preload='auto';p.onloadedmetadata=()=>{duration=Number.isFinite(p.duration)?p.duration:0;};p.onloadeddata=draw;}
  p.src=url;
 });
}
async function save(file,exported=false,linked=null){
 const k=db.kind(file);if(!k)throw Error('Можно добавить фото или видео.');
 const t=await thumbnail(file,k);
 const m={id:linked?.key||crypto.randomUUID(),name:file.name||'Медиа',kind:k,category:db.category(file,linked?.path),size:file.size,added:Date.now(),exported,...t};
 await db.put(m,file);return m;
}
window.kadrGallerySave=async(file,exp)=>{try{const m=await save(file,exp);if(!$('gallery-screen').hidden)await refresh();return m;}catch(e){throw new Error(error(e));}};
async function importMedia(list){
 if(importing)return;const supported=[...list].filter(f=>f.size&&db.kind(f));if(!supported.length){note('В выбранных файлах нет поддерживаемых фото или видео.');return;}
 importing=true;$('gallery-import').disabled=true;if($('gallery-folder'))$('gallery-folder').disabled=true;
 navigator.storage?.persist?.().catch(()=>{});let count=0,issues=0;
 try{
  for(let i=0;i<supported.length;i++){
   note('Добавляю '+(i+1)+' из '+supported.length+'…');
   try{const m=await save(supported[i]);if(selecting)picked.add(m.id);count++;}catch(e){issues++;if(e.name==='QuotaExceededError'){note('Добавлено: '+count+'. '+error(e));await refresh();return;}}
  }
  await refresh();note('Добавлено: '+count+(issues?'. Не удалось: '+issues:'.'));
 }finally{importing=false;$('gallery-import').disabled=false;if($('gallery-folder'))$('gallery-folder').disabled=false;}
}
const importMenu=$('gallery-import-menu');
$('gallery-import').onclick=()=>importMenu.showModal();
$('gallery-import-cancel').onclick=()=>importMenu.close();
$('gallery-choose-files').onclick=()=>{importMenu.close();$('gallery-files').click();};
$('gallery-files').onchange=e=>{const list=[...e.target.files];e.target.value='';importMedia(list);};
const folder=$('gallery-directory'),chooseFolder=$('gallery-folder');
let dirDb=null;
function dirStorage(mode,fn){
 if(!dirDb)dirDb=new Promise((ok,no)=>{const r=indexedDB.open('kadr-folder-access',1);r.onupgradeneeded=()=>r.result.createObjectStore('folders',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);}).catch(e=>{dirDb=null;throw e;});
 return dirDb.then(db=>new Promise((ok,no)=>{const t=db.transaction('folders',mode),r=fn(t.objectStore('folders'));t.oncomplete=()=>ok(r.result);t.onabort=t.onerror=()=>no(t.error);}));
}
async function* mediaFiles(dir,prefix=''){
 for await(const [name,h] of dir.entries()){
  if(name.startsWith('.'))continue;
  const path=prefix+'/'+name;
  if(h.kind==='directory'){yield* mediaFiles(h,path);continue;}
  let file;try{file=await h.getFile();}catch{continue;}
  if(file.size&&db.kind(file))yield {file,path};
 }
}
async function scanFolders(folders,manual=false){
 if(!folders.length||importing)return;
 importing=true;$('gallery-import').disabled=true;chooseFolder.disabled=true;
 let count=0,pending=false;
 try{
  const existing=new Set((await db.list()).map(x=>x.id));
  for(const {id,handle} of folders){
   if(handle.queryPermission&&await handle.queryPermission({mode:'read'})!=='granted'){pending=true;continue;}
   for await(const {file,path} of mediaFiles(handle,handle.name)){
    const key='folder:'+id+':'+path+':'+file.size+':'+file.lastModified;
    if(existing.has(key))continue;
    note('Читаю папку «'+handle.name+'» · добавлено '+count+'…');
    const m=await save(file,false,{key,path});existing.add(key);count++;if(selecting&&manual)picked.add(m.id);
   }
  }
  await refresh();
  if(count||manual||pending)note(count?'Из папок добавлено: '+count+'.':pending?'Разрешение на папку нужно подтвердить снова через «Папка».':'Новых фото и видео в папке нет.');
 }catch(e){if(e.name!=='AbortError')note(error(e));await refresh();}
 finally{importing=false;$('gallery-import').disabled=false;chooseFolder.disabled=false;}
}
async function refreshFolders(){
 if(typeof window.showDirectoryPicker!=='function')return;
 lastFolderSync=Date.now();
 try{await scanFolders(await dirStorage('readonly',s=>s.getAll()));}catch{}
}
if(folder&&'webkitdirectory' in folder){chooseFolder.hidden=false;folder.onchange=e=>{const list=[...e.target.files];e.target.value='';importMedia(list);};}
if(typeof window.showDirectoryPicker==='function'||!chooseFolder.hidden){
 chooseFolder.hidden=false;
 chooseFolder.onclick=async()=>{
  importMenu.close();
  if(typeof window.showDirectoryPicker!=='function'){folder.click();return;}
  try{
   const handle=await window.showDirectoryPicker({id:'kadr-media-directory',mode:'read'});
   const all=await dirStorage('readonly',s=>s.getAll()).catch(()=>[]);let found=null;
   for(const rec of all){if(await rec.handle.isSameEntry(handle)){found=rec;break;}}
   const entry={handle,id:found?.id||crypto.randomUUID()};
   await dirStorage('readwrite',s=>s.put(entry)).catch(()=>{});
   lastFolderSync=Date.now();await scanFolders([entry],true);
  }catch(e){
   if(e.name==='AbortError')return;
   if(e.name==='SecurityError'||e.name==='NotAllowedError'){note('Браузер не открыл папку. Выбери доступную папку с фото или нажми «Добавить».');return;}
   note(error(e));
  }
 };
}
})();

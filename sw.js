'use strict';
const BASE=self.registration.scope,ROOT=new URL(BASE).pathname;
const VERSION='kadr-pages-offline-v2:'+ROOT,PREVIOUS='kadr-pages-offline-older:'+ROOT;
const entries=[
 ['/',60],['style.css?v=10',20],['engine.js?v=9',20],['trim.js?v=5',4],['editor.js?v=10',40],['offline.js?v=10',10],
 ['transitions.js?v=10',6],['fx/snow.mp4',800],['fx/stars.mp4',120],['fx/fireworks.mp4',180],['fx/retro.mp4',1200],['photo-edit.js?v=9',7],['gallery.js?v=10',22],['gallery-db.js?v=9',5],['manifest.webmanifest?v=6',2],['icon-192.png',8],['icon-512.png',25],['vendor/NOTICE.txt',2],
 ...['classes.js','const.js','errors.js','index.js','types.js','utils.js','worker.js'].map(x=>['vendor/ffmpeg/'+x,10]),
 ['vendor/core/ffmpeg-core.js',115],['vendor/core/wasm-00.bin',704],['vendor/core/wasm-01.bin',704],['vendor/core/wasm-02.bin',704],['vendor/core/wasm-03.bin',704],['vendor/core/wasm-04.bin',704],['vendor/core/wasm-05.bin',704],['vendor/core/wasm-06.bin',704],['vendor/core/wasm-07.bin',704],['vendor/core/wasm-08.bin',704],['vendor/core/wasm-09.bin',704],['vendor/core/wasm-10.bin',704],['vendor/core/wasm-11.bin',704],['vendor/core/wasm-12.bin',704],['vendor/core/wasm-13.bin',704],['vendor/core/wasm-14.bin',144]
];
const href=x=>new URL(x.replace(/^\//,''),BASE).href;
const SHELL=href('/'), MARKER=href('/_kadr_offline_cache_ready_v5'),PREV_MARKER=href('/_kadr_offline_cache_ready_v4'), ASSETS=new Set(entries.map(([p])=>href(p))), total=entries.reduce((n,[,k])=>n+k,0);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function ready(cache){if(!await cache.match(MARKER))return false;return (await Promise.all(entries.map(([p])=>cache.match(href(p))))).every(Boolean);}
async function validate(r,p){
 if(!r.ok||r.type==='opaque'||(r.url&&new URL(r.url).origin!==new URL(BASE).origin))throw Error('Не удалось загрузить редактор. Открой сайт онлайн и попробуй снова.');
 const mime=r.headers.get('Content-Type')||'';
 if(p==='/'){
  const txt=await r.clone().text();if(!txt.includes('data-kadr-build="offline-v5"'))throw Error('Открой опубликованный редактор и попробуй снова.');
 } else if(mime.includes('text/html'))throw Error('Не удалось скачать один из компонентов редактора.');
 else if(p.endsWith('wasm-00.bin')){
  const reader=r.clone().body.getReader();const {value}=await reader.read();reader.cancel().catch(()=>{});
  if(!value||value[0]!==31||value[1]!==139)throw Error('Не удалось загрузить модуль MP4.');
 }
}
let running=null,latest={type:'progress',percent:0};
const listeners=new Set();
function relay(x){latest=x;for(const p of listeners){try{p.postMessage(x);}catch{}}}
async function prepare(){
 const cache=await caches.open(VERSION);
 if(await ready(cache))return;
 const old=await caches.open(PREVIOUS);
 let done=0;
 await cache.delete(MARKER);
 for(const [p,w] of entries){
  const u=href(p);
  if(!await cache.match(u)){
   const reusable=p!=='/'?await old.match(u):null;
   const response=reusable||await fetch(u,{cache:'reload',credentials:'same-origin',redirect:'error'});
   await validate(response,p);
   await cache.put(u,response);
  }
  done+=w;relay({type:'progress',percent:Math.min(99,Math.floor(100*done/total))});
 }
 await cache.put(MARKER,new Response(VERSION));
 if(!await ready(cache))throw Error('Браузер не сохранил все файлы. Освободи место и попробуй ещё раз.');
}
self.addEventListener('message',event=>{
 const port=event.ports[0]; if(!port||!event.source?.url||new URL(event.source.url).origin!==new URL(BASE).origin)return;
 if(event.data?.type==='status'){event.waitUntil(caches.open(VERSION).then(ready).then(ok=>port.postMessage(ok?{type:'ready'}:running?latest:{type:'missing'})).catch(()=>port.postMessage({type:'missing'})));return;}
 if(event.data?.type!=='prepare')return;
 listeners.add(port);
 if(running){port.postMessage(latest);event.waitUntil(running);return;}
 relay({type:'progress',percent:0});
 running=prepare().then(()=>relay({type:'ready'})).catch(e=>relay({type:'error',message:e?.name==='QuotaExceededError'?'Не хватает места для офлайн-режима.':(e.message||'Не удалось сохранить офлайн-версию.')})).finally(()=>{listeners.clear();running=null;});
 event.waitUntil(running);
});
self.addEventListener('fetch',event=>{
 const q=event.request,u=new URL(q.url);
 if(q.method!=='GET'||u.origin!==new URL(BASE).origin)return;
 if(q.mode==='navigate'&&(u.pathname===ROOT||u.pathname===ROOT+'index.html')){
  event.respondWith((async()=>{
   try{
    const online=await fetch(q);
    if(online.status===401||online.status===403) await Promise.allSettled([caches.delete(VERSION),caches.delete(PREVIOUS)]);
    return online;
   }catch{
    const c=await caches.open(VERSION);
    if(await ready(c))return c.match(SHELL);
    const old=await caches.open(PREVIOUS);if(await old.match(PREV_MARKER)){const prior=await old.match(SHELL);if(prior)return prior;}
    return new Response('Кадр ещё не сохранён для офлайна. Открой редактор с интернетом и нажми «Скачать для офлайна».',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
   }
  })());return;
 }
 if(u.href===SHELL||(!ASSETS.has(u.href)&&!['/style.css','/editor.js','/offline.js','/engine.js','/gallery.js','/gallery-db.js','/transitions.js'].includes('/'+u.pathname.slice(ROOT.length))))return;
 event.respondWith((async()=>{
  let cached;
  try{const c=await caches.open(VERSION);cached=await c.match(q);if(!cached)cached=await (await caches.open(PREVIOUS)).match(q);}catch{}
  if(cached&&u.pathname.startsWith(ROOT+'fx/')&&q.headers.get('range')){
    const m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range')),body=await cached.arrayBuffer(),n=body.byteLength;
    const a=m&&m[1]?Number(m[1]):m&&m[2]?Math.max(0,n-Number(m[2])):0;
    const b=m&&m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1;
    if(!m||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a>b||a>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
    return new Response(body.slice(a,b+1),{status:206,headers:{'Content-Type':'video/mp4','Content-Range':'bytes '+a+'-'+b+'/'+n,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}});
  }
  return cached||fetch(q);
 })());
});

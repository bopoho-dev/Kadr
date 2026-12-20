(() => {
'use strict';
const $=id=>document.getElementById(id), video=$('video'), files=$('files'), settings=$('settings'), rail=$('rail'), modal=$('modal'), body=$('modal-body');
const F={none:['Оригинал','none'],warm:['Тёплый','sepia(.24) saturate(1.22)'],cool:['Холодный','sepia(.12) hue-rotate(21deg) saturate(.87)'],mono:['Ч/б','grayscale(1)'],punch:['Яркий','saturate(1.48) contrast(1.13)']};
const photo=$('photo'), musicVideo=$('music-preview'),frame=$('media-frame'),back=$('blur-preview'),fxVideo=$('fx-preview');
const FX={none:'Без эффекта',snow:'Снег',stars:'Мерцающие звёзды',fireworks:'Салют',retro:'Ретро-плёнка'};
let fxPlaying=false,fxLocal=0;
function showFX(c,local=0,run=false,align=true){
 const name=c?.effect||'none',strength=c?.effectStrength??.75;
 fxVideo.hidden=name==='none'||strength<=0||!Object.hasOwn(FX,name);
 if(fxVideo.hidden){fxVideo.pause();fxPlaying=false;return;}
 fxVideo.style.opacity=String(strength);const link='fx/'+name+'.mp4';
 if(fxVideo.getAttribute('src')!==link){fxVideo.src=link;align=true;}
 fxLocal=(local%4+4)%4;fxPlaying=run;
 if(fxVideo.readyState>0&&align&&Math.abs(fxVideo.currentTime-fxLocal)>.08)try{fxVideo.currentTime=fxLocal;}catch{}
 if(run&&fxVideo.paused)fxVideo.play().catch(()=>{});else if(!run&&!fxVideo.paused)fxVideo.pause();
}
fxVideo.addEventListener('loadedmetadata',()=>{if(!fxVideo.hidden){try{fxVideo.currentTime=fxLocal;}catch{}if(fxPlaying)fxVideo.play().catch(()=>{});}});
const formats={landscape:[1280,720],portrait:[720,1280],classic:[1200,800]};const formatNames={landscape:'16:9',portrait:'9:16',classic:'3:2'};
let lastBackdrop=0;
function frameSize(){const [w,h]=formats[state.format],stage=$('stage'),width=Math.min(stage.clientWidth,stage.clientHeight*w/h);frame.style.width=width+'px';frame.style.height=width*h/w+'px';}
function blurPreview(){if(frame.hidden)return;const src=photo.hidden?video:photo;const w=src.videoWidth||src.naturalWidth,h=src.videoHeight||src.naturalHeight;if(!(w&&h)||(!photo.hidden&&!photo.complete)||(photo.hidden&&video.readyState<2))return;
 const [fw,fh]=formats[state.format],cw=fw/8,ch=fh/8;if(back.width!==cw||back.height!==ch){back.width=cw;back.height=ch;}const ctx=back.getContext('2d'),z=Math.max(cw/w,ch/h);if(!ctx)return;try{ctx.drawImage(src,(cw-w*z)/2,(ch-h*z)/2,w*z,h*z);}catch{}
}
photo.addEventListener('load',blurPreview);video.addEventListener('seeked',blurPreview);video.addEventListener('loadeddata',blurPreview);
let drag=null;const T=window.kadrTransitions;

const mediaBase=$('media-base'),incoming=$('stitch-layer'),inVideo=$('stitch-video'),inPhoto=$('stitch-photo'),inBack=$('stitch-back'),inFX=$('stitch-fx');
let inWant=null,backPaint=0;
const clampTime=(n,a,b)=>Math.max(a,Math.min(n,b));
function hideStitch(){
 mediaBase.style.transform='';incoming.hidden=true;inVideo.pause();inFX.pause();inWant=null;
 const ag=masterAudio.ok?.aux;if(ag)ag.gain.value=0;
}
function inFrame(){
 const want=inWant;
 if(!want||inVideo.hidden||inVideo.readyState<1)return;
 if(Math.abs(inVideo.currentTime-want.time)>(want.running&&!want.reverse?.15:.036))try{inVideo.currentTime=want.time;}catch{}
 if(want.running&&!want.reverse&&inVideo.paused)inVideo.play().catch(()=>{});
}
function drawIncomingBack(){
 if(incoming.hidden)return;const s=inPhoto.hidden?inVideo:inPhoto;
 const w=s.videoWidth||s.naturalWidth,h=s.videoHeight||s.naturalHeight;if(!(w&&h)||(!inPhoto.hidden&&!inPhoto.complete)||(inPhoto.hidden&&inVideo.readyState<2))return;
 const [fw,fh]=formats[state.format],cw=fw/8,ch=fh/8;if(inBack.width!==cw||inBack.height!==ch){inBack.width=cw;inBack.height=ch;}
 const z=Math.max(cw/w,ch/h),cx=inBack.getContext('2d');if(!cx)return;
 try{cx.drawImage(s,(cw-w*z)/2,(ch-h*z)/2,w*z,h*z);}catch{}
}
inVideo.addEventListener('loadedmetadata',inFrame);inVideo.addEventListener('seeked',drawIncomingBack);inVideo.addEventListener('loadeddata',drawIncomingBack);inPhoto.addEventListener('load',drawIncomingBack);
function seekInFX(local,running){
 if(inFX.hidden)return;
 if(inFX.readyState>0&&Math.abs(inFX.currentTime-local%4)>.22)try{inFX.currentTime=local%4;}catch{}
 if(running&&inFX.paused)inFX.play().catch(()=>{});else if(!running)inFX.pause();
}
function stitchSpec(i){
 const c=state.clips[i],n=state.clips[i+1],opt=Number.isInteger(i)?transitionAt(i):null;if(!c||!n||!opt)return null;
 const d=T.duration(opt.duration,len(c),len(n));return d?{type:opt.type,duration:d}:null;
}
function playheadTime(raw){
 let end=0,shorter=0;
 for(let i=0;i<state.clips.length-1;i++){end+=len(state.clips[i]);if(raw<end-1e-6)break;shorter+=stitchSpec(i)?.duration||0;}
 return clampTime(raw-shorter,0,exportLength());
}
function renderStitch(hit,running=false,prewarm=false){
 const t=stitchSpec(hit?.i),a=hit?.c,n=state.clips[(hit?.i??-1)+1],ac=masterAudio.ok;
 if(!t||!n||!a){if(!incoming.hidden||inWant)hideStitch();if(ac)ac.gain.gain.value=a?.volume??1;return;}
 const local=hit.local-(len(a)-t.duration),on=local>=0;
 if(!on&&(!prewarm||local<-.8)){if(!incoming.hidden||inWant)hideStitch();if(ac)ac.gain.gain.value=a.volume;return;}
 const src=state.sources[n.source],photoShot=isPhoto(n);
 inPhoto.hidden=!photoShot;inVideo.hidden=photoShot;
 if(photoShot){if(inPhoto.getAttribute('src')!==src.url)inPhoto.src=src.url;inPhoto.style.filter=cssFilter(n);if(!inVideo.paused)inVideo.pause();inWant=null;}
 else{
  if(inVideo.getAttribute('src')!==src.url){inVideo.src=src.url;inVideo.load();}
  inVideo.playbackRate=n.speed;inVideo.style.filter=cssFilter(n);inVideo.muted=!ac?.aux||n.reverse;
  inWant={time:sourceTime({c:n,local:Math.max(0,local)}),running:running&&on,reverse:n.reverse};
  if(!inWant.running||inWant.reverse)inVideo.pause();
  inFrame();
 }
 if(!on){incoming.hidden=true;inFX.pause();if(ac){ac.gain.gain.value=a.volume;if(ac.aux)ac.aux.gain.value=0;}return;}
 incoming.hidden=false;
 const p=clampTime(local/t.duration,0,1);
 const vis=T.visual(t.type,p);
 incoming.style.opacity=String(vis.opacity);incoming.style.clipPath=vis.clip;incoming.style.transform=vis.move;incoming.style.filter=vis.filter;
 mediaBase.style.transform=vis.base;
 if(ac){ac.gain.gain.value=a.volume*(1-p);if(ac.aux)ac.aux.gain.value=photoShot||n.reverse?0:n.volume*p;}
 const overlay=n.effect&&n.effect!=='none'&&(n.effectStrength??.75)>0;
 inFX.hidden=!overlay;
 if(overlay){const link='fx/'+n.effect+'.mp4';if(inFX.getAttribute('src')!==link)inFX.src=link;inFX.style.opacity=String(n.effectStrength??.75);seekInFX(Math.max(0,local),running);}
 else inFX.pause();
 const now=performance.now();if(now-backPaint>50){backPaint=now;drawIncomingBack();}
}
const transitionUI={group:'calm',scope:'one',index:0,duration:.5,demo:'fade'};
const adjustment={brightness:['Яркость',60,150],contrast:['Контраст',50,165],saturation:['Насыщенность',0,180]};
const isPhoto=c=>!!(c&&state.sources[c.source]?.kind==='photo');
const cssFilter=c=>[(F[c.filter]?.[1]||'none')==='none'?'':F[c.filter][1],'brightness('+(c.brightness??1)+')','contrast('+(c.contrast??1)+')','saturate('+(c.saturation??1)+')',c.effect==='retro'?'sepia('+((c.effectStrength??.75)*.40)+')':''].join(' ').trim();
const state={sources:[], clips:[], transitions:{}, music:null, format:'landscape', p:0, active:null, mode:null, undo:[], redo:[], uid:0, playing:false, busy:false, loaded:null, token:0, pending:null};
const len=c=>(c.out-c.in)/c.speed;
const span=()=>state.clips.reduce((n,c)=>n+len(c),0);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const fmt=n=>{n=Math.floor(n*10+1e-5);const z=v=>String(v).padStart(2,'0');return z(Math.floor(n/600))+':'+z(Math.floor(n/10)%60)+'.'+n%10;};
const located=(t=state.p)=>{let start=0;for(let i=0;i<state.clips.length;i++){let c=state.clips[i],end=start+len(c);if(t<end-1e-7||i===state.clips.length-1)return {c,start,end,i,local:clamp(t-start,0,len(c))};start=end;}return null;};
const getActive=()=>state.clips.find(c=>c.id===state.active);
const begin=id=>{let n=0;for(const c of state.clips){if(c.id===id)return n;n+=len(c)}return 0};
const sourceTime=({c,local})=>clamp(c.reverse?c.out-local*c.speed:c.in+local*c.speed,c.in,Math.max(c.in,c.out-.002));
const copy=()=>({clips:state.clips.map(c=>({...c})),transitions:{...state.transitions},music:state.music?{...state.music}:null,format:state.format,p:state.p,active:state.active});
const remember=()=>{state.undo.push(copy());if(state.undo.length>50)state.undo.shift();state.redo=[];};
function recover(dir){const from=state[dir];if(!from.length)return;stop();state[dir==='undo'?'redo':'undo'].push(copy());Object.assign(state,from.pop());if(!state.music&&state.mode==='music')state.mode=null;draw();show();syncMusic(true);}
function say(message){$('notice').textContent=message;$('notice').hidden=!message;}
function masterAudio(){if(masterAudio.ok||!window.AudioContext)return;try{const ac=new AudioContext;const gain=ac.createGain();const node=ac.createMediaElementSource(video);node.connect(gain).connect(ac.destination);masterAudio.ok={ac,gain,aux:null};try{const aux=ac.createGain(),n=ac.createMediaElementSource(inVideo);aux.gain.value=0;n.connect(aux).connect(ac.destination);masterAudio.ok.aux=aux;}catch{}}catch{}}
function loudness(c){const v=c?.volume??1;if(masterAudio.ok){masterAudio.ok.gain.gain.value=v;video.volume=1;}else video.volume=Math.min(v,1);video.muted=!!c?.reverse;}
function seekMedia(t){if(video.readyState>0){try{video.currentTime=t;}catch{}}else state.pending=t;}
video.addEventListener('loadedmetadata',()=>{if(state.pending!==null){const t=state.pending;state.pending=null;seekMedia(t);}});
function show({run=false,refresh=true,at=null}={}){
 const hit=at||located();const stage=$('stage');stage.classList.toggle('ready',!!hit);$('empty').hidden=!!hit;frame.hidden=!hit;if(hit)frameSize();
 photo.hidden=!isPhoto(hit?.c);video.hidden=isPhoto(hit?.c);
 if(!hit){hideStitch();showFX(null);photo.removeAttribute('src');video.pause();if(state.loaded!==null){video.removeAttribute('src');video.load();state.loaded=null;}return;}
 const c=hit.c;showFX(c,hit.local,run,!run||!c.reverse);renderStitch(hit,run,run);
 if(isPhoto(c)){video.pause();if(photo.getAttribute('src')!==state.sources[c.source].url)photo.src=state.sources[c.source].url;photo.style.filter=cssFilter(c);blurPreview();return;}
 if(state.loaded!==c.source){state.loaded=c.source;video.src=state.sources[c.source].url;video.load();}
 video.style.filter=cssFilter(c);blurPreview();video.playbackRate=c.speed;loudness(c);
 if(refresh)seekMedia(sourceTime(hit));
 if(run&&!c.reverse){video.play().catch(()=>{});}else if(c.reverse)video.pause();
}
let raf=0,last=0,lastReverseSeek=0;
function stop(){state.token++;state.playing=false;cancelAnimationFrame(raf);video.pause();fxVideo.pause();inVideo.pause();inFX.pause();fxPlaying=false;musicVideo.pause();playIcon();}
function playIcon(){$('play').textContent=state.playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',state.playing?'Пауза':'Воспроизвести');}
function play(){
 if(state.playing){stop();return;}if(!state.clips.length)return;
 if(span()-state.p<.025)state.p=0;
 masterAudio();masterAudio.ok?.ac.resume().catch(()=>{});state.playing=true;last=performance.now();lastReverseSeek=0;
 const token=++state.token;
 state.active=located()?.c.id;draw();show({run:true});syncMusic(true,true);
 const tick=now=>{
  if(token!==state.token||!state.playing)return;
  const dt=Math.min(.15,Math.max(0,(now-last)/1000)),before=located(),next=located(Math.min(span(),state.p+dt));
  last=now;
  if(!before||!next){stop();return;}
  if(!isPhoto(before.c)&&video.readyState<2&&!before.c.reverse){raf=requestAnimationFrame(tick);return;}
  if(isPhoto(before.c)||before.c.reverse)state.p=Math.min(span(),state.p+dt);
  else if(!video.paused&&!video.seeking)state.p=clamp(before.start+(video.currentTime-before.c.in)/before.c.speed,before.start,before.end);
  else if(video.ended||video.currentTime>=before.c.out-.025)state.p=before.end;
  if(state.p>=before.end-.012)state.p=before.end;
  if(state.p>=span()-.01){state.p=span();stop();updateMark();return;}
  const cur=located();
  if(cur.c.id!==before.c.id){const shift=stitchSpec(before.i)?.duration||0;state.p=Math.min(cur.end-.001,cur.start+shift);state.active=cur.c.id;draw();show({run:true});}
  else if(cur.c.reverse&&now-lastReverseSeek>53){lastReverseSeek=now;show({run:true});}
  if(now-lastBackdrop>55){lastBackdrop=now;blurPreview();const visible=located();if(visible?.c.effect&&visible.c.effect!=='none')showFX(visible.c,visible.local,true,false);}renderStitch(located(),true,true);syncMusic(false,true);updateMark(true);raf=requestAnimationFrame(tick);
 };raf=requestAnimationFrame(tick);
}
function selectAt(t){stop();state.p=clamp(t,0,span());state.active=located()?.c.id??null;if(state.mode==='music')state.mode=null;draw();show();syncMusic(true);}
function atPointer(ev){const rect=rail.getBoundingClientRect();if(!state.clips.length)return;selectAt((ev.clientX-rect.left)/rect.width*span());}
let pointer=null;
rail.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY};});
rail.addEventListener('pointercancel',()=>{pointer=null;});
rail.addEventListener('pointerup',e=>{if(pointer&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<12)atPointer(e);pointer=null;});
rail.addEventListener('click',e=>{const b=e.target.closest('.clip');if(e.detail===0&&b)selectAt(begin(Number(b.dataset.id))+.001);});
$('seek').addEventListener('input',e=>selectAt(Number(e.target.value)));
const ro=window.ResizeObserver?new ResizeObserver(()=>{if(state.clips.length)drawRail()}):null;ro?.observe($('scroller'));
const aspectObserver=window.ResizeObserver?new ResizeObserver(()=>{frameSize();blurPreview();}):null;aspectObserver?.observe($('stage'));
function updateMark(follow=false){const dur=span();$('position').textContent=fmt(playheadTime(state.p));$('duration').textContent=fmt(exportLength());$('seek').max=dur;$('seek').value=state.p;const head=$('head');if(head){const pct=dur?clamp(state.p/dur,0,1):0;head.style.left=(pct*100)+'%';const sc=$('scroller'),x=pct*rail.clientWidth;if(follow&&(x<sc.scrollLeft+8||x>sc.scrollLeft+sc.clientWidth-25))sc.scrollLeft=Math.max(0,x-sc.clientWidth*.55);}}
const seamKey=i=>state.clips[i]?.id+':'+state.clips[i+1]?.id;
const seamKinds=i=>[isPhoto(state.clips[i])?'photo':'video',isPhoto(state.clips[i+1])?'photo':'video'];
const transitionAt=i=>state.transitions[seamKey(i)]||null;
const transitionOptions=()=>state.clips.slice(0,-1).map((c,i)=>{const t=transitionAt(i);if(!t)return null;const d=T.duration(t.duration,len(c),len(state.clips[i+1]));return d?{type:t.type,duration:d}:null;});
const exportLength=()=>transitionOptions().some(Boolean)?Math.max(0,(state.clips.reduce((n,c)=>n+Math.max(1,Math.round(len(c)*30)),0)-transitionOptions().reduce((n,t)=>n+Math.round((t?.duration||0)*30),0))/30):span();
function drawSeams(){
 const lane=$('transition-lane');lane.replaceChildren();lane.hidden=state.clips.length<2;if(lane.hidden)return;
 let pos=0;const dur=span();
 for(let i=0;i<state.clips.length-1;i++){
  pos+=len(state.clips[i]);const t=transitionAt(i),b=document.createElement('button');b.className='transition-mark'+(t?' has-effect':'');b.style.left=clamp(pos/dur*100,2,98)+'%';b.textContent=t?'◇':'+';
  b.setAttribute('aria-label','Стык '+(i+1)+' и '+(i+2)+(t?' · '+T.effectNames[t.type]:''));
  b.setAttribute('aria-pressed',String(state.mode==='transitions'&&transitionUI.index===i));
  b.onpointerdown=e=>e.stopPropagation();b.onpointerup=e=>e.stopPropagation();
  b.onclick=e=>{e.stopPropagation();stop();state.mode='transitions';transitionUI.scope='one';transitionUI.index=i;const prior=transitionAt(i);if(prior){transitionUI.duration=prior.duration;transitionUI.demo=prior.type;transitionUI.group=Object.keys(T.groups).find(k=>T.groups[k].effects.includes(prior.type))||'calm';}draw();};lane.append(b);
 }
}
function drawRail(){
 if(drag)return;
 const dur=span(),r=$('ruler'),cc=$('clips');r.replaceChildren();cc.replaceChildren();$('head')?.remove();
 const avail=Math.max(225,$('scroller').clientWidth-24);rail.style.width=(dur?Math.max(avail, dur*12, Math.min(30000,Math.max(...state.clips.map(c=>34*dur/len(c))))):avail)+'px';
 if(!state.clips.length){drawSeams();drawMusicLane(dur);const blank=document.createElement('div');blank.className='blank';cc.append(blank);updateMark();return;}
 const steps=Math.max(1,Math.min(75,Math.floor(rail.clientWidth/72)));
 for(let i=0;i<steps;i++){const s=document.createElement('span');s.style.left=(i/steps*100)+'%';s.textContent=fmt(i/steps*dur).split('.')[0];r.append(s);}
 state.clips.forEach((c,i)=>{const shell=document.createElement('div');shell.className='clip-shell'+(c.id===state.active?' is-active':'');const b=document.createElement('button');b.className='clip';b.dataset.id=c.id;b.ariaPressed=c.id===state.active?'true':'false';b.setAttribute('aria-label','Фрагмент '+(i+1)+', '+fmt(len(c)));shell.style.flexBasis='calc((100% - '+(state.clips.length-1)*3+'px) * '+(len(c)/dur)+')';
 const thumb=state.sources[c.source].thumb;if(thumb){b.classList.add('pictured');b.style.backgroundImage='url("'+thumb+'")';}else b.style.backgroundColor=['#e3ddff','#d9e9fb','#f4def1','#daf2e9'][c.source%4];const tag=document.createElement('span');tag.textContent=String(i+1)+(isPhoto(c)?' · Фото':'')+(c.reverse?' ⤺':'')+(c.speed!==1?' · '+c.speed+'×':'');b.append(tag);shell.append(b);for(const edge of ['left','right'])shell.append(makeTrim(c,shell,edge));cc.append(shell);});
 drawSeams();drawMusicLane(dur);
 const h=document.createElement('div');h.id='head';h.className='head';rail.append(h);updateMark();
}
function trimResult(c,bounds,edge,focusBack){
 if(Math.abs(bounds.in-c.in)+Math.abs(bounds.out-c.out)<.001){draw();show();return;}
 remember();c.in=bounds.in;c.out=bounds.out;state.active=c.id;
 state.p=begin(c.id)+(edge==='right'?Math.max(0,len(c)-.02):0);
 draw();show();syncMusic(true);
 if(focusBack)document.querySelector('[data-trim-id="'+c.id+'"][data-edge="'+edge+'"]')?.focus({preventScroll:true});
}
function makeTrim(c,shell,edge){
 const h=document.createElement('button');h.type='button';h.className='trim-grip trim-'+edge;h.dataset.trimId=c.id;h.dataset.edge=edge;
 h.setAttribute('aria-label',edge==='left'?'Перетянуть начало фрагмента':'Перетянуть конец фрагмента');
 h.title=edge==='left'?'Потяни начало':'Потяни конец';
 h.onclick=e=>e.stopPropagation();
 h.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();e.stopPropagation();stop();const delta=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.5:.1);
  trimResult(c,window.kadrTrim(c,state.sources[c.source],edge,delta),edge,true);
 });
 h.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0)return;e.preventDefault();e.stopPropagation();stop();pointer=null;
  state.mode=null;state.active=c.id;
  $('clips').querySelectorAll('.clip-shell').forEach(x=>x.classList.toggle('is-active',x===shell));
  shell.classList.add('trimming');h.setPointerCapture(e.pointerId);
  const line=document.createElement('span');line.className='trim-indicator';shell.append(line);
  const width=shell.getBoundingClientRect().width;line.style.left=(edge==='left'?0:width)+'px';
  drag={id:e.pointerId,c,edge,x:e.clientX,width,original:{...c},line,bounds:null,lastShow:0};
 });
 h.addEventListener('pointermove',e=>{
  const d=drag;if(!d||d.id!==e.pointerId)return;e.stopPropagation();
  const b=window.kadrTrim(d.original,state.sources[c.source],edge,(e.clientX-d.x)*len(d.original)/Math.max(1,d.width));d.bounds=b;
  d.line.style.left=((edge==='left'?0:d.width)+b.shift*d.width/len(d.original))+'px';
  const effective={...c,in:b.in,out:b.out};$('clip-info').textContent=(isPhoto(c)?'Время показа · ':'После обрезки · ')+fmt(len(effective));
  const now=performance.now();if(now-d.lastShow>75){d.lastShow=now;show({at:{c:effective,local:edge==='right'?Math.max(0,len(effective)-.02):0}});}
 });
 const finish=(e,commit)=>{const d=drag;if(!d||d.id!==e.pointerId)return;e.stopPropagation();drag=null;d.line.remove();shell.classList.remove('trimming');
  if(commit&&d.bounds)trimResult(c,d.bounds,edge,false);else{draw();show();}};
 h.addEventListener('pointerup',e=>finish(e,true));h.addEventListener('pointercancel',e=>finish(e,false));h.addEventListener('lostpointercapture',e=>finish(e,false));
 return h;
}
function draw(){
 for(const b of $('format-picker').querySelectorAll('[data-format]'))b.setAttribute('aria-pressed',String(b.dataset.format===state.format));
 frameSize();drawRail();const c=getActive(),i=state.clips.indexOf(c),hit=located();
 $('play').disabled=!state.clips.length;$('export').disabled=!state.clips.length||state.busy;
 $('undo').disabled=!state.undo.length;$('redo').disabled=!state.redo.length;$('seek').disabled=!state.clips.length;
 $('speed-label').textContent=isPhoto(c)?'Длина':'Скорость';
 $('clip-info').textContent=state.mode==='music'&&state.music?'Музыкальная дорожка':c?'Фрагмент '+(i+1)+' из '+state.clips.length+' · '+(isPhoto(c)?'Фото · ':'Видео · ')+fmt(len(c)):'Добавь фото или видео, чтобы начать монтаж';
 for(const b of $('tools').querySelectorAll('button')){
  const k=b.dataset.tool;b.disabled=k==='photoLengths'?!state.clips.some(isPhoto):(k==='transitions'&&state.clips.length<2)||!c||(isPhoto(c)&&(k==='volume'||k==='reverse'))||(k==='split'&&(!hit||hit.c.id!==c.id||Math.min(hit.local,len(c)-hit.local)<.05))||(k==='order'&&state.clips.length<2);
  b.setAttribute('aria-pressed',String(k===state.mode||(k==='reverse'&&!!c?.reverse)));
 }
 playIcon();panel();
}
function loadPhoto(file){
 return new Promise((resolve,reject)=>{
  const original=URL.createObjectURL(file),im=new Image();let settled=false;
  const fail=()=>{if(settled)return;settled=true;clearTimeout(timer);URL.revokeObjectURL(original);reject(new Error('Не удалось открыть '+file.name));};
  const timer=setTimeout(fail,12000);im.onerror=fail;
  im.onload=()=>{if(settled)return;try{
   const ratio=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),ca=document.createElement('canvas');
   ca.width=Math.max(2,Math.round(im.naturalWidth*ratio));ca.height=Math.max(2,Math.round(im.naturalHeight*ratio));
   const ctx=ca.getContext('2d');ctx.fillStyle='#14131d';ctx.fillRect(0,0,ca.width,ca.height);ctx.drawImage(im,0,0,ca.width,ca.height);
   const tn=document.createElement('canvas');tn.width=128;tn.height=72;const zoom=Math.max(128/ca.width,72/ca.height);tn.getContext('2d').drawImage(ca,(128-ca.width*zoom)/2,(72-ca.height*zoom)/2,ca.width*zoom,ca.height*zoom);
   const thumb=tn.toDataURL('image/jpeg',.72);
   ca.toBlob(blob=>{if(settled)return;if(!blob){fail();return;}settled=true;clearTimeout(timer);URL.revokeObjectURL(original);const ready=new File([blob],'photo.jpg',{type:'image/jpeg'});resolve({kind:'photo',file:ready,url:URL.createObjectURL(ready),duration:4,width:ca.width,height:ca.height,thumb});},'image/jpeg',.94);
  }catch{fail();}};im.src=original;
 });
}
function loadSource(file){
 if(file.type.startsWith('image/')||/\.(heic|heif|avif|jpg|jpeg|png|webp|bmp|gif|tiff?)$/i.test(file.name))return loadPhoto(file);
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';
  const rejectInput=()=>{clearTimeout(timeout);v.removeAttribute('src');v.load();URL.revokeObjectURL(url);reject(new Error('Не удалось открыть '+file.name));};
  const timeout=setTimeout(rejectInput,12500);v.onerror=rejectInput;
  v.onloadedmetadata=()=>{if(!(v.duration>0&&Number.isFinite(v.duration)&&v.videoWidth>0))return rejectInput();
   clearTimeout(timeout);const src={kind:'video',file,url,duration:v.duration,width:v.videoWidth,height:v.videoHeight,thumb:null};
   const thumb=()=>{try{const canvas=document.createElement('canvas');canvas.width=128;canvas.height=72;const ctx=canvas.getContext('2d');const s=Math.max(128/v.videoWidth,72/v.videoHeight);ctx.drawImage(v,(128-v.videoWidth*s)/2,(72-v.videoHeight*s)/2,v.videoWidth*s,v.videoHeight*s);src.thumb=canvas.toDataURL('image/jpeg',.72);drawRail();}catch{}v.removeAttribute('src');v.load();};
   if(v.readyState>=2)thumb();else v.onloadeddata=thumb;
   resolve(src);
  };v.src=url;
 });
}
async function add(input){
 if(state.busy)return;
 const list=[...input];if(!list.length)return;stop();say('Открываю файлы…');state.busy=true;draw();
 const res=[];for(let i=0;i<list.length;i+=4){res.push(...await Promise.allSettled(list.slice(i,i+4).map(loadSource)));if(list.length>4)say('Открываю файлы: '+res.length+' из '+list.length+'…');}const start=span();
 if(res.some(x=>x.status==='fulfilled')){
  remember();
  for(const r of res){if(r.status!=='fulfilled')continue;const src=r.value;const source=state.sources.push(src)-1;state.clips.push({id:++state.uid,source,in:0,out:src.duration,speed:1,volume:1,filter:'none',reverse:false,brightness:1,contrast:1,saturation:1});}
  state.p=start;state.active=located()?.c.id;
 }
 const bad=res.map((r,i)=>r.status==='rejected'?list[i].name:null).filter(Boolean);say(bad.length?'Браузер не открыл: '+bad.join(', ')+'. Попробуй JPG/PNG для фото или MP4 (H.264) для видео.':'');
 state.busy=false;draw();show();
}
files.addEventListener('change',()=>{const list=[...files.files];files.value='';add(list);});
window.kadrAppendFromGallery=list=>add(list);
window.addEventListener('kadr:gallery-open',stop);

function drawMusicLane(dur){
 const lane=$('music-lane');lane.replaceChildren();
 if(!state.music||!dur||state.music.start>=dur){
  const l=document.createElement('span');l.textContent=state.music?'Музыка добавлена · '+state.music.file.name:'♪ Дополнительная дорожка';lane.append(l);return;
 }
 const m=state.music,available=dur-m.start;
 const shell=document.createElement('div');shell.className='sound-shell';
 shell.style.left=m.start/dur*100+'%';shell.style.width=Math.min(m.out-m.in,available)/dur*100+'%';
 const b=document.createElement('button');b.type='button';b.className='sound-clip';
 b.textContent='♪ '+m.file.name;b.title=m.file.name;b.setAttribute('aria-pressed',String(state.mode==='music'));

 b.onpointerdown=e=>e.stopPropagation();b.onpointerup=e=>e.stopPropagation();
 b.onclick=e=>{e.stopPropagation();stop();state.mode=state.mode==='music'?null:'music';draw();};
 shell.append(b);for(const edge of ['left','right'])shell.append(musicGrip(m,shell,edge,available));lane.append(shell);
}
function musicGrip(m,shell,edge,available){
 const b=document.createElement('button');b.type='button';b.className='trim-grip sound-grip trim-'+edge;
 b.dataset.soundEdge=edge;
 b.setAttribute('aria-label',edge==='left'?'Обрезать начало музыки':'Обрезать конец музыки');
 b.title=edge==='left'?'Потяни, чтобы обрезать начало музыки':'Потяни, чтобы обрезать конец музыки';
 b.onclick=e=>e.stopPropagation();
 const apply=(r,keyboard=false)=>{
  if(Math.abs(r.shift)>.0005){remember();m.in=r.in;m.out=r.out;}
  state.mode='music';draw();syncMusic(true);
  if(keyboard)document.querySelector('[data-sound-edge="'+edge+'"]')?.focus({preventScroll:true});
 };
 b.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();e.stopPropagation();stop();apply(window.kadrMusicTrim(m,available,edge,(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.5:.1)),true);});
 b.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0)return;e.preventDefault();e.stopPropagation();stop();pointer=null;
  state.mode='music';panel();
  b.setPointerCapture(e.pointerId);shell.classList.add('trimming');
  const width=shell.getBoundingClientRect().width,line=document.createElement('span');line.className='trim-indicator';line.style.left=(edge==='left'?0:width)+'px';shell.append(line);
  drag={id:e.pointerId,x:e.clientX,width,original:{...m},length:Math.min(m.out-m.in,available),bounds:null,line};
 });
 b.addEventListener('pointermove',e=>{const d=drag;if(!d||d.id!==e.pointerId)return;e.stopPropagation();const unit=d.length/Math.max(1,d.width);const r=window.kadrMusicTrim(d.original,available,edge,(e.clientX-d.x)*unit);d.bounds=r;d.line.style.left=((edge==='left'?0:d.width)+r.shift/unit)+'px';
  const caption=$('music-time');if(caption)caption.textContent='Отрезок: '+fmt(r.in)+' – '+fmt(r.out)+' · '+fmt(r.out-r.in);
 });
 const finish=(e,commit)=>{const d=drag;if(!d||d.id!==e.pointerId)return;e.stopPropagation();drag=null;d.line.remove();shell.classList.remove('trimming');if(commit&&d.bounds)apply(d.bounds);else{draw();syncMusic(true);}};
 b.addEventListener('pointerup',e=>finish(e,true));b.addEventListener('pointercancel',e=>finish(e,false));b.addEventListener('lostpointercapture',e=>finish(e,false));
 return b;
}
function syncMusic(seek=false,play=false){
 const m=state.music;
 if(!m){musicVideo.pause();if(musicVideo.hasAttribute('src')){musicVideo.removeAttribute('src');musicVideo.load();}return;}
 if(musicVideo.getAttribute('src')!==m.url){musicVideo.src=m.url;seek=true;}
 musicVideo.volume=m.volume;
 const rel=playheadTime(state.p)-m.start, sourceTime=m.in+rel,inside=rel>=0&&sourceTime<m.out&&!!state.clips.length;
 if(musicVideo.readyState>0&&(seek||(inside&&Math.abs(musicVideo.currentTime-sourceTime)>.22)))try{musicVideo.currentTime=clamp(sourceTime,m.in,Math.max(m.in,m.out-.02));}catch{}
 if(inside&&play){if(musicVideo.paused)musicVideo.play().catch(()=>{});}
 else if(!musicVideo.paused)musicVideo.pause();
}
musicVideo.addEventListener('loadedmetadata',()=>syncMusic(true,state.playing));
$('music-add').onclick=()=>{if(!state.busy)$('music-file').click();};
$('music-file').onchange=()=>{
 const picker=$('music-file'),file=picker.files[0];picker.value='';if(!file||state.busy)return;stop();
 const url=URL.createObjectURL(file),probe=new Audio();probe.preload='metadata';let done=false;
 const end=ok=>{if(done)return;done=true;clearTimeout(timer);const duration=probe.duration;probe.removeAttribute('src');probe.load();
  if(!ok||!Number.isFinite(duration)||duration<=0){URL.revokeObjectURL(url);say('Не удалось открыть музыку. Попробуй MP3, M4A или WAV.');return;}
  remember();state.music={file,url,duration,volume:.65,start:0,in:0,out:duration};state.mode='music';say('');draw();syncMusic(true);
 };
 const timer=setTimeout(()=>end(false),12000);probe.onloadedmetadata=()=>end(true);probe.onerror=()=>end(false);probe.src=url;
};
document.querySelectorAll('[data-action=add]').forEach(b=>b.onclick=()=>{if(!state.busy){if(window.kadrOpenGalleryForEdit)window.kadrOpenGalleryForEdit();else files.click();}});
$('stage').addEventListener('dragover',e=>e.preventDefault());
$('stage').addEventListener('drop',e=>{e.preventDefault();add(e.dataTransfer.files);});
$('format-picker').onclick=e=>{const b=e.target.closest('[data-format]');if(!b||state.busy||!formats[b.dataset.format]||b.dataset.format===state.format)return;stop();remember();state.format=b.dataset.format;draw();blurPreview();};
$('play').onclick=play;$('undo').onclick=()=>recover('undo');$('redo').onclick=()=>recover('redo');
function change(fn,origin=getActive()){if(!origin)return;stop();remember();fn(origin,state.clips.indexOf(origin));state.p=clamp(state.p,0,span());draw();show();}
function split(){const h=located();if(!h||h.c.id!==state.active||h.local<.05||len(h.c)-h.local<.05)return;
 const at=sourceTime(h);
 change((c,i)=>{const l={...c,id:++state.uid},r={...c,id:++state.uid};if(c.reverse){l.in=at;r.out=at}else{l.out=at;r.in=at}state.clips.splice(i,1,l,r);state.active=r.id;});}
function move(dir){const c=getActive(),i=state.clips.indexOf(c),j=i+dir;if(!c||j<0||j>=state.clips.length)return;change(()=>{[state.clips[j],state.clips[i]]=[state.clips[i],state.clips[j]];state.p=begin(c.id);});}
$('tools').onclick=e=>{const b=e.target.closest('[data-tool]');if(!b||b.disabled)return;const key=b.dataset.tool,c=getActive();
 if(key==='effects'){stop();state.mode=state.mode==='effects'?null:'effects';draw();const p=located();if(state.mode==='effects'&&p)showFX(p.c,p.local,true);return;}
 if(key==='photoLengths'){stop();state.mode=state.mode==='photoLengths'?null:'photoLengths';draw();return;}
 if(key==='transitions'){stop();state.mode=state.mode==='transitions'?null:'transitions';transitionUI.index=clamp(located()?.i??0,0,state.clips.length-2);draw();return;}
 if(key==='split'){split();return;}
 if(key==='delete'){change((c,i)=>{state.clips.splice(i,1);const n=state.clips[Math.min(i,state.clips.length-1)];state.active=n?.id??null;state.p=n?begin(n.id):0;state.mode=null;});return;}
 if(key==='reverse'){state.mode=null;change(c=>{c.reverse=!c.reverse;state.p=begin(c.id);});if(c.reverse)say('Реверс в предпросмотре без звука. В MP4 звук тоже развернётся.');return;}
 if(state.playing)stop();state.mode=state.mode===key?null:key;draw();};
function musicPanel(){
 settings.hidden=false;settings.replaceChildren();settings.classList.add('music-settings');
 const m=state.music;
 const h=document.createElement('h3');h.textContent='Музыка · '+m.file.name;
 const p=document.createElement('p');p.textContent='Начало '+fmt(m.start)+' · громкость '+Math.round(m.volume*100)+'%';
 const time=document.createElement('p');time.id='music-time';time.textContent='Отрезок: '+fmt(m.in)+' – '+fmt(Math.min(m.out,m.in+Math.max(0,span()-m.start)))+' · потяни за края дорожки';
 const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=100;slider.value=Math.round(m.volume*100);slider.setAttribute('aria-label','Громкость музыки');
 let prior=m.volume;slider.oninput=()=>{m.volume=Number(slider.value)/100;syncMusic();p.textContent='Начало '+fmt(m.start)+' · громкость '+slider.value+'%';};
 slider.onchange=()=>{const after=m.volume;m.volume=prior;remember();m.volume=after;prior=after;$('undo').disabled=false;$('redo').disabled=true;};
 const group=document.createElement('div');group.className='chips';
 const btn=(txt,act,dis=false)=>{const b=document.createElement('button');b.type='button';b.textContent=txt;b.disabled=dis;b.onclick=()=>{stop();remember();act();draw();syncMusic(true);};group.append(b);};
 btn('С начала',()=>m.start=0,m.start===0);btn('С текущей метки',()=>m.start=playheadTime(state.p),!state.clips.length||playheadTime(state.p)>=exportLength()-.05||Math.abs(playheadTime(state.p)-m.start)<.01);
 btn('Вернуть весь трек',()=>{m.in=0;m.out=m.duration;},m.in===0&&m.out===m.duration);
 btn('Удалить музыку',()=>{state.music=null;state.mode=null;});
 settings.append(h,time,p,slider,group);
}
function effectsPanel(){
 const c=getActive();settings.hidden=false;settings.classList.remove('music-settings');
 const row=node('div',null,'chips');
 for(const [key,label] of Object.entries(FX)){
  const b=node('button',label);b.type='button';b.setAttribute('aria-pressed',String((c.effect||'none')===key));
  b.onclick=()=>{change(c=>{c.effect=key;if(c.effectStrength==null)c.effectStrength=.75;state.p=begin(c.id);});showFX(c,0,true);};row.append(b);
 }
 const rate=node('label','Сила эффекта · '+Math.round((c.effectStrength??.75)*100)+'%'),slider=document.createElement('input');
 slider.type='range';slider.min=0;slider.max=100;slider.value=Math.round((c.effectStrength??.75)*100);slider.setAttribute('aria-label','Сила эффекта');
 let before=c.effectStrength??.75;
 slider.oninput=()=>{c.effectStrength=Number(slider.value)/100;rate.firstChild.textContent='Сила эффекта · '+slider.value+'%';const p=located();if(p&&p.c.id===c.id){(isPhoto(c)?photo:video).style.filter=cssFilter(c);showFX(c,p.local,true,false);}};
 slider.onchange=()=>{const n=c.effectStrength;c.effectStrength=before;remember();c.effectStrength=n;before=n;$('undo').disabled=false;$('redo').disabled=true;};
 rate.append(slider);
 settings.replaceChildren(node('h3','Эффекты поверх фрагмента'),row,rate,node('p','Эффект не меняет длительность и звук. Он сохраняется в MP4.'));
}
function photoLengthsPanel(){
 settings.hidden=false;settings.classList.remove('music-settings');
 const pictures=state.clips.filter(isPhoto),row=node('div',null,'chips');
 const msg=node('p','Длительность для всех фото на таймлайне: '+pictures.length+'. Видео останутся без изменений.');
 for(const seconds of [2,3,4,5,6]){
  const b=node('button',seconds+' с');b.type='button';b.setAttribute('aria-pressed',String(pictures.every(c=>Math.abs(len(c)-seconds)<.001)));
  b.onclick=()=>{stop();remember();const sel=located()?.c;const offset=sel?Math.max(0,state.p-begin(sel.id)):0;
   T.setPhotoDuration(state.clips,isPhoto,seconds);
   if(sel)state.p=begin(sel.id)+Math.min(offset,Math.max(0,len(sel)-.002));
   draw();show();syncMusic(true);say('Для всех фото ('+pictures.length+') установлено '+seconds+' с.');
  };row.append(b);
 }
 settings.replaceChildren(node('h3','Длительность всех фото'),msg,row);
}
function transitionsPanel(){
 settings.hidden=false;settings.classList.remove('music-settings');settings.classList.add('transition-panel');settings.replaceChildren();
 const t=transitionUI;t.index=clamp(t.index,0,state.clips.length-2);
 const h=node('h3','Переходы'),where=node('label','Куда применить');
 const scope=document.createElement('select');scope.setAttribute('aria-label','Куда применить переход');
 const opt=(p,value,label,selected)=>{const o=document.createElement('option');o.value=value;o.textContent=label;o.selected=selected;p.append(o);};
 for(const [k,n] of Object.entries({one:'Только выбранный стык',photo:'Только фото → фото',video:'Только видео → видео',mixed:'Только фото ↔ видео',all:'Все стыки'}))opt(scope,k,n,t.scope===k);
 scope.onchange=()=>{t.scope=scope.value;draw();};where.append(scope);
 const at=node('label','Выбранный стык');const select=document.createElement('select');select.setAttribute('aria-label','Выбранный стык');
 for(let i=0;i<state.clips.length-1;i++){const k=seamKinds(i).map(x=>x==='photo'?'фото':'видео');opt(select,i,(i+1)+' → '+(i+2)+' · '+k.join(' → '),i===t.index);}
 select.onchange=()=>{t.index=Number(select.value);const prior=transitionAt(t.index);if(prior){t.duration=prior.duration;t.demo=prior.type;t.group=Object.keys(T.groups).find(k=>T.groups[k].effects.includes(prior.type))||'calm';}draw();};at.append(select);
 const choices=node('div',null,'chips'),effects=node('div',null,'chips'),actions=node('div',null,'chips');
 const button=(row,label,fn,on=false,blocked=false)=>{const b=node('button',label);b.type='button';b.onclick=fn;b.disabled=blocked;b.setAttribute('aria-pressed',String(on));row.append(b);};
 for(const [k,g] of Object.entries(T.groups))button(choices,g.name,()=>{t.group=k;t.demo=g.effects[0];draw();},t.group===k);
 const eligible=()=>state.clips.slice(0,-1).map((c,i)=>i).filter(i=>t.scope==='one'?i===t.index:T.fits(t.scope,...seamKinds(i)));
 const apply=types=>{
  const targets=eligible();if(!targets.length){say('Нет стыков этого типа.');return;}
  stop();remember();targets.forEach((i,j)=>{if(!types.length)delete state.transitions[seamKey(i)];else state.transitions[seamKey(i)]={type:types[j%types.length],duration:t.duration};});
  if(types.length)t.demo=types[0];say((types.length?'Переходы применены':'Переходы убраны')+' · стыков: '+targets.length+'.');draw();show();
 };
 for(const fx of T.groups[t.group].effects)button(effects,T.effectNames[fx],()=>apply([fx]),transitionAt(t.index)?.type===fx,!eligible().length);
 button(actions,'Применить набор',()=>apply(T.groups[t.group].effects),false,!eligible().length);
 button(actions,'Без перехода',()=>apply([]),false,!eligible().length);
 const label=node('label','Длительность · '+t.duration.toFixed(1)+' с');const slider=document.createElement('input');slider.type='range';slider.min=.1;slider.max=1.5;slider.step=.1;slider.value=t.duration;slider.setAttribute('aria-label','Длительность перехода');
 slider.oninput=()=>{t.duration=Number(slider.value);label.firstChild.textContent='Длительность · '+t.duration.toFixed(1)+' с';};
 slider.onchange=()=>{if(t.scope==='one'&&transitionAt(t.index)){const v=transitionAt(t.index);remember();state.transitions[seamKey(t.index)]={...v,duration:t.duration};}draw();};label.append(slider);
 const sample=node('div',null,'transition-sample');sample.dataset.type=t.demo;sample.setAttribute('aria-label','Эскиз эффекта');
 for(const [j,cl] of ['sample-a','sample-b'].entries()){
  const c=state.clips[t.index+j],th=c?state.sources[c.source].thumb:null;const layer=node('div',th?null:String(t.index+j+1),cl);
  if(th)layer.style.backgroundImage='url("'+th+'")';
  if(j===1)layer.style.animationDuration=t.duration+'s';sample.append(layer);
 }
 const preview=node('div',null,'chips');
 button(preview,'Смотреть на таймлайне',()=>{const i=t.index,c=state.clips[i],s=stitchSpec(i);stop();state.p=begin(c.id)+Math.max(0,len(c)-(s?.duration??0)-.35);state.active=c.id;draw();$('stage').scrollIntoView({block:'nearest'});play();},false,!stitchSpec(t.index));
 button(preview,'Повторить эскиз',()=>{const b=sample.querySelector('.sample-b');if(b)sample.replaceChild(b.cloneNode(true),b);});
 const note=node('p',transitionOptions().some(Boolean)?'Итог MP4: '+fmt(exportLength())+' · фрагменты перекрываются на переходах.':'Выбери эффект или набор. Он сразу применится к выбранным стыкам.');
 settings.append(h,at,where,choices,label,effects,actions,sample,preview,note);
}
function panel(){
 settings.classList.remove('transition-panel');
 if(state.mode==='effects'&&getActive()){effectsPanel();return;}
 if(state.mode==='photoLengths'&&state.clips.some(isPhoto)){photoLengthsPanel();return;}
 if(state.mode==='transitions'&&state.clips.length>1){transitionsPanel();return;}
 if(state.mode==='music'&&state.music){musicPanel();return;}
 settings.classList.remove('music-settings');
 const c=getActive(),key=state.mode;settings.hidden=!c||!key;settings.replaceChildren();if(settings.hidden)return;
 const h=document.createElement('h3'),choices=document.createElement('div');choices.className='chips';settings.append(h,choices);
 const make=(label,fn,pressed=false,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.setAttribute('aria-pressed',String(pressed));b.onclick=fn;choices.append(b);};
 if(key==='speed'&&isPhoto(c)){
  h.textContent='Длительность фото · '+len(c).toFixed(1)+' с';
  const r=document.createElement('input');r.type='range';r.min='.5';r.max='30';r.step='.1';r.value=String(len(c));r.setAttribute('aria-label','Длительность фото в секундах');
  r.oninput=()=>h.textContent='Длительность фото · '+Number(r.value).toFixed(1)+' с';
  r.onchange=()=>change(c=>{c.out=c.in+Number(r.value);state.p=begin(c.id);});choices.append(r);
  for(const n of [2,4,6,10])make(n+' с',()=>change(c=>{c.out=c.in+n;state.p=begin(c.id);}),Math.abs(len(c)-n)<.01);
 }
 if(key==='speed'&&!isPhoto(c)){h.textContent='Скорость фрагмента';for(const n of [.25,.5,.75,1,1.25,1.5,2,3,4])make(n+'×',()=>change(c=>{const a=begin(c.id);const off=clamp(state.p-a,0,len(c))*c.speed;c.speed=n;state.p=a+off/n;}),c.speed===n);}
 if(key==='filter'){h.textContent='Цвет фрагмента';Object.entries(F).forEach(([k,[label]])=>make(label,()=>change(c=>c.filter=k),c.filter===k));}
 if(key==='color'){
  h.textContent='Настройки цвета';const grid=document.createElement('div');grid.className='adjust-grid';choices.before(grid);
  for(const [k,[label,min,max]] of Object.entries(adjustment)){
   const l=document.createElement('label'),num=document.createElement('small'),r=document.createElement('input');
   l.textContent=label;num.textContent=Math.round((c[k]??1)*100)+'%';l.append(num);
   r.type='range';r.min=min;r.max=max;r.value=Math.round((c[k]??1)*100);r.setAttribute('aria-label',label);let before=c[k]??1;
   r.oninput=()=>{c[k]=Number(r.value)/100;num.textContent=r.value+'%';if(located()?.c.id===c.id)(isPhoto(c)?photo:video).style.filter=cssFilter(c);};
   r.onchange=()=>{const after=c[k];c[k]=before;remember();c[k]=after;before=after;$('undo').disabled=false;$('redo').disabled=true;};
   l.append(r);grid.append(l);
  }
  make('Сбросить настройки',()=>change(c=>{c.brightness=1;c.contrast=1;c.saturation=1;}));
 }
 if(key==='order'){h.textContent='Переставить фрагмент';const i=state.clips.indexOf(c);make('Раньше',()=>move(-1),false,i===0);make('Позже',()=>move(1),false,i===state.clips.length-1);}
 if(key==='volume'){h.textContent='Громкость · '+Math.round(c.volume*100)+'%';const r=document.createElement('input');r.type='range';r.min=0;r.max=200;r.value=Math.round(c.volume*100);r.setAttribute('aria-label','Громкость фрагмента');let original=c.volume;
 r.oninput=()=>{c.volume=Number(r.value)/100;loudness(c);h.textContent='Громкость · '+r.value+'%';};r.onchange=()=>{const next=c.volume;c.volume=original;remember();c.volume=next;original=next;draw();};choices.append(r);make('Без звука',()=>change(c=>c.volume=0),c.volume===0);make('100%',()=>change(c=>c.volume=1),c.volume===1);}
}
let resultURL=null,acExport=null;
function closeModal(){modal.close();body.replaceChildren();if(resultURL){URL.revokeObjectURL(resultURL);resultURL=null;}}
modal.addEventListener('cancel',e=>{e.preventDefault();if(acExport)acExport.abort();else closeModal();});
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
$('export').onclick=async()=>{
 if(!state.clips.length||state.busy)return;stop();say('');state.busy=true;draw();
 body.replaceChildren();
 const title=node('h2','Сборка MP4'),p=node('p','Подготавливаю редактор… Не закрывай эту страницу.'),bar=node('progress');bar.max=1;bar.value=0;
 const cancel=node('button','Отмена','secondary');const ac=new AbortController();acExport=ac;cancel.onclick=()=>ac.abort();body.append(title,p,bar,cancel);modal.showModal();
 const c=state.clips.map(x=>({...x,kind:state.sources[x.source].kind})), [width,height]=formats[state.format];
 try{
  if(typeof window.exportEdit!=='function')throw new Error('Модуль экспорта недоступен. Перезагрузи страницу.');
  const blob=await window.exportEdit(state.sources.map(s=>s.file),c,(x,label)=>{if(ac.signal.aborted)return;bar.value=x;p.textContent=(label||'Сборка MP4')+' · '+Math.round(x*100)+'%';},{width,height,blurEdges:true,transitions:transitionOptions(),signal:ac.signal,music:state.music?{file:state.music.file,volume:state.music.volume,start:state.music.start,in:state.music.in,out:state.music.out}:null});
  if(ac.signal.aborted||!blob?.size)throw new Error('Экспорт отменён или не создал файл.');
  const name='Кадр-'+new Date().toISOString().slice(0,10)+'.mp4';
  resultURL=URL.createObjectURL(blob);const label=node('p','MP4 · '+formatNames[state.format]+' · '+fmt(exportLength())+' · '+(blob.size/1e6).toFixed(1)+' МБ');
  const preview=node('video');preview.controls=true;preview.playsInline=true;preview.src=resultURL;
  const buttons=node('div',null,'chips'),a=node('a','Скачать MP4','primary'),close=node('button','Готово','secondary');a.href=resultURL;a.download=name;close.onclick=closeModal;buttons.append(a,close);
  if(navigator.canShare){const file=new File([blob],name,{type:'video/mp4'});if(navigator.canShare({files:[file]})){const share=node('button','Поделиться','secondary');share.onclick=()=>navigator.share({files:[file]}).catch(()=>{});buttons.append(share);}}
  if(window.kadrGallerySave){
   const save=node('button','В галерею','secondary');save.onclick=async()=>{save.disabled=true;save.textContent='Сохраняю…';try{await window.kadrGallerySave(new File([blob],name,{type:'video/mp4'}),true);save.textContent='Сохранено';}catch(e){save.textContent='Повторить';save.disabled=false;label.textContent=e.message||'Не удалось сохранить в галерею.';}};buttons.append(save);
  }
  body.replaceChildren(node('h2','Видео готово'),label,preview,buttons);
 }catch(e){
  if(ac.signal.aborted){closeModal();say('Экспорт отменён. Монтаж сохранён на этой странице.');}
  else{const done=node('button','Вернуться к монтажу','secondary');done.onclick=closeModal;body.replaceChildren(node('h2','Не удалось собрать MP4'),node('p',String(e?.message||e)),done);}
 }finally{acExport=null;state.busy=false;draw();}
};
window.addEventListener('keydown',e=>{if(e.target.matches('input,button,a')||modal.open)return;if(e.code==='Space'){e.preventDefault();play();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();recover(e.shiftKey?'redo':'undo');}});
draw();
})();

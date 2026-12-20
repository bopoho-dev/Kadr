(()=>{
const base=new URL('./vendor/',document.currentScript?.src||location.href);
const url=p=>new URL(p,base).href, clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), fixed=n=>Number(n).toFixed(6);
const looks={warm:'colorbalance=rs=.08:gs=.025:bs=-.07',cool:'colorbalance=rs=-.06:gs=.015:bs=.08',mono:'hue=s=0',punch:'eq=contrast=1.12:saturation=1.35:brightness=.01'};
const effectNames=new Set(['snow','stars','fireworks','retro']);
let busy=false;
function tempo(x){const a=[];while(x<.5){a.push('atempo=0.5');x*=2}while(x>2){a.push('atempo=2');x/=2}if(Math.abs(x-1)>.0001)a.push('atempo='+fixed(x));return a}
async function wasm(signal){
 if(typeof DecompressionStream!=='function')throw Error('Для экспорта MP4 открой «Кадр» в актуальной версии браузера.');
 const parts=await Promise.all(["wasm-00.bin","wasm-01.bin","wasm-02.bin","wasm-03.bin","wasm-04.bin","wasm-05.bin","wasm-06.bin","wasm-07.bin","wasm-08.bin","wasm-09.bin","wasm-10.bin","wasm-11.bin","wasm-12.bin","wasm-13.bin","wasm-14.bin"].map(p=>fetch(url('core/'+p),{signal}).then(r=>{if(!r.ok)throw Error('Не удалось загрузить модуль MP4.');return r.arrayBuffer()})));
 const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
 const raw=await new Response(stream).arrayBuffer(), bytes=new Uint8Array(raw,0,4);
 if(bytes[0]!==0||bytes[1]!==97||bytes[2]!==115||bytes[3]!==109||raw.byteLength!==32232419)throw Error('Не удалось прочитать модуль MP4.');
 return URL.createObjectURL(new Blob([raw],{type:'application/wasm'}));
}
window.exportEdit=async(files,clips,onProgress=()=>{},opts={})=>{
 if(busy)throw Error('Экспорт уже идёт.');
 if(!Array.isArray(files))files=[files];if(!clips?.length)throw Error('На таймлайне нет фрагментов.');
 const all=clips.map(c=>{const source=Number(c.source??0),start=Number(c.in),end=Number(c.out);if(!Number.isInteger(source)||!files[source]||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<.015)throw Error('Проверь границы фрагментов.');const speed=Number(c.speed??1),volume=Number(c.volume??1);return {source,start,end,speed:clamp(Number.isFinite(speed)?speed:1,.25,4),volume:clamp(Number.isFinite(volume)?volume:1,0,4),effect:effectNames.has(c.effect)?c.effect:null,effectStrength:clamp(Number.isFinite(Number(c.effectStrength??.75))?Number(c.effectStrength??.75):.75,0,1),photo:c.kind==='photo',reverse:!!c.reverse&&c.kind!=='photo',filter:looks[c.filter]||'',brightness:clamp(Number(c.brightness)||1,.6,1.5),contrast:clamp(Number(c.contrast)||1,.5,1.65),saturation:clamp(Number.isFinite(Number(c.saturation))?Number(c.saturation):1,0,1.8)}});
 const m=opts.music, musicIn=Math.max(0,Number(m?.in)||0),musicStart=Math.max(0,Number(m?.start)||0),musicOut=m?.out==null?Infinity:Number(m.out),musicVolume=clamp(Number.isFinite(Number(m?.volume))?Number(m.volume):.7,0,2);
 const frameCounts=all.map(c=>Math.max(1,Math.round((c.end-c.start)/c.speed*30)));
 const xNames={fade:'fade',dissolve:'dissolve',wipeleft:'wipeleft',wiperight:'wiperight',slideup:'slideup',circleopen:'circleopen',zoom:'zoomin'};
 const xf=all.slice(0,-1).map((_,i)=>{const t=opts.transitions?.[i],type=Object.hasOwn(xNames,t?.type)?xNames[t.type]:null,want=Math.round(Number(t?.duration)*30);const frames=Math.min(want,Math.floor(frameCounts[i]/2),Math.floor(frameCounts[i+1]/2),90);return type&&Number.isFinite(frames)&&frames>=1?{type,frames}:null});
 const active=xf.some(Boolean);
 const plainLength=all.reduce((s,c)=>s+(c.end-c.start)/c.speed,0);
 const editLength=active?(frameCounts.reduce((s,n)=>s+n,0)-xf.reduce((s,t)=>s+(t?.frames||0),0))/30:plainLength;
 const wanted=Math.min(editLength-musicStart,musicOut-musicIn);
 const music=m?.file?.size&&musicVolume>0&&Number.isFinite(musicIn)&&Number.isFinite(musicStart)&&wanted>.015?{name:'music-'+(String(m.file.name||'').match(/\.([a-z0-9]{1,8})$/i)?.[1]||'audio'),data:m.file}:null;
 busy=true;let ff,mark,logs=[],phase=null,lastProgress=0;const sig=opts.signal,abort=()=>ff?.terminate(),check=()=>{if(sig?.aborted)throw new DOMException('Экспорт отменён','AbortError')};
 const report=(f,t)=>{lastProgress=Math.max(lastProgress,f);onProgress(lastProgress,t);};
 try{
 check();sig?.addEventListener('abort',abort,{once:true});report(.01,'Загружаю модуль экспорта');
 const [{FFmpeg},wm]=await Promise.all([import(url('ffmpeg/index.js')),wasm(sig)]);mark=wm;check();
 const dims={width:Math.max(2,Number(opts.width)||1280),height:Math.max(2,Number(opts.height)||720)};
 const limit=clamp(Number(opts.longEdge)||1280,320,1920),ratio=Math.min(1,limit/Math.max(dims.width,dims.height));const width=Math.max(2,2*Math.round(dims.width*ratio/2)),height=Math.max(2,2*Math.round(dims.height*ratio/2));
 ff=new FFmpeg();ff.on('log',({message})=>{logs.push(message);if(logs.length>100)logs.shift()});ff.on('progress',({time,progress})=>{if(phase){const frac=Number.isFinite(time)?clamp(time/1e6/phase.length,0,1):clamp(progress||0,0,1);report(.10+.83*(phase.done+phase.length*frac)/phase.total,phase.label)}});
 await ff.load({coreURL:url('core/ffmpeg-core.js'),wasmURL:wm});check();report(.07,'Проверяю видео и звук');
 const ids=[...new Set(all.map(c=>c.source))];const records=ids.map(i=>({i,name:'source-'+i+'.'+(String(files[i].name||'').match(/\.([a-z0-9]{1,8})$/i)?.[1]||'mp4'),data:files[i]}));
 const usedFX=[...new Set(all.filter(c=>c.effect&&c.effectStrength>0).map(c=>c.effect))];
 const fxRecords=await Promise.all(usedFX.map(async effect=>{
  const res=await fetch(url('../fx/'+effect+'.mp4'),{signal:sig});
  if(!res.ok)throw Error('Не удалось загрузить эффект.');
  const data=await res.blob();const tag=new TextDecoder().decode(await data.slice(4,8).arrayBuffer());
  if(tag!=='ftyp')throw Error('Ресурс эффекта недоступен.');
  return {effect,name:'effect-'+effect+'.mp4',data};
 }));
 const fxSrc={};check();
 const src={},audio={};let mounted=false;try{await ff.createDir('/input');mounted=await ff.mount('WORKERFS',{blobs:[...records,...(music?[music]:[]),...fxRecords].map(({name,data})=>({name,data}))},'/input')}catch(e){check()}
 for(const {effect,name,data} of fxRecords){fxSrc[effect]=mounted?'/input/'+name:name;if(!mounted)await ff.writeFile(name,new Uint8Array(await data.arrayBuffer()))}
 for(const rec of records){const {i,name,data}=rec;src[i]=mounted?'/input/'+name:name;if(!mounted)await ff.writeFile(name,new Uint8Array(await data.arrayBuffer()));logs=[];await ff.exec(['-hide_banner','-i',src[i]]);const info=logs.join('\n');if(!/Stream[^\n]*Video:/i.test(info))throw Error('Не удалось прочитать видеодорожку файла.');audio[i]=/Stream[^\n]*Audio:/i.test(info)}

 let musicSrc=null,musicLen=wanted;
 if(music){
  musicSrc=mounted?'/input/'+music.name:music.name;
  if(!mounted){if(music.data.size>64*1024*1024)throw Error('Аудиофайл слишком большой для этого устройства. Выбери более короткий файл.');await ff.writeFile(music.name,new Uint8Array(await music.data.arrayBuffer()))}
  logs=[];await ff.exec(['-hide_banner','-i',musicSrc]);const info=logs.join('\n');if(!/Stream[^\n]*Audio:/i.test(info))throw Error('Не удалось прочитать музыку. Попробуй MP3, M4A или WAV.');
  const md=info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);if(md){musicLen=Math.min(musicLen,3600*Number(md[1])+60*Number(md[2])+Number(md[3])-musicIn);if(musicLen<=.015)musicSrc=null}
 }
 const audioAny=Object.values(audio).some(Boolean),segments=[];
 for(const [clipIndex,c] of all.entries()){
  const int=c.end-c.start,count=c.reverse?Math.ceil(int/2.2):1;
  for(let i=count-1;i>=0;i--){const frames=Math.round(frameCounts[clipIndex]*(i+1)/count)-Math.round(frameCounts[clipIndex]*i/count);segments.push({...c,clipIndex,frames,fxFrame:(active?frameCounts[clipIndex]-Math.round(frameCounts[clipIndex]*(i+1)/count):Math.round((count-i-1)*int/count/c.speed*30))%120,start:c.start+int*i/count,end:c.start+int*(i+1)/count})}
 }
 const total=active?frameCounts.reduce((s,n)=>s+n,0)/30:plainLength;let done=0;const names=[],byClip=all.map(()=>[]);
 for(let idx=0;idx<segments.length;idx++){
 check();const c=segments[idx],duration=c.end-c.start,len=active?c.frames/30:duration/c.speed,step='Фрагмент '+(idx+1)+' из '+segments.length,part='part'+String(idx).padStart(5,'0')+'.mp4';phase={done,length:len,total,label:step};report(.10+.83*done/total,step);
 const a0=!c.photo&&audio[c.source],args=c.photo?['-hide_banner','-loop','1','-framerate','30','-t',fixed(duration),'-i',src[c.source]]:['-hide_banner','-ss',fixed(c.start),'-t',fixed(duration),'-i',src[c.source]];
 if(audioAny&&!a0)args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');
 const clipFX=c.effectStrength>0?fxSrc[c.effect]:null,fxIndex=audioAny&&!a0?2:1;
 if(clipFX)args.push('-stream_loop','-1','-ss',fixed(c.fxFrame/30),'-i',clipFX);
 const fit='scale='+width+':'+height+':force_original_aspect_ratio=decrease:force_divisible_by=2';
 const vf=opts.blurEdges?[]:['setpts=PTS-STARTPTS',fit,'pad='+width+':'+height+':(ow-iw)/2:(oh-ih)/2','setsar=1'];
 if(c.filter)vf.push(c.filter);if(clipFX&&c.effect==='retro')vf.push('colorbalance=rs='+fixed(.08*c.effectStrength)+':gs='+fixed(.025*c.effectStrength)+':bs='+fixed(-.08*c.effectStrength));if(c.brightness!==1||c.contrast!==1||c.saturation!==1)vf.push('eq=brightness='+fixed((c.brightness-1)*.38)+':contrast='+fixed(c.contrast)+':saturation='+fixed(c.saturation));if(c.reverse)vf.push('fps=30','reverse');vf.push('setpts=PTS/'+fixed(c.speed),'fps=30','tpad=stop_mode=clone:stop_duration=0.2');
 let graph='';
 if(opts.blurEdges){
  const bw=Math.max(24,2*Math.round(width/8)),bh=Math.max(24,2*Math.round(height/8));
  graph='[0:v]setpts=PTS-STARTPTS,split=2[rawfg][rawbg];[rawfg]'+fit+',setsar=1[fg];[rawbg]scale='+bw+':'+bh+':force_original_aspect_ratio=increase:force_divisible_by=2,crop='+bw+':'+bh+',boxblur=8:2:4:1,scale='+width+':'+height+',setsar=1[bg];[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1,'+vf.join(',');
 }else if(clipFX)graph='[0:v]'+vf.join(',');
 if(clipFX){
  graph+=',format=gbrp[clean];['+fxIndex+':v]setpts=PTS-STARTPTS,fps=30,scale='+width+':'+height+':force_original_aspect_ratio=increase:force_divisible_by=2,crop='+width+':'+height+',setsar=1,format=gbrp[fx];[clean][fx]blend=all_mode=screen:all_opacity='+fixed(c.effectStrength)+':shortest=1,format=yuv420p';
 }
 if(graph)args.push('-filter_complex_threads','1','-filter_complex',graph+'[framed]','-map','[framed]');
 else args.push('-map','0:v:0','-vf',vf.join(','));
 args.push('-c:v','libx264','-preset','ultrafast','-crf','21','-pix_fmt','yuv420p','-threads','1');
 if(audioAny){args.push('-map',a0?'0:a:0':'1:a:0','-af',a0?['asetpts=PTS-STARTPTS',...(c.reverse?['areverse']:[]),...tempo(c.speed),'volume='+fixed(c.volume),'apad'].join(','):'anull','-c:a','aac','-b:a','128k','-ar','48000','-ac','2')}else args.push('-an');
 logs=[];const res=await ff.exec([...args,'-t',fixed(len),part]);if(res!==0){console.warn('Local encoder',logs.slice(-10));throw Error('Не удалось обработать фрагмент '+(idx+1)+'. Попробуй видео меньшего размера.')};names.push(part);byClip[c.clipIndex].push({name:part,frames:c.frames});done+=len;
 }
 phase=null;check();
 const list=async(name,parts)=>ff.writeFile(name,new TextEncoder().encode(parts.map(p=>typeof p==='string'?"file '"+p+"'":"file '"+p.name+"'\nduration "+fixed(p.frames/30)).join('\n')+'\n'));
 let joined=names;
 if(active){
  report(.935,'Обрабатываю переходы');joined=[];
  for(let first=0;first<all.length;){
   check();let last=first;while(xf[last])last++;
   if(first===last){joined.push(...byClip[first]);first++;continue}
   const input=[],nodes=[];
   for(let k=first;k<=last;k++){
    const j=k-first,parts=byClip[k],n=frameCounts[k];
    if(parts.length===1)input.push('-i',parts[0].name);else{const f='clip'+k+'.txt';await list(f,parts);input.push('-f','concat','-safe','0','-i',f)}
    nodes.push('['+j+':v:0]fps=30,format=yuv444p,settb=1/30,setpts=N,tpad=stop_mode=clone:stop_duration=0.2,trim=end_frame='+n+'[v'+j+']');
    if(audioAny)nodes.push('['+j+':a:0]aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,apad,atrim=end_sample='+(n*1600)+',asetpts=N/SR/TB[a'+j+']');
   }
   let v='v0',a='a0',count=frameCounts[first];
   for(let k=first+1;k<=last;k++){
    const j=k-first,t=xf[k-1];
    nodes.push('['+v+'][v'+j+']xfade=transition='+t.type+':duration='+fixed(t.frames/30)+':offset='+fixed((count-t.frames)/30)+'[x'+j+']');v='x'+j;
    if(audioAny){nodes.push('['+a+'][a'+j+']acrossfade=ns='+(t.frames*1600)+':c1=tri:c2=tri[y'+j+']');a='y'+j}
    count+=frameCounts[k]-t.frames;
   }
   nodes.push('['+v+']format=yuv420p[transitioned]');
   const name='transition'+first+'.mp4';logs=[];
   const code=await ff.exec(['-hide_banner',...input,'-filter_complex_threads','1','-filter_complex',nodes.join(';'),'-map','[transitioned]','-c:v','libx264','-preset','ultrafast','-crf','21','-pix_fmt','yuv420p','-threads','1',...(audioAny?['-map','['+a+']','-c:a','aac','-b:a','128k','-ar','48000','-ac','2']:['-an']),'-t',fixed(count/30),name]);
   if(code!==0){console.warn('Local transitions',logs.slice(-12));throw Error('Не удалось собрать переходы. Попробуй экспортировать меньше фрагментов за раз.')}
   check();joined.push({name,frames:count});
   for(let k=first;k<=last;k++)for(const p of byClip[k])await ff.deleteFile(p.name);
   first=last+1;
  }
 }
 report(.95,'Собираю MP4');await list('parts.txt',joined);const join=['-hide_banner','-f','concat','-safe','0','-i','parts.txt'];let rc;
 if(musicSrc){
  report(.96,'Добавляю музыку');
  const T=fixed(editLength),delay=Math.round(musicStart*1000),fmt='asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo';
  const track='[1:a:0]'+fmt+',volume='+fixed(musicVolume)+',adelay='+delay+':all=1,apad,atrim=duration='+T+'[music]';
  const original='[0:a:0]'+fmt+',apad,atrim=duration='+T+'[original]';
  const mix=audioAny?original+';[original][music]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0':'[music]anull';
  rc=await ff.exec([...join,'-ss',fixed(musicIn),'-t',fixed(musicLen),'-i',musicSrc,'-filter_complex',track+';'+mix+',alimiter=limit=0.95:level=0:latency=1,atrim=duration='+T+'[mixed]','-map','0:v:0','-map','[mixed]','-c:v','copy','-c:a','aac','-b:a','160k','-t',T,'-movflags','+faststart','finished.mp4']);
 }else rc=await ff.exec([...join,'-c','copy',...(active?['-t',fixed(editLength)]:[]),'-movflags','+faststart','finished.mp4']);if(rc!==0)throw Error('Не удалось собрать MP4.');const bytes=await ff.readFile('finished.mp4');check();if(!bytes?.byteLength)throw Error('Получился пустой файл.');report(1,'Видео готово');return new Blob([bytes],{type:'video/mp4'});
 }catch(e){check();throw e instanceof Error?e:new Error(String(e))}finally{sig?.removeEventListener('abort',abort);ff?.terminate();if(mark)URL.revokeObjectURL(mark);busy=false}
};
})();

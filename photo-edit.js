(function(root){
'use strict';
const bound=(n,a,b)=>Math.min(b,Math.max(a,n));
const unit=n=>bound(n,0,1);
function grade(data, soft, opts={}){
 const bright=opts.brightness??1, contrast=opts.contrast??1, sat=opts.saturation??1, skin=unit(opts.smooth??0);
 const len=data.length;
 for(let i=0;i<len;i+=4){
  const a=data[i+3];if(!a)continue;
  let r=data[i],g=data[i+1],b=data[i+2];
  if(skin>0&&soft){
   const y=.299*r+.587*g+.114*b, cb=128-.168736*r-.331264*g+.5*b, cr=128+.5*r-.418688*g-.081312*b;
   const hue=unit((cb-67)/14)*unit((137-cb)/13)*unit((cr-125)/10)*unit((185-cr)/15);
   const tone=unit((y-14)/48)*unit((251-y)/35);
   const delta=(Math.abs(r-soft[i])+Math.abs(g-soft[i+1])+Math.abs(b-soft[i+2]))/3;
   const keepEdge=1-unit((delta-12)/38),f=skin*.90*hue*tone*keepEdge;
   r+=(soft[i]-r)*f;g+=(soft[i+1]-g)*f;b+=(soft[i+2]-b)*f;
  }
  const l=.2126*r+.7152*g+.0722*b;
  data[i]=((l+(r-l)*sat)*bright-128)*contrast+128;
  data[i+1]=((l+(g-l)*sat)*bright-128)*contrast+128;
  data[i+2]=((l+(b-l)*sat)*bright-128)*contrast+128;
 }
 return data;
}

function portrait(data,w,h,opts={}){
 const min=Math.min(w,h), kinds=['eyes','cheek','waist','blush'], regions=[];
 for(const k of kinds){
  const points=opts.points?.[k]||[],strength=unit(opts[k]||0);
  if(!points.length||strength<=0)continue;
  const cx=points.length===2?(points[0].x+points[1].x)/2:.5;
  for(const p of points){
   if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
   const px=unit(p.x)*w,py=unit(p.y)*h;
   const rx=min*({eyes:.066,cheek:.091,waist:.24,blush:.067}[k]);
   const ry=rx*({eyes:.87,cheek:1.27,waist:.63,blush:.75}[k]);
   regions.push({k,px,py,rx,ry,strength,side:p.x<cx?-1:1});
  }
 }
 const warp=regions.filter(r=>r.k!=='blush');
 if(warp.length){
  const raw=new Uint8ClampedArray(data);
  const l=Math.max(0,Math.floor(Math.min(...warp.map(r=>r.px-r.rx))));
  const u=Math.max(0,Math.floor(Math.min(...warp.map(r=>r.py-r.ry))));
  const rr=Math.min(w-1,Math.ceil(Math.max(...warp.map(r=>r.px+r.rx))));
  const bb=Math.min(h-1,Math.ceil(Math.max(...warp.map(r=>r.py+r.ry))));
  for(let y=u;y<=bb;y++)for(let x=l;x<=rr;x++){
   let dx=0,dy=0;
   for(const r of warp){
    const px=x-r.px,py=y-r.py;
    if(Math.abs(px)>r.rx||Math.abs(py)>r.ry)continue;
    const q=(px/r.rx)**2+(py/r.ry)**2;
    if(q>=1)continue;
    const wt=(1-q)**2*r.strength;
    if(r.k==='eyes'){dx-=px*.66*wt;dy-=py*.66*wt;}
    else if(r.k==='waist')dx+=px*.57*wt;
    else dx+=r.side*r.rx*.34*wt;
   }
   if(Math.abs(dx)+Math.abs(dy)<.04)continue;
   const xx=bound(x+dx,0,w-1),yy=bound(y+dy,0,h-1),ix=Math.floor(xx),iy=Math.floor(yy);
   const fx=xx-ix,fy=yy-iy,ix1=Math.min(w-1,ix+1),iy1=Math.min(h-1,iy+1);
   const a=(iy*w+ix)*4,b=(iy*w+ix1)*4,c=(iy1*w+ix)*4,d=(iy1*w+ix1)*4,m=(y*w+x)*4;
   for(let k=0;k<4;k++)data[m+k]=(raw[a+k]*(1-fx)+raw[b+k]*fx)*(1-fy)+(raw[c+k]*(1-fx)+raw[d+k]*fx)*fy;
  }
 }
 for(const r of regions.filter(t=>t.k==='blush')){
  for(let y=Math.max(0,Math.ceil(r.py-r.ry));y<Math.min(h,r.py+r.ry);y++)for(let x=Math.max(0,Math.ceil(r.px-r.rx));x<Math.min(w,r.px+r.rx);x++){
   const q=((x-r.px)/r.rx)**2+((y-r.py)/r.ry)**2;if(q>=1)continue;
   const i=(y*w+x)*4,f=(1-q)**2*.45*r.strength;
   data[i]+=(238-data[i])*f;data[i+1]+=(102-data[i+1])*f;data[i+2]+=(133-data[i+2])*f;
  }
 }
 return data;
}

function makeRenderer(image,maxEdge){
 const scale=Math.min(1,maxEdge/Math.max(image.naturalWidth,image.naturalHeight));
 const w=Math.max(1,Math.round(image.naturalWidth*scale)),h=Math.max(1,Math.round(image.naturalHeight*scale));
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Браузер не открыл редактор фото.');
 ctx.drawImage(image,0,0,w,h);const original=ctx.getImageData(0,0,w,h);
 let soft=null;
 return {canvas:c,draw(opts){
  if(opts.smooth>0&&!soft){
   const shrink=Math.max(3,Math.round(Math.max(w,h)/230));
   const small=document.createElement('canvas'),bw=Math.max(1,Math.ceil(w/shrink)),bh=Math.max(1,Math.ceil(h/shrink));
   small.width=bw;small.height=bh;
   const sc=small.getContext('2d');sc.imageSmoothingQuality='high';sc.drawImage(image,0,0,bw,bh);
   ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality='high';ctx.drawImage(small,0,0,w,h);soft=ctx.getImageData(0,0,w,h).data;
  }
  const img=ctx.createImageData(w,h);img.data.set(original.data);grade(img.data,soft,opts);portrait(img.data,w,h,opts);ctx.putImageData(img,0,0);return c;
 }};
}
root.kadrPhotoEdit={grade,portrait,makeRenderer};
})(typeof window==='object'?window:globalThis);

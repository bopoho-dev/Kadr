(function(g){
'use strict';
g.kadrTrim=function(c,source,edge,delta){
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), span=(c.out-c.in)/c.speed;
 if(!Number.isFinite(delta))delta=0;
 const min=Math.min(span,.15);
 if(source.kind==='photo'){
  const duration=clamp(span+(edge==='left'?-delta:delta),min,Math.max(30,span));
  return {in:c.in,out:c.in+duration*c.speed,shift:(duration-span)*(edge==='left'?-1:1)};
 }
 const lowSide=(edge==='left')!==c.reverse;
 let a=c.in,b=c.out;
 if(lowSide)a=clamp(a+(c.reverse?-delta:delta)*c.speed,0,b-min*c.speed);
 else b=clamp(b+(c.reverse?-delta:delta)*c.speed,a+min*c.speed,source.duration);
 const duration=(b-a)/c.speed;
 return {in:a,out:b,shift:(duration-span)*(edge==='left'?-1:1)};
};
g.kadrMusicTrim=function(m,available,edge,delta){
 const a=m.in??0,b=Math.min(m.out??m.duration,a+available),l=b-a;
 if(!(l>0)||!Number.isFinite(delta))return {in:a,out:b,shift:0};
 const min=Math.min(l,.15),clamp=(n,x,y)=>Math.max(x,Math.min(n,y));
 if(edge==='left'){
  const next=clamp(a+delta,Math.max(0,b-available),b-min);
  return {in:next,out:b,shift:next-a};
 }
 const next=clamp(b+delta,a+min,Math.min(m.duration,a+available));
 return {in:a,out:next,shift:next-b};
};
})(typeof window==='object'?window:globalThis);

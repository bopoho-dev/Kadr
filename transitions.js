(function(g){
'use strict';
const groups={
 calm:{name:'Спокойные',effects:['fade','dissolve']},
 classic:{name:'Классические',effects:['wipeleft','wiperight','circleopen']},
 dynamic:{name:'Динамичные',effects:['slideup','zoom']}
};
const effectNames={fade:'Плавное появление',dissolve:'Растворение',wipeleft:'Шторка влево',wiperight:'Шторка вправо',circleopen:'Раскрытие кругом',slideup:'Сдвиг вверх',zoom:'Приближение'};
const fits=(scope,a,b)=>scope==='all'||(scope==='photo'&&a==='photo'&&b==='photo')||(scope==='video'&&a==='video'&&b==='video')||(scope==='mixed'&&a!==b);
const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
const duration=(raw,a,b)=>{const ceiling=Math.min(Math.floor(Math.max(1,Math.round(a*30))/2),Math.floor(Math.max(1,Math.round(b*30))/2),90);return ceiling<1?0:Math.min(ceiling,Math.max(1,Math.round(30*bound(Number(raw)||.5,.1,1.5))))/30;};
const setPhotoDuration=(clips,isPhoto,seconds)=>{for(const c of clips)if(isPhoto(c))c.out=c.in+seconds*c.speed;};

function visual(name,p){
 const r={opacity:1,clip:'none',move:'none',base:'none',filter:'none'};
 if(name==='fade'||name==='dissolve'){r.opacity=p;if(name==='dissolve')r.filter='blur('+((1-p)*5)+'px)';}
 else if(name==='wipeleft')r.clip='inset(0 0 0 '+((1-p)*100)+'%)';
 else if(name==='wiperight')r.clip='inset(0 '+((1-p)*100)+'% 0 0)';
 else if(name==='circleopen')r.clip='circle('+(72*p)+'% at 50% 50%)';
 else if(name==='slideup'){r.move='translateY('+((1-p)*100)+'%)';r.base='translateY('+(-100*p)+'%)';}
 else if(name==='zoom'){r.move='scale('+(.68+.32*p)+')';r.opacity=p;}
 return r;
}

g.kadrTransitions={visual,groups,effectNames,fits,duration,setPhotoDuration};
})(typeof window==='object'?window:globalThis);

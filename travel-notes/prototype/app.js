const pages=[
{id:'visited',q:'金沢のどこへ行きましたか？',en:'Where did you visit in Kanazawa?',a:[['近江町市場',null],['兼六園',0],['海',1],['ひがし茶屋街',3],['もりもり寿司',2],['尾山神社',null],['21世紀美術館',null],['Samurai district',null],['Family Mart',null],['Kanazawa Castle',null]]},
{id:'next',q:'次はどちらへ行かれますか？',en:'Where will your journey take you next?',a:[['東京へ',5],['黒部ダムにGO♡',null],['富山',null],['名古屋',null],['実家',null],['KYOTO',3],['Hiroshima♡',null],['OSAKA',null],['GHIBLI PARK',null],['TOKYO → Mt. FUJI',5]]},
{id:'bring',q:'旅行で必ず持っていくものは？',en:'What do you always bring when you travel?',a:[['スマホ',null],['家の鍵',null],['楽しむ気持ち',null],['お金',null],['その瞬間を共有できる\n大切な人!!!',null],['Passport',4],['Love',null],['my Kindle',null],['Skin Care',null],['クレジットカード',null]]},
{id:'purpose',q:'金沢旅行の目的は？',en:'What brought you to Kanazawa?',a:[['金箔ソフト！',null],['ごはん',2],['兼六園',0],['白川',3],['いいごはん',null],['Culture',null],['Kanazawa Castle',null],['have fun',5],['Family trip',4]]},
{id:'from',q:'本日はどちらからお越しですか？',en:'Where are you from?',a:[['TOKYO',null],['FRANCE',5],['ITALY♡',null],['くまモン帝国',null],['YOKOHAMA',null],['AUSTRALIA',null],['TAIWAN',null],['INDONESIA',null],['GERMANY',5],['OSAKA',null]]},
{id:'nickname',q:'このホテルにあだ名をつけるなら？',en:'What nickname would you give this hotel?',a:[['あまねこ',null],['MAMA-nek!',null],['PAPA-NEK',null],['Heaven on earth ♡',null],['FREE MACHA LATTE♡',null],['BESTO-HOTEEL!',null],['Le stay-nek luxueux',null]]}
];
const $=id=>document.getElementById(id);let current=0,busy=false;let animations=[];const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const additional={
visited:['武家屋敷跡','金沢城','石浦神社','じゅもん','口福','Kenrokuen Garden','KENROKUEN','MORIMORIZUSHI','THE PUB','UNIQLO♡','Samurai Heritage','7-eleven','Lawson','兼六園','Family Mart'],
next:['香川でうどん','COMO','NARA','South Korea','TAKAYAMA!!!','JAPAN','France','Okinawa!!','Nagano!','Indonesio Lombok','Kenroku-en garden','Kyoto','TOKYO','home','Shirakawa','KOREA and Brasil'],
bring:['イヤホン','神様','熱い心','money','$','boyfriend','LOVE','マインド','デッキ','airpods','Phone♡','my boyfriend','ONE PIECE','myself','CURIOSITY','Kindle','câlins','UN ROMANCE','ありがとうございます'],
purpose:['おすし','金沢のおいしいもの','FREAK’S STORE','ギョーザ','サッカーワールドカップ','カニ','Enjoy','Culture Get!','Fun!','Allez!','BRAZIL','Sky entertainment','Family','Architecture','Get','Party','Kanazawa Castle'],
from:['SWITZERLAND','SPAIN','MALAYSIA♡','SLOVENIA','Belgium','Manchester','SYDNEY','LONDON','CANADA','TORONTO','ARGENTINA','BRAZIL','Israel','Paris','BERLIN','MUNICH','さいたま','大阪','京都','HOKKAIDO','New Zealand','Bali','Denmark','Norway','POLAND','Toulouse','CHINA'],
nickname:['INCREDIBLE-NEK']
};
for(const p of pages)p.a.push(...additional[p.id].map(t=>[t,null]));
pages.push(...notebookAdditions.map(p=>({...p,a:p.answers.map(t=>[t,null])})));
let sceneScale=1;
function fitScene(){sceneScale=Math.min(innerWidth/1440,innerHeight/810);document.documentElement.style.setProperty('--scene-scale',sceneScale);}
function arrangeVoices(){
 const area=$('voices'),els=[...area.children],W=area.clientWidth,H=area.clientHeight;
 // Short answers become big voices; the others retain varied, legible sizes.
 const short=els.map((el,i)=>({i,n:el.textContent.length})).filter(x=>x.n<=12);
 const heroes=[short[0]?.i,short.find(x=>x.i>=2&&x.n<=8)?.i].filter((v,i,a)=>v!==undefined&&a.indexOf(v)===i);
 const sizes=[38,24,53,21,43,29,34,22,47,27,31,40];
 const initial=els.map((el,i)=>{let size=sizes[i%sizes.length];if(el.textContent.length>24)size=25;else if(el.textContent.length>16)size*=.85;if(i===heroes[0])size=el.textContent.length<=5?106:88;if(i===heroes[1])size=el.textContent.length<=3?116:78;return size;});
 let result=null;
 for(let pass=0;pass<12&&!result;pass++){
  let free=[{x:18,y:12,w:W-36,h:238,zone:'top'},{x:18,y:272,w:310,h:H-292,zone:'left'},{x:W-328,y:272,w:310,h:H-292,zone:'right'}],placed=[];
  const items=els.map((el,i)=>{el.style.maxWidth=heroes.includes(i)?'580px':'300px';el.style.fontSize=Math.max(17,initial[i]*Math.pow(.91,pass))+'px';return {el,i,area:el.offsetWidth*el.offsetHeight};}).sort((a,b)=>b.area-a.area);
  let failed=false;
  for(const item of items){const {el,i}=item;let found=null;const base=parseFloat(el.style.fontSize);
   for(let shrink=0;shrink<16&&!found;shrink++){
    const size=Math.max(17,base*Math.pow(.91,shrink));el.style.fontSize=size+'px';
    const rad=Math.abs(parseFloat(el.style.getPropertyValue('--r')))*Math.PI/180;
    const w=el.offsetWidth*Math.cos(rad)+el.offsetHeight*Math.sin(rad)+10;
    const h=el.offsetHeight*Math.cos(rad)+el.offsetWidth*Math.sin(rad)+10;
    const preferred=i%3===1?(i%2?'left':'right'):'top';const candidates=free.filter(f=>f.w>=w&&f.h>=h).sort((a,b)=>(a.zone===preferred?0:1000)-(b.zone===preferred?0:1000)+Math.min(a.w-w,a.h-h)-Math.min(b.w-w,b.h-h));
    if(candidates.length){const f=candidates[0];const corner=(i+current)%4;const x=f.x+(corner%2?f.w-w:0),y=f.y+(corner>=2?f.h-h:0);found={x,y,w,h,el};}
    if(size===17&&!found)break;
   }
   if(!found){failed=true;break;}
   const p=found,next=[];
   for(const f of free){if(p.x>=f.x+f.w||p.x+p.w<=f.x||p.y>=f.y+f.h||p.y+p.h<=f.y){next.push(f);continue;}
    if(p.x>f.x)next.push({zone:f.zone,x:f.x,y:f.y,w:p.x-f.x,h:f.h});
    if(p.x+p.w<f.x+f.w)next.push({zone:f.zone,x:p.x+p.w,y:f.y,w:f.x+f.w-p.x-p.w,h:f.h});
    if(p.y>f.y)next.push({zone:f.zone,x:f.x,y:f.y,w:f.w,h:p.y-f.y});
    if(p.y+p.h<f.y+f.h)next.push({zone:f.zone,x:f.x,y:p.y+p.h,w:f.w,h:f.y+f.h-p.y-p.h});
   }
   free=next.filter((r,k)=>r.w>3&&r.h>3&&!next.some((q,j)=>j!==k&&q.x<=r.x&&q.y<=r.y&&q.x+q.w>=r.x+r.w&&q.y+q.h>=r.y+r.h&&(q.w>r.w||q.h>r.h||j<k)));placed.push(found);
  }
  if(!failed)result=placed;
 }
 // The candidate rectangles include rotation and a clear margin around each word.
 if(result){for(const p of result){p.el.style.setProperty('--x',(p.x+p.w/2)+'px');p.el.style.setProperty('--y',(p.y+p.h/2)+'px');}}
 else{ // An unusually long page keeps every answer visible in a spacious fallback.
  const cols=7,rows=Math.ceil(els.length/cols);els.forEach((el,i)=>{el.style.fontSize='18px';el.style.maxWidth=(W/cols-20)+'px';el.style.setProperty('--x',((i%cols+.5)*W/cols)+'px');el.style.setProperty('--y',((Math.floor(i/cols)+.5)*240/rows)+'px');});
 }
}
// Display selection is applied to notebook previews as well as enlarged words.
const sourceMasks={n05:[[52,46,12,5],[69,89,24,9]],n07:[[56,74,15,17]],n15:[[82,40,13,6]],next:[[76.4,44.7,6.5,4.2],[56.7,80,11.5,6]],bring:[[1,77.7,14,6.7],[74.5,64.8,7.3,5.1]],purpose:[[27,31,6,9],[29.3,37,10,8],[52,65,7,5]]};
function covers(container,rects){container.querySelectorAll('.source-cover').forEach(e=>e.remove());for(const [x,y,w,h] of rects){const e=document.createElement('span');e.className='source-cover';e.setAttribute('aria-hidden','true');e.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%;`;container.append(e);}}
function paintSourceMasks(id){document.querySelectorAll('.scan-frame,.source-frame').forEach(el=>covers(el,sourceMasks[id]||[]));}
function paintFlipMasks(id){covers($('flipping'),(sourceMasks[id]||[]).filter(r=>r[0]>=50).map(([x,y,w,h])=>[(x-50)*2,y,w*2,h]));}
function paintScenery(id){
 let motifs=[0,1,6,3,8,7];
 if(id==='next')motifs=[5,4,6,3,7];
 if(id==='bring')motifs=[4,5,8,3];
 if(id==='purpose'||id==='n03'||id==='n04')motifs=[2,0,8,3,7];
 if(id==='from'||['n09','n10','n16','n17','n18','n21'].includes(id))motifs=[5,4,7,8];
 if(id==='nickname')motifs=[8,3,0,7];
 if(['n05','n07','n08'].includes(id))motifs=[11,5,11,7];
 if(id==='n20')motifs=[10,8,10,3,5];
 if(id==='n19')motifs=[0,1,3,6,9];
 const locations=[[-30,230,365,.2],[1080,235,330,.19],[18,500,310,.19],[1048,500,325,.21],[797,288,245,.14],[438,275,230,.13]];
 $('scenery').replaceChildren(...motifs.map((motif,i)=>{const e=document.createElement('span');e.className='scenery-art';const [x,y,w,o]=locations[i];const tile=motif%6;e.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${w}px;--wash:${o};animation-delay:${i*90}ms;background-image:url('assets/${motif>=6?'more-illustrations.png':'illustrations.png'}');background-position:${tile%3*50}% ${Math.floor(tile/3)*100}%;`;return e;}));
}
function cancelAnimations(){animations.forEach(a=>a.cancel());animations=[];}
function render(){const p=pages[current];paintScenery(p.id);$('question').textContent=p.q;$('question').style.fontSize=(p.q.length>25?32:p.q.length>20?38:46)+'px';$('translation').textContent=p.en;$('scan').src='assets/'+p.id+'.jpg';$('sourceImage').src=$('scan').src;paintSourceMasks(p.id);$('counter').textContent=String(current+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');$('prev').disabled=current===0;$('next').disabled=current===pages.length-1;$('book').setAttribute('aria-label','原本を大きく見る');$('voices').replaceChildren();let jp=0,en=0;p.a.forEach(([t,art],i)=>{const el=document.createElement('div');el.className='voice'+(i%4===1?' paper':'')+(art!==null?' has-art':'')+(/^[A-Za-z]/.test(t)?' latin':'');el.classList.add(/^[A-Za-z]/.test(t)?'en-'+(en++%5):'jp-'+(jp++%5));const r=[-9,5,-4,10,-6,2,-2,7][i%8];el.style.setProperty("--r",r+"deg");if(art!==null){const a=document.createElement('span');a.className='voice-art';a.style.backgroundPosition=`${(art%3)*50}% ${Math.floor(art/3)*100}%`;a.setAttribute('aria-hidden','true');el.append(a);}if(p.id==='n14'&&i<5){const rects=[[5,74,15,22],[1,32,15,24],[65,42,12,18],[87,43,12,13],[80,70,17,23]];const [x,y,w,h]=rects[i];const d=document.createElement('span');d.className='voice-art';d.style.backgroundImage="url('assets/n14.jpg')";d.style.backgroundSize=`${10000/w}% ${10000/h}%`;d.style.backgroundPosition=`${x/(100-w)*100}% ${y/(100-h)*100}%`;d.style.opacity='.4';d.setAttribute('aria-hidden','true');el.prepend(d);}const word=document.createElement('span');word.className='word';word.textContent=t;el.append(word);$('voices').append(el);});arrangeVoices();$('pagination').replaceChildren(...pages.map((p,i)=>{const b=document.createElement('button');b.setAttribute('aria-label',p.q);b.setAttribute('aria-current',String(i===current));b.onclick=()=>go(i);return b;}));}
async function rise(){if(reduce.matches)return;const book=$('book').getBoundingClientRect();const originX=book.left+book.width/2,originY=book.top+book.height*.4;const els=[...$('voices').children];animations=els.map((el,i)=>{const rect=el.getBoundingClientRect();const dx=(originX-(rect.left+rect.width/2))/sceneScale,dy=(originY-(rect.top+rect.height/2))/sceneScale;const rotation=Number.parseFloat(el.style.getPropertyValue('--r'));return el.animate([{opacity:0,transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.09) rotate(${rotation-12}deg)`,filter:'blur(3px)'},{opacity:.75,offset:.48,filter:'blur(0px)'},{opacity:1,transform:`translate(-50%,-50%) scale(1) rotate(${rotation}deg)`,filter:'blur(0px)'}],{duration:1550+i%3*160,delay:80+i*36,easing:'cubic-bezier(.18,.7,.22,1)',fill:'both'});});await Promise.all(animations.map(a=>a.finished.catch(()=>{})));}
async function go(index){if(busy||index===current||index<0||index>=pages.length)return;busy=true;cancelAnimations();const old=current;const outgoing=[...$('voices').children];if(!reduce.matches){const b=$('book').getBoundingClientRect();await Promise.all(outgoing.map((el,i)=>{const r=el.getBoundingClientRect();return el.animate([{opacity:1},{opacity:0,transform:`translate(calc(-50% + ${(b.left+b.width/2-r.left-r.width/2)/sceneScale}px),calc(-50% + ${(b.top-r.top)/sceneScale}px)) scale(.1)`}],{duration:340,delay:(outgoing.length-i)*6,easing:'ease-in',fill:'forwards'}).finished;}));}
const flip=$('flipping');flip.style.backgroundImage=`url('assets/${pages[old].id}.jpg')`;paintFlipMasks(pages[old].id);current=index;render();await document.fonts.ready;arrangeVoices();if(!reduce.matches){flip.style.display='block';const turn=flip.animate([{transform:'rotateY(0deg)',filter:'brightness(1)'},{transform:`rotateY(${index>old?-175:175}deg)`,filter:'brightness(.85)'}],{duration:650,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});[...$('voices').children].forEach(el=>el.style.visibility='hidden');await turn.finished;flip.style.display='none';turn.cancel();[...$('voices').children].forEach(el=>el.style.visibility='');}await rise();busy=false;}
$('prev').onclick=()=>go(current-1);$('next').onclick=()=>go(current+1);$('book').onclick=()=>{if(!swiped)$('sourceDialog').showModal();};$('replay').onclick=async()=>{if(busy)return;busy=true;cancelAnimations();await rise();busy=false;};$('source').onclick=()=>$('sourceDialog').showModal();$('close').onclick=()=>$('sourceDialog').close();$('sourceDialog').onclick=e=>{if(e.target===$('sourceDialog'))$('sourceDialog').close();};$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();}else{await document.documentElement.requestFullscreen();}}catch{ $('fullscreen').textContent='全画面表示は利用できません';}};document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'全画面を終了':'全画面で見る';});document.addEventListener('keydown',e=>{if($('sourceDialog').open)return;if(e.key==='ArrowRight'){e.preventDefault();go(current+1);}if(e.key==='ArrowLeft'){e.preventDefault();go(current-1);}});let start=null,swiped=false;$('bookWrap').addEventListener('touchstart',e=>{swiped=false;start=e.touches[0].clientX;},{passive:true});$('bookWrap').addEventListener('touchend',e=>{if(start===null)return;const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>35){swiped=true;e.preventDefault();go(current+(d<0?1:-1));}start=null;setTimeout(()=>{swiped=false;},350);});addEventListener('resize',fitScene);fitScene();render();(document.fonts?document.fonts.ready:Promise.resolve()).then(async()=>{busy=true;arrangeVoices();await rise();busy=false;});

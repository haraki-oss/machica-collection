/**
 * 旅ノート（travel note）公開ページ
 * - 試作版（travel-notes/prototype）の表示・配置・アニメーションをそのまま移植
 * - ページデータは Supabase の travel_note_pages（管理画面で1ページずつ編集）から読み込む
 * - URL に ?facility=金沢 を付けるとその施設のノートだけ表示
 */
const TN_ASSET_BASE = SUPABASE_URL + '/storage/v1/object/public/images/travel-notes/';
const TN_SHEETS = [TN_ASSET_BASE + 'illustrations.png', TN_ASSET_BASE + 'more-illustrations.png'];
// 施設ごとの背景イラスト（未登録の施設は金沢用）。各シートは3列×2行・番号0〜5／6〜11
const TN_FACILITY_SHEETS = { '旭川': [TN_ASSET_BASE + 'hokkaido-illustrations.png', TN_ASSET_BASE + 'hokkaido-more-illustrations.png'] };
function tnSheets(f){ return TN_FACILITY_SHEETS[f] || TN_SHEETS; }
document.documentElement.style.setProperty('--tn-sheet1', `url('${TN_SHEETS[0]}')`);
let pages = [];
const $=id=>document.getElementById(id);let current=0,busy=false;let animations=[];const reduce={matches:new URLSearchParams(location.search).get('motion')==='off'}; // OSの「アニメーションを減らす」設定に関わらず動かす（?motion=off で停止）

async function loadPages(){
 const facility=new URLSearchParams(location.search).get('facility');
 let q=supabaseClient.from('travel_note_pages').select('id,facility,q,en,answers,scenery,image_url,sort_order').eq('is_published',true).order('facility').order('sort_order');
 if(facility)q=q.eq('facility',facility);
 const {data,error}=await q;
 pages=(data||[]).map(p=>({...p,en:p.en||'',a:(Array.isArray(p.answers)?p.answers:[]).filter(x=>x&&x.t).map(x=>[x.t,Number.isInteger(x.art)?x.art:null,x.crop||null])}));
 if(error||!pages.length){busy=true;$('voices').innerHTML='<p class="tn-empty">旅ノートはまだ準備中です。</p>';['prev','next','source','replay','book'].forEach(id=>$(id).disabled=true);return;}
 buildFacilitySelect(facility);
 render();
 await (document.fonts?document.fonts.ready:Promise.resolve());
 busy=true;arrangeVoices();await rise();busy=false;
}
let sceneScale=1,PORTRAIT=false; // スマホ縦向きは 720×1500の画面で組んで等倍縮小
function fitScene(){const wasPortrait=PORTRAIT;PORTRAIT=innerHeight>innerWidth&&innerWidth<900;document.querySelector('.app').classList.toggle('portrait',PORTRAIT);sceneScale=PORTRAIT?Math.min(innerWidth/720,innerHeight/1500):Math.min(innerWidth/1440,innerHeight/810);document.documentElement.style.setProperty('--scene-scale',sceneScale);if(wasPortrait!==PORTRAIT&&pages.length&&!busy){paintScenery(pages[current]);arrangeVoices();}}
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

// 背景イラスト（0〜5: illustrations.png / 6〜11: more-illustrations.png）。ページで未指定なら標準セット
function paintScenery(p){
 const motifs=(Array.isArray(p.scenery)&&p.scenery.length?p.scenery:[0,1,6,3,8,7]).slice(0,6);
 const locations=PORTRAIT?[[-60,260,300,.2],[470,320,290,.19],[-50,760,290,.19],[480,740,290,.21],[250,520,230,.14],[230,1200,220,.13]]:[[-30,230,365,.2],[1080,235,330,.19],[18,500,310,.19],[1048,500,325,.21],[797,288,245,.14],[438,275,230,.13]];
 $('scenery').replaceChildren(...motifs.map((motif,i)=>{const e=document.createElement('span');e.className='scenery-art';const [x,y,w,o]=locations[i];const tile=motif%6;e.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${w}px;--wash:${o};animation-delay:${i*90}ms;background-image:url('${tnSheets(p.facility)[motif>=6?1:0]}');background-position:${tile%3*50}% ${Math.floor(tile/3)*100}%;`;return e;}));
}
function cancelAnimations(){animations.forEach(a=>a.cancel());animations=[];}
function render(){const p=pages[current];paintScenery(p);$('question').textContent=p.q;$('question').style.fontSize=(p.q.length>25?32:p.q.length>20?38:46)+'px';$('translation').textContent=p.en;$('scan').src=p.image_url||'';$('sourceImage').src=$('scan').src;$('counter').textContent=String(current+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');$('prev').disabled=current===0;$('next').disabled=current===pages.length-1;$('book').setAttribute('aria-label','原本を大きく見る');$('voices').replaceChildren();let jp=0,en=0;p.a.forEach(([t,art,crop],i)=>{const el=document.createElement('div');el.className='voice'+(i%4===1?' paper':'')+(art!==null?' has-art':'')+(/^[A-Za-z]/.test(t)?' latin':'');el.classList.add(/^[A-Za-z]/.test(t)?'en-'+(en++%5):'jp-'+(jp++%5));const r=[-9,5,-4,10,-6,2,-2,7][i%8];el.style.setProperty("--r",r+"deg");if(art!==null){const a=document.createElement('span');a.className='voice-art';a.style.backgroundPosition=`${(art%3)*50}% ${Math.floor(art/3)*100}%`;a.setAttribute('aria-hidden','true');el.append(a);}if(Array.isArray(crop)&&crop.length===4&&p.image_url){const [x,y,w,h]=crop;const d=document.createElement('span');d.className='voice-art';d.style.backgroundImage=`url('${p.image_url}')`;d.style.backgroundSize=`${10000/w}% ${10000/h}%`;d.style.backgroundPosition=`${x/(100-w)*100}% ${y/(100-h)*100}%`;d.style.opacity='.4';d.setAttribute('aria-hidden','true');el.prepend(d);}const word=document.createElement('span');word.className='word';word.textContent=t;el.append(word);$('voices').append(el);});arrangeVoices();$('pagination').replaceChildren(...pages.map((p,i)=>{const b=document.createElement('button');b.setAttribute('aria-label',p.q);b.setAttribute('aria-current',String(i===current));b.onclick=()=>go(i);return b;}));}
async function rise(){if(reduce.matches)return;const book=$('book').getBoundingClientRect();const originX=book.left+book.width/2,originY=book.top+book.height*.4;const els=[...$('voices').children];animations=els.map((el,i)=>{const rect=el.getBoundingClientRect();const dx=(originX-(rect.left+rect.width/2))/sceneScale,dy=(originY-(rect.top+rect.height/2))/sceneScale;const rotation=Number.parseFloat(el.style.getPropertyValue('--r'));return el.animate([{opacity:0,transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.09) rotate(${rotation-12}deg)`,filter:'blur(3px)'},{opacity:.75,offset:.48,filter:'blur(0px)'},{opacity:1,transform:`translate(-50%,-50%) scale(1) rotate(${rotation}deg)`,filter:'blur(0px)'}],{duration:1550+i%3*160,delay:80+i*36,easing:'cubic-bezier(.18,.7,.22,1)',fill:'both'});});await Promise.all(animations.map(a=>a.finished.catch(()=>{})));}
async function go(index){if(busy||index===current||index<0||index>=pages.length)return;busy=true;cancelAnimations();const old=current;const outgoing=[...$('voices').children];if(!reduce.matches){const b=$('book').getBoundingClientRect();await Promise.all(outgoing.map((el,i)=>{const r=el.getBoundingClientRect();return el.animate([{opacity:1},{opacity:0,transform:`translate(calc(-50% + ${(b.left+b.width/2-r.left-r.width/2)/sceneScale}px),calc(-50% + ${(b.top-r.top)/sceneScale}px)) scale(.1)`}],{duration:340,delay:(outgoing.length-i)*6,easing:'ease-in',fill:'forwards'}).finished;}));}
const flip=$('flipping');flip.style.backgroundImage=`url('${pages[old].image_url||''}')`;current=index;render();await document.fonts.ready;arrangeVoices();if(!reduce.matches){flip.style.display='block';const turn=flip.animate([{transform:'rotateY(0deg)',filter:'brightness(1)'},{transform:`rotateY(${index>old?-175:175}deg)`,filter:'brightness(.85)'}],{duration:650,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});[...$('voices').children].forEach(el=>el.style.visibility='hidden');await turn.finished;flip.style.display='none';turn.cancel();[...$('voices').children].forEach(el=>el.style.visibility='');}await rise();busy=false;}
$('prev').onclick=()=>go(current-1);$('next').onclick=()=>go(current+1);$('book').onclick=()=>{if(!swiped)$('sourceDialog').showModal();};$('replay').onclick=async()=>{if(busy)return;busy=true;cancelAnimations();await rise();busy=false;};$('source').onclick=()=>$('sourceDialog').showModal();$('close').onclick=()=>$('sourceDialog').close();$('sourceDialog').onclick=e=>{if(e.target===$('sourceDialog'))$('sourceDialog').close();};$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();}else{await document.documentElement.requestFullscreen();}}catch{ $('fullscreen').textContent='全画面表示は利用できません';}};document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'全画面を終了':'全画面で見る';});document.addEventListener('keydown',e=>{if($('sourceDialog').open)return;if(e.key==='ArrowRight'){e.preventDefault();go(current+1);}if(e.key==='ArrowLeft'){e.preventDefault();go(current-1);}});let start=null,swiped=false;$('bookWrap').addEventListener('touchstart',e=>{swiped=false;start=e.touches[0].clientX;},{passive:true});$('bookWrap').addEventListener('touchend',e=>{if(start===null)return;const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>35){swiped=true;e.preventDefault();go(current+(d<0?1:-1));}start=null;setTimeout(()=>{swiped=false;},350);});
// 施設の切り替え（?facility=施設名）。公開中のページがある施設だけ並べる
async function buildFacilitySelect(selected){
 const {data}=await supabaseClient.from('travel_note_pages').select('facility').eq('is_published',true);
 const list=[...new Set((data||[]).map(r=>r.facility))];
 const sel=$('tnFacility');
 if(!sel)return;
 if(!selected&&list.length===1)selected=list[0]; // 施設が1つだけならその施設を選択状態で表示
 sel.innerHTML='<option value="">すべての施設</option>'+list.map(f=>`<option value="${f.replace(/[&<>"]/g,'')}"${f===selected?' selected':''}>${tnHotelName(f).replace(/[&<>"]/g,'')}</option>`).join('');
 sel.onchange=()=>{const u=new URL(location.href);if(sel.value)u.searchParams.set('facility',sel.value);else u.searchParams.delete('facility');location.href=u.toString();};
}
// 施設の短い名前 → ホテル名（未登録の名前はそのまま表示）
const TN_HOTELS={'金沢':'ホテルアマネク金沢','銀座':'ホテルアマネク銀座イースト','浅草':'ホテルアマネク浅草駅前','浅草桜橋':'ホテルアマネク浅草桜橋','蒲田':'ホテルアマネク蒲田駅前','新宿':'ホテルアマネク新宿歌舞伎町','京都':'ホテルアマネク京都河原町五条','大阪なんば':'ホテルアマネク大阪なんば','飛騨高山':'ホテルアマネク飛騨高山','旭川':'ホテルアマネク旭川','別府':'アマネク別府ゆらり','熊本':'ホテルアマネク熊本'};
function tnHotelName(f){return TN_HOTELS[f]||f||'';}
// 表示中ページの施設名を見出し・ヘッダー・フッターに出す
const _tnRender=render;render=function(){_tnRender();const p=pages[current];if(p){document.documentElement.style.setProperty('--tn-sheet1',`url('${tnSheets(p.facility)[0]}')`);const hotel=tnHotelName(p.facility);$('footlabel').textContent=hotel+' · 旅の記録';const eb=document.querySelector('.eyebrow');if(eb)eb.textContent=hotel+' の旅ノート';const hp=document.querySelector('header p');if(hp)hp.textContent=hotel+'の旅ノートに集まった、旅人たちの声。';}};
addEventListener('resize',fitScene);fitScene();loadPages();

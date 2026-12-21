import { audio } from './audio.js';
import { initAds, adsOnScreen, showRewarded, noteRaceFinished, maybeShowInterstitial, rewardedReady } from './ads.js';

const TOTAL=120, CAP=4;
const COLORS=['#FF4757','#FF9F1A','#FFD32A','#2ED573','#1E90FF','#7D3CFF','#FF6BCE','#00CEC9','#8D5A2B','#95A5A6','#2F3542','#F1F2F6'];
const $=id=>document.getElementById(id);
const save=JSON.parse(localStorage.getItem('cws-save-v1')||'{}');
save.coins??=150; save.unlocked??=1; save.stars??={}; save.vibration??=true;
function persist(){localStorage.setItem('cws-save-v1',JSON.stringify(save));}
let level=1,tubes=[],initial=[],selected=-1,history=[],moves=0,par=20,addedTube=false,busy=false;
let undoLeft=5;

function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function colorsFor(l){return Math.min(3+Math.floor((l-1)/10),10);}
function isSolved(s){return s.every(t=>!t.length||(t.length===CAP&&t.every(c=>c===t[0])));}
function heur(s){return s.reduce((h,t)=>h+(t.length?new Set(t).size-1:0),0);}
function solve(state,limit=60000){
  const canon=s=>s.map(t=>t.join(',')).sort().join('|');
  const pq=[[heur(state)*2,0,state,[]]];const seen=new Map([[canon(state),0]]);let nodes=0;
  while(pq.length){
    let bi=0;for(let i=1;i<pq.length;i++)if(pq[i][0]<pq[bi][0])bi=i;
    const[,g,s,path]=pq.splice(bi,1)[0];
    if(isSolved(s))return path;
    if(++nodes>limit)return null;
    for(let i=0;i<s.length;i++){const a=s[i];if(!a.length)continue;
      if(a.length===CAP&&a.every(c=>c===a[0]))continue;
      const top=a[a.length-1];let run=1;
      for(let k=a.length-2;k>=0&&a[k]===top;k--)run++;
      for(let j=0;j<s.length;j++){const b=s[j];if(i===j||b.length===CAP)continue;
        if(b.length&&b[b.length-1]!==top)continue;
        if(!b.length&&run===a.length)continue;
        const k=Math.min(run,CAP-b.length);
        const ns=s.map(t=>t.slice());ns[i]=a.slice(0,a.length-k);ns[j]=b.concat(Array(k).fill(top));
        const c=canon(ns);if((seen.get(c)??1e9)<=g+1)continue;seen.set(c,g+1);
        pq.push([g+1+heur(ns)*2,g+1,ns,path.concat([[i,j]])]);
      }
    }
  }
  return null;
}
function genLevel(l){
  const n=colorsFor(l);
  for(let attempt=0;attempt<200;attempt++){
    const r=rng(l*7919+attempt*104729+13);
    const units=[];for(let c=0;c<n;c++)for(let k=0;k<CAP;k++)units.push(c);
    for(let i=units.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[units[i],units[j]]=[units[j],units[i]];}
    const t=[];for(let i=0;i<n;i++)t.push(units.slice(i*CAP,(i+1)*CAP));
    t.push([],[]);
    if(t.some(x=>x.length===CAP&&x.every(c=>c===x[0])))continue;
    const sol=solve(t);
    if(sol&&sol.length>=n*2){return{tubes:t,par:sol.length};}
  }
  const t=[];for(let c=0;c<n;c++)t.push([c,(c+1)%n,c,(c+1)%n]);t.push([],[]);
  return{tubes:t,par:30};
}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2200);}
function vibrate(ms=15){if(save.vibration&&navigator.vibrate)navigator.vibrate(ms);}
function render(){
  $('coins').textContent=save.coins;
  $('levelTitle').textContent='LEVEL '+level;
  $('moves').textContent='Moves: '+moves;
  $('starsPreview').textContent=moves<=par?'★★★':moves<=Math.ceil(par*1.6)?'★★☆':'★☆☆';
  $('undoCount').textContent=undoLeft>0?undoLeft+' free':'Watch ad';
  $('addTubeCost').textContent=addedTube?'Used':'50 coins / ad';
  $('hintCost').textContent='30 coins / ad';
  $('undoBtn').disabled=!history.length;
  $('addTubeBtn').disabled=addedTube;
  const board=$('board');board.innerHTML='';
  tubes.forEach((t,i)=>{
    const d=document.createElement('div');
    d.className='tube'+(i===selected?' selected':'')+((t.length===CAP&&t.every(c=>c===t[0]))?' done':'');
    d.dataset.i=i;
    t.forEach(c=>{const l=document.createElement('div');l.className='layer';l.style.background=`linear-gradient(180deg,${COLORS[c]}dd,${COLORS[c]})`;d.appendChild(l);});
    d.onclick=()=>tapTube(i);
    board.appendChild(d);
  });
}
function canPour(a,b){if(!a.length||b.length===CAP)return false;return !b.length||b[b.length-1]===a[a.length-1];}
function tapTube(i){
  if(busy)return;audio.init();audio.startMusic();
  if(selected===-1){if(tubes[i].length){selected=i;audio.tap();vibrate(10);render();}return;}
  if(selected===i){selected=-1;audio.tap();render();return;}
  const a=tubes[selected],b=tubes[i];
  if(!canPour(a,b)){selected=tubes[i].length?i:-1;audio.invalid();vibrate(40);render();return;}
  history.push(JSON.stringify(tubes));
  const top=a[a.length-1];let run=1;
  for(let k=a.length-2;k>=0&&a[k]===top;k--)run++;
  const k=Math.min(run,CAP-b.length);
  tubes[selected]=a.slice(0,a.length-k);tubes[i]=b.concat(Array(k).fill(top));
  selected=-1;moves++;audio.pour();if(tubes[i].length===CAP&&tubes[i].every(c=>c===top))setTimeout(()=>audio.splash(),280);vibrate(15);render();
  if(isSolved(tubes))setTimeout(win,450);
}
async function win(){
  const stars=moves<=par?3:moves<=Math.ceil(par*1.6)?2:1;
  const reward=20+stars*10+colorsFor(level)*2;
  save.coins+=reward;
  if((save.stars[level]||0)<stars)save.stars[level]=stars;
  if(level>=save.unlocked&&save.unlocked<TOTAL)save.unlocked=level+1;
  persist();audio.win();vibrate(80);
  $('winStars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
  $('winInfo').innerHTML=`Moves <b>${moves}</b> · Par <b>${par}</b><br>+${reward} coins`;
  $('nextLevel').style.display=level<TOTAL?'':'none';
  show('win');noteRaceFinished();
  setTimeout(()=>maybeShowInterstitial(),600);
}
function startLevel(l){
  level=l;const g=genLevel(l);tubes=g.tubes;initial=JSON.stringify(tubes);par=g.par;
  selected=-1;history=[];moves=0;addedTube=false;undoLeft=5;
  show('game');render();
}
function totalStars(){return Object.values(save.stars).reduce((a,b)=>a+b,0);}
function refreshMenu(){
  $('menuProgress').textContent=`★ ${totalStars()}/${TOTAL*3} · Level ${save.unlocked}`;
  $('playLabel').textContent='PLAY LEVEL '+save.unlocked;
}
function buildLevels(){
  $('levelsStars').textContent=totalStars();
  const g=$('levelGrid');g.innerHTML='';
  for(let l=1;l<=TOTAL;l++){
    const b=document.createElement('button');
    const locked=l>save.unlocked;
    b.className='lvl'+(locked?' locked':'')+(l===save.unlocked?' current':'')+(l%10===0?' boss':'');
    b.innerHTML=locked?`${l}<small>🔒</small>`:`${l}<small>${'★'.repeat(save.stars[l]||0)||'·'}</small>`;
    if(!locked)b.onclick=()=>startLevel(l);
    g.appendChild(b);
  }
  const cur=g.children[Math.max(0,save.unlocked-1)];
  if(cur)setTimeout(()=>cur.scrollIntoView({block:'center'}),50);
}
function show(name){
  $('menu').classList.toggle('hidden',name!=='menu');
  $('levels').classList.toggle('hidden',name!=='levels');
  $('win').classList.toggle('hidden',name!=='win');
  $('settings').classList.add('hidden');
  $('app').classList.toggle('hidden',name==='menu'||name==='levels');
  document.body.classList.toggle('overlay-open',name!=='game');
  if(name==='menu')refreshMenu();
  if(name==='levels')buildLevels();
  adsOnScreen(name==='game'?'game':name);
}
async function freeCoins(){
  audio.init();
  if(rewardedReady()){busy=true;const ok=await showRewarded(false);busy=false;
    if(ok){save.coins+=100;persist();audio.coin();toast('+100 coins!');render();refreshMenu();}else toast('Ad not completed');}
  else toast('Ad loading… try again in a moment');
}
async function spendOrAd(cost,action){
  if(save.coins>=cost){save.coins-=cost;persist();action();return;}
  if(rewardedReady()){busy=true;const ok=await showRewarded(false);busy=false;
    if(ok)action();else toast('Ad not completed');}
  else toast('Not enough coins — ad loading…');
}
$('playBtn').onclick=()=>{audio.init();audio.startMusic();startLevel(save.unlocked);};
$('menuLevels').onclick=()=>show('levels');
$('levelsBack').onclick=()=>show('menu');
$('menuFree').onclick=freeCoins;
$('homeBtn').onclick=()=>show('menu');
$('nextLevel').onclick=()=>startLevel(Math.min(TOTAL,level+1));
$('winReplay').onclick=()=>startLevel(level);
$('winLevels').onclick=()=>show('levels');
$('winHome').onclick=()=>show('menu');
$('restartBtn').onclick=()=>{tubes=JSON.parse(initial);selected=-1;history=[];moves=0;addedTube=false;undoLeft=5;render();toast('Restarted');};
$('undoBtn').onclick=async()=>{
  if(!history.length)return;
  if(undoLeft>0){undoLeft--;tubes=JSON.parse(history.pop());selected=-1;moves=Math.max(0,moves-1);render();}
  else if(rewardedReady()){busy=true;const ok=await showRewarded(false);busy=false;
    if(ok){undoLeft=5;tubes=JSON.parse(history.pop());selected=-1;render();toast('+5 undos!');}}
  else toast('No free undos — ad loading…');
};
$('addTubeBtn').onclick=()=>{if(addedTube)return;
  spendOrAd(50,()=>{tubes.push([]);addedTube=true;render();toast('Extra tube added!');});};
$('hintBtn').onclick=()=>{
  const sol=solve(tubes);
  if(!sol||!sol.length){toast('No hint — try Undo or + Tube');return;}
  spendOrAd(30,()=>{
    render();
    const[a,b]=sol[0];
    document.querySelectorAll('.tube')[a]?.classList.add('hintGlow');
    document.querySelectorAll('.tube')[b]?.classList.add('hintGlow');
    toast('Pour the glowing tube → glowing tube');
    setTimeout(render,2600);
  });
};
function refreshSettings(){
  $('soundToggle').firstElementChild.textContent='Sound: '+(audio.muted?'OFF':'ON');
  $('musicToggle').firstElementChild.textContent='Music: '+(audio.musicMuted?'OFF':'ON');
  $('vibrationToggle').firstElementChild.textContent='Vibration: '+(save.vibration?'ON':'OFF');
}
$('settingsBtn').onclick=$('menuSettings').onclick=()=>{refreshSettings();$('settings').classList.remove('hidden');};
$('closeSettings').onclick=()=>$('settings').classList.add('hidden');
$('soundToggle').onclick=()=>{audio.init();audio.toggleMute();refreshSettings();};
$('musicToggle').onclick=()=>{audio.init();audio.toggleMusic();refreshSettings();};
$('vibrationToggle').onclick=()=>{save.vibration=!save.vibration;persist();refreshSettings();};
$('menuMute').onclick=()=>{audio.init();audio.toggleMute();toast(audio.muted?'Sound OFF':'Sound ON');};
document.addEventListener('pointerdown',()=>{audio.init();audio.startMusic();},{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.silence('hidden');else audio.unsilence('hidden');});
window.addEventListener('pagehide',()=>audio.silence('hidden'));
window.addEventListener('blur',()=>audio.silence('hidden'));
window.addEventListener('focus',()=>audio.unsilence('hidden'));

// Startup: ads init MUST run here (Sheru lesson — never inside a rare function)
initAds();
show('menu');

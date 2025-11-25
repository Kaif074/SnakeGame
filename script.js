const canvas=document.getElementById("game");
const ctx=canvas.getContext("2d");
const scoreEl=document.getElementById("score");
const scoreTop=document.getElementById("scoreTop");
const btnStart=document.getElementById("start");
const btnPause=document.getElementById("pause");
const quoteDisplay=document.getElementById("quoteDisplay");
const quoteInput=document.getElementById("quoteInput");
const btnAddQuote=document.getElementById("addQuote");
const soundToggle=document.getElementById("sound");
const soundBtn=document.getElementById("soundBtn");
const closeBtn=document.getElementById("closeBtn");
const quoteRate=document.getElementById("quoteRate");
const quoteRateLabel=document.getElementById("quoteRateLabel");
const highEl=document.getElementById("high");
const playArea=document.querySelector('.play-area');
const ui=document.querySelector('.ui');
const quotesBox=document.querySelector('.quotes');
const optionsBox=document.querySelector('.options');
const topbar=document.querySelector('.topbar');
const tapOverlay=document.getElementById('tapOverlay');
const frame=document.querySelector('.frame');
let baseCols=25;
let baseRows=25;
let cols=baseCols;
let rows=baseRows;
let size=20;
let stepMs=420;
const minStepMs=84;
const speedIntervalMs=5000;
let nextSpeedUpAt=0;
const fruitBoostMs=10;
const playerName="Hafsa";
let playing=false;
let last=0;
let acc=0;
let elapsed=0;
let score=0;
let snake=[];
let dir={x:1,y:0};
let nextDir={x:1,y:0};
let fruit={x:0,y:0};
let grow=0;
let particles=[];
let grass=null;
let fruitKinds=[];
let floats=[];
let overlay=null;
let restartAt=null;
let lastPos=-1;
let lastEnd=-1;
let endMsgs=[];
let lastFruitMsgTs=0;
let quotesUser=[];
let quotesDefault=[];
let quoteIdx=-1;
let quoteTimer=null;
const State={init:"init",playing:"playing",lost:"lost",paused:"paused"};
let gameState=State.init;
let quoteActive=false;
let nextQuoteAt=0;
let gameQuoteIntervalMs=12000;
let high=0;
let audioOn=true;
let ac=null;
let tapEffects=[];
const doubleTapThreshold=450;
let lastTapTs=0;
let lastTapPos=null;
function setState(ns,reason){
 console.log("[State]",gameState,"→",ns,"reason=",reason||"");
 gameState=ns;
 updateQuoteVisibility();
}
function updateQuoteVisibility(){
 if(quoteDisplay){
  if(gameState===State.lost||quoteActive){
   quoteDisplay.style.opacity="1";
  }else{
   quoteDisplay.style.opacity="0";
   quoteDisplay.textContent="";
  }
 }
}
function withName(t){
 const s=String(t||"");
 return /hafsa/i.test(s)?s:(s? s+" Hafsa" : "Hafsa");
}
function triggerLossQuote(){
 const pool=getHybridQuotes();
 if(!pool.length){updateQuoteVisibility();return}
 quoteIdx=(quoteIdx+1)%pool.length;
 const qt=withName(pool[quoteIdx]);
 if(quoteDisplay)quoteDisplay.textContent=qt;
 updateQuoteVisibility();
 console.log("[Quote] loss",qt);
}
function getNextQuote(){
 const pool=getHybridQuotes();
 if(!pool.length)return "";
 quoteIdx=(quoteIdx+1)%pool.length;
 return pool[quoteIdx];
}
function ensureAudio(){
 if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(C)ac=new C();}
}
function beep(f,d,type,vol){
 if(!audioOn)return;
 ensureAudio();
 if(!ac)return;
 const o=ac.createOscillator();
 const g=ac.createGain();
 o.type=type||"sine";
 o.frequency.setValueAtTime(f,ac.currentTime);
 g.gain.setValueAtTime(vol||0.05,ac.currentTime);
 o.connect(g);g.connect(ac.destination);
 const now=ac.currentTime;
 g.gain.exponentialRampToValueAtTime(0.0001,now+d);
 o.start(now);o.stop(now+d);
}
function playEat(){beep(660,0.09,"sine",0.06)}
function playGameOver(){beep(240,0.28,"sawtooth",0.06);setTimeout(()=>beep(180,0.35,"sawtooth",0.06),120)}
function scheduleGameplayQuote(){
 const pool=getHybridQuotes();
 if(!pool.length)return;
 quoteIdx=(quoteIdx+1)%pool.length;
 const qt=withName(pool[quoteIdx]);
 if(quoteDisplay)quoteDisplay.textContent=qt;
 quoteActive=true;
 nextQuoteAt=elapsed+gameQuoteIntervalMs;
 setTimeout(()=>{quoteActive=false;updateQuoteVisibility()},2500);
 updateQuoteVisibility();
 console.log("[Quote] gameplay",qt);
}
function rnd(n){return Math.floor(Math.random()*n)}
function toXY(i){return {x:i%cols,y:Math.floor(i/cols)}}
function eq(a,b){return a.x===b.x&&a.y===b.y}
function inside(p){return p.x>=0&&p.y>=0&&p.x<cols&&p.y<rows}
function reset(){
score=0;
const cx=Math.floor(cols/2);
const cy=Math.floor(rows/2);
snake=[{x:cx,y:cy},{x:cx-1,y:cy},{x:cx-2,y:cy}];
dir={x:1,y:0};
nextDir={x:1,y:0};
grow=0;
 stepMs=420;
placeFruit();
if(scoreEl)scoreEl.textContent=String(score);
 if(scoreTop)scoreTop.textContent=String(score);
 nextQuoteAt=elapsed+gameQuoteIntervalMs;
 nextSpeedUpAt=elapsed+speedIntervalMs;
 quoteActive=false;
 particles=[];floats=[];overlay=null;restartAt=null;lastTapTs=0;
 updateQuoteVisibility();
 setState(State.init,"reset");
}
function safeRestart(){
 try{reset();start();overlay=null;console.log("[Restart] ok")}catch(e){console.error("[Restart] failed",e)}
}
function pickIdx(arr,prev){
 let i=rnd(arr.length);
 if(arr.length>1&&i===prev)i=(i+1+rnd(arr.length-1))%arr.length;
 return i;
}
function initGrass(){
 const off=document.createElement("canvas");
 off.width=canvas.width;
 off.height=canvas.height;
 const g=off.getContext("2d");
 const s=size;
 for(let y=0;y<rows;y++){
  for(let x=0;x<cols;x++){
   const even=(x+y)%2===0;
   g.fillStyle=even?"#a5d66a":"#8bc34a";
   g.fillRect(x*s,y*s,s,s);
  }
 }
 grass=off;
}
function initFruits(){
 fruitKinds=[
  {n:"apple",d:(c,x,y,s)=>{c.save();c.fillStyle="#e53935";c.beginPath();c.arc(x,y,s*0.45,0,Math.PI*2);c.fill();c.strokeStyle="#2e7d32";c.lineWidth=2;c.beginPath();c.moveTo(x,y-s*0.25);c.lineTo(x+6,y-s*0.45);c.stroke();c.fillStyle="#2e7d32";c.beginPath();c.moveTo(x+6,y-s*0.45);c.lineTo(x+12,y-s*0.35);c.lineTo(x+2,y-s*0.28);c.fill();c.restore();}},
  {n:"banana",d:(c,x,y,s)=>{c.save();c.fillStyle="#fdd835";c.beginPath();c.moveTo(x-s*0.4,y-s*0.1);c.quadraticCurveTo(x,y+s*0.5,x+s*0.5,y+s*0.2);c.quadraticCurveTo(x+s*0.2,y-s*0.4,x-s*0.4,y-s*0.1);c.fill();c.restore();}},
  {n:"carrot",d:(c,x,y,s)=>{c.save();c.fillStyle="#fb8c00";c.beginPath();c.moveTo(x,y-s*0.45);c.lineTo(x+s*0.35,y+s*0.45);c.lineTo(x-s*0.35,y+s*0.45);c.closePath();c.fill();c.strokeStyle="#2e7d32";c.beginPath();c.moveTo(x,y-s*0.45);c.lineTo(x-6,y-s*0.6);c.moveTo(x,y-s*0.45);c.lineTo(x+6,y-s*0.62);c.stroke();c.restore();}},
  {n:"strawberry",d:(c,x,y,s)=>{c.save();c.fillStyle="#d32f2f";c.beginPath();c.moveTo(x,y-s*0.35);c.quadraticCurveTo(x+s*0.45,y-s*0.1,x,y+s*0.45);c.quadraticCurveTo(x-s*0.45,y-s*0.1,x,y-s*0.35);c.fill();c.fillStyle="#2e7d32";c.beginPath();c.moveTo(x,y-s*0.4);c.lineTo(x+s*0.2,y-s*0.5);c.lineTo(x-s*0.2,y-s*0.5);c.closePath();c.fill();c.fillStyle="rgba(255,235,59,0.8)";for(let i=0;i<18;i++){const a=Math.random()*Math.PI*2;const rx=Math.cos(a)*s*0.25;const ry=Math.sin(a)*s*0.25;c.beginPath();c.arc(x+rx,y+ry,1.2,0,Math.PI*2);c.fill();}c.restore();}},
  {n:"grape",d:(c,x,y,s)=>{c.save();c.fillStyle="#7e57c2";for(let i=0;i<8;i++){const gx=x+(i%3-1)*s*0.18;const gy=y+Math.floor(i/3)*s*0.18;c.beginPath();c.arc(gx,gy, s*0.12,0,Math.PI*2);c.fill();}c.fillStyle="#2e7d32";c.fillRect(x-2,y-s*0.35,4,s*0.12);c.restore();}},
  {n:"tomato",d:(c,x,y,s)=>{c.save();c.fillStyle="#e53935";c.beginPath();c.arc(x,y,s*0.42,0,Math.PI*2);c.fill();c.fillStyle="#2e7d32";c.beginPath();c.moveTo(x,y-s*0.3);c.lineTo(x+s*0.18,y-s*0.12);c.lineTo(x,y);c.lineTo(x-s*0.18,y-s*0.12);c.closePath();c.fill();c.restore();}},
  {n:"orange",d:(c,x,y,s)=>{c.save();c.fillStyle="#fb8c00";c.beginPath();c.arc(x,y,s*0.4,0,Math.PI*2);c.fill();c.fillStyle="rgba(255,255,255,0.12)";for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2;const rx=Math.cos(a)*s*0.3;const ry=Math.sin(a)*s*0.3;c.beginPath();c.arc(x+rx,y+ry,0.8,0,Math.PI*2);c.fill();}c.restore();}},
  {n:"eggplant",d:(c,x,y,s)=>{c.save();c.fillStyle="#6a1b9a";c.beginPath();c.ellipse(x,y,s*0.28,s*0.45,0,0,Math.PI*2);c.fill();c.fillStyle="#2e7d32";c.beginPath();c.moveTo(x,y-s*0.45);c.lineTo(x+s*0.15,y-s*0.3);c.lineTo(x-s*0.15,y-s*0.3);c.closePath();c.fill();c.restore();}},
  {n:"cherry",d:(c,x,y,s)=>{c.save();c.fillStyle="#c62828";c.beginPath();c.arc(x-s*0.12,y+s*0.1,s*0.14,0,Math.PI*2);c.arc(x+s*0.12,y+s*0.1,s*0.14,0,Math.PI*2);c.fill();c.strokeStyle="#6d4c41";c.beginPath();c.moveTo(x-s*0.12,y+s*0.1);c.quadraticCurveTo(x-4,y-6,x,y-10);c.moveTo(x+s*0.12,y+s*0.1);c.quadraticCurveTo(x+4,y-6,x,y-10);c.stroke();c.restore();}},
  {n:"pear",d:(c,x,y,s)=>{c.save();c.fillStyle="#0d47a1";c.beginPath();c.ellipse(x,y+s*0.1,s*0.28,s*0.36,0,0,Math.PI*2);c.ellipse(x,y-s*0.18,s*0.18,s*0.24,0,0,Math.PI*2);c.fill();c.strokeStyle="#6d4c41";c.beginPath();c.moveTo(x,y-s*0.4);c.lineTo(x+6,y-s*0.55);c.stroke();c.restore();}}
 ];
}
const posTexts=[
 "You are a kind person",
 "Thank you",
 "You are a saviour",
 "You can do it",
 "You are a nice person",
 "Everything will go well believe it",
 "You will achieve what you want",
 "Thank you for being"
];
const endTexts=[
 "Don't give up, there's no shame in falling down! The true shame is to not stand up again!",
 "If you don't take risks, you can't create a future",
 "You are the person who will not go down without a fight",
 "Your strong Hafsa you can do it"
];
function showGameOver(){
 const stats="Score: "+score;
 const q=getNextQuote();
 const body= (q ? stats+"\n"+withName(q) : stats);
 overlay={title:"Game Over",text:body,buttonText:"Restart",start:elapsed,duration:120000};
 endMsgs=[];
 restartAt=elapsed+overlay.duration;
 setState(State.lost,"collision");
 triggerLossQuote();
 playGameOver();
}
function showAnnouncement(){
 const tA="Hafsa";
 const tB="Success is not final, failure is not fatal: It is the courage to continue that counts. - Winston Churchill";
 const tC="Remember, Hafsa, every challenge you face is an opportunity to grow stronger and wiser. Keep pushing forward with determination and positivity.";
 overlay={title:tA,text:tB+"\n"+tC,start:elapsed,duration:6400};
}
function wrapLines(c,text,maxWidth){
 const parts=text.split(/\n/);
 const lines=[];
 for(const p of parts){
  const words=p.split(/\s+/);
  let line="";
  for(const w of words){
   const test=line?line+" "+w:w;
   if(c.measureText(test).width<=maxWidth){
    line=test;
   }else{
    if(line)lines.push(line);
    line=w;
   }
  }
  if(line)lines.push(line);
 }
 return lines;
}
function drawOverlayBox(c,a,b){
 const data=typeof a==="object"?a:{title:a||"",text:b||""};
 const isMobile=window.innerWidth<768;
 const base=Math.floor(Math.min(canvas.width,canvas.height)*0.05);
 const bodyMin=isMobile?24:32;
 const bodySize=Math.max(bodyMin,base);
 const titleMin=36;
 const titleSize=Math.max(titleMin,Math.floor(bodySize*1.3));
 const maxW=Math.min(canvas.width*0.86, Math.max(320, canvas.width*0.8));
 const tLines=wrapLines(c,data.title||"",maxW);
 const bLines=wrapLines(c,data.text||"",maxW);
 const lineGap=Math.floor(bodySize*0.5);
 const btnH=data.buttonText?Math.max(56,Math.floor(bodySize*2.2)):0;
 const btnW=data.buttonText?Math.max(220,Math.floor(maxW*0.5)):0;
 const totalH=tLines.length*titleSize + bLines.length*bodySize + lineGap + 40 + (btnH?btnH+18:0);
 const bw=maxW+64;
 const bx=(canvas.width-bw)/2;
 const by=(canvas.height-totalH-40)/2;
 const bh=totalH+40;
 const r=16;
 c.save();
 c.globalAlpha=0.92;
 c.fillStyle="#0e1216";
 c.beginPath();
 c.moveTo(bx+r,by);
 c.lineTo(bx+bw-r,by);
 c.quadraticCurveTo(bx+bw,by,bx+bw,by+r);
 c.lineTo(bx+bw,by+bh-r);
 c.quadraticCurveTo(bx+bw,by+bh,bx+bw-r,by+bh);
 c.lineTo(bx+r,by+bh);
 c.quadraticCurveTo(bx,by+bh,bx,by+bh-r);
 c.lineTo(bx,by+r);
 c.quadraticCurveTo(bx,by,bx+r,by);
 c.fill();
 c.restore();
 c.save();
 c.textAlign="center";
 c.fillStyle="#ffffff";
 c.font=titleSize+"px system-ui";
 let y=by+28+titleSize;
 for(const t of tLines){c.fillText(t,canvas.width/2,y);y+=titleSize}
 y+=lineGap;
 c.font=bodySize+"px system-ui";
 for(const l of bLines){c.fillText(l,canvas.width/2,y);y+=bodySize}
 if(btnH){
  const rx=(canvas.width-btnW)/2;
  const ry=y+18;
  c.fillStyle="#1f6f2e";
  c.beginPath();
  c.moveTo(rx+12,ry);
  c.lineTo(rx+btnW-12,ry);
  c.quadraticCurveTo(rx+btnW,ry,rx+btnW,ry+12);
  c.lineTo(rx+btnW,ry+btnH-12);
  c.quadraticCurveTo(rx+btnW,ry+btnH,rx+btnW-12,ry+btnH);
  c.lineTo(rx+12,ry+btnH);
  c.quadraticCurveTo(rx,ry+btnH,rx,ry+btnH-12);
  c.lineTo(rx,ry+12);
  c.quadraticCurveTo(rx,ry,rx+12,ry);
  c.fill();
  c.fillStyle="#e8eaed";
  c.font=Math.max(bodySize,24)+"px system-ui";
  c.fillText(data.buttonText,canvas.width/2,ry+btnH*0.65);
  if(data===overlay){overlay.buttonRect={x:rx,y:ry,w:btnW,h:btnH}}
 }
 c.restore();
}
function sanitizeQuote(q){
 const t=String(q||"").trim();
 if(!t)return "";
 const words=t.split(/\s+/).slice(0,20);
 return words.join(" ");
}
 function loadQuotes(){
  try{const raw=localStorage.getItem("snake_user_quotes");quotesUser=Array.isArray(JSON.parse(raw))?JSON.parse(raw).map(sanitizeQuote).filter(Boolean):[]}catch(e){quotesUser=[]}
 quotesDefault=[
  "Keep going and trust yourself",
  "Small steps create big change",
  "Focus, breathe, and keep moving",
  "You are stronger than you think",
  "Progress over perfection every day",
  "Believe, act, and achieve",
  "Persistence beats resistance",
  "Your effort today matters"
 ];
}
function saveQuotes(){
 try{localStorage.setItem("snake_user_quotes",JSON.stringify(quotesUser))}catch(e){}
}
function getHybridQuotes(){
 const seen=new Set();
 const out=[];
 for(const q of quotesUser.concat(quotesDefault)){const s=sanitizeQuote(q);if(s&&!seen.has(s)){seen.add(s);out.push(s)}}
 return out;
}
function rotateQuote(){
 const pool=getHybridQuotes();
 if(!pool.length){if(quoteDisplay)quoteDisplay.textContent="";return}
 quoteIdx=(quoteIdx+1)%pool.length;
 if(quoteDisplay)quoteDisplay.textContent=withName(pool[quoteIdx]);
}
function resizeCanvas(){
 const availW=Math.floor(window.innerWidth);
 const topH=(topbar?.offsetHeight||0);
 const availH=Math.floor(window.innerHeight - topH);
 const s=Math.max(8, Math.floor(Math.min(availW/baseCols, availH/baseRows)));
 size=s;
 cols=Math.floor(availW/size);
 rows=Math.floor(availH/size);
 canvas.width=cols*size;
 canvas.height=rows*size;
 if(playArea){playArea.style.width=canvas.width+"px";playArea.style.height=canvas.height+"px"}
 initGrass();
}
function tryFullscreen(){
 const de=document.documentElement;
 const r=de.requestFullscreen||de.webkitRequestFullscreen||de.msRequestFullscreen||de.mozRequestFullScreen;
 if(r)r.call(de);
}
function placeFruit(){
const used=new Set(snake.map(p=>p.y*cols+p.x));
let i=rnd(cols*rows);
while(used.has(i))i=rnd(cols*rows);
fruit=toXY(i);
 fruit.kind=rnd(fruitKinds.length);
}
function setDir(nx,ny){
if(nx===-dir.x&&ny===-dir.y)return;
nextDir={x:nx,y:ny};
}
function update(dt){
acc+=dt;
elapsed+=dt;
 if(gameState===State.playing && elapsed>=nextSpeedUpAt){
  stepMs=Math.max(minStepMs,stepMs-8);
  nextSpeedUpAt+=speedIntervalMs;
 }
while(acc>=stepMs){
acc-=stepMs;
dir=nextDir;
const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
 const near=Math.min(head.x,cols-1-head.x,head.y,rows-1-head.y);
if(!inside(head)||snake.some(s=>eq(s,head))){
 playing=false;
 showGameOver();
 console.log("[Loss] collision at",head,"score=",score);
 return;
}
snake.unshift(head);
if(eq(head,fruit)){
score+=1;
if(scoreEl)scoreEl.textContent=String(score);
 if(scoreTop)scoreTop.textContent=String(score);
grow+=1;
 for(let i=0;i<14;i++){
  const a=Math.random()*Math.PI*2;
  const s=0.8+Math.random()*1.8;
  particles.push({x:fruit.x*size+size/2,y:fruit.y*size+size/2,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:600});
 }
 stepMs=Math.max(minStepMs,stepMs-fruitBoostMs);
 const prev=snake[1]||{x:head.x-dir.x,y:head.y-dir.y};
 const hx=head.x*size+size/2;
 const hy=head.y*size+size/2;
 const nx=prev.x*size+size/2;
 const ny=prev.y*size+size/2;
 const txv=hx-nx;
 const tyv=hy-ny;
 const hlen=Math.max(1,Math.hypot(txv,tyv));
 const hpx=-tyv/hlen;
 const hpy=txv/hlen;
 const tx=hx+hpx*size*0.7;
 const ty=hy+hpy*size*0.2;
 lastPos=pickIdx(posTexts,lastPos);
 const msg=withName(posTexts[lastPos]);
 const dur=2000+rnd(1000);
 if(elapsed-lastFruitMsgTs>400){
  floats.push({text:msg,x:tx,y:ty,start:elapsed,duration:dur});
  lastFruitMsgTs=elapsed;
 }
 if(score>high){high=score;writeHigh()}
 playEat();
 placeFruit();
}
if(grow>0){
grow-=1;
}else{
snake.pop();
}
}
}
function draw(){
ctx.clearRect(0,0,canvas.width,canvas.height);
 if(grass)ctx.drawImage(grass,0,0);
ctx.shadowColor="#69f0ae";
ctx.shadowBlur=12;
const amp=3;
for(let i=snake.length-1;i>=0;i--){
 const b=snake[i];
 const cx=b.x*size+size/2;
 const cy=b.y*size+size/2;
 const prev=i>0?snake[i-1]:b;
 const nx=prev.x*size+size/2;
 const ny=prev.y*size+size/2;
 const tx=cx-nx;
 const ty=cy-ny;
 const len=Math.max(1,Math.hypot(tx,ty));
 const px=-ty/len;
 const py=tx/len;
 const w=i/(snake.length-1);
 const r=size*(0.45-0.18*w);
 const sft=Math.sin(elapsed*0.02+i*0.4)*amp;
 const ox=cx+px*sft;
 const oy=cy+py*sft;
 const hue=110+10*Math.sin(i*0.5);
 ctx.fillStyle=`hsl(${hue},45%,${40-12*w}%)`;
 ctx.beginPath();
 ctx.arc(ox,oy,r,0,Math.PI*2);
 ctx.fill();
}
const hx=snake[0].x*size+size/2;
const hy=snake[0].y*size+size/2;
const hnx=snake[1]?snake[1].x*size+size/2:hx-dir.x*size;
const hny=snake[1]?snake[1].y*size+size/2:hy-dir.y*size;
const htx=hx-hnx;
const hty=hy-hny;
const hlen=Math.max(1,Math.hypot(htx,hty));
const hpx=-hty/hlen;
const hpy=htx/hlen;
const hr=size*0.5;
const heye=size*0.08;
ctx.fillStyle="#2e7d32";
ctx.beginPath();
ctx.arc(hx,hy,hr,0,Math.PI*2);
ctx.fill();
ctx.fillStyle="#fff";
ctx.beginPath();
ctx.arc(hx+hpx*hr*0.35,hy+hpy*hr*0.35,heye,0,Math.PI*2);
ctx.arc(hx-hpx*hr*0.35,hy-hpy*hr*0.35,heye,0,Math.PI*2);
ctx.fill();
ctx.fillStyle="#000";
ctx.beginPath();
ctx.arc(hx+hpx*hr*0.35,hy+hpy*hr*0.35,heye*0.5,0,Math.PI*2);
ctx.arc(hx-hpx*hr*0.35,hy-hpy*hr*0.35,heye*0.5,0,Math.PI*2);
ctx.fill();
if(Math.sin(elapsed*0.02)>0.92){
 ctx.strokeStyle="#c62828";
 ctx.lineWidth=2;
 ctx.beginPath();
 ctx.moveTo(hx+dir.x*hr*0.8,hy+dir.y*hr*0.8);
 ctx.lineTo(hx+dir.x*hr*1.3,hy+dir.y*hr*1.3);
 ctx.moveTo(hx+dir.x*hr*1.3,hy+dir.y*hr*1.3);
 ctx.lineTo(hx+dir.x*hr*1.55+hpx*2,hy+dir.y*hr*1.55+hpy*2);
 ctx.moveTo(hx+dir.x*hr*1.3,hy+dir.y*hr*1.3);
 ctx.lineTo(hx+dir.x*hr*1.55-hpx*2,hy+dir.y*hr*1.55-hpy*2);
 ctx.stroke();
}
ctx.save();
for(let i=floats.length-1;i>=0;i--){
 const f=floats[i];
 const t=(elapsed-f.start)/f.duration;
 if(t>=1){floats.splice(i,1);continue}
 const alpha=1-Math.min(1,t);
 const oy=f.y-30*t;
 ctx.globalAlpha=alpha;
 ctx.fillStyle="#fff";
 ctx.textAlign="center";
const isMobileMsg=window.innerWidth<768;
const msgMin=isMobileMsg?24:32;
ctx.font=Math.max(Math.floor(size*0.7),msgMin)+"px system-ui";
 ctx.fillText(f.text,f.x,oy);
}
ctx.restore();
ctx.shadowColor="transparent";
 ctx.save();
 for(let i=tapEffects.length-1;i>=0;i--){
  const e=tapEffects[i];
  const t=(elapsed-e.start)/500;
  if(t>=1){tapEffects.splice(i,1);continue}
  const r=size*(1+t*2);
  ctx.globalAlpha=0.6*(1-t);
  ctx.strokeStyle="#ffeb3b";
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.arc(e.x,e.y,r,0,Math.PI*2);
  ctx.stroke();
 }
 ctx.restore();
const pulse=1+0.25*Math.sin(elapsed*0.01);
const fs=size*pulse;
const fx=fruit.x*size+(size-fs)/2;
const fy=fruit.y*size+(size-fs)/2;
fruitKinds[fruit.kind].d(ctx,fx+fs/2,fy+fs/2,fs);
ctx.globalAlpha=1;
for(let i=particles.length-1;i>=0;i--){
 const p=particles[i];
 const t=1-p.life/600;
 ctx.fillStyle=`rgba(255,82,82,${1-t})`;
 ctx.beginPath();
 ctx.arc(p.x,p.y,2+t*2,0,Math.PI*2);
 ctx.fill();
 p.x+=p.vx;
 p.y+=p.vy;
 p.vy+=0.02;
 p.life-=16;
 if(p.life<=0)particles.splice(i,1);
}
if(overlay){
 const t=(elapsed-overlay.start)/overlay.duration;
 const a=Math.min(1,Math.max(0,t))*0.85;
 ctx.save();
 ctx.globalAlpha=a;
 ctx.fillStyle="#000";
 ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.restore();
 drawOverlayBox(ctx,overlay);
}
 if(gameState===State.paused){
  drawOverlayBox(ctx,{title:"Paused",text:" ",buttonText:"Resume"});
 }
 if(gameState===State.init&&!playing){
  drawOverlayBox(ctx,{title:"Hafsa Let's Go",text:"Double-tap to start"});
 }
}
function loop(ts){
if(!last)last=ts;
const dt=ts-last;
last=ts;
if(playing)update(dt);
draw();
 if(gameState===State.playing&&elapsed>=nextQuoteAt){scheduleGameplayQuote()}
if(overlay && !restartAt && elapsed>=overlay.start+overlay.duration){overlay=null}
 if(restartAt&&elapsed>=restartAt){reset();start();overlay=null;restartAt=null}
requestAnimationFrame(loop);
let overlayTapTs=0;
if(tapOverlay){
 tapOverlay.addEventListener('click',()=>{
  const now=performance.now();
  if(overlayTapTs && now-overlayTapTs<=doubleTapThreshold){
   tapOverlay.style.transition='opacity .18s ease';
   tapOverlay.style.opacity='0';
   setTimeout(()=>{tapOverlay.remove();frame?.classList.add('active');reset();start();},200);
  }
  overlayTapTs=now;
 });
}
}
function start(){
playing=true;
 tryFullscreen();
 nextQuoteAt=elapsed+gameQuoteIntervalMs;
 setState(State.playing,"start");
 playStart();
 showStartCue();
}
function pause(){
playing=false;
 setState(State.paused,"pause");
}
btnStart?.addEventListener("click",()=>{if(!playing&&snake.length===0)reset();if(!snake.length)reset();start()});
btnPause?.addEventListener("click",()=>pause());
document.addEventListener("keydown",e=>{
const k=e.key.toLowerCase();
if(k==="arrowup"||k==="w")setDir(0,-1);
else if(k==="arrowdown"||k==="s")setDir(0,1);
else if(k==="arrowleft"||k==="a")setDir(-1,0);
else if(k==="arrowright"||k==="d")setDir(1,0);
else if(k===" ")playing=!playing;
else if(k==="enter"){if(gameState===State.lost||gameState===State.init)safeRestart()}
});
let t0=null;
canvas.addEventListener("touchstart",e=>{const t=e.touches[0];t0={x:t.clientX,y:t.clientY};e.preventDefault();},{passive:false});
canvas.addEventListener("touchmove",e=>{const t=e.touches[0];const r=canvas.getBoundingClientRect();const x=t.clientX-r.left;const y=t.clientY-r.top;},{passive:true});
canvas.addEventListener("touchend",e=>{if(!t0)return;e.preventDefault();const t=e.changedTouches[0];const now=performance.now();const r=canvas.getBoundingClientRect();const cx=t.clientX-r.left;const cy=t.clientY-r.top;const dx=t.clientX-t0.x;const dy=t.clientY-t0.y;const ax=Math.abs(dx),ay=Math.abs(dy);const th=Math.max(18,Math.floor(size*0.25));if(ax>ay&&ax>th)setDir(dx>0?1:-1,0);else if(ay>ax&&ay>th)setDir(0,dy>0?1:-1);tapEffects.push({x:cx,y:cy,start:elapsed});
 if(overlay && overlay.buttonRect){const b=overlay.buttonRect;const inside=cx>=b.x && cx<=b.x+b.w && cy>=b.y && cy<=b.y+b.h; if(inside){ if(lastTapTs && now-lastTapTs<=doubleTapThreshold){safeRestart()} }}
 if(lastTapTs && now-lastTapTs<=doubleTapThreshold){ if(gameState===State.init){safeRestart()}else if(gameState===State.lost){safeRestart()}else if(gameState===State.paused){playing=true;setState(State.playing,"resume")} }
 lastTapTs=now;lastTapPos={x:cx,y:cy};t0=null;},{passive:false});
btnAddQuote?.addEventListener("click",()=>{const s=sanitizeQuote(quoteInput?.value||"");if(s){quotesUser.push(s);saveQuotes();quoteInput.value="";rotateQuote()}});
quoteInput?.addEventListener("keydown",e=>{if(e.key==="Enter"){const s=sanitizeQuote(quoteInput?.value||"");if(s){quotesUser.push(s);saveQuotes();quoteInput.value="";rotateQuote()}}});
window.SnakeAPI={start,pause,reset,addQuote:(q)=>{const s=sanitizeQuote(q);if(s){quotesUser.push(s);saveQuotes();rotateQuote()}}};
soundToggle?.addEventListener("change",()=>{audioOn=!!soundToggle.checked});
soundBtn?.addEventListener("click",()=>{audioOn=!audioOn;soundBtn.textContent=audioOn?"🔊":"🔈"});
closeBtn?.addEventListener("click",()=>{pause()});
quoteRate?.addEventListener("input",()=>{const v=Number(quoteRate.value);gameQuoteIntervalMs=v*1000;quoteRateLabel.textContent=v+"s"});
function readHigh(){try{high=Number(localStorage.getItem("snake_high")||0)}catch(e){high=0}if(highEl)highEl.textContent=String(high)}
function writeHigh(){try{localStorage.setItem("snake_high",String(high))}catch(e){}if(highEl)highEl.textContent=String(high)}
resizeCanvas();
reset();
initGrass();
initFruits();
window.addEventListener("resize",()=>resizeCanvas());
window.addEventListener("orientationchange",()=>resizeCanvas());
 loadQuotes();
 updateQuoteVisibility();
 readHigh();
requestAnimationFrame(loop);
canvas.addEventListener("click",e=>{const now=performance.now();const r=canvas.getBoundingClientRect();const cx=e.clientX-r.left;const cy=e.clientY-r.top;tapEffects.push({x:cx,y:cy,start:elapsed});if(overlay && overlay.buttonRect){const b=overlay.buttonRect;const inside=cx>=b.x && cx<=b.x+b.w && cy>=b.y && cy<=b.y+b.h;if(inside){if(lastTapTs && now-lastTapTs<=doubleTapThreshold){safeRestart()}}}if(lastTapTs && now-lastTapTs<=doubleTapThreshold){ if(gameState===State.init){safeRestart()}else if(gameState===State.lost){safeRestart()}else if(gameState===State.paused){playing=true;setState(State.playing,"resume")} }lastTapTs=now});
function playStart(){
 playEat();
 setTimeout(()=>beep(880,0.09,"sine",0.06),60);
}
function showStartCue(){
 const x=canvas.width/2;
 const y=canvas.height*0.15;
 floats.push({text:"Let's go Hafsa!",x,y,start:elapsed,duration:1600});
}
import {db,prefs,earn,save,finish} from '../store.js'
import {burst,toast} from '../ui.js'
import {sound} from '../audio.js'
import {rack,R,ball,cast,reflect,step,unit,rails,pockets,computer} from './pool-engine.js'
const colors=['#fffef7','#ffbe25','#265ccd','#de3330','#733ca6','#ff7624','#078753','#962444','#110f19']
const cues=[['Maple',0,4,4,4,5],['Glacier',140,5,8,6,7],['Copper',280,9,6,8,7],['Onyx',520,10,10,10,10]]
const type=n=>n>8?1:0,clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
function renderer(canvas){
 const c=canvas.getContext('2d')
 c.scale(3,3)
 const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function line(x,y,u,v,color,width=1,dash=[]){
  c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();c.setLineDash([])
 }
 function sphere(b){
  const {x,y,n,m}=b,tint=colors[n>8?n-8:n]
  c.save();c.translate(x,y);c.scale(b.drop??1,b.drop??1)
  disk(.8,1.7,R+.6,'#0820197a');disk(0,0,R,n>8?'white':tint);c.clip()
  if(n>8){
   // Project visible portions of the spherical stripe using the rotating latitude axis.
   c.fillStyle=tint
   for(let i=-19;i<19;i++){
    const v=(i+.5)/19,h=Math.sqrt(1-v*v)
    let first=null
    for(let j=-19;j<=19;j++){
     const u=j/19,inside=Math.abs(u)<=h&&Math.abs(m[3]*u+m[4]*v+m[5]*Math.sqrt(Math.max(0,1-u*u-v*v)))<.57
     if(inside&&first===null)first=j
     if((!inside||j===19)&&first!==null){c.fillRect(first/2,i/2,(j-first)/2,.7);first=null}
    }
   }
  }
  if(n){
   const side=m[8]>=0?1:-1
   c.save();c.transform(m[0]*side,m[1]*side,m[3],m[4],side*R*m[6],side*R*m[7])
   disk(0,0,5,'white');c.fillStyle='#101420';c.textAlign='center';c.font='bold 7px Arial';c.fillText(n,0,2.5);c.restore()
  }
  const g=c.createRadialGradient(-3,-4,0,0,0,R)
  g.addColorStop(0,'#ffffffad');g.addColorStop(.26,'#ffffff16');g.addColorStop(.65,'#0000');g.addColorStop(1,'#0008');disk(0,0,R,g)
  c.restore()
 }
 const wood=c.createLinearGradient(0,0,360,0)
 for(let i=0;i<=12;i++)wood.addColorStop(i/12,i%2?'#c28049':'#62331b')
 c.fillStyle=wood;c.fillRect(0,0,360,640)
 const felt=c.createRadialGradient(180,300,5,180,300,340)
 felt.addColorStop(0,'#1eab78');felt.addColorStop(1,'#085e46')
 c.fillStyle=felt;c.fillRect(12,12,336,616)
 c.lineCap='round'
 for(const [x,y,u,v] of rails){line(x,y,u,v,'#073f32',12);line(x,y,u,v,'#146046',9)}
 for(const x of [6,354])for(let y=95;y<600;y+=75)if(y!==320)disk(x,y,1.7,'#f4d6a2')
 for(const [x,y] of pockets){disk(x,y,17,'#4e3524');disk(x,y,15,'#07120f')}
 const base=document.createElement('canvas');base.width=1080;base.height=1920;base.getContext('2d').drawImage(canvas,0,0)
 return function draw(balls,angle,power,spin,limit,breakShot,aim,call,need){
  c.drawImage(base,0,0,360,640)
  if(breakShot)line(30,466,330,466,'#fffa',1,[4,7])
  if(need)for(const [i,[x,y]] of pockets.entries()){
   c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.strokeStyle=i===call?'#ffdf56':'#fff';c.lineWidth=i===call?4:1.5;c.stroke()
  }
  if(aim){
   const cue=balls[0],{x,y}=cue,dx=Math.cos(angle),dy=Math.sin(angle)
   const h=cast(x,y,dx,dy,balls,cue)
   function path(u,v,a,b,color,side,skip,reach=limit){
    const t=cast(u,v,a,b,balls.filter(x=>x!==cue),skip,reach)
    line(u,v,t.x,t.y,color,1.6)
    if(t.kind==='rail'){
     const [rx,ry]=unit(...reflect(a,b,t.nx,t.ny,side))
     const end=cast(t.x,t.y,rx,ry,balls.filter(x=>x!==cue),skip,Math.min(reach-t.t,limit))
     line(t.x,t.y,end.x,end.y,color,1.4,[3,4])
    }
   }
   line(x,y,h.x,h.y,'#fff',1.6,[1,5])
   c.beginPath();c.arc(h.x,h.y,R,0,Math.PI*2);c.strokeStyle='#fff';c.lineWidth=1.4;c.stroke()
   if(h.kind==='ball'){
    const a=-h.nx,b=-h.ny,q=dx*a+dy*b
    path(h.b.x,h.b.y,a,b,'#ffe079',0,h.b)
    const tx=dx-a*q+spin.top*dx*.35,ty=dy-b*q+spin.top*dy*.35
    if(Math.hypot(tx,ty)>.01)path(h.x,h.y,...unit(tx,ty),'#ceffff',spin.side,h.b,limit*.52)
   }else if(h.kind==='rail')path(h.x,h.y,...unit(...reflect(dx,dy,h.nx,h.ny,spin.side)),'#bbfff4',0,cue)
   const d=16+power*65
   line(x-dx*d,y-dy*d,x-dx*(d+170),y-dy*(d+170),'#482211',6)
   line(x-dx*d,y-dy*d,x-dx*(d+97),y-dy*(d+97),'#ffe2a8',4)
   line(x-dx*d,y-dy*d,x-dx*(d+4),y-dy*(d+4),'#74e6ef',4)
  }
  for(const b of balls)if(!b.off||b.drop>0)sphere(b)
 }
}
export function pool(root){
 const $=s=>root.querySelector(s)
 const account=db.pool??={owned:[0],cue:0}
 let raf,aiTimer,clock,closed=false
 function cancel(){cancelAnimationFrame(raf);clearTimeout(aiTimer);clearInterval(clock)}
 function lobby(){
  cancel()
  const select=(id,list)=>`<select id="${id}">${list.map(x=>`<option ${x===prefs[id]?'selected':''}>${x}</option>`).join('')}</select>`
  root.innerHTML=`<div class="board poolLobby stack"><h2>Eight ball</h2><label>Table${select('match',['VS AI','Pass & play','Free practice'])}</label>
   <div class="lifePair"><label>AI level${select('skill',['Casual','Medium','Pro'])}</label><label>Stake${select('stake',['Free','25','100','500'])}</label></div>
   <small>Player 1 risks the stake and takes 2× for winning. Practice is free. Leaving forfeits the stake.</small>
   <button class="primary" id="rack">Rack up</button><b>Cue shop</b>
   ${cues.map(([name,price,f,a,s,t],i)=>`<button class="cueShop" data-cue="${i}"><span>${name}<small>Force ${f} · Aim ${a} · Spin ${s} · Time ${t}</small></span>${account.cue===i?'✓':account.owned.includes(i)||prefs.sandbox?'Equip':'◈ '+price}</button>`).join('')}</div>`
  root.querySelectorAll('select').forEach(s=>s.onchange=()=>{prefs[s.id]=s.value;save()})
  root.querySelectorAll('[data-cue]').forEach(b=>b.onclick=()=>{
   const i=+b.dataset.cue
   if(!account.owned.includes(i)&&!prefs.sandbox){
    if(!earn(-cues[i][1]))return toast('Earn more coins to unlock this cue')
    account.owned.push(i)
   }
   account.cue=i;save();lobby()
  })
  $('#rack').onclick=()=>{
   const mode=$('#match').selectedIndex,stake=mode===2?0:Number($('#stake').value)||0
   if(!earn(-stake))return toast('Not enough coins')
   play(mode,$('#skill').selectedIndex,stake)
  }
 }
 function play(mode,level,wager){
  const free=mode===2,ai=mode===0,balls=rack(),cue=balls[0]
  const [,,force,aim,spinStat,time]=cues[prefs.sandbox||account.owned.includes(account.cue)?account.cue:0]
  let turn=0,group=null,angle=-Math.PI/2,power=0,hand=true,opening=true,shot,over=false,call=-1,deadline,combo=0,best=0,shots=0
  const spin={top:0,side:0}
  const own=()=>group===null?null:(group+turn)%2
  function targets(){
   const all=balls.filter(b=>!b.off&&b.n&&b.n!==8&&(free||group===null||type(b.n)===own()))
   return all.length?all:balls.filter(b=>!b.off&&b.n===8)
  }
  const need=()=>targets()[0]?.n===8,bot=()=>ai&&turn===1,can=()=>!shot&&!over&&!bot()
  root.innerHTML=`<div class="board billiards"><div class="between"><b id="who"></b><output id="time"></output><button id="spin" aria-label="Set spin"><i></i></button><button id="menu">Exit</button></div>
  <div class="poolStage"><button id="power" aria-label="Pull down for power">↓</button><canvas width="1080" height="1920" class="poolCanvas"></canvas><button id="fine" aria-label="Fine tune aim">±</button></div><div id="say"></div>
  <div class="spinSheet" hidden><h3>Follow</h3><button id="dot" aria-label="Choose spin"><i></i></button><h3>Draw</h3><button class="soft" id="center">Center</button><button class="primary" id="done">Done</button></div></div>`
  const table=$('canvas'),paint=renderer(table),say=$('#say')
  const draw=()=>paint(balls,angle,power,spin,free?1300:95+aim*63,opening,!shot&&!over,call,!shot&&!over&&need())
  function dots(){for(const el of root.querySelectorAll('i')){el.style.left=50+spin.side*40+'%';el.style.top=50-spin.top*40+'%'}}
  function reset(){power=spin.side=spin.top=0;$('#power').style.setProperty('--pull','0%');dots();$('.spinSheet').hidden=true}
  function position(x,y){
   if(x<30||x>330||y<(opening?466:30)||y>610||balls.some(b=>b.n&&!b.off&&Math.hypot(x-b.x,y-b.y)<2*R+.2))return false
   Object.assign(cue,ball(0,x,y));return true
  }
  function ready(reason=''){
   reset();call=-1;shot=null
   deadline=Date.now()+(18+time*3)*1000
   $('#who').textContent=(free?'Practice':bot()?'AI':'P'+(turn+1))+' · '+(need()?'Eight':group===null?'Open table':own()?'Stripes':'Solids')
   say.textContent=reason+(need()?'Tap a pocket for the 8':hand?'Drag white to place · Aim, then pull ↓':'Drag to aim · Pull left bar down')
   draw()
   if(bot()){
    const choice=computer(balls,targets(),level)
    angle=choice.angle;call=choice.p;draw()
    aiTimer=setTimeout(()=>fire(choice.speed),1000)
   }
  }
  function foul(reason){
   if(!free)turn=1-turn
   opening=false;hand=true;combo=0
   if(cue.off||!position(cue.x,cue.y)){
    for(let i=0;i<120;i++)if(position(180+(i%10-5)*23,470-Math.floor(i/10)*25))break
   }
   ready(reason+' · ')
  }
  function resolve(){
   const {first,sunk,rail,legal}=shot
   const foulText=cue.off?'Scratch':!first?'No contact':!legal.includes(first)?'Wrong first ball':!rail&&!sunk.length?'No rail':''
   opening=false
   if(sunk.includes(8)){
    const good=!foulText&&legal.includes(8)&&balls.find(b=>b.n===8).pocket===call
    const winner=good?turn:1-turn,win=free?good:winner===0
    const coins=win?(wager?2*wager:free?15:ai?35+25*level:25):0
    over=true;shot=null;draw();finish('pool',win,win?Math.max(1,500+best*30-shots*4):0,best,coins)
    say.textContent=(free?good?'Table clear':'Illegal eight':(winner===1&&ai?'AI':'Player '+(winner+1))+' wins')+(coins?' · +'+coins:'')
    $('#menu').textContent='Again';if(win)burst(table);return
   }
   if(foulText)return foul(foulText)
   if(!free&&group===null&&sunk.length)group=(type(sunk[0])+turn)%2
   const kept=sunk.some(n=>free||type(n)===own())
   combo=kept?combo+1:0;best=Math.max(best,combo)
   if(!kept&&!free)turn=1-turn
   ready(combo?'×'+combo+' · ':'')
  }
  function fire(speed){
   if(over||shot||closed)return
   if(need()&&call<0){say.textContent='Call a pocket first';reset();draw();return}
   hand=false;shots++;shot={sunk:[],first:0,rail:false,legal:targets().map(b=>b.n)}
   cue.vx=Math.cos(angle)*speed;cue.vy=Math.sin(angle)*speed
   const scale=.45+.085*spinStat
   cue.rx=cue.vx*spin.top*scale*1.45;cue.ry=cue.vy*spin.top*scale*1.45;cue.z=spin.side*speed*scale
   reset();sound('hit');say.textContent='';let last=performance.now(),hitAt=0
   function frame(now){
    const moving=step(balls,shot,Math.max(1/240,(now-last)/1000));last=now
    if(shot.hit&&now-hitAt>70){sound('clack');hitAt=now;shot.hit=false}
    draw()
    if(moving)raf=requestAnimationFrame(frame);else resolve()
   }
   raf=requestAnimationFrame(frame)
  }
  function drag(el,begin,move,end){
   let active=null
   el.onpointerdown=e=>{if(!can()||!e.isPrimary)return;el.setPointerCapture(e.pointerId);active=e;begin(e)}
   el.onpointermove=e=>{if(active&&can()&&active.pointerId===e.pointerId)move(e,active)}
   el.onpointerup=e=>{if(active&&can())end?.(e);active=null}
   el.onpointercancel=()=>{active=null;power=0;$('#power').style.setProperty('--pull','0%');draw()}
  }
  function at(e){const r=table.getBoundingClientRect();return [(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*640/r.height]}
  let placing,calling,original
  function aimAt(e){
   const [x,y]=at(e)
   if(placing)position(x,y)
   else if(!calling)angle=Math.atan2(y-cue.y,x-cue.x)
   draw()
  }
  drag(table,e=>{
   const [x,y]=at(e),p=pockets.findIndex(([a,b])=>Math.hypot(x-a,y-b)<28)
   calling=need()&&p>=0;if(calling)call=p
   placing=hand&&Math.hypot(x-cue.x,y-cue.y)<20
   if(!placing)aimAt(e)
  },aimAt)
  drag($('#fine'),()=>original=angle,(e,a)=>{angle=original+(e.clientY-a.clientY)*.0005;draw()})
  function pull(e,a){power=clamp((e.clientY-a.clientY)/($('#power').clientHeight*.72),0,1);$('#power').style.setProperty('--pull',power*100+'%');say.textContent='Power '+Math.round(power*100)+'%';draw()}
  drag($('#power'),()=>power=0,pull,()=>{if(power>.035)fire(power*(1000+force*65));else{reset();draw()}})
  function dot(e){
   const r=$('#dot').getBoundingClientRect(),x=((e.clientX-r.left)/r.width-.5)*2.3,y=(.5-(e.clientY-r.top)/r.height)*2.3,d=Math.max(1,Math.hypot(x,y))
   spin.side=x/d;spin.top=y/d;dots();draw()
  }
  drag($('#dot'),dot,dot)
  $('#spin').onclick=()=>{if(can())$('.spinSheet').hidden=false}
  $('#center').onclick=()=>{spin.top=spin.side=0;dots();draw()}
  $('#done').onclick=()=>$('.spinSheet').hidden=true
  $('#menu').onclick=()=>{if(over||!wager||confirm('Forfeit the stake?'))lobby()}
  clock=setInterval(()=>{
   const t=Math.ceil((deadline-Date.now())/1000)
   $('#time').textContent=free||shot||over?'':Math.max(t,0)+'s'
   if(!free&&can()&&t<=0)foul('Time')
  },250)
  ready()
 }
 lobby()
 return ()=>{closed=true;cancel()}
}

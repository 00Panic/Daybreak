import {db,prefs,save,finish} from '../store.js'
import {shuffle,burst} from '../ui.js'
import {sound} from '../audio.js'
const pieces=['1111','11/11','010/111','011/110','110/011','100/111','001/111'].map(s=>s.split('/').map(x=>[...x].map(Number)))
const colors=['#68ead6','#ffd785','#b89cff','#95e98f','#fc8791','#71a2ff','#ffa762']
const W=11,H=21,blank=()=>Array(W).fill(0)
export const bag=()=>shuffle([0,1,2,3,4,5,6])
export function sprint(root){
 let grid,q,held,used,p,score,lines,combo,best,time,run=false,paused=false,raf,last,gravity,lock,flash,delay,start
 const race=()=>prefs.stack!=='Endless'
 root.innerHTML=`<div class="board stackGame"><div class="actions"><button data-a="40 lines">40 lines</button><button data-a="Endless">Endless</button><button data-a="Pause">Pause</button></div><div class="stackCourt"><canvas width="440" height="840"></canvas><aside><b>Hold</b><canvas width="92" height="60"></canvas><b>Next</b><canvas width="92" height="180"></canvas><output></output><button data-a="Keys">Keys</button></aside></div>
 <div class="actions"><button data-a="Hold">Hold</button><button data-a="Drop">Drop</button><button data-a="Start" class="primary">Start</button></div>
 <div class="actions" id="keys">${['←','↻','↓','→'].map(x=>`<button data-a="${x}">${x}</button>`).join('')}</div><small>Tap to rotate · Swipe to move · Flick down to drop</small></div>`
 const [board,slot,next]=root.querySelectorAll('canvas'),ctx=board.getContext('2d'),out=root.querySelector('output'),play=root.querySelector('[data-a=Start]'),keys=root.querySelector('#keys')
 function reset(){
  cancelAnimationFrame(raf);run=paused=false;grid=Array.from({length:H},blank);q=bag();held=null;score=lines=combo=best=time=lock=gravity=0;flash=[]
  spawn();paint();play.hidden=false;play.textContent='Start';keys.style.display=prefs.stackKeys===false?'none':'flex'
  root.querySelectorAll('.actions:first-child button').forEach(b=>b.classList.toggle('primary',b.dataset.a===(prefs.stack||'40 lines')))
 }
 function spawn(k=q.shift()){
  if(q.length<4)q.push(...bag())
  p={k,a:pieces[k],x:Math.floor((W-pieces[k][0].length)/2),y:0};used=false;gravity=lock=0
  if(bad(p))end(false)
 }
 function cells(o,fn){o.a.forEach((row,y)=>row.forEach((v,x)=>{if(v)fn(o.x+x,o.y+y)}))}
 function bad(o){let hit=false;cells(o,(x,y)=>{if(x<0||x>=W||y>=H||y<0||grid[y][x])hit=true});return hit}
 function move(dx,dy){const test={...p,x:p.x+dx,y:p.y+dy};if(bad(test))return false;p=test;return true}
 function rotate(){
  const a=p.a[0].map((_,i)=>p.a.map(r=>r[i]).reverse())
  for(const [dx,dy] of [[0,0],[1,0],[-1,0],[2,0],[-2,0],[0,-1],[0,-2]]){
   const test={...p,x:p.x+dx,y:p.y+dy,a}
   if(!bad(test)){p=test;return}
  }
 }
 function place(){
  cells(p,(x,y)=>grid[y][x]=p.k+1)
  flash=grid.flatMap((r,i)=>r.every(Boolean)?[i]:[])
  if(flash.length){delay=155;sound('coin')}
  else{combo=0;spawn();sound('clack')}
 }
 function end(win){
  run=false;cancelAnimationFrame(raf)
  const price=win?100+Math.max(0,150-Math.floor(time/1000)):Math.min(90,lines*2)
  if(win)db.sprintBest=Math.min(db.sprintBest||Infinity,time)
  finish('stack',win||!race()&&lines>=10,score,best,price)
  paint();play.hidden=false;play.textContent='Replay'
  out.textContent+=(win?'\nClear!':'\nFull')+'\n+'+price
  if(win)burst(board)
 }
 function tile(c,x,y,size,k,ghost=false){
  c.fillStyle=ghost?'#ffffff25':colors[k];c.strokeStyle=ghost?colors[k]:'#101937'
  c.beginPath();c.roundRect(x+1,y+1,size-2,size-2,size*.21);c.fill();c.stroke()
  if(!ghost){c.fillStyle='#fff7';c.fillRect(x+size*.2,y+size*.17,size*.55,size*.08)}
 }
 function preview(canvas,list){
  const c=canvas.getContext('2d');c.clearRect(0,0,92,canvas.height)
  list.forEach((k,i)=>{if(k!=null)cells({x:0,y:0,a:pieces[k]},(x,y)=>tile(c,46+(x-pieces[k][0].length/2)*20,10+i*60+y*20,20,k))})
 }
 function paint(){
  ctx.fillStyle='#0b1531';ctx.fillRect(0,0,440,840)
  grid.forEach((r,y)=>r.forEach((v,x)=>{
   if(v)tile(ctx,x*40,y*40,40,v-1)
   else{ctx.fillStyle='#ffffff1c';ctx.fillRect(x*40+18,y*40+18,3,3)}
  }))
  if(!flash.length){
   const ghost={...p};while(!bad({...ghost,y:ghost.y+1}))ghost.y++
   for(const o of [ghost,p])cells(o,(x,y)=>tile(ctx,x*40,y*40,40,o.k,o===ghost))
  }else{ctx.fillStyle='#fff';for(const y of flash)ctx.fillRect(0,y*40,440,40)}
  preview(slot,[held]);preview(next,q.slice(0,3))
  out.textContent=`${paused?'Paused':'Lines'}\n${lines}${race()?'/40':''}\n${(time/1000).toFixed(1)}s\nScore\n${score}\n×${combo}${db.sprintBest?'\nBest\n'+(db.sprintBest/1000).toFixed(1)+'s':''}`
 }
 function loop(now){
  if(!run||paused)return
  const dt=Math.min(150,now-last);last=now;time+=dt
  if(flash.length){
   delay-=dt
   if(delay<=0){
    grid=grid.filter((_,i)=>!flash.includes(i));while(grid.length<H)grid.unshift(blank())
    lines+=flash.length;best=Math.max(best,++combo);score+=flash.length**2*100*combo;flash=[]
    if(race()&&lines>=40)return end(true)
    spawn()
   }
  }else{
   gravity+=dt
   if(gravity>Math.max(70,800-40*Math.floor(lines/3))){move(0,1);gravity=0}
   lock=bad({...p,y:p.y+1})?lock+dt:0
   if(lock>=410)place()
  }
  if(run){paint();raf=requestAnimationFrame(loop)}
 }
 function act(k){
  if(k==='Keys'){prefs.stackKeys=prefs.stackKeys===false;save();keys.style.display=prefs.stackKeys?'flex':'none';return}
  if(['40 lines','Endless'].includes(k)){if(run&&!confirm('Start a new game?'))return;prefs.stack=k;save();reset();return}
  if(k==='Start'&&!run){reset();run=true;play.hidden=true;last=performance.now();raf=requestAnimationFrame(loop);return}
  if(!run)return
  if(k==='Pause'){paused=!paused;cancelAnimationFrame(raf);if(!paused){last=performance.now();raf=requestAnimationFrame(loop)}paint();return}
  if(paused||flash.length)return
  if(k==='Hold'&&!used){const prev=held;held=p.k;spawn(prev??undefined);used=true}
  if(k==='Drop'){while(move(0,1))score+=2;place()}
  if(k==='←'||k==='→')move(k==='←'?-1:1,0)
  if(k==='↓'&&move(0,1))score++
  if(k==='↻')rotate()
 }
 root.onclick=e=>act(e.target.dataset.a)
 board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,y0:e.clientY,t:e.timeStamp,moved:false}}
 board.onpointermove=e=>{if(!start)return
  const dx=e.clientX-start.x,dy=e.clientY-start.y
  if(Math.abs(dx)>=18){act(dx<0?'←':'→');start.x=e.clientX;start.moved=true}
  if(dy>19){act('↓');start.y=e.clientY;start.moved=true}
 }
 board.onpointerup=e=>{if(!start)return;if(e.clientY-start.y0>55&&e.timeStamp-start.t<330)act('Drop');else if(!start.moved)act('↻');start=null}
 board.onpointercancel=()=>start=null
 const hide=()=>{if(run&&!paused&&document.hidden)act('Pause')}
 document.addEventListener('visibilitychange',hide);reset()
 return ()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',hide)}
}

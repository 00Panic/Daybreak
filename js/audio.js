import {prefs,save} from './store.js'
let ctx,master
function unlock(){
  if(prefs.muted)return
  const AC=window.AudioContext||window.webkitAudioContext
  if(!AC)return
  if(!ctx){
    try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
    ctx=new AC()
    master=ctx.createGain()
    master.gain.value=prefs.muted?0:.32
    master.connect(ctx.destination)
    const silence=ctx.createBufferSource()
    silence.buffer=ctx.createBuffer(1,1,ctx.sampleRate)
    silence.connect(master);silence.start()
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
export function initAudio(){
  for(const event of ['pointerdown','touchend','keydown'])document.addEventListener(event,unlock,{capture:true,passive:true})
  document.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#play'))sound('tap')})
}
export function mute(value){prefs.audioConsent=true;prefs.muted=value;if(value)ctx?.suspend().catch(()=>{});else unlock();if(master)master.gain.value=value?0:.32;save()}
const shapes={tap:[440,210,.06],pick:[520,890,.09],coin:[920,1540,.15],win:[550,1650,.3],
  fail:[250,80,.28],clack:[760,90,.045],hit:[210,55,.1],flip:[220,560,.1],rare:[290,2400,.56],rip:[0,0,.3]}
export function sound(type='tap',pitch=1){
  if(prefs.muted||ctx?.state!=='running')return
  const [from,to,duration]=shapes[type],time=ctx.currentTime,g=ctx.createGain()
  let src
  if(type==='rip'){
    const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),a=buf.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*(.6+.4*Math.sin(i/60))
    src=ctx.createBufferSource();src.buffer=buf
  }else{
    src=ctx.createOscillator()
    src.type=['clack','hit','fail'].includes(type)?'triangle':'sine'
    src.frequency.setValueAtTime(from*pitch,time)
    src.frequency.exponentialRampToValueAtTime(to*pitch,time+duration)
  }
  g.gain.setValueAtTime(.001,time)
  g.gain.exponentialRampToValueAtTime(.42,time+.006)
  g.gain.exponentialRampToValueAtTime(.001,time+duration)
  src.connect(g).connect(master);src.start(time);src.stop(time+duration+.01)
}

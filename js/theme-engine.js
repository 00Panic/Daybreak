import {life,save,cacheRead} from './store.js'

import {sky} from './api/weather.js'
export const registry=new Map()
export function registerWidget(id,title,group='board',size='medium'){
  registry.set(id,{id,title,group,size})
  return ()=>registry.delete(id)
}
for(const [id,title] of Object.entries({rituals:'Morning & evening',weather:'Weather',habits:'Habits & fitness',wellness:'Check in',breathing:'Breathing',focus:'Deep work',money:'Spending',news:'Top Stories',anime:'Anime schedule'}))registerWidget(id,title)
for(const [id,title] of Object.entries({clock:'Clock & greeting',word:'Word of the day',verse:'Bible verse',affirmation:'Daily affirmation',art:'Anime showcase',reader:'Continue reading',stats:'Streak & coins'}))registerWidget(id,title,'phone',id==='art'?'large':['word','stats'].includes(id)?'small':'medium')
for(const [k,v] of Object.entries({radar:'Up next',goals:'Today’s goals',spotlight:'Daily spotlight',resume:'Continue reading',cash:'Money',headlines:'Top stories',releases:'Releases',motto:'Motto',stamp:'Date & location',strip:'Photo strip'}))registerWidget(k,v,'home')
export const fonts={Typewriter:'"Courier New",monospace',Sans:'DM,system-ui',Serif:'Lora,Georgia,serif',Mono:'ui-monospace,monospace',Rounded:'ui-rounded,"Arial Rounded MT Bold",DM',Display:'Impact,"Arial Black",system-ui'}
export const materials=['Glass','Matte','Neon','Halftone','Gradient','Clear']
export const scenes={}
export const choices={
 texture:['None','Paper','Halftone','Dots','Graph','Ruled','Hatch','Brushed','Frost'],
 frame:['Hairline','Double','Offset','Brackets','Polaroid','Ticket','Gold','Chrome','Bevel','Ribbon'],
 header:['Micro','Magazine','Centered','Pill','Chapter'],
 divider:['Hairline','Dashed','Dotted','Spaced'],
 imageMode:['Pattern','Banner','Watermark','Full'],
 blend:['normal','multiply','screen','soft-light','overlay'],
 filter:['Original','Warm','Midnight','Sepia','Ink','Pastel','Duotone'],
 badge:['Pastel','Outline','Square','Ink','Text'],
 density:['Cozy','Compact','Airy']
}
const preset=(name,surface,text,accent,other,font,material,texture,frame,filter,header)=>({name,surface,text,accent,other,font,material,texture,frame,filter,header,border:1,glow:0,radius:frame==='Offset'?4:20,alpha:22,blur:0,shadow:8,angle:125,gap:12,dim:0,vignette:12,bar:false})
export const presets=[
 preset('Shibuya Rain','#161a40','#f8f9ff','#7df4ff','#fd74d1','Sans','Glass','Frost','Bevel','Midnight','Micro'),
 preset('Sakura Dusk','#522a44','#fff7f0','#ffceaa','#ffa3be','Serif','Glass','Dots','Ribbon','Pastel','Pill'),
 preset('Dark Manga Ink','#fafafa','#09090b','#161616','#444444','Display','Halftone','Halftone','Offset','Ink','Magazine'),
 preset('Lo-Fi Sunset','#412c49','#fff3e4','#ffce89','#bb92fe','Rounded','Matte','Brushed','Ticket','Warm','Centered'),
 preset('Midnight Obsidian','#090b11','#fffdfa','#ebce8b','#af9371','Serif','Glass','None','Gold','Original','Micro'),
 preset('Cyber Arcade','#151336','#fcf7ff','#77ffff','#ff60cf','Mono','Neon','Graph','Double','Duotone','Chapter'),
 preset('Matcha Paper','#f6f6e7','#293b2d','#326247','#91ab7b','Serif','Matte','Paper','Hairline','Sepia','Centered'),
 preset('Crimson Eclipse','#180e18','#fff2f1','#ff8d9a','#ac1543','Display','Gradient','Hatch','Ribbon','Duotone','Chapter')
]
const base=preset('Daybreak','#ffffff','#142342','#215bd1','#82bcf2','Sans','Matte','none')
export const ranges={border:6,radius:32,glow:100,blur:28,alpha:100,angle:360,shadow:100,gap:28,dim:90,vignette:100}
const clamp=(v,max)=>Math.min(max,Math.max(0,Math.round(v)))
export const slots=h=>h<6||h>=20?'night':h>=17?'sunset':'day'
export const face=w=>w.images.fixed||w.images[w.period==='auto'?slots(new Date().getHours()):w.period]||Object.values(w.images)[0]
export function validate(x={}){
  const t={...base,clock:'Digital',items:[]}
  for(const k of ['accent','surface','text','other'])if(/^#[a-f0-9]{6}$/i.test(x[k]))t[k]=x[k]
  for(const [k,max] of Object.entries(ranges))if(Number.isFinite(x[k]))t[k]=clamp(x[k],max)
  for(const [k,list] of Object.entries({material:materials,font:Object.keys(fonts),clock:['Digital','Analog','Retro flip','Vertical Japanese']}))if(list.includes(x[k]))t[k]=x[k]
  for(const [k,opts] of Object.entries(choices))t[k]=opts.includes(x[k])?x[k]:opts[0]
  t.bar=!!x.bar
  if(contrast(t.text,t.surface)<4.5)t.text=readable(t.surface)
  t.name=String(x.name||base.name).slice(0,50)
  const unseen=new Map(registry)
  for(const a of [...(Array.isArray(x.items)?x.items:[]),...registry.values()]){
    const meta=unseen.get(a?.id);if(!meta)continue
    unseen.delete(a.id)
    const images={}
    for(const k of ['fixed','day','sunset','night']){
      const id=a.images?.[k]
      if(typeof id==='string'&&(Object.hasOwn(scenes,id)||/^img-[a-z0-9-]+$/.test(id)))images[k]=id
    }
    t.items.push({id:a.id,expanded:!!a.expanded,enabled:a.enabled??!['motto','stamp','strip'].includes(a.id),size:['small','medium','large'].includes(a.size)?a.size:meta.size,
      font:Object.hasOwn(fonts,a.font)?a.font:'',glow:Number.isFinite(a.glow)?clamp(a.glow,100):null,images,
      period:['day','sunset','night'].includes(a.period)?a.period:'auto'})
  }
  t.items.sort((a,b)=>registry.get(a.id).group.localeCompare(registry.get(b.id).group))
  return t
}
export const current=()=>validate(life.design)
const listeners=new Set(),weatherHooks=new Set()
export const onThemeChange=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)}
export const registerWeatherSync=fn=>{weatherHooks.add(fn);return ()=>weatherHooks.delete(fn)}
export function syncWeather(data){weatherHooks.forEach(fn=>fn(data?sky(data):null))}
export function persist(t){life.design=validate(t);save();listeners.forEach(fn=>fn(life.design))}
export function theme(el,id,t=current()){
  const w=t.items.find(a=>a.id===id),g=w?.glow??t.glow
  const vars={accent:t.accent,surface:t.surface,ink:t.text,other:t.other,type:fonts[w?.font||t.font],trim:t.name==='Daybreak'?'#e3e9f3':'color-mix(in srgb,var(--accent) 45%,transparent)',radius:t.radius+'px',stroke:t.border+'px',glow:g/100,shade:t.shadow/200,angle:t.angle+'deg',tint:t.alpha+'%',blur:t.blur+'px',onAccent:readable(t.accent)}
  for(const [k,v] of Object.entries(vars))el.style.setProperty('--'+k,v)
  el.dataset.material=t.material
  for(const k of Object.keys(choices))el.dataset[k]=t[k]
  el.style.setProperty('--gutter',t.gap+'px')
  el.style.setProperty('--pad',({Compact:11,Cozy:15,Airy:21})[t.density]+'px')
}
const rgb=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16))
const hex=a=>'#'+a.map(n=>clamp(n,255).toString(16).padStart(2,'0')).join('')
const mix=(a,b,k)=>hex(rgb(a).map((v,i)=>v*(1-k)+rgb(b)[i]*k))
function light(h){
  const [r,g,b]=rgb(h).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
}
export function contrast(a,b){const x=light(a),y=light(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
export const readable=bg=>contrast('#ffffff',bg)>=4.5?'#ffffff':'#000000'
export function extract(img,mode){
  const c=document.createElement('canvas');c.width=c.height=48
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,48,48)
  const data=ctx.getImageData(0,0,48,48).data,bins=new Map()
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<80)continue
    const key=hex(Array.from(data.slice(i,i+3),n=>(n>>5)*32+16))
    bins.set(key,(bins.get(key)||0)+1)
  }
  const colors=[...bins].sort((a,b)=>b[1]-a[1]).map(x=>x[0])
  if(!colors.length)throw Error('Choose a visible photo')
  const dominant=colors[0],a=colors.find(x=>Math.max(...rgb(x))-Math.min(...rgb(x))>82)||dominant
  const other=hex(rgb(a).map(x=>255-x)),surface=mix(dominant,mode==='Light Glass'?'#ffffff':'#101329',.82)
  const text=readable(surface)
  let accent=mode==='Vibrant Pop'?other:a
  for(let i=0;i<24&&contrast(accent,surface)<4.5;i++)accent=mix(accent,text,.13)
  return {surface,text,accent,other,material:mode==='Vibrant Pop'?'Gradient':'Glass',name:'Photo match'}
}
let storage
export async function photo(id,blob){
  const db=await(storage??=new Promise((resolve,reject)=>{
    const r=indexedDB.open('daybreak.studio.images',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('photos')
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  }))
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('photos',blob?'readwrite':'readonly'),table=tx.objectStore('photos')
    const r=blob?table.put(blob,id):table.get(id)
    tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
  })
}
export async function loadImage(id){
  if(!id)return null
  const img=new Image(),local=!Object.hasOwn(scenes,id)
  img.src=URL.createObjectURL(await photo(id))
  try{await img.decode();return img}finally{if(local)URL.revokeObjectURL(img.src)}
}
export async function addPhoto(blob){
  if(!/^image\//.test(blob.type))throw Error('Choose an image file')
  const id='img-'+crypto.randomUUID()
  await photo(id,blob);await loadImage(id);return id
}
function ids(t){return new Set(t.items.flatMap(w=>Object.values(w.images)).filter(id=>id.startsWith('img-')))}
export async function exportTheme(t){
  const images={}
  for(const id of ids(t)){
    const data=await photo(id)
    images[id]=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(data)})
  }
  return JSON.stringify({version:1,theme:t,images})
}
export async function importTheme(raw){
  const data=JSON.parse(raw)
  if(data.version!==1||!Array.isArray(data.theme?.items))throw Error('Invalid Daybreak theme')
  const t=validate(data.theme)
  for(const id of ids(t)){
    const url=data.images?.[id]
    if(!/^data:image\/[a-z0-9.+-]+;base64,/i.test(url))throw Error('Missing photo')
    const key=await addPhoto(await(await fetch(url)).blob())
    for(const w of t.items)for(const k of Object.keys(w.images))if(w.images[k]===id)w.images[k]=key
  }
  return t
}
// One frame, including for input formats with multiple frames.
export function paint(canvas,t,w,img,wall=false){
 const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height
 c.clearRect(0,0,W,H)
 if(wall||!canvas.classList?.contains('layer')){c.fillStyle=t.surface;c.fillRect(0,0,W,H)}
 const mode=wall||w.id==='art'||w.id==='strip'?'Full':t.imageMode
 if(img&&mode!=='Pattern'){
  const water=mode==='Watermark',banner=mode==='Banner',width=water?W*.54:W,height=banner?H*.48:water?H*.83:H
  const x=W-width,y=water?H-height:0,scale=Math.max(width/img.width,height/img.height)
  c.save();c.beginPath();c.rect(x,y,width,height);c.clip()
  if(water)c.globalAlpha=t.alpha/100
  const filters={Warm:'sepia(.32) saturate(1.4)',Midnight:'hue-rotate(24deg) brightness(.68)',Sepia:'sepia(.86)',Ink:'grayscale(1) contrast(1.7)',Pastel:'saturate(.65) brightness(1.15)',Duotone:'grayscale(1)'}
  c.filter=(filters[t.filter]||'brightness(1)')+' blur('+t.blur+'px)'
  c.drawImage(img,x+(width-img.width*scale)/2,y+(height-img.height*scale)/2,img.width*scale,img.height*scale)
  c.filter='none'
  if(t.filter==='Duotone'){c.globalCompositeOperation='color';c.fillStyle=t.accent;c.fillRect(x,y,width,height);c.globalCompositeOperation='source-over'}
  if(banner){const f=c.createLinearGradient(0,0,0,height);f.addColorStop(0,t.surface+'00');f.addColorStop(1,t.surface);c.fillStyle=f;c.fillRect(0,0,W,height)}
  if(!wall&&!water&&!banner&&!['strip','art'].includes(w.id)){c.fillStyle=t.surface+'c9';c.fillRect(0,0,W,H)}
  c.restore()
 }
 if(t.dim){c.fillStyle='rgba(0,0,0,'+t.dim/100+')';c.fillRect(0,0,W,H)}
 if(t.vignette){const g=c.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(.38,'transparent');g.addColorStop(1,'rgba(0,0,0,'+t.vignette/100+')');c.fillStyle=g;c.fillRect(0,0,W,H)}
 if(t.bar){c.fillStyle=t.accent;c.fillRect(W*.06,H*.92,W*.21,Math.max(4,W*.012))}
}
export function ambient(canvas,t,w){
 let alive=true
 const id=face(w)
 canvas.style.mixBlendMode=t.imageMode==='Watermark'?t.blend:'normal'
 paint(canvas,t,w,null)
 if(id)loadImage(id).then(img=>{if(alive)paint(canvas,t,w,img)}).catch(()=>{})
 return ()=>{alive=false}
}
export async function wallpaper(t,w){
 const img=await loadImage(face(w))
 if(!img)throw Error('Select a real photo for this widget first.')
 const canvas=document.createElement('canvas');canvas.width=1170;canvas.height=2535
 paint(canvas,t,w,img,true)
 const url=URL.createObjectURL(await new Promise(r=>canvas.toBlob(r,'image/png')))
 const a=document.createElement('a');a.href=url;a.download='Daybreak-wallpaper.png';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}

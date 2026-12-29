export const $=(q,root=document)=>root.querySelector(q)
export const main=$('main')
export const modal=$('#modal')

export const current=()=>Number(main.dataset.route)
export const render=()=>window.dispatchEvent(new Event('refresh-day'))
export const go=(route,game)=>window.dispatchEvent(new CustomEvent('open-day',{detail:{route,game}}))
export const actions={}
let timer
export function toast(t){
  $('#toast').textContent=t;clearTimeout(timer)
  timer=setTimeout(()=>$('#toast').textContent='',2800)
}
export function bind(){
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-action]')
    if(!el)return
    const [id,...args]=el.dataset.action.split('|')
    if(Object.hasOwn(actions,id))actions[id](el,...args)
  })
  actions.close=()=>modal.close()
  actions.route=(_,i)=>go(+i)
  window.addEventListener('storage-full',()=>toast('Storage full. Please export your data.'))
}
export function shuffle(items){
  const a=[...items]
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}
export function burst(el,n=22){
  if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const rect=el.getBoundingClientRect()
  for(let i=0;i<n;i++){
    const p=document.createElement('i'),a=i*Math.PI*2/n,d=50+Math.random()*125
    p.className='spark'
    Object.assign(p.style,{left:rect.left+rect.width/2+'px',top:rect.top+rect.height/2+'px',background:['#ffcd43','#a78bfa','#17dfbd','#f87171'][i%4]})
    document.body.append(p)
    const fx=p.animate([{transform:'scale(.5)'},{transform:`translate(${d*Math.cos(a)}px,${d*Math.sin(a)}px) rotate(200deg)`,opacity:0}],{duration:550+Math.random()*350,easing:'ease-out'})
    fx.onfinish=()=>p.remove()
  }
}

const paths={adjust:'M3 6H10M14 6H21M3 18H6M10 18H21M3 12H15M19 12H21M10 4V8H14V4ZM6 16V20H10V16ZM15 10V14H19V10Z',
  sort:'M3 6H21M3 12H16M3 18H10',
  search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15L21 21',
  home:'M3 10L12 3L21 10V20Q21 21 20 21H15V14H9V21H4Q3 21 3 20Z',
  cal:'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5M7 3V7M17 3V7M3 10H21M8 14H9M14 14H15M8 17H9',
  discover:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M16 8L13.5 13.5L8 16L10.5 10.5Z',
  game:'M8 6H16Q20 6 21 11L22 17Q22 22 18 19L15 16H9L6 19Q2 22 2 17L3 11Q4 6 8 6M6 11H10M8 9V13M15 12H15.1M18 10H18.1',
  save:'M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z',
  plus:'M5 12H19M12 5V19',
  minus:'M5 12H19',
  book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  heart:'M12 21L4 13C-3 6 7 0 12 7C17 0 27 6 20 13Z',
  cross:'M10 3H14V8H20V12H14V22H10V12H4V8H10Z',
  widget:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
  water:'M12 2C10 6 4 11 4 15A8 8 0 1 0 20 15C20 11 14 6 12 2ZM8 15Q8 18 11 18',
  close:'M6 6L18 18M6 18L18 6',
  yes:'M4 12L10 18L20 6',
  list:'M10 6H21M10 12H21M10 18H21M2 6L4 8L7 4M2 12L4 14L7 10M2 18L4 20L7 16',
  star:'M12 2Q12 12 2 12Q12 12 12 22Q12 12 22 12Q12 12 12 2Z',
  play:'M6 4L20 12L6 20Z',
  sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19'}
export function ico(key,size=20,fill=false){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function pop(title,html){modal.innerHTML=`<div class="between"><h2>${title}</h2><button aria-label="Close" class="circle" data-action="close">${ico('close')}</button></div>`+html;if(!modal.open)modal.showModal();modal.scrollTop=0}
export async function copyText(el,v){try{await navigator.clipboard.writeText(v);el.textContent='Copied'}catch{let t=document.createElement('textarea');t.value=v;el.after(t);t.select()}}


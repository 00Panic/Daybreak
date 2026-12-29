import {checkDaily} from '../economy.js'
import {esc} from '../ui.js'
import {save,logDay} from '../store.js'
export const btn=(key,text,on=false,extra='')=>`<button type="button" data-do="${esc(key)}" class="${on?'active':''}" ${extra}>${esc(text)}</button>`
export const choices=(id,list,value)=>list.map(x=>btn(id+':'+x,x,value===x)).join('')
export const row=(...a)=>'<div class="lifeRow">'+a.join('')+'</div>'
export const field=(key,title,v='',type='text')=>`<label>${esc(title)}<input type="${type}" data-log="${key}" maxlength="180" value="${esc(v)}"></label>`
export const check=(key,title,value)=>`<label class="lifeCheck"><input type="checkbox" data-log="${key}" ${value?'checked':''}>${esc(title)}</label>`
export const meter=(v,max)=>`<progress value="${Math.min(max,v)}" max="${max}"></progress>`
export function controls(root,click,input=()=>false){
  root.onclick=e=>{
    const b=e.target.closest('[data-do]')
    if(b)click(...b.dataset.do.split(':'),b)
  }
  root.oninput=e=>{
    const el=e.target,key=el.dataset.log
    if(!key)return
    const value=el.type==='checkbox'?el.checked:el.value
    if(!input(key,value,el))logDay()[key]=value
    save();checkDaily()
  }
}
export async function json(url){
  const ctrl=new AbortController(),stop=setTimeout(()=>ctrl.abort(),12000)
  try{
    const r=await fetch(url,{signal:ctrl.signal,referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error('HTTP '+r.status)
    return await r.json()
  }finally{clearTimeout(stop)}
}

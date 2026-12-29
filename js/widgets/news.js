import {prefs,life,save} from '../store.js'
import {esc,copyText} from '../ui.js'
import {theme} from '../theme-engine.js'
import {feeds,news} from '../api/news.js'
import {btn,choices,controls} from './common.js'
const age=t=>{
  if(!t)return ''
  const m=Math.max(0,Math.round((Date.now()-t)/60000))
  return m<1?'Just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago'
}
const photo=x=>x.image?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(x.image)}">`:''
const byline=x=>esc([x.author,age(x.date)].filter(Boolean).join(' · '))
const saved=x=>life.stories.some(s=>s.url===x.url)
function sheet(title,body){
  const d=document.createElement('dialog')
  d.setAttribute('aria-label',title);d.className='dbNews lifeSkin';theme(d,'news')
  d.innerHTML=`<div class="between"><h2>${title}</h2><button aria-label="Close">×</button></div><section>${body}</section>`
  document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal()
  return d
}
function preview(x,menu,refresh){
  const d=sheet(menu?'Story options':'Story preview',`${menu?'':photo(x)}<b>${esc(x.publisher)}</b><h2>${esc(x.title)}</h2><small>${byline(x)}</small>
    ${menu?'':'<p>'+esc(x.summary)+'</p>'}<div class="lifeRow">${btn('save',saved(x)?'Remove bookmark':'Bookmark')+btn('copy','Copy link')}</div>
    <a class="active" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open full article ↗</a>`)
  d.querySelector('img')?.addEventListener('error',e=>e.target.remove())
  const mark=d.querySelector('[data-do=save]')
  mark.onclick=()=>{
    if(saved(x))life.stories=life.stories.filter(s=>s.url!==x.url);else life.stories.unshift(x)
    save();mark.textContent=saved(x)?'Remove bookmark':'Bookmark';refresh()
  }
  d.querySelector('[data-do=copy]').onclick=e=>copyText(e.currentTarget,x.url)
}
export function stories(root,full=false,start=prefs.news){
  root.classList.add('newsFeed')
  let category=start,token=0,rows=[]
  function show(){
    const body=root.querySelector('.storyBody')
    const list=category==='Saved'?life.stories:rows
    body.innerHTML=list.slice(0,full?list.length:1).map((x,i)=>`<article class="storyTile ${i===0?'lead':i<=2?'pairStory':'brief'}">
      <button class="articleButton" data-do="story:${i}"><div class="storyPhoto">${photo(x)}<span>${esc(x.publisher)}</span></div>
      <div><b>${esc(x.title)}</b><small>${byline(x)}</small></div></button>
      <button class="moreStory" aria-label="Options for ${esc(x.title)}" data-do="menu:${i}">•••</button></article>`).join('')||'<p>No saved stories yet.</p>'
    body.querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove())
  }
  async function load(force=false){
    const seq=++token
    root.innerHTML=`<div class="between"><h2>${category}</h2>${category==='Saved'?'':btn('refresh','Refresh')}</div>
      <div class="lifeRow rail">${choices('feed',[...Object.keys(feeds),'Saved'],category)}</div>
      <small role="status"></small><div class="storyBody">Finding stories…</div>${full?'':btn('all','See all stories',true)}`
    const rail=root.querySelector('.rail');rail.scrollLeft=rail.querySelector('.active').offsetLeft-rail.offsetLeft
    if(category==='Saved')return show()
    try{
      const data=await news(category,force)
      if(seq!==token)return
      rows=data.rows;show();root.querySelector('[role=status]').textContent=data.warning
    }catch(e){
      if(seq===token)root.querySelector('.storyBody').innerHTML='<div>News unavailable · '+esc(e.message)+'<p>Check the RSS hosts on your Worker.</p>'+btn('refresh','Retry')+'</div>'
    }
  }
  controls(root,(k,v)=>{
    if(k==='feed'){category=prefs.news=v;save();load()}
    if(k==='refresh')load(true)
    if(k==='all')stories(sheet('News','').querySelector('section'),true,category)
    if(k==='story'||k==='menu')preview((category==='Saved'?life.stories:rows)[v],k==='menu',()=>{if(category==='Saved')show()})
  })
  load()
}

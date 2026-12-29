import {buy,catalog,owned} from '../economy.js'
import {db,life,save,prefs,today} from '../store.js'
import {actions,esc,render} from '../ui.js'
import {current,validate,persist,registry,theme,ambient,presets,fonts,choices,materials,ranges,wallpaper,addPhoto,face,loadImage,extract,contrast,exportTheme,importTheme,scenes,slots} from '../theme-engine.js'
import {collections,searchImages,getImage} from '../api/aesthetics.js'
import {snapshot,syncUrl,buildScript} from '../scriptable.js'
import {daily} from '../api/daily.js'
import {btn,row,check} from '../widgets/common.js'
const title=id=>registry.get(id).title
const select=(key,values,v,label=key)=>`<label>${esc(label)}<select data-key="${key}">${values.map(x=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(registry.has(x)?title(x):x)}</option>`).join('')}</select></label>`
const slider=(k,v,max,label=k)=>`<label>${label} <output>${v}</output><input type="range" data-key="${k}" min="0" max="${max}" value="${v}"></label>`
function file(name,code){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([code],{type:'application/octet-stream'}));a.download=name
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export function studio(){
  const d=document.createElement('dialog')
  d.id='studio';d.setAttribute('aria-label','Studio')
  d.innerHTML=`<div class="studioHead">${btn('close','Done')}<h2>Studio</h2>${btn('install','Install',true)}</div>
    <div class="studioGrid"><aside><div class="studioChoose"></div><div class="studioStage"></div><output role="status"></output><div class="studioNav"></div></aside><section></section></div>`
  document.body.append(d);d.showModal()
  const $=q=>d.querySelector(q),panel=$('section')
  let t=current(),tab='Design',id=registry.has(prefs.studioItem)?prefs.studioItem:'clock',stop,seq=0,token=0,source=prefs.collection||'Photos',mode=prefs.palette||'Dark Glass',results=[],category=prefs.studioCategory||'',q='',notice,only=false
  const item=()=>t.items.find(x=>x.id===id),group=x=>registry.get(x.id).group
  const say=s=>{clearTimeout(notice);$('[role=status]').textContent=s;notice=setTimeout(()=>$('[role=status]').textContent='',4800)}
  const preview=async()=>{
    const n=++seq,w=item(),stage=$('.studioStage')
    stop?.()
    stage.innerHTML=`<div class="widgetPreview ${w.size}"><canvas width="${w.size==='small'?316:676}" height="${w.size==='large'?708:316}"></canvas><div></div></div>`
    const box=stage.firstChild,body=box.lastChild
    box.firstChild.className="layer";theme(box,id,t);stop=ambient(box.firstChild,t,w,id==='weather')
    const {book,coins,streak}=snapshot()
    body.innerHTML=`<small>${title(id)}</small>`
    if(id==='art'){body.innerHTML='';return}
    if(id==='clock'){
      const now=new Date(),h=now.getHours(),m=now.getMinutes(),[hh,mm]=[h,m].map(x=>String(x).padStart(2,'0'))
      const time={'Digital':hh+':'+mm,'Retro flip':`<i>${hh}</i> <i>${mm}</i>`,'Vertical Japanese':hh+' 時<br>'+mm+' 分','Analog':`<svg viewBox="0 0 100 100" height="62"><circle cx="50" cy="50" r="46" stroke="currentColor" stroke-width="4" fill="none"/>${[(h+m/60)*30,m*6].map((a,i)=>`<path d="M50 50V${i?12:24}" transform="rotate(${a} 50 50)" stroke="currentColor" stroke-width="5"/>`).join('')}</svg>`}
      body.innerHTML=`<strong class="studioTime">${time[t.clock]}</strong><small>${now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</small><b>Good ${h<12?'morning':h<18?'afternoon':'evening'}, ${esc(db.name)}</b>`
    }else if(id==='reader')body.innerHTML+=`${book?.cover?`<img src="${esc(book.cover)}" referrerpolicy="no-referrer" alt="">`:''}<b>${esc(book?.title||'Browse manga')}</b>${book?'Ch. '+esc(book.chapter)+' · p. '+book.page:''}`
    else if(id==='stats')body.innerHTML+=`<strong>${streak} days</strong><b>${coins} coins</b>`
    else if(group(w)!=='phone')body.innerHTML+='<strong>'+title(id)+'</strong><b>Today · Dashboard</b>'
    else{
      const val=await daily(id).catch(()=>({text:'Connect to refresh'}))
      if(n===seq)body.innerHTML+=`<b>${esc(val.text)}</b><span>${esc(val.sub)}</span>`
    }
  }
  const set=()=>{persist(t);preview()}
  function list(kind){
    const items=t.items.filter(w=>group(w)===kind)
    return items.map((w,i)=>`<div class="studioItem"><input type="checkbox" aria-label="Show ${title(w.id)}" data-enable="${w.id}" ${w.enabled?'checked':''}><button data-do="pick:${w.id}" class="${w.id===id?'active':''}">${title(w.id)}</button>
      ${kind==='home'?btn('expand:'+w.id,w.expanded?'−':'+',w.expanded,'aria-label="Expand '+title(w.id)+'"'):''}${btn('up:'+w.id,'↑',false,i?'aria-label="Move up"':'disabled')+btn('down:'+w.id,'↓',false,i===items.length-1?'disabled':'aria-label="Move down"')}</div>`).join('')
  }
  function design(){
    return `<div class="between"><h3>Widget themes</h3>${btn('random','Surprise Me')}</div>
      <small>Applies to My day, News, Reader and your exported iPhone widgets.</small>
      <div class="studioVibes">${presets.map((p,i)=>`<button data-do="vibe:${i}" aria-pressed="${p.name===t.name}" style="color:${p.text};background:linear-gradient(135deg,${p.surface} 30%,${p.other}66),${p.surface}"><span style="color:${p.accent}">● ●</span>${p.name}</button>`).join('')}</div>
      ${btn('reset','Restore Daybreak defaults')}<h3>My presets</h3><form><input placeholder="Preset name" maxlength="40" required><button>Save</button></form>
      ${(life.presets||[]).map((x,i)=>row(btn('restore:'+i,x.name),btn('forget:'+i,'Delete'))).join('')}
      <h3>Transfer a design</h3><small>Theme JSON includes the original photos. Keep it private.</small><textarea rows="3" placeholder="Theme JSON"></textarea>
      ${row(btn('json','Export code'),btn('import','Import code'),btn('file','Save JSON'))}<label>Open theme<input type="file" accept=".json" data-key="json"></label>`
  }
  function layout(){
    return `<h3>Today · Cards</h3><small>Show, move or expand a card. Extra blocks are optional.</small>${list('home')}<label>Motto<input data-key="motto" maxlength="90" value="${esc(prefs.motto)}"></label><h3>Goal rows & quick tools</h3><small>Check a widget to show it. Use the arrows to change the order.</small>${list('board')}
      <h3>iPhone Home Screen</h3><small>The first enabled widget is the script default. Arrange individual widgets on your iPhone.</small>${list('phone')}`
  }
  const match=()=>select('palette',['Dark Glass','Light Glass','Vibrant Pop'],mode,'Image palette')+btn('match','Auto-match widget colors')
  function style(){
    const w=item()
    return `<h3>${title(id)} only</h3>
      ${id==='clock'?select('clock',['Digital','Analog','Retro flip','Vertical Japanese'],t.clock,'Clock face'):''}
      ${select('override',['Use set font',...Object.keys(fonts)],w.font||'Use set font','Font')+slider('localGlow',w.glow??t.glow,100,'Glow')+btn('clear','Clear overrides')}
      <h3>Whole set</h3>${select('material',materials,t.material)+select('font',Object.keys(fonts),t.font)}
      <div class="lifePair">${['accent','surface','text','other'].map(k=>`<label>${k}<input type="color" value="${t[k]}" data-key="${k}"></label>`).join('')}</div>
      <small id="contrast">Text contrast · ${contrast(t.text,t.surface).toFixed(1)}:1</small>
      ${Object.entries(ranges).map(([k,max])=>slider(k,t[k],max,k==='alpha'?'Image tint opacity':k)).join('')}
      ${match()}${btn('match','Reset to matched palette')}`
  }
  function images(){
    return `<h3>${title(id)} image</h3>
      ${select('source',['Photos','Scenes','Art','Anime','Manga','Characters'],source,'Collection')}
      ${source==='Photos'?'<label>Upload a photo · still frame<input type="file" accept="image/*" data-key="upload"></label>':`<div id="categories"></div><form><input type="search" placeholder="Search" value="${esc(q)}"><button>Search</button></form>${source==='Scenes'?btn('scene','Random scene'):''}`}
      ${select('period',['auto','day','sunset','night'],item().period,'Scene time')}
      <small>Tap a picture to pin it. Auto follows local time for scenes with variants.</small>
      <div id="gallery"></div>${btn('remove','Remove image')+match()}`
  }
  function decor(){
    return `<h3>Static decoration</h3>${Object.entries(choices).map(([k,opts])=>select(k,opts,t[k],k==='imageMode'?'Image mode':k)).join('')}
      ${check('bar','Corner accent bar',t.bar)}
      <small>Choose a photo in Images, then adjust dim, vignette and blur in Style.</small>
      ${btn('wall','Export matching iPhone wallpaper PNG')}
      <label>Icon tints<input value="${t.accent}  ${t.surface}  ${t.other}" readonly onclick="this.select()"></label>${btn('tints','Copy tints')}`
  }
  function shop(){
    return `<h3>Theme &amp; Rewards Shop</h3><p>◈ ${db.coins} · ${life.freezes} freezes</p>
      ${Object.entries(catalog).map(([k,[name,price,style]])=>`<div class="between"><b>${name}</b>${btn('buy:'+k,style&&owned(k)?'Apply':'◈ '+(prefs.sandbox?0:price))}</div>`).join('')}
      <small>Design packs apply a coordinated set of static details. Edit individual controls in Decor.</small>`
  }
  function install(){
    const phone=t.items.filter(x=>group(x)==='phone'&&(only?id===x.id:x.enabled))
    return `<h3>1. Copy your script</h3><small>For the iPhone set only. This embeds personal images and selected Daybreak data. Keep it private.</small>
      ${group(item())==='phone'?check('only',title(id)+' only',only):''}
      ${row(btn('copy','Copy script',true),btn('view','Show code'),btn('download','Save .js'))}
      <div id="codeBox"></div><p>Tap + in Scriptable, paste the script, name it <b>Daybreak</b> and run it once.</p>
      <h3>2. Add each widget</h3><p>Hold the Home Screen, then tap Edit → Add Widget → Scriptable. Pick a size. Hold the widget, tap Edit Widget, select Daybreak and enter its parameter.</p>
      ${phone.map(w=>`<div class="between"><span>${title(w.id)} · ${w.size}</span><code>${w.id}</code></div>`).join('')}
      <h3>3. Update personal stats</h3>
      <a class="soft" href="${esc(syncUrl())}">Sync reading &amp; coins to Scriptable</a>
      <p>Confirm in Scriptable. The clock shows the last iOS refresh. Daily picks refresh independently. Copy the script again after style changes or if sync is unavailable.</p>`
  }
  function show(top=false){
    token++
    $('.studioChoose').innerHTML=select('selected',t.items.map(x=>x.id),id,'Widget')+select('size',['small','medium','large'],item().size,'Size')
    $('.studioNav').innerHTML=['Design','Widgets','Decor','Images','Style','Shop'].map(x=>btn('tab:'+x,x,x===tab)).join('')
    panel.innerHTML=({Design:design,Widgets:layout,Images:images,Style:style,Decor:decor,Shop:shop,Install:install})[tab]()
    if(tab==='Images')browse()
    if(top)d.scrollTop=0
    preview()
  }
  async function browse(random=false){
    const n=++token,el=$('#gallery')
    el.textContent='Loading images…'
    if($('#categories'))collections(source).then(names=>{
      if(names.length&&n===token)$('#categories').innerHTML=select('category',['Default',...names],category||'Default','Category')
    }).catch(()=>{})
    try{
      if(source==='Photos'){el.textContent='';return}
      const list=await searchImages(source,q,random,category)
      if(n!==token)return
      results=list.filter(x=>x.key||/^https:\/\//.test(x.url))
      el.innerHTML=results.map((x,i)=>`<button data-do="image:${i}"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(x.times?.[item().period==='auto'?slots(new Date().getHours()):item().period]||x.url)}"><span>${esc(x.title)}</span></button>`).join('')||'No results'
    }catch(e){el.innerHTML=esc(e.message)+btn('retry','Retry')}
  }
  async function script(k){
    const build=buildScript(t,only?id:'all')
    if(k==='download')return file('Daybreak.js',await build)
    if(k==='copy')try{
      if(window.ClipboardItem)await navigator.clipboard.write([new ClipboardItem({'text/plain':build.then(s=>new Blob([s],{type:'text/plain'}))})])
      else await navigator.clipboard.writeText(await build)
      return say('Copied. Paste into Scriptable.')
    }catch{}
    const code=await build
    $('#codeBox').innerHTML='<textarea readonly aria-label="Daybreak widget script" rows="5"></textarea>'
    const el=$('#codeBox textarea');el.value=code;el.select()
  }
  async function click(key,arg){
    const w=item(),i=+arg
    if(key==='expand'){const v=t.items.find(x=>x.id===arg);v.expanded=!v.expanded}
    if(key==='wall')return wallpaper(t,w)
    if(key==='tints'){await navigator.clipboard.writeText([t.accent,t.surface,t.other].join(' '));return say('Tints copied')}
    if(key==='buy'){
      if(!buy(arg))return say('Insufficient coins or storage full')
      if(catalog[arg][2])Object.assign(t,catalog[arg][2])
      say(arg==='freeze'?'Freeze added':'Pack applied')
    }
    if(key==='close')return d.close()
    if(key==='tab'||key==='install'){tab=arg||'Install';only=false;show(true);return}
    if(key==='pick'){prefs.studioItem=id=arg;save();show();return}
    if(key==='up'||key==='down'){
      const j=t.items.findIndex(x=>x.id===arg),k=j+(key==='up'?-1:1)
      if(!t.items[k]||group(t.items[j])!==group(t.items[k]))return
      t.items.splice(k,0,...t.items.splice(j,1));id=arg
    }
    if(key==='vibe'||key==='random'){
      const list=presets.filter(x=>x.name!==t.name)
      Object.assign(t,key==='vibe'?presets[i]:list[Math.floor(Math.random()*list.length)])
    }
    if(key==='reset'&&confirm('Reset this design and widget order?'))t=validate()
    if(key==='restore')t=validate(life.presets[i].value)
    if(key==='forget'&&confirm('Delete this preset?'))life.presets.splice(i,1)
    if(key==='json'){const box=$('textarea');box.value=await exportTheme(t);box.select();try{await navigator.clipboard.writeText(box.value);say('Theme copied')}catch{}return}
    if(key==='file')return file('Daybreak-theme.json',await exportTheme(t))
    if(key==='import')t=await importTheme($('textarea').value)
    if(key==='clear'){w.glow=null;w.font=''}
    if(key==='clear'||key==='remove')w.images={}
    if(key==='scene'||key==='retry')return browse(key==='scene')
    if(key==='image'){
      const x=results[i],images={},n=token
      if(x.key)images.fixed=x.key
      else for(const [k,url] of Object.entries(Object.keys(x.times||{}).length?x.times:{fixed:x.url})){
        if(!/^https:\/\//.test(url))throw Error('Invalid image')
        images[k]=await addPhoto(await getImage(url))
      }
      if(n!==token||!d.open)return
      w.images=images;if(t.imageMode==='Pattern')t.imageMode='Full';set();say('Image added');return
    }
    if(key==='match'){
      const img=await loadImage(face(w))
      if(!img)return say('Choose a widget image first.')
      Object.assign(t,extract(img,mode));say('Palette matched')
    }
    if(['copy','download','view'].includes(key))return script(key)
    persist(t);show()
  }
  async function change(el){
    if(el.dataset.enable){t.items.find(w=>w.id===el.dataset.enable).enabled=el.checked;return set()}
    const k=el.dataset.key||el.dataset.log,v=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
    if(!k)return
    if(k==='motto'){prefs.motto=v;save();return}
    if(k==='selected'){prefs.studioItem=id=v;save();only=false;return show()}
    if(k==='source'){prefs.collection=source=v;prefs.studioCategory='';save();q=category='';return show()}
    if(k==='category'){category=v==='Default'?'':v;prefs.studioCategory=category;save();q='';$('form input').value='';return browse()}
    if(k==='palette'){prefs.palette=mode=v;save();return}
    if(k==='only'){only=v;return show()}
    if(k==='size'||k==='period')item()[k]=v
    else if(k==='override')item().font=v==='Use set font'?'':v
    else if(k==='localGlow')item().glow=v
    else if(k==='upload'&&el.files[0]){item().images={fixed:await addPhoto(el.files[0])};if(t.imageMode==='Pattern')t.imageMode='Full'}
    else if(k==='json'&&el.files[0])t=await importTheme(await el.files[0].text())
    else if(Object.hasOwn(t,k))t[k]=v
    if(el.type==='range')el.previousElementSibling.textContent=v
    if($('#contrast'))$('#contrast').textContent='Text contrast · '+contrast(t.text,t.surface).toFixed(1)+':1'
    set()
    if(['json','period','size'].includes(k))show()
  }
  d.onclick=e=>{const b=e.target.closest('[data-do]');if(b)click(...b.dataset.do.split(':')).catch(e=>say(e.message))}
  d.oninput=e=>{if(e.target.dataset.key==='motto'||['range','color'].includes(e.target.type))change(e.target).catch(e=>say(e.message))}
  d.onchange=e=>{if(!['range','color'].includes(e.target.type))change(e.target).catch(e=>say(e.message))}
  d.onsubmit=e=>{
    e.preventDefault()
    const name=e.target.querySelector('input').value.trim()
    if(tab==='Images'){q=name;return browse()}
    if(!name)return
    life.presets=[{name,value:structuredClone(t)},...(life.presets||[]).filter(x=>x.name!==name)]
    save();show()
  }
  const timer=setInterval(()=>{if(id==='clock')preview()},30000)
  d.onclose=()=>{clearInterval(timer);clearTimeout(notice);stop?.();d.remove();render()}
  show()
}
actions.studio=studio

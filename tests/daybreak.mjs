// Run with node tests/daybreak.mjs from the static root. No external requests.
import assert from 'node:assert/strict'
import vm from 'node:vm'
import worker from '../worker/worker.js'
const disk=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)}})
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))})
globalThis.document={querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,QUJD'})}
globalThis.window=new EventTarget()
const {db,prefs,today,logDay,life,shift,autoProtect,markHabit,streak,protectDeepWork}=await import('../js/store.js')
const {weekTotal}=await import('../js/widgets/focus-money.js')
const h={id:'test',start:shift(-3)}
life.habits.push(h)
logDay(shift(-2)).marks.test='silver'
life.autoFreeze=true
autoProtect();autoProtect()
assert.equal(life.freezes,2)
assert.equal(logDay(shift(-1)).marks.test,'freeze')
logDay(shift(-1)).tomorrow='Priority'
assert.equal(logDay().priorities[0],'Priority')
const coins=db.coins
for(const mark of ['silver','gold','gold','silver','gold'])markHabit(h,mark)
assert.equal(db.coins,coins+40)
assert.equal(streak(day=>day?.marks.test),3)
protectDeepWork();assert(logDay().focus)
logDay().spends.push({cents:215},{cents:101})
logDay(shift(-7)).spends.push({cents:500})
assert.equal(weekTotal(),316)
assert.equal(shift(1,'2026-12-31'),'2027-01-01')
const {sky,cities,forecast}=await import('../js/api/weather.js')
assert.deepEqual([0,51,71,85,95].map(weather_code=>sky({weather_code,is_day:1})),['sakura','rain','snow','snow','rain'])
assert.equal(sky({weather_code:0,is_day:0}),'stars')
let count=0
globalThis.fetch=async url=>{count++;return Response.json(String(url).includes('geocoding')?{results:[{name:'A',latitude:1,longitude:2}]}:{current:{},daily:{}})}
const [city]=await cities('12345');await forecast(city);await forecast(city)
assert.equal(count,2)
const {schedule}=await import('../js/api/anime-schedule.js')
globalThis.fetch=async url=>{count++;assert(String(url).includes('sfw=true'));return Response.json({data:[{mal_id:1,title:'Test'}]})}
await schedule('Friday');await schedule('Friday');await schedule('Season')
assert.equal(count,4)
const {api,migrate,shelfKey,gaps}=await import('../js/api/sources/index.js')
db.library['series:a']={id:'a',title:'A',lastChapter:'2',lastPage:3,read:[],bookmarked:true}
migrate();migrate()
assert.equal(db.library['series:mangadex:a'].lastPage,3)
assert.notEqual(shelfKey({id:'a',source:'weebcentral'}),shelfKey({id:'a',source:'mangadex'}))
assert(gaps([]));assert(gaps([{chapter:'1'},{chapter:'3'}]));assert(!gaps([{chapter:'1'},{chapter:'2'}]))
prefs.proxy='https://worker.example/?url='
const wc=api('weebcentral')
globalThis.fetch=async url=>{
  const u=new URL(url);assert.equal(u.origin,'https://worker.example')
  if(u.pathname==='/wc/search'){
    assert.equal(u.searchParams.get('sort'),'Best Match')
    assert.equal(u.searchParams.get('offset'),'24')
    assert.equal(u.searchParams.get('limit'),'24')
    return Response.json({items:[{id:'a',title:'A',cover:'/wc/img?id=2'}],hasMore:true})
  }
  if(u.pathname==='/wc/series')return Response.json({id:'a',title:'A',description:'Test'})
  if(u.pathname==='/wc/chapters')return Response.json({chapters:[{id:'two',chapter:2},{id:'one',chapter:1}]})
  if(u.pathname==='/wc/pages')return Response.json({pages:['/wc/img?id=3']})
  const target=new URL(u.searchParams.get('url'))
  for(const field of ['includeEmptyPages','includeExternalUrl'])assert.equal(target.searchParams.get(field),'0')
  return Response.json({total:3,data:[{id:'one',attributes:{pages:2}},{id:'two',attributes:{pages:0}},{id:'three',attributes:{pages:2,isUnavailable:true}}]})
}
assert.equal((await wc.searchSeries('A',{sort:'Best Match',offset:24})).items[0].source,'weebcentral')
assert.equal((await wc.getSeries('a')).description,'Test')
assert.equal((await wc.getChapters('a'))[0].id,'one')
assert.equal((await wc.getChapterPages('one'))[0],'https://worker.example/wc/img?id=3')
assert.equal((await api('mangadex').getChapters('a')).length,1)
globalThis.fetch=async()=>Response.json({blocked:true},{status:403})
await assert.rejects(wc.getSeries('a'),/blocked/)
await assert.rejects(api('mangadex').getChapters('a'),/blocked/)
globalThis.fetch=async()=>new Response('<rss/>',{headers:{'Content-Type':'application/rss+xml'}})
const feed=host=>new Request(prefs.proxy+encodeURIComponent('https://'+host+'/rss'))
assert.equal((await worker.fetch(feed('www.theguardian.com'))).status,200)
assert.equal((await worker.fetch(feed('custom.example'))).status,403)
assert.equal((await worker.fetch(feed('custom.example'),{LOCAL_RSS_HOSTS:'custom.example'})).status,200)
const {current,persist,validate,presets,contrast,readable,importTheme,exportTheme}=await import('../js/theme-engine.js')
const {buildScript}=await import('../js/scriptable.js')
const t=current();persist(t)
assert.deepEqual(current(),t)
assert.equal(t.items.length,26)
assert.deepEqual(await importTheme(await exportTheme(t)),t)
assert.equal(validate({radius:99}).radius,32)
for(const v of presets)assert(contrast(readable(v.surface),v.surface)>=4.5)
for(const w of t.items)w.images={}
class Layer{
  addStack(){return new Layer()}
  addSpacer(){}setPadding(){}layoutVertically(){}addText(){return {}}addImage(){return {}}
}
class Drawing{setStrokeColor(){}setLineWidth(){}strokeEllipse(){}addPath(){}strokePath(){}getImage(){}move(){}addLine(){}}
class Font{static mediumSystemFont(){}static boldSystemFont(){}}
let calls=0
const site='https://example.org/app/'
for(const clock of ['Digital','Analog','Retro flip','Vertical Japanese']){
  const script=await buildScript({...t,clock},'all',site)
  const design=JSON.parse(script.split('\nawait phone(').pop().slice(0,-1))
  assert.equal(design.widgets.length,7)
  for(const {id} of design.widgets)for(const size of ['small','medium','large']){
    await vm.runInNewContext('(async()=>{\n'+script+'\n})()',{
      FileManager:{local:()=>({joinPath:(a,b)=>a+b,documentsDirectory:()=>'',writeString:(k,v)=>disk.set(k,v),readString:k=>disk.get(k)})},
      ListWidget:Layer,DrawContext:Drawing,Font,Color:class{},Rect:class{},Point:class{},Size:class{},Path:Drawing,
      Image:{fromData:x=>x},Data:{fromBase64String:x=>x},Request:class{loadJSON(){throw Error('offline')}},
      config:{widgetFamily:size,runsInApp:false},args:{widgetParameter:id,queryParameters:{}},
      Script:{setWidget:w=>{assert(w.url.startsWith(site));assert.equal(w.backgroundImage,'QUJD')},complete:()=>calls++}
    })
  }
}
assert.equal(calls,84)
console.log('Passed daily logs, freeze and bonus invariants, money, weather, schedule caching, source migration, Worker routes, theme roundtrip and '+calls+' simulated Scriptable runs.')


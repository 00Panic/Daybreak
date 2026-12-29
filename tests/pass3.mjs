import assert from 'node:assert/strict'
import fs from 'node:fs'
const storage=new Map()
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
globalThis.window=new EventTarget()
globalThis.document={querySelectorAll:()=>[],querySelector:()=>null}
const {db,life,prefs,hydrate,save,logDay,today}=await import('../js/store.js')
const {budget,due}=await import('../js/widgets/money.js')
const {award}=await import('../js/economy.js')
assert.equal(prefs.waterOz,16)
hydrate();prefs.waterOz=20;hydrate();hydrate(-1);assert.equal(db.water[today()],2)
prefs.money.cap=7000;logDay('2026-12-28').spends.push({cents:700,label:'sample'})
assert.equal(budget('2026-12-28').daily,900)
assert.equal(due({day:31,paid:[]},'2026-02-01'),'2026-02-28')
assert.equal(due({day:31,paid:['2026-02-28']},'2026-02-01'),'2026-03-31')
assert(award('daily-word',15));assert(!award('daily-word',15))
save();const profile=JSON.parse(storage.get('daybreak'));assert.equal(profile.preferences.waterOz,20)
const {secure,snapshot}=await import('../js/cloud-sync.js')
const redacted=JSON.stringify(snapshot(true))
assert(!redacted.includes('sample')&&!redacted.includes('"money":'))
const original=snapshot(),key='unit-test-only'
assert.deepEqual(await secure(await secure(original,key),key,true),JSON.parse(JSON.stringify(original)))
const {moviePick,setKey}=await import('../js/api/movies.js')
setKey('test')
globalThis.fetch=async u=>{
 const page=Number(new URL(u).searchParams.get('page'))
 return Response.json({results:Array.from({length:20},(_,i)=>({id:page*20+i,title:'Fixture '+i}))})
}
const first=await moviePick()
assert.equal(first.id,(await moviePick()).id)
for(let i=0;i<34;i++)await moviePick(true)
assert.equal(new Set(db.seenMovieIds.map(m=>m.id)).size,35)
let batches=0;life.pins=[{id:1},{id:2}]
globalThis.fetch=async(u,o)=>{
 batches++
 const {query}=JSON.parse(o.body)
 assert.equal(query.split('{').length,query.split('}').length)
 assert(query.includes('idMal:1')&&query.includes('idMal:2'))
 return Response.json({data:{a0:{id:3,nextAiringEpisode:{episode:4,airingAt:2000000000}},a1:{id:6}}})
}
const {nextEpisodes}=await import('../js/api/anime-schedule.js')
await Promise.all([nextEpisodes(),nextEpisodes()]);assert.equal(batches,1);assert.equal(life.pins[0].episode,4)
const {ball,cast,step,rack,separate,reflect}=await import('../js/games/pool-engine.js')
const a=ball(1,10,20),b=ball(2,28,20);a.vx=100;separate(a,b)
assert.equal(a.vx+b.vx,100);assert.equal(b.vx,97)
assert.equal(reflect(100,0,-1,0)[0],-82)
const r=rack();assert.equal(cast(180,477,0,-1,r,r[0]).y,190)
for(let i=0;i<160;i++){
 const balls=rack(),c=balls[0],s={sunk:[]}
 c.vx=1350*Math.cos(i*.13);c.vy=1350*Math.sin(i*.13)
 let n=0;while(step(balls,s))assert(++n<900)
 for(const b of balls)if(!b.off)assert(b.x>5&&b.y>5&&b.x<355&&b.y<635)
}
const {total}=await import('../js/games/blackjack.js')
assert.equal(total([0,13,8]),21);assert.equal(total([0,9,9]),21)
const {bag}=await import('../js/games/tetris.js')
assert.equal(new Set(bag()).size,7)
const {mark}=await import('../js/games/wordle.js')
assert.deepEqual(mark('ALLEY','APPLE'),[2,1,0,1,0])
const {PACK_SOURCES}=await import('../js/games/pack-sources.js')
for(const source of Object.values(PACK_SOURCES))if(source.id==='palette'){
 const pack=await source.openPack((await source.listSets())[0].id)
 assert.equal(new Set(pack.map(x=>x.uid)).size,5)
}
for(const path of ['css/home.css','css/studio.css','css/news.css','js/widgets/board.js','js/theme-engine.js','js/widgets/wellness.js'])assert(!/requestAnimationFrame|@keyframes|animation\s*:/.test(fs.readFileSync(path,'utf8')))
const imgs=fs.readdirSync('.',{recursive:true}).filter(x=>/\.(png|svg|jpe?g|gif|webp|avif)$/i.test(x))
assert.deepEqual(imgs.sort(),['icon.png','icon.svg'])
console.log('Pass 3 tests passed. Checked saved preferences, coin deduplication, budgets, redaction, encrypted round trip, 35 unique movie picks, batched episodes, 160 shots, card and puzzle rules, asset inventory and idle motion.')

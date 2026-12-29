// Optional developer checks. Run from the repository root with Node 22.13+.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {SourceTextModule} from 'node:vm'
import {generate,dictionary} from '../js/games/crossword.js'
import worker,{allowed} from '../worker/worker.js'
import {API} from '../js/config.js'

const files=fs.readdirSync('.',{recursive:true}).filter(p=>p.endsWith('.js'))
const modules=new Map()
for(const f of files){
  execFileSync(process.execPath,['--check',f])
  modules.set(path.resolve(f),new SourceTextModule(fs.readFileSync(f,'utf8'),{identifier:path.resolve(f)}))
}
for(const mod of modules.values())if(mod.status==='unlinked'){
  await mod.link((name,ref)=>{
    const target=modules.get(path.resolve(path.dirname(ref.identifier),name))
    assert.ok(target,'Cannot resolve '+name+' in '+ref.identifier)
    return target
  })
}
console.log(files.length+' scripts parsed and linked')
const shell=JSON.parse(fs.readFileSync('sw.js','utf8').match(/const shell=(\[[\s\S]*?\])/)[1])
for(const url of shell)assert.ok(fs.existsSync(url),url)
for(const file of files.filter(f=>f.startsWith('js')))assert.ok(shell.includes('./'+file.split(path.sep).join('/')))
for(const css of fs.readdirSync('css')){
  for(const [,url] of fs.readFileSync('css/'+css,'utf8').matchAll(/url\(([^)]+)\)/g)){
    if(url.includes("data:image/"))continue
    assert.ok(fs.existsSync(path.resolve('css',url)),url)
  }
}
const d=dictionary(fs.readFileSync('assets/data/english.txt','utf8'))
for(let i=1;i<=500;i++){
  const p=generate(d,1+i%22,i*713)
  assert.ok(p.width<=10&&p.height<=9&&p.entries.length>=5&&p.entries.length<=10)
  const used=new Set()
  for(const {word,keys} of p.entries){
    assert.equal(word,keys.map(key=>p.grid.get(key).letter).join(''))
    assert.ok(p.all.has(word)&&(!used.size||keys.some(k=>used.has(k))))
    keys.forEach(k=>used.add(k))
  }
  assert.equal(used.size,p.grid.size)
  const runs=[]
  for(const {x,y} of p.grid.values())for(const [dx,dy] of [[1,0],[0,1]]){
    if(p.grid.has([x-dx,y-dy].join()))continue
    let run=''
    while(true){
      const cell=p.grid.get([x+run.length*dx,y+run.length*dy].join())
      if(!cell)break
      run+=cell.letter
    }
    if(run.length>1)runs.push(run)
  }
  assert.deepEqual(runs.sort(),p.entries.map(e=>e.word).sort())
}
console.log('500 connected crossword boards checked for unintended runs')
const storage=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}})
globalThis.document={querySelector:()=>null,querySelectorAll:()=>[]}
const {prefs,db,finish,earn}=await import('../js/store.js')
const {normalize}=await import('../js/games/packs.js')
const set=normalize({cards:[{id:1,image:'a'},{id:2},{id:3,image:' '} ]},'https://example.org/cards/set.json','/high.webp')
assert.equal(set.length,1);assert.equal(set[0].image,'https://example.org/cards/a/high.webp')
assert.equal(earn(-db.coins-1),false)
const start=db.coins
finish('test',true,10,3,4);finish('test',false,8,0,0)
assert.equal(db.coins,start+4);assert.equal(db.stats.test.best,10);assert.equal(db.stats.test.streak,0)
const {pickDaily,daily}=await import('../js/api/daily.js')
let pulls=0
const get=async url=>{
  if(url.startsWith(API.words)){
    assert.ok(url.endsWith('seed='+(20261229+pulls)))
    return {words:['entry']}
  }
  if(pulls++<5)throw Object.assign(Error(),{status:404})
  return [{word:'entry',meanings:[{partOfSpeech:'noun',definitions:[{definition:'ok'}]}]}]
}
assert.equal((await pickDaily('word','2026-12-29',prefs,API,get)).text,'entry')
assert.equal(pulls,6)
let count=0
globalThis.fetch=async url=>{
  assert.equal(url,prefs.proxy+encodeURIComponent(API.affirmation))
  return Response.json({affirmation:String(++count)})
}
await daily('affirmation');await daily('affirmation');assert.equal(count,1)
await daily('affirmation',true);assert.equal(count,2)
assert.equal((await daily('affirmation')).text,'2')
const {searchSeries,getChapters,getChapterPages}=await import('../js/api/mangadex.js')
let calls=[]
globalThis.fetch=async url=>{
  const u=new URL(new URL(url).searchParams.get('url'))
  calls.push(u)
  if(u.pathname==='/manga')return Response.json({data:[],total:248})
  if(u.pathname.includes('at-home'))return Response.json({baseUrl:'https://uploads.mangadex.org',chapter:{hash:'xyz',data:['1'],dataSaver:['2']}})
  const offset=Number(u.searchParams.get('offset'))
  return Response.json({total:202,data:Array.from({length:offset?2:200},(_,i)=>({
    id:String(offset+i),attributes:{chapter:String(Math.floor((offset+i)/2)),pages:2}
  }))})
}
assert.equal((await searchSeries('book',{offset:24,sort:'Top Rated'})).total,248)
for(const [key,value] of Object.entries({limit:'24',offset:'24','order[rating]':'desc','availableTranslatedLanguage[]':'en'}))
  assert.equal(calls[0].searchParams.get(key),value)
const chapters=await getChapters('id')
assert.equal(chapters.length,101);assert.equal(chapters.at(-1).releases.length,2)
assert.equal(calls[2].searchParams.get('offset'),'200')
prefs.saver=true
assert.ok(decodeURIComponent((await getChapterPages('id'))[0]).endsWith('/data-saver/xyz/2'))
for(const target of ['https://example.org','http://api.mangadex.org','https://api.mangadex.org.example.org','https://uploads.mangadex.org:3000'])assert.equal(allowed(new URL(target)),false)
globalThis.fetch=async()=>Response.redirect('https://example.org')
assert.equal((await worker.fetch(new Request(prefs.proxy+encodeURIComponent(API.manga)))).status,403)
console.log('Assets, pack filtering, rewards, feed retries, daily caching, manga pagination, grouping, Data Saver and Worker checks passed')


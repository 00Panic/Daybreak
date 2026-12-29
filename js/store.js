import {KEYS,DEFAULT_PROXY} from './config.js'
export const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const today=()=>dateKey(new Date())
export const dayIndex=d=>Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(2026,11,29))/86400000)
// A restricted web view may throw on access to the storage object itself.
// Do not overwrite a saved profile when the original could not be read.
let blocked=false,readOnly=false
function raw(k){
  try{return localStorage.getItem(k)}
  catch{blocked=true;return null}
}
function get(k,f){
  try{return JSON.parse(raw(k))??f}
  catch{if(k===KEYS.app)readOnly=true;return f}
}
export const storageNotice=()=>blocked?'Storage is unavailable here. Changes are temporary. Try opening Daybreak in Safari.':
  readOnly?'Saved data could not be read. It has been left untouched. Changes are temporary.':''
function put(k,x){
  if(blocked||(readOnly&&k===KEYS.app))return true
  try{localStorage.setItem(k,JSON.stringify(x));return true}
  catch{window.dispatchEvent(new Event('storage-full'));return false}
}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const profile=get(KEYS.app,{})
if(!record(profile))readOnly=true
const old=record(profile)?profile:{}
export const db={
  name:'Friend',tasks:[],notes:{},water:{},goal:8,queue:[],teams:[],wins:{},favorites:[],daily:{},
  coins:75,streak:0,stats:{},trail:null,library:get(KEYS.shelf,{}),reading:{},...old,
  settings:{
    muted:true,proxy:raw(KEYS.proxy)||DEFAULT_PROXY,
    mode:raw(KEYS.mode)||'scroll',reverse:raw(KEYS.sort)==='desc',
    saver:raw(KEYS.saver)==='1',lang:'en',translation:'web',testament:'',...old.settings,...old.preferences
  }
}
if(typeof db.name!=='string'||!db.name.trim())db.name='Friend'
for(const key of ['tasks','queue','teams','favorites'])if(!Array.isArray(db[key]))db[key]=[]
for(const key of ['notes','water','wins','daily','stats','library','reading'])if(!record(db[key]))db[key]={}
export const preferences=db.preferences=db.settings
export const prefs=preferences
if(!prefs.audioConsent)prefs.muted=true
for(const [k,v] of Object.entries({waterOz:16,unitWater:'oz',proteinStep:25,spot:'verse',movieFilter:'upcoming',sections:{},news:'Top Stories',readerSort:{},animeDay:'Today',moneyTab:'Overview'}))prefs[k]??=v
export function prefer(k,v){prefs[k]=v;save();return v}
export const volume=g=>prefs.unitWater==='ml'?Math.round(g*236.588)+' ml':+(g*8).toFixed(1)+' oz'
export const portion=()=>volume(prefs.waterOz/8)
export function hydrate(n=1,key=today()){
 const d=logDay(key),steps=d.servings??=[]
 const step=n>0?prefs.waterOz/8:-(steps.pop()||prefs.waterOz/8)
 if(n>0)steps.push(step)
 db.water[key]=Math.max(0,(db.water[key]||0)+step)
 d.water=db.water[key]>0;save()
}
export const save=()=>put(KEYS.app,db)
export const getTags=()=>get(KEYS.tags,null)
export const cacheTags=data=>put(KEYS.tags,{time:Date.now(),data})
export const vault=get(KEYS.pack,{source:'scenery',custom:null,collections:{}})
export const saveVault=()=>put(KEYS.pack,vault)
export function firstTip(k){
  try{
    if(sessionStorage.getItem(KEYS.tips+k))return false
    sessionStorage.setItem(KEYS.tips+k,'1')
  }catch{return false}
  return true
}
export function visit(){
  autoProtect()
  if(db.lastVisit===today())return
  const d=new Date();d.setDate(d.getDate()-1)
  db.streak=db.lastVisit===dateKey(d)?db.streak+1:1
  db.lastVisit=today();db.daily={};db.coins+=Math.min(4+db.streak,20)
  save()
}
export function toggle(k,v){
  const a=db[k],i=a.indexOf(v)
  if(i<0)a.push(v);else a.splice(i,1)
  save()
}
export function earn(n){
  if(!Number.isSafeInteger(n)||db.coins+n<0)return false
  db.coins+=n
  if(!save()){db.coins-=n;return false}
  if(n>0&&typeof window!=='undefined'&&typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('daybreak-earn',{detail:n}))
  document.querySelectorAll('[data-coins]').forEach(el=>el.textContent=db.coins)
  return true
}
export function stats(id){
  return db.stats[id]??={plays:0,wins:0,streak:0,longest:0,best:0,combo:0}
}
export function finish(id,win,score,combo,coins){
  const s=stats(id)
  s.plays++;if(win)s.wins++
  s.streak=win?s.streak+1:0
  s.longest=Math.max(s.longest,s.streak);s.best=Math.max(s.best,score);s.combo=Math.max(s.combo,combo)
  earn(coins)
  return s
}

const defaults={days:{},habits:[],freezes:3,autoFreeze:false,protein:160,bed:'23:00',wake:'07:00',pins:[],stories:[]}
export const life=db.life={...defaults,...(record(db.life)?db.life:{})}
if(!record(life.days))life.days={}
for(const k of ['habits','pins','stories'])if(!Array.isArray(life[k]))life[k]=[]
if(!Number.isSafeInteger(life.freezes)||life.freezes<0)life.freezes=3
for(const [obj,key] of [[db,'goal'],...['bed','wake','protein','place','unit','design','autoFreeze'].map(k=>[life,k])]){
 prefs[key]??=obj[key]
 Object.defineProperty(obj,key,{enumerable:true,configurable:true,get:()=>prefs[key],set:v=>prefs[key]=v})
}
export function shift(n,date=today()){
  const d=new Date(date+'T12:00:00')
  d.setDate(d.getDate()+n)
  return dateKey(d)
}
export function logDay(key=today()){
  if(!record(life.days[key]))life.days[key]={}
  const day=life.days[key]
  for(const k of ['marks','bonus'])if(!record(day[k]))day[k]={}
  for(const k of ['protein','parking','spends'])if(!Array.isArray(day[k]))day[k]=[]
  if(!Array.isArray(day.priorities))day.priorities=[life.days[shift(-1,key)]?.tomorrow||'','','']
  return day
}
export function streak(test){
  let n=0,key=today()
  if(!test(life.days[key]))key=shift(-1,key)
  while(life.days[key]&&test(life.days[key])){n++;key=shift(-1,key)}
  return n
}
export function cacheRead(k){return get('daybreak.cache.'+k,null)}
export function cacheWrite(k,data){
  try{localStorage.setItem('daybreak.cache.'+k,JSON.stringify({data,time:Date.now()}))}catch{}
}
export function protect(h,key=shift(-1)){
  if(!life.freezes||key>=today()||key<h.start||life.days[key]?.marks?.[h.id]||!life.days[shift(-1,key)]?.marks?.[h.id])return false
  logDay(key).marks[h.id]='freeze';life.freezes--;save();return true
}
export function autoProtect(){
  if(!life.autoFreeze)return
  for(let n=life.freezes;n>0;n--)for(const h of life.habits)protect(h,shift(-n))
}
export function markHabit(h,value){
  const day=logDay()
  day.marks[h.id]=day.marks[h.id]===value?'':value
  const paid=day.bonus[h.id]===true?40:day.bonus[h.id]||0,amount=value==='gold'?40:15
  if(amount>paid){
    day.bonus[h.id]=amount
    if(earn(amount-paid))return true
    day.bonus[h.id]=paid
  }
  save();return false
}
export function protectDeepWork(){
  logDay().focus=true;save()
  window.dispatchEvent(new Event('daybreak-focus'))
}

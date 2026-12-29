import {db,prefs,life,earn,today,logDay} from './store.js'
export function award(key,value,ledger=logDay().bonus){
 if(ledger[key])return false
 ledger[key]=true
 if(earn(value))return true
 delete ledger[key];return false
}
export function checkDaily(){
 const d=logDay()
 if(d.am||d.sun&&d.water&&d.priorities.length===3&&d.priorities.every(x=>x.trim()))award('morning',35)
 if(d.pm||d.wind&&[d.win,d.lesson,d.tomorrow].every(x=>x?.trim()))award('evening',35)
 for(const k of ['sleep','caffeine','creatine'])if(d[k])award(k,15)
 if(db.water[today()]>=db.goal)award('hydrated',20)
 if(d.protein.reduce((a,b)=>a+b,0)>=life.protein)award('protein',20)
}
export const catalog={
 ink:['Manga ink & brackets',160,{texture:'Halftone',frame:'Brackets',font:'Display'}],
 film:['Vintage paper & film',160,{texture:'Paper',filter:'Warm',font:'Typewriter'}],
 press:['Editorial typography',180,{header:'Magazine',font:'Serif',divider:'Dashed'}],
 foil:['Static foil frame',220,{frame:'Chrome',texture:'Brushed'}],
 freeze:['Streak freeze',75,null]
}
db.unlocked??=[]
export const owned=id=>prefs.sandbox||db.unlocked.includes(id)
export function buy(id){
 const [,price,style]=catalog[id]
 if(style&&owned(id))return true
 if(!style)life.freezes++
 else db.unlocked.push(id)
 if(earn(prefs.sandbox?0:-price))return true
 if(!style)life.freezes--
 else db.unlocked.pop()
 return false
}

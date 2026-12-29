// Replace this module with your own trusted catalogs. Images are optional.
const sets=[{id:'tone',name:'Color theory',logo:'',cardCount:24,packCost:0},{id:'light',name:'Spectral',logo:'',cardCount:24,packCost:20}]
export const PACK_SOURCES=[{
 id:'palette',name:'Palette',description:'Numbered color studies · five cards',packCost:0,accent:'#83eee2',
 async listSets(){return sets},
 async openPack(setId){
  const set=sets.find(s=>s.id===setId)
  return Array.from({length:5},(_,i)=>{
   const n=1+Math.floor(Math.random()*24),roll=Math.random()*(setId==='light'&&i===4 ? .10:1)
   const r=roll<.009?4:roll<.055?3:roll<.2?2:roll<.48?1:0
   const tier=['common','uncommon','rare','ultra','grail'][r]
   return {id:setId+n,uid:crypto.randomUUID(),name:['Cobalt','Rose','Honey','Mint','Indigo','Pearl'][n%6]+' '+String(n).padStart(2,'0'),number:n,setId,setName:set.name,rarity:tier,tier,holo:['none','reverse','holo','rainbow','gold'][r],priceUsd:null,coinValue:[1,2,5,18,50][r],image:'',imageLow:''}
  })
 }
}]

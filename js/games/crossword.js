// Index inflections once. Each wheel has at most 127 nonempty subsets.
const signature=w=>[...w].sort().join('')
export function dictionary(text){
  const index=new Map(),racks=[]
  for(const w of text.toUpperCase().trim().split(/\s+/)){
    if(!/^[A-Z]{3,7}$/.test(w))continue
    const key=signature(w)
    if(!index.has(key))index.set(key,[])
    index.get(key).push(w)
    if(w.length>=6&&new Set(w).size>=5)racks.push(w)
  }
  return {index,racks}
}
function candidates(index,base){
  const all=new Set()
  for(let mask=7;mask<1<<base.length;mask++){
    const key=signature([...base].filter((_,i)=>mask&(1<<i)).join(''))
    for(const w of index.get(key)||[])all.add(w)
  }
  return all
}
export function generate({index,racks},level,seed){
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const target=5+Math.min(5,Math.floor((level-1)/3))
  let best
  for(let attempt=0;attempt<100;attempt++){
    const base=racks[Math.floor(rng()*racks.length)]
    if(!base)throw Error('Missing dictionary')
    const all=candidates(index,base)
    if(all.size<target&&attempt<50)continue
    const grid=new Map(),entries=[]
    let x0=0,y0=0,x1=0,y1=0
    function place({word,x,y,h}){
      const keys=[]
      for(const letter of word){
        const key=x+','+y,previous=grid.get(key)
        grid.set(key,{x,y,letter,key,h,both:!!previous});keys.push(key)
        x0=Math.min(x,x0);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
        if(h)x++;else y++
      }
      entries.push({word,keys})
    }
    function fit(word,x,y,h){
      const dx=+h,dy=1-dx,ex=x+dx*word.length,ey=y+dy*word.length
      const width=Math.max(x1,ex-dx)-Math.min(x0,x)+1,height=Math.max(y1,ey-dy)-Math.min(y0,y)+1
      if(width>10||height>9||grid.has((x-dx)+','+(y-dy))||grid.has(ex+','+ey))return -1
      let crosses=0
      for(const letter of word){
        const c=grid.get(x+','+y)
        if(c){
          if(c.both||c.h===h||c.letter!==letter)return -1
          crosses++
        }else if(grid.has((x+dy)+','+(y+dx))||grid.has((x-dy)+','+(y-dx)))return -1
        x+=dx;y+=dy
      }
      return crosses*30+word.length*2-width-height+rng()*15
    }
    place({word:base,x:0,y:0,h:true})
    while(entries.length<target){
      let next
      for(const word of all){
        if(entries.some(e=>e.word===word))continue
        for(const c of grid.values()){
          if(c.both)continue
          for(let j=0;j<word.length;j++){
            if(word[j]!==c.letter)continue
            const h=!c.h,x=c.x-(h?j:0),y=c.y-(h?0:j),score=fit(word,x,y,h)
            if(score>(next?.score??0))next={word,h,x,y,score}
          }
        }
      }
      if(!next)break
      place(next)
    }
    if(entries.length>=5&&(!best||entries.length>best.entries.length)){
      best={base,all,grid,entries,x0,y0,width:x1-x0+1,height:y1-y0+1}
      if(entries.length===target)return best
    }
  }
  if(!best)throw Error('No crossword found')
  return best
}

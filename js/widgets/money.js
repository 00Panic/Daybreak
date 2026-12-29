import {db,prefs,save,today,life,shift,logDay,streak,dateKey} from '../store.js'
import {esc} from '../ui.js'
import {award} from '../economy.js'
const cfg=prefs.money??={symbol:'$',cycle:'Weekly',cap:0,split:[50,30,20],buckets:['Food','Transit','Fun','Essentials','Misc'].map(name=>({name,limit:0}))}
const data=db.money??={jars:[],bills:[],wants:[],income:[],saved:0}
const num=x=>Math.round(Number(x)*100)
export const cash=v=>cfg.symbol+(v/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const amt=v=>esc(cash(v))
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const diff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
function records(){
 return Object.entries(life.days).flatMap(([date,d])=>(d.spends||[]).map((s,i)=>({...s,i,date}))).sort((a,b)=>b.date.localeCompare(a.date))
}
export function budget(day=today(),cycle=cfg.cycle){
 const d=new Date(day+'T12:00'),weekly=cycle==='Weekly',index=(d.getDay()+6)%7
 const start=weekly?shift(-index,day):day.slice(0,8)+'01'
 const length=weekly?7:new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
 const elapsed=diff(day,start)+1,left=length-elapsed+1
 const expenses=records().filter(x=>x.date>=start&&x.date<=day)
 const spent=sum(expenses.map(x=>x.cents)),funds=data.income.filter(x=>x.date>=start&&x.date<=day)
 const extra=sum(funds.flatMap(x=>x.credits.map(y=>y.cents)))
 const limit=cfg.cap+extra,remaining=Math.max(0,limit-spent)
 return {start,spent,limit,remaining,expenses,funds,elapsed,days:left,daily:Math.floor(remaining/left),week:Math.floor(remaining*Math.min(7-index,left)/left)}
}
export function due(b,day=today()){
 const d=new Date(day+'T12:00'),year=d.getFullYear(),annual=b.period==='Yearly'
 for(let n=0;n<=36;n++){
  const first=new Date(year+(annual?n:0),annual?b.month-1:d.getMonth()+n,1,12)
  const date=dateKey(new Date(first.getFullYear(),first.getMonth(),Math.min(b.day,new Date(first.getFullYear(),first.getMonth()+1,0).getDate()),12))
  if(date>=day&&!b.paid?.includes(date))return date
 }
}
export function billsSoon(){
 return data.bills.map(b=>({...b,date:due(b)})).filter(b=>b.date&&b.date<=shift(5)).map(b=>({title:b.name,label:cash(b.cents)+' · '+(b.date===today()?'Due today':b.date.slice(5)),tab:'Bills',date:Date.parse(b.date+'T12:00')}))
}
function spend(cents,label,cat,date=today()){
 const day=logDay(date)
 day.free=false;day.spends.push({cents,label,cat})
}
const btn=(k,v,on=false)=>`<button type="button" data-m="${k}" class="${on?'active':''}">${esc(v)}</button>`
const field=(name,label,value='',type='text',attr='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" maxlength="55" ${attr}></label>`
const amount=(key,label,value='',min='.01')=>field(key,label,value,'number',`min="${min}" max="99999999" inputmode="decimal" step=".01" required`)
const bar=(v,max)=>`<progress max="${max||1}" value="${Math.min(v,max)}" style="accent-color:${v>=max?'#d94e60':v>=max*.75?'#c78514':'#0c9667'}"></progress>`
const jarPicker=()=>`<label>Savings destination<select name="jar"><option value="-1">Unassigned savings</option>${data.jars.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join('')}</select></label>`
const form=(k,body,text='Save')=>`<form class="lifeBody" data-kind="${k}">${body}<div class="chips"><button class="active">${text}</button>${btn('cancel','Cancel')}</div></form>`
export function csv(){
 const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,s=>"'"+s).replaceAll('"','""')+'"'
 const rows=[['Date','Category','Label','Amount','Currency'],...records().map(x=>[x.date,x.cat,x.label,(x.cents/100).toFixed(2),cfg.symbol])]
 const a=document.createElement('a');a.download='Daybreak-expenses-'+today()+'.csv'
 a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function money(root,initial=''){
 let tab=initial==='Bills'?'Bills':prefs.moneyTab,mode=initial==='expense'?'expense':'',idx=-1,cat=prefs.bucket||0
 const jars=data.jars,bills=data.bills,wants=data.wants
 function editor(){
  const item=({jar:jars,bill:bills,want:wants}[mode]||[])[idx]||{}
  const name=field('label','Name',item.name,'text','required')
  if(mode==='expense')return form(mode,amount('amount','Amount')+`<div class="chips">${cfg.buckets.map((x,i)=>btn('category:'+i,x.name,i===cat)).join('')}</div>`+field('label','Note · optional')+field('date','Date',today(),'date','required max="'+today()+'"'),'Log expense')
  if(mode==='limits')return form(mode,`<div class="lifePair"><label>Period<select name="cycle">${['Weekly','Monthly'].map(x=>`<option ${x===cfg.cycle?'selected':''}>${x}</option>`).join('')}</select></label>${field('symbol','Currency symbol',cfg.symbol,'text','required')}</div>${amount('cap','Flexible spending cap',cfg.cap/100,0)}
  <small>Set 3–6 categories and optional limits. Extra categories can be left blank.</small>${Array.from({length:6},(_,i)=>`<div class="lifePair">${field('name'+i,'Category '+(i+1),cfg.buckets[i]?.name||'','text',i<3?'required':'')}${amount('limit'+i,'Limit',(cfg.buckets[i]?.limit||0)/100,0)}</div>`).join('')}`)
  if(mode==='income')return form(mode,amount('amount','Paycheck')+['Needs','Wants','Savings'].map((x,i)=>amount('split'+i,x+' %',cfg.split[i],0)+(i===2?jarPicker():`<label>To<select name="dest${i}">${cfg.buckets.map((b,j)=>`<option value="${j}" ${j===(cfg.dest?.[i]??i)?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label>`)).join('')+'<small>Needs and wants increase this period’s flexible cap and selected envelopes. Savings stay separate.</small>','Apply split')
  if(mode==='jar')return form(mode,name+amount('target','Goal',item.target/100||'')+amount('saved','Saved',(item.saved||0)/100,0)+field('date','Target date',item.date,'date'))
  if(mode==='deposit'||mode==='withdraw')return form(mode,amount('amount',mode==='deposit'?'Deposit':'Withdraw'))
  if(mode==='bill')return form(mode,name+amount('amount','Charge',item.cents/100||'')+`<label>Repeat<select name="period"><option>Monthly</option><option ${item.period==='Yearly'?'selected':''}>Yearly</option></select></label>`+field('day','Due day',item.day||1,'number','required min="1" max="31"')+field('month','Month for annual charges',item.month||1,'number','required min="1" max="12"')+`<label><input type="checkbox" name="review" ${item.review?'checked':''}> Review / cancel</label>`)
  if(mode==='want')return form(mode,name+amount('amount','Price'),'Start 48 hours')
  if(mode==='skip')return form(mode,jarPicker(),'Skip & save')
 }
 function overview(){
  const b=budget(),d=logDay(),stat=budget(today(),prefs.chart||'Weekly')
  const heights=Array.from({length:stat.elapsed},(_,i)=>sum(stat.expenses.filter(x=>x.date===shift(i,stat.start)).map(x=>x.cents)))
  return `<div class="lifePair"><div>Safe today<h2>${b.limit?amt(b.daily):'Set cap'}</h2></div><div>This week<h2>${b.limit?amt(b.week):'—'}</h2></div></div>
  <small>${amt(b.spent)} spent of ${amt(b.limit)} · ${b.days} days left including today</small>
  <div class="chips">${btn('expense','+ Expense',true)+btn('income','+ Income')+btn('limits','Edit budget')}</div>
  ${btn('free',(d.free?'✓ ':'')+'No-spend day · '+streak(x=>x?.free)+'d',d.free)}
  ${cfg.buckets.map(x=>{
   const v=sum(b.expenses.filter(y=>y.cat===x.name).map(y=>y.cents))
   const cap=x.limit+sum(b.funds.flatMap(f=>f.credits.filter(y=>y.cat===x.name).map(y=>y.cents)))
   return `<div><div class="between">${esc(x.name)}<small>${amt(v)} / ${cap?amt(cap):'uncapped'}</small></div>${cap?bar(v,cap):''}</div>`
  }).join('')}
  <h3>Spending</h3><div class="chips">${['Weekly','Monthly'].map(k=>btn('chart:'+k,k,(prefs.chart||'Weekly')===k)).join('')}</div>
  <svg viewBox="0 0 ${heights.length*12} 46" style="width:100%;max-height:110px" role="img" aria-label="Expenses by day">${heights.map((v,i)=>{const h=40*v/Math.max(...heights,1);return `<rect x="${i*12}" y="${44-h}" width="9" height="${h||.6}" rx="1" fill="var(--accent)"><title>${shift(i,stat.start)} · ${amt(v)}</title></rect>`}).join('')}</svg>
  <small>${stat.start} → today · ${amt(stat.spent/stat.elapsed)} daily average · ${amt(data.reserve||0)} unassigned savings</small>
  ${stat.expenses.map(x=>`<div class="between"><span>${esc(x.label||x.cat)}<small>${x.date} · ${esc(x.cat)}</small></span>${amt(x.cents)}${btn('remove:'+x.i+':'+x.date,'Undo')}</div>`).join('')}${btn('csv','Export expenses CSV')}`
 }
 function body(){
  if(mode)return editor()
  if(tab==='Overview')return overview()
  if(tab==='Goals')return btn('jar','+ Savings goal')+jars.map((j,i)=>`<div class="lifeBlock"><b>${esc(j.name)} · ${amt(j.saved)} / ${amt(j.target)}</b>${bar(j.saved,j.target)}
    ${j.date?'<small>'+amt(Math.max(0,j.target-j.saved)/Math.max(1,Math.ceil(diff(j.date,today())/7)))+' / week by '+esc(j.date)+'</small>':''}
    <div class="chips">${btn('deposit:'+i,'Deposit')+btn('withdraw:'+i,'Withdraw')+btn('jar:'+i,'Edit')+btn('delete:'+i,'Delete')}</div></div>`).join('')
  if(tab==='Bills')return `<b>Monthly equivalent · ${amt(sum(bills.map(b=>b.cents/(b.period==='Yearly'?12:1))))}</b>${btn('bill','+ Recurring bill')}`+bills.map((b,i)=>`<div class="lifeBlock"><b>${esc(b.name)} · ${amt(b.cents)} ${b.review?'· Review':''}</b><small>${esc(b.period)} · Next due ${due(b)}${b.paid?.length?' · Paid '+esc(b.paid.at(-1)):''}</small><div class="chips">${btn('paid:'+i,'Mark paid')+(b.paid?.length?btn('unpay:'+i,'Undo'):'')+btn('bill:'+i,'Edit')+btn('delete:'+i,'Delete')}</div></div>`).join('')
  return `<b>Money saved · ${amt(data.saved)}</b>${btn('want','+ Wishlist item')}`+wants.map((x,i)=>{
   const left=x.time+172800000-Date.now()
   return `<div class="lifeBlock"><b>${esc(x.name)} · ${amt(x.cents)}</b><small>${left>0?Math.floor(left/3600000)+'h '+Math.ceil(left%3600000/60000)+'m to reconsider':'48 hours complete'}</small><div class="chips">${btn('bought:'+i,'Bought')+btn('skip:'+i,'Skipped')+btn('delete:'+i,'Delete')}</div></div>`
  }).join('')
 }
 function draw(){root.innerHTML=`<div class="chips">${['Overview','Goals','Bills','Wishlist'].map(x=>btn('tab:'+x,x,x===tab)).join('')}</div><div class="lifeBody">${body()}</div>`}
 function deposit(i,n){if(jars[i])jars[i].saved+=n;else data.reserve=(data.reserve||0)+n}
 root.onsubmit=e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.target)),cents=num(f.amount),name=f.label?.trim()
  const put=(list,item)=>{if(idx<0)list.push(item);else list[idx]=item}
  if(mode==='expense')spend(cents,name,cfg.buckets[cat]?.name||cfg.buckets[0].name,f.date)
  if(mode==='limits'){
   const buckets=Array.from({length:6},(_,i)=>({name:f['name'+i].trim(),limit:num(f['limit'+i])})).filter(x=>x.name)
   if(buckets.length<3||new Set(buckets.map(x=>x.name)).size!==buckets.length)return alert('Choose 3–6 distinct categories.')
   Object.assign(cfg,{cap:num(f.cap),symbol:f.symbol.slice(0,4),cycle:f.cycle,buckets});cat=prefs.bucket=0
  }
  if(mode==='income'){
   const split=[+f.split0,+f.split1,+f.split2]
   if(Math.abs(sum(split)-100)>.0001)return alert('Percentages must add up to 100.')
   cfg.split=split;cfg.dest=[+f.dest0,+f.dest1]
   const first=Math.round(cents*split[0]/100),second=Math.min(cents-first,Math.round(cents*split[1]/100))
   data.income.push({date:today(),cents,credits:[first,second].map((n,i)=>({cents:n,cat:cfg.buckets[cfg.dest[i]].name}))})
   deposit(+f.jar,cents-first-second)
  }
  if(mode==='jar')put(jars,{name,saved:num(f.saved),target:num(f.target),date:f.date})
  if(mode==='bill')put(bills,{name,cents,period:f.period,day:+f.day,month:+f.month,review:!!f.review,paid:bills[idx]?.paid||[]})
  if(mode==='deposit')deposit(idx,cents)
  if(mode==='withdraw')jars[idx].saved=Math.max(0,jars[idx].saved-cents)
  if(mode==='want')wants.push({name,cents,time:Date.now()})
  if(mode==='skip'){
   const [x]=wants.splice(idx,1);data.saved+=x.cents;deposit(+f.jar,x.cents)
   award('skipped'+x.time,15)
  }
  mode='';save();draw()
 }
 root.onclick=e=>{
  if(!e.target.dataset.m)return
  const [k,v,date]=e.target.dataset.m.split(':'),i=+v
  if(k==='tab'){tab=prefs.moneyTab=v;mode=''}
  else if(k==='category'){cat=prefs.bucket=i;save();root.querySelectorAll('[data-m^="category"]').forEach((b,j)=>b.classList.toggle('active',i===j));return}
  else if(k==='cancel')mode=''
  else if(k==='chart')prefs.chart=v
  else if(k==='free'){const d=logDay();if(d.spends.length)return alert('Expenses are already logged today.');d.free=!d.free}
  else if(k==='remove')logDay(date).spends.splice(i,1)
  else if(k==='paid')bills[i].paid.push(due(bills[i]))
  else if(k==='unpay')bills[i].paid.pop()
  else if(k==='delete'){if(confirm('Delete this entry?'))({Bills:bills,Goals:jars,Wishlist:wants})[tab].splice(i,1)}
  else if(k==='bought'){const [x]=wants.splice(i,1);spend(x.cents,x.name,cfg.buckets.at(-1).name)}
  else if(k==='csv')return csv()
  else {mode=k;idx=v==null?-1:i}
  save();draw()
 }
 draw()
 const timer=setInterval(()=>{if(tab==='Wishlist'&&!mode)draw()},60000)
 return ()=>clearInterval(timer)
}

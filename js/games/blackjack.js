import {db,earn,finish,save} from '../store.js'
import {shuffle,burst} from '../ui.js'
import {sound} from '../audio.js'
const rank=n=>n%13,face=n=>'A23456789TJQK'[rank(n)].replace('T','10')
export function total(cards){
 let sum=cards.reduce((a,b)=>a+Math.min(rank(b)+1,10),0)
 return cards.some(n=>!rank(n))&&sum<=11?sum+10:sum
}
export function blackjack(root){
 const s=db.twentyOne??={shoe:[],hands:[],dealer:[],bet:0,phase:'bet'}
 let timer
 const draw=()=>s.shoe.pop()
 const cards=(list,hide=false)=>list.map((n,i)=>`<b class="playingCard ${hide&&i===1?'back':Math.floor(n/13)%2?'red':''}" style="--i:${i}">${hide&&i===1?'◆':face(n)+'♠♥♣♦'[Math.floor(n/13)]}</b>`).join('')
 const active=()=>s.hands[s.index]
 const canSplit=h=>h.cards.length===2&&rank(h.cards[0])===rank(h.cards[1])&&s.hands.length<4&&db.coins>=h.bet
 function paint(){
  const h=active(),playing=s.phase==='play',betting=s.phase==='bet'
  const btn=(k,label=k,disabled=false)=>`<button class="soft" data-bj="${k}" ${disabled?'disabled':''}>${label}</button>`
  root.innerHTML=`<div class="board bj stack"><small>${s.shoe.length<62?'Reshuffle before next deal':s.shoe.length+' cards in shoe'} · 3:2 · Stand on 17</small>
   <b>Dealer ${playing?'':s.dealer.length?total(s.dealer):''}</b><div class="hand">${cards(s.dealer,playing)}</div>
   <p>${s.message||'Place your bet'}</p>
   <div class="hands">${s.hands.map(x=>`<div class="${h===x&&playing?'active':''}"><small>${total(x.cards)} · ◈ ${x.bet} ${x.result||''}</small><div class="hand">${cards(x.cards)}</div></div>`).join('')}</div>
   <div class="actions">${betting?[10,25,50,100,'Max'].map(x=>btn(x,x,x!=='Max'&&x+s.bet>db.coins)).join(''):playing?btn('Hit')+btn('Stand')+btn('Double','Double down',h.cards.length!==2||db.coins<h.bet)+btn('Split','Split',!canSplit(h)):s.phase==='end'?btn('Again','New round'):''}</div>
   ${betting?`<div class="actions">${btn('Clear')}<button class="primary" data-bj="Deal" ${!s.bet?'disabled':''}>Deal · ◈ ${s.bet}</button></div>`:''}</div>`
  save()
 }
 function dealer(){
  s.phase='dealer';s.message='Dealer plays';paint()
  if(total(s.dealer)<17&&s.hands.some(h=>total(h.cards)<=21&&!h.natural)){
   s.dealer.push(draw());sound('flip');timer=setTimeout(dealer,420);return
  }
  let paid=db.halfCoin||0,net=0
  const d=total(s.dealer),black=d===21&&s.dealer.length===2
  for(const h of s.hands){
   const v=total(h.cards)
   const factor=v>21?0:black?h.natural?1:0:h.natural?2.5:d>21||v>d?2:d===v?1:0
   h.result=['Lost','Push','Won'][factor]||'Blackjack'
   paid+=factor*h.bet;net+=(factor-1)*h.bet
  }
  db.halfCoin=paid%1;s.phase='end'
  s.message=(net>0?'+':'')+net+' net'+(db.halfCoin?' · ½ coin carried':'')
  finish('blackjack',net>0,Math.max(0,net),s.hands.filter(x=>['Won','Blackjack'].includes(x.result)).length,Math.floor(paid))
  paint();if(net>0){sound('win');burst(root)}
 }
 function advance(){
  while(active()&&(total(active().cards)>=21||active().done))s.index++
  if(!active())dealer();else paint()
 }
 root.onclick=e=>{
  const k=e.target.dataset.bj,h=active()
  if(!k)return
  if(s.phase==='bet'){
   if(k==='Deal'){
    if(!s.bet||s.bet>db.coins)return
    if(s.shoe.length<62)s.shoe=shuffle(Array.from({length:312},(_,i)=>i%52))
    s.dealer=[draw(),draw()];s.index=0;s.phase='play';s.message='Your move'
    const cards=[draw(),draw()]
    s.hands=[{cards,bet:s.bet,natural:total(cards)===21}]
    earn(-s.bet);sound('flip')
    if(total(s.dealer)===21)return dealer()
    return advance()
   }
   s.bet=k==='Clear'?0:k==='Max'?db.coins:Math.min(db.coins,s.bet+Number(k))
  }else if(s.phase==='play'){
   if(k==='Split'&&canSplit(h)){
    if(!earn(-h.bet))return
    const other=h.cards.pop(),aces=rank(other)===0
    h.cards.push(draw());h.done=aces
    s.hands.splice(s.index+1,0,{cards:[other,draw()],bet:h.bet,done:aces})
   }else if(k==='Double'&&h.cards.length===2&&earn(-h.bet)){
    h.bet*=2;h.cards.push(draw());h.done=true
   }else if(k==='Stand')h.done=true
   else if(k==='Hit')h.cards.push(draw())
   sound('flip');return advance()
  }else if(k==='Again')Object.assign(s,{bet:0,dealer:[],hands:[],phase:'bet',message:''})
  paint()
 }
 if(s.phase==='dealer')dealer();else paint()
 return ()=>clearTimeout(timer)
}

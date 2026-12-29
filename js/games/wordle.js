import {db,prefs,today,save,finish,stats} from '../store.js'
import {burst} from '../ui.js'
import {sound} from '../audio.js'
const answers=`ABOUT ABOVE ACTOR ADAPT ADMIT ADOPT AFTER AGAIN AGENT AGREE AHEAD ALBUM ALERT ALIVE ALLOW ALONE AMBER AMONG ANGEL ANGLE ANGRY APART APPLE APPLY ARENA ARGUE ARMOR AROMA ARROW ASIDE AUDIO AVOID AWAKE AWARD AWARE AWFUL BACON BADGE BASIC BEACH BEARD BEGIN BELOW BENCH BIRTH BLACK BLADE BLAME BLANK BLAST BLEND BLIND BLOCK BLOOD BLOOM BOARD BRAIN BRAVE BREAD BREAK BRICK BRIDE BRING BROAD BROWN BRUSH BUILD BUNCH CABIN CABLE CANDY CARRY CATCH CAUSE CHAIN CHAIR CHALK CHARM CHART CHASE CHEAP CHECK CHEST CHILD CHILL CLAIM CLASS CLEAN CLEAR CLIMB CLOCK CLOSE CLOUD COAST COLOR CORAL COUCH COUNT COURT COVER CRANE CREAM CRIME CROWD CROWN CURVE CYCLE DAILY DANCE DEATH DELAY DEPTH DOUBT DOZEN DRAFT DREAM DRESS DRINK DRIVE EARLY EARTH EMPTY ENJOY ENTER EQUAL EVENT EVERY EXACT EXTRA FAITH FALSE FANCY FAVOR FIELD FINAL FIRST FLAME FLOOR FLOUR FOCUS FORCE FOUND FRAME FRESH FRONT FRUIT FUNNY GIANT GIVEN GLASS GLOVE GOING GRACE GRAND GRASS GREAT GREEN GROUP GUIDE HAPPY HEART HEAVY HONEY HORSE HOTEL HOUSE HUMAN IMAGE INDEX INNER INPUT ISSUE JOINT JUICE KNIFE KNOWN LARGE LAUGH LEARN LEAVE LEVEL LIGHT LIMIT LOCAL LUCKY LUNCH MAGIC MAJOR MARCH MATCH MAYBE METAL MIGHT MINOR MODEL MONEY MONTH MOUSE MOUTH MOVIE MUSIC NIGHT NOISE NORTH OCEAN OFFER OFTEN ORDER OTHER PAPER PARTY PEACE PHONE PHOTO PIECE PLACE PLAIN PLANE PLANT PLATE POINT POWER PRESS PRICE PRIDE PRIME PRINT PROOF PROUD QUEEN QUICK QUIET RADIO RAISE RANGE REACH READY RIGHT RIVER ROUND ROUTE SCALE SCENE SCOPE SCORE SENSE SERVE SEVEN SHADE SHAPE SHARE SHARP SHEEP SHEET SHELF SHIFT SHINE SHIRT SHOCK SHORT SHOUT SIGHT SINCE SKILL SLEEP SMALL SMILE SOLID SOLVE SOUND SOUTH SPACE SPEED SPORT STAGE STAND START STATE STEEL STILL STOCK STONE STORE STORM STORY STUDY STYLE SUGAR TABLE TEACH THANK THEIR THERE THESE THING THINK THREE TIGER TITLE TODAY TOUCH TOWER TRACK TRADE TRAIN TREAT TREND TRUST TRUTH UNCLE UNDER UNITY VALUE VIDEO VISIT VOICE WATCH WATER WHEEL WHITE WHOLE WOMAN WORLD WRITE YOUNG`.split(' ')
const words=new Set(answers)
export function mark(guess,target){
 const rest=[...target],out=[0,0,0,0,0]
 for(let i=0;i<5;i++)if(guess[i]===target[i]){out[i]=2;rest[i]=null}
 for(let i=0;i<5;i++)if(!out[i]){const j=rest.indexOf(guess[i]);if(j>=0){out[i]=1;rest[j]=null}}
 return out
}
export function wordle(root){
 fetch('./assets/data/english.txt').then(r=>r.text()).then(s=>s.toUpperCase().split(/\s+/).forEach(x=>{if(x.length===5)words.add(x)})).catch(()=>{})
 let mode=prefs.five||'Daily',game,typed='',timer,busy=false,msg=''
 function start(){
  const date=today(),daily=mode==='Daily'
  db.five??={}
  if(!db.five[mode]||daily&&date!==db.five[mode].date||!daily&&db.five[mode].done){
   const i=daily?[...date].reduce((a,x)=>(a*31+x.charCodeAt())>>>0,1)%answers.length:Math.floor(Math.random()*answers.length)
   db.five[mode]={date,target:answers[i],rows:[]}
  }
  game=db.five[mode];typed='';msg='';save();draw()
 }
 function draw(flip=false){
  const map={},done=game.done&&!flip
  root.innerHTML=`<div class="board five"><div class="actions">${['Daily','Endless'].map(x=>`<button class="${x===mode?'primary':'soft'}">${x}</button>`).join('')}</div>
   <div class="letterRows">${Array.from({length:6},(_,i)=>{
    const row=game.rows[i],guess=row||(i===game.rows.length?typed:''),colors=row?mark(row,game.target):[]
    return `<div class="${flip&&i===game.rows.length-1?'flip':''}">${Array.from({length:5},(_,j)=>{
     const x=guess[j]||''
     if(row)map[x]=Math.max(map[x]||0,colors[j])
     return `<b data-hit="${colors[j]??''}" style="--i:${j}">${x}</b>`
    }).join('')}</div>`
   }).join('')}</div><p>${done?game.done:msg||'Find the five-letter word · '+stats('five').streak+' in a row'}</p>
   ${done?'<button class="primary">Play endless</button>':['QWERTYUIOP','ASDFGHJKL','✓ZXCVBNM⌫'].map(r=>`<div class="keyboard">${[...r].map(x=>`<button data-hit="${map[x]??''}">${x}</button>`).join('')}</div>`).join('')}</div>`
 }
 function press(key){
  if(busy)return
  if(['Daily','Endless','Play endless'].includes(key)){mode=prefs.five=key==='Daily'?'Daily':'Endless';start();return}
  if(game.done)return
  msg=''
  if(key==='⌫')typed=typed.slice(0,-1)
  if(/^[A-Z]$/.test(key)&&typed.length<5)typed+=key
  if(key!=='✓'){draw();return}
  if(!words.has(typed)){
   msg=typed.length<5?'Enter five letters':'Try a dictionary word';draw();sound('fail')
   root.querySelector('.letterRows').children[game.rows.length].animate({translate:['0','-7px','7px','-5px','0']},240);return
  }
  game.rows.push(typed)
  const win=typed===game.target,n=game.rows.length
  if(win||n===6){
   const prize=win?(7-n)*5+(mode==='Daily'?20:0):0
   game.done=win?'Solved in '+n+' · +'+prize:'The word was '+game.target
   finish('five',win,prize,win?7-n:0,prize)
  }
  typed='';save();draw(true);busy=true;sound('flip')
  timer=setTimeout(()=>{busy=false;draw();if(win){burst(root);sound('win')}},750)
 }
 root.onclick=e=>{if(e.target.tagName==='BUTTON')press(e.target.textContent)}
 const key=e=>{if(/^[a-z]$/i.test(e.key)||['Backspace','Enter'].includes(e.key)){e.preventDefault();press(({Backspace:'⌫',Enter:'✓'})[e.key]||e.key.toUpperCase())}}
 document.addEventListener('keydown',key);start()
 return ()=>{clearTimeout(timer);document.removeEventListener('keydown',key)}
}

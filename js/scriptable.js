import {db,prefs,today} from './store.js'
import {registry,slots,paint,face,loadImage} from './theme-engine.js'
import {API} from './config.js'
import {pickDaily} from './api/daily.js'
import {sourceCover} from './api/sources/index.js'
export function snapshot(){
  const b=Object.values(db.library).filter(x=>x.lastChapter).sort((a,b)=>b.updated-a.updated)[0]
  return {created:Date.now(),coins:db.coins,streak:db.streak,book:b?{title:b.title,cover:sourceCover(b),chapter:b.chapterLabel,page:b.lastPage,source:b.source||'mangadex'}:null}
}
export const syncUrl=()=>'scriptable:///run?scriptName=Daybreak&snapshot='+encodeURIComponent(JSON.stringify(snapshot()))
export async function buildScript(t,scope='all',site=location.href){
  const items=t.items.filter(w=>registry.get(w.id).group==='phone'&&(scope==='all'?w.enabled:w.id===scope))
  if(!items.length)throw Error('Enable at least one iPhone widget.')
  const stats=snapshot(),includes=id=>items.some(w=>w.id===id)
  if(!includes('reader'))delete stats.book
  if(!includes('stats')){delete stats.coins;delete stats.streak}
  const {translation,testament,proxy}=prefs
  const config={site:site.split(/[?#]/)[0],name:includes('clock')?db.name:'',stats,settings:{translation,testament,proxy},api:API,clock:t.clock,accent:t.accent,ink:t.text,widgets:[],picks:{}}
  const canvas=document.createElement('canvas')
  for(const w of items){
    const item={id:w.id,size:w.size,title:registry.get(w.id).title,font:w.font||t.font,faces:{}}
    const pick=db.daily[today()+'/'+w.id+'/'+(w.id==='verse'?translation+testament:'')]
    if(pick)config.picks[w.id]={date:today(),text:pick.text,sub:pick.sub}
    canvas.width=w.size==='small'?316:676;canvas.height=w.size==='large'?708:316
    const images=w.period==='auto'&&w.images.day?w.images:{fixed:face(w)}
    for(const [time,id] of Object.entries(images)){
      paint(canvas,t,w,await loadImage(id))
      item.faces[time]=canvas.toDataURL('image/jpeg',.88).split(',')[1]
    }
    config.widgets.push(item)
  }
  return `// Daybreak · Keep this personal script private
// Parameters: ${items.map(w=>w.id).join(', ')}
${slotsProgram()}
${pickDaily.toString()}
${phone.toString()}
await phone(${JSON.stringify(config)})`
}
function slotsProgram(){return 'const slots='+slots.toString()}
// Self-contained JavaScriptCore program for the Scriptable app.
async function phone(d){
  const now=new Date(),hour=now.getHours(),min=now.getMinutes(),pad=x=>String(x).padStart(2,'0')
  const date=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-')
  const fm=FileManager.local(),path=k=>fm.joinPath(fm.documentsDirectory(),'Daybreak-'+k+'.json')
  const read=k=>{try{return JSON.parse(fm.readString(path(k)))}catch{return null}}
  const write=(k,x)=>fm.writeString(path(k),JSON.stringify(x))
  const incoming=args.queryParameters?.snapshot
  if(incoming&&config.runsInApp){
    const data=JSON.parse(incoming),a=new Alert()
    if(!Number.isSafeInteger(data.coins)||!Number.isFinite(data.created)||!Number.isSafeInteger(data.streak))throw Error('Invalid snapshot')
    a.title='Sync reading and game stats?';a.message='Update the local Daybreak widgets.'
    a.addAction('Update');a.addCancelAction('Cancel')
    if(await a.presentAlert()===0)write('snapshot',data)
  }
  const sync=read('snapshot'),stats=sync?.created>d.stats.created?sync:d.stats
  const item=d.widgets.find(x=>x.id===String(args.widgetParameter||'').trim().toLowerCase())||d.widgets[0]
  const id=item.id,w=new ListWidget(),size=config.widgetFamily||item.size,small=size==='small',large=size==='large'
  const faces=item.faces
  w.backgroundImage=Image.fromData(Data.fromBase64String(faces[slots(hour)]||faces.fixed||Object.values(faces)[0]))
  w.url=d.site+'#daybreak-today'
  const next=new Date(now.getFullYear(),now.getMonth(),now.getDate(),faces.day?[6,17,20,24].find(x=>x>hour):24,1)
  w.refreshAfterDate=new Date(Math.min(next.getTime(),Date.now()+(id==='clock'?5:['reader','stats'].includes(id)?15:1440)*60000))
  w.setPadding(15,15,15,15)
  const text=(s,n,bold=false,lines=1,color=d.ink,parent=w)=>{
    const v=parent.addText(String(s));v.lineLimit=lines;v.minimumScaleFactor=.65;v.textColor=new Color(color)
    v.font=bold?Font.boldSystemFont(n):Font.mediumSystemFont(n)
    const font={Serif:'Georgia',Mono:'Menlo-Regular',Rounded:'ArialRoundedMTBold',Display:'AvenirNext-Heavy'}[item.font]
    if(font)try{v.font=new Font(font,n)}catch{}
    return v
  }
  const tag=s=>text(s.toUpperCase(),small?10:12,true,1,d.accent)
  const req=url=>{const r=new Request(url);r.timeoutInterval=8;return r}
  if(id==='clock'){
    const h=pad(hour),m=pad(min)
    if(d.clock==='Analog'){
      const c=new DrawContext();c.size=new Size(160,160);c.opaque=false;c.setStrokeColor(new Color(d.accent));c.setLineWidth(5);c.strokeEllipse(new Rect(5,5,150,150))
      for(const [a,l] of [[(hour+min/60)*Math.PI/6,40],[min*Math.PI/30,60]]){
        const p=new Path();p.move(new Point(80,80));p.addLine(new Point(80+l*Math.sin(a),80-l*Math.cos(a)))
        c.addPath(p);c.strokePath()
      }
      const n=large?150:65;w.addImage(c.getImage()).imageSize=new Size(n,n)
    }else if(d.clock==='Retro flip'){
      const row=w.addStack()
      for(const x of [h,m]){
        const tile=row.addStack();tile.backgroundColor=new Color('#10121b');tile.cornerRadius=7;tile.setPadding(4,5,4,5)
        text(x,large?48:27,true,1,'#ffffff',tile);row.addSpacer(5)
      }
    }else if(d.clock==='Vertical Japanese')text(h+' 時\n'+m+' 分',large?44:24,true,2)
    else text(h+':'+m,large?60:37,true)
    w.addSpacer(5);tag(now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}))
    text('Good '+(hour<12?'morning':hour<18?'afternoon':'evening')+', '+d.name,small?13:18,true,2)
  }else if(id==='reader'){
    const b=stats.book
    w.url=d.site+'#daybreak-reader'
    const row=w.addStack()
    if(b?.cover&&/^https:\/\//.test(b.cover))try{
      const cover=row.addImage(await req(b.cover).loadImage()),n=large?110:small?32:68
      cover.imageSize=new Size(n,n*1.5);cover.cornerRadius=6;row.addSpacer(7)
    }catch{}
    const col=row.addStack();col.layoutVertically()
    text(b?.title||'Browse manga',small?14:18,true,3,d.ink,col)
    if(b)text('Ch. '+b.chapter+' · p. '+b.page,12,false,2,d.ink,col)
    text(b?'Resume ›':'Explore ›',14,true,1,d.accent,col)
  }else if(id==='stats'){
    w.url=d.site+'#daybreak-arcade';tag('Daily streak');w.addSpacer()
    text(stats.streak+' days',30,true);w.addSpacer();text(stats.coins+' coins',18,true,1,d.accent)
  }else if(id==='art')w.addSpacer()
  else{
    const key=id+'-'+d.settings.translation+d.settings.testament
    let x=d.picks[id]?.date===date?d.picks[id]:read(key)
    if(x?.date!==date)try{
      const pick=await pickDaily(id,date,d.settings,d.api,url=>req(url).loadJSON())
      x={date,text:pick.text,sub:pick.sub};write(key,x)
    }catch{w.refreshAfterDate=new Date(Date.now()+1800000)}
    tag(item.title);w.addSpacer()
    text(x?.text||'Connect to refresh',id==='word'?24:large?24:16,true,large?9:4)
    if(x?.sub){w.addSpacer(4);text(x.sub,large?17:13,false,large?6:3,id==='word'?d.ink:d.accent)}
    if(x&&x.date!==date)text('Saved · '+x.date,10)
  }
  Script.setWidget(w)
  if(config.runsInApp&&!incoming)await w['present'+size[0].toUpperCase()+size.slice(1)]()
  Script.complete()
}

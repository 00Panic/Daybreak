import {movieCard,movieShelf} from '../widgets/movies.js'
import { db,prefs,save,toggle,today,dateKey,dayIndex } from '../store.js'
import { $,modal,main,pop,esc,ico,go,toast,actions,render,current } from '../ui.js'
import { API } from '../config.js'
export const films=[
['Interstellar',2014,'8.7','0816692','A father crosses the galaxy as time slips away at home.','Sci-fi'],
['Whiplash',2014,'8.5','2582802','A jazz drummer pushes his talent to the edge under a brutal conductor.','Drama'],
['The Prestige',2006,'8.5','0482571','Two magicians turn their rivalry into an obsession. Watch the hands.','Mystery'],
['The Matrix',1999,'8.7','0133093','A computer programmer discovers how strange the real world can be.','Sci-fi'],
['12 Angry Men',1957,'9.0','0050083','One juror wants to talk before eleven others vote to convict.','Courtroom'],
['Parasite',2019,'8.5','6751668','One tutoring gig draws two families into a dangerous arrangement.','Thriller'],
['Back to the Future',1985,'8.5','0088763','A teenager has one chance to fix his parents’ first meeting.','Adventure'],
['Gladiator',2000,'8.5','0172495','A betrayed general fights his way back to Rome through the arena.','Action'],
['The Shawshank Redemption',1994,'9.3','0111161','Two men build a friendship over decades behind prison walls.','Drama'],
['The Departed',2006,'8.5','0407887','Two men on opposite sides of the law hunt for each other undercover.','Crime'],
['Inception',2010,'8.8','1375666','A team of thieves tries to plant an idea inside a dream.','Sci-fi'],
['The Dark Knight',2008,'9.1','0468569','A city’s fragile order comes apart in a battle of wills.','Action'],
['Spirited Away',2001,'8.6','0245429','A girl takes a job in a bathhouse for spirits to save her parents.','Fantasy'],
['The Godfather',1972,'9.2','0068646','A returning soldier finds it hard to stay out of the family business.','Crime'],
['Forrest Gump',1994,'8.8','0109830','One man’s life keeps crossing paths with history.','Drama'],
['The Silence of the Lambs',1991,'8.6','0102926','A trainee investigator seeks help from a dangerous prisoner.','Thriller'],
['The Green Mile',1999,'8.6','0120689','A prison guard encounters a prisoner with an impossible gift.','Drama'],
['Goodfellas',1990,'8.7','0099685','Life in an organized crime family seen from the inside.','Crime'],
['Psycho',1960,'8.5','0054215','A late-night stop at a quiet motel takes a terrifying turn.','Horror'],
['Casablanca',1942,'8.5','0034583','An old love walks into a nightclub in wartime Morocco.','Romance']
]
const advice=['Write down the one task that would make today feel worthwhile. Start it for five minutes.','Put tomorrow’s essentials by the door before bed.','Text someone a specific thing you appreciate about them.','Pick one confusing idea from class and explain it out loud in plain language.','Clear a single surface in your room. Set a five-minute timer.','Before your next purchase, write down why you want it and revisit tomorrow.','Take a short walk and notice three things you usually pass by.','Turn off one notification that keeps breaking your focus.','Write one question you want to ask at your next class or meeting.','Change one recurring reminder into a specific action with a time.','Leave your phone out of reach for one study session.','Make a list of three meals you already know how to make.','Save one example of work you’re proud of in a portfolio folder.','Choose a skill you want to build. Give it ten minutes today.']
function pick(a){return (dayIndex(new Date())%a.length+a.length)%a.length}
export function habit(){let tip=advice[pick(advice)];return `<div class="panel stack"><h3 class="row"><span class="boxicon">${ico('star')}</span>One small step</h3><p>${tip}</p><button class="soft" data-action="advice">Add to today’s plan</button></div>`}
export function movieLink(i){return films[i]?`<a class="movieRow" rel="noopener" target="_blank" href="https://www.imdb.com/title/tt${films[i][3]}/">${films[i][0]}</a>`:''}
const leagues=['football/nfl','basketball/nba','baseball/mlb','hockey/nhl']
export const teams=['ARI Cardinals|ATL Falcons|BAL Ravens|BUF Bills|CAR Panthers|CHI Bears|CIN Bengals|CLE Browns|DAL Cowboys|DEN Broncos|DET Lions|GB Packers|HOU Texans|IND Colts|JAX Jaguars|KC Chiefs|LV Raiders|LAC Chargers|LAR Rams|MIA Dolphins|MIN Vikings|NE Patriots|NO Saints|NYG Giants|NYJ Jets|PHI Eagles|PIT Steelers|SF 49ers|SEA Seahawks|TB Buccaneers|TEN Titans|WSH Commanders','ATL Hawks|BOS Celtics|BKN Nets|CHA Hornets|CHI Bulls|CLE Cavaliers|DAL Mavericks|DEN Nuggets|DET Pistons|GS Warriors|HOU Rockets|IND Pacers|LAC Clippers|LAL Lakers|MEM Grizzlies|MIA Heat|MIL Bucks|MIN Timberwolves|NO Pelicans|NY Knicks|OKC Thunder|ORL Magic|PHI 76ers|PHX Suns|POR Blazers|SAC Kings|SA Spurs|TOR Raptors|UTAH Jazz|WSH Wizards','ARI Diamondbacks|ATL Braves|BAL Orioles|BOS Red Sox|CHC Cubs|CHW White Sox|CIN Reds|CLE Guardians|COL Rockies|DET Tigers|HOU Astros|KC Royals|LAA Angels|LAD Dodgers|MIA Marlins|MIL Brewers|MIN Twins|NYM Mets|NYY Yankees|ATH Athletics|PHI Phillies|PIT Pirates|SD Padres|SF Giants|SEA Mariners|STL Cardinals|TB Rays|TEX Rangers|TOR Blue Jays|WSH Nationals','ANA Ducks|BOS Bruins|BUF Sabres|CAR Hurricanes|CBJ Blue Jackets|CGY Flames|CHI Blackhawks|COL Avalanche|DAL Stars|DET Red Wings|EDM Oilers|FLA Panthers|LA Kings|MIN Wild|MTL Canadiens|NJ Devils|NSH Predators|NYI Islanders|NYR Rangers|OTT Senators|PHI Flyers|PIT Penguins|SEA Kraken|SJ Sharks|STL Blues|TB Lightning|TOR Maple Leafs|UTA Mammoth|VAN Canucks|VGK Golden Knights|WPG Jets|WSH Capitals'].flatMap((s,i)=>s.split('|').map(n=>[n,i,n.split(' ')[0]]))
function teamPicker(l=0){pop('Follow teams',`<div class="tabs">${['NFL','NBA','MLB','NHL'].map((n,i)=>`<button class="${i===l?'sel':''}" data-action="teams|${i}">${n}</button>`).join('')}</div><div class="split">${teams.map(([name,j],i)=>j===l?`<button style="text-align:left;justify-content:start" class="btn ${db.teams.includes(i)?'soft':''}" data-action="follow|${i}"><span>${db.teams.includes(i)?'✓ ':'＋ '}</span>${name}</button>`:'').join('')}</div>`);modal.onclose=()=>{modal.onclose=null;render()}}
let newsTab=prefs.topic||0
const sources=[['World','https://www.bbc.com/news/world','https://feeds.bbci.co.uk/news/world/rss.xml'],['US','https://www.npr.org/sections/national/','https://feeds.npr.org/1003/rss.xml'],['Maryland','https://wtop.com/local/maryland/','https://wtop.com/local/maryland/feed/'],['Tech','https://news.ycombinator.com/']]
export function discover(){return `<div class="top between"><h1>Discover</h1><button class="soft" data-action="saved">${ico('save',17)}Saved</button></div><div class="split collapse"><div class="stack" style="align-content:start"><section class="panel"><div class="between"><h2>Headlines</h2><button class="link" data-action="feeds">Refresh</button></div><div class="tabs">${sources.map(([n],i)=>`<button class="${newsTab===i?'sel':''}" data-action="news|${i}">${n}</button>`).join('')}</div><div id="news"></div><a class="link pad" href="${sources[newsTab][1]}" target="_blank" rel="noopener">All ${sources[newsTab][0]} news</a></section><section class="panel"><div class="between"><h2>My teams</h2><button class="link" data-action="teams">Choose teams</button></div><div class="pad">${db.teams.map(i=>{let [n,l,code]=teams[i];return `<div class="line"><div><a class="story" href="https://www.espn.com/${leagues[l].split('/')[1]}/team/_/name/${code.toLowerCase()}" target="_blank" rel="noopener">${n}</a><small id="team${i}">View team on ESPN</small></div></div>`}).join('')||'<button class="empty" data-action="teams">Follow your first team</button>'}</div></section></div><div class="stack" style="align-content:start"><section class="panel stack"><h2>Movie of the day</h2><div id="moviePick"></div></section><section class="panel stack"><h2>Movie releases</h2><div id="filmFeed"></div></section></div></div>`}
async function getJSON(url){let r=await fetch(url,{signal:AbortSignal.timeout(9000),credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw 0;return r.json()}
export async function feeds(){
movieCard($("#moviePick"));movieShelf($("#filmFeed"))
for(let i of db.teams){let [n,l,code]=teams[i],el=$('#team'+i);getJSON(API.sports+leagues[l]+'/teams/'+code.toLowerCase()).then(({team:t})=>{let event=t.nextEvent?.[0],record=t.record?.items?.[0]?.summary;el.textContent=[record,event?.shortName,event&&new Date(event.date).toLocaleDateString()].filter(Boolean).join(' · ')||'Schedule and scores on ESPN'}).catch(()=>el.textContent='Open schedule and scores on ESPN')}
let el=$('#news'),[topic,link,rss]=sources[newsTab];el.textContent='Checking for stories…'
try{let res=await getJSON(rss?API.news+encodeURIComponent(rss):API.tech),items=(res.items||res.hits).filter(x=>/^https?:\/\//.test(x.link||x.url)).slice(0,6);if(!items.length)throw 0;el.innerHTML=items.map(x=>`<div class="line"><a class="story" target="_blank" rel="noopener noreferrer" href="${esc(x.link||x.url)}"><small>${esc(new URL(x.link||x.url).hostname)} · ${esc((x.pubDate||x.created_at||'').slice(0,10))}</small>${esc(x.title)}</a></div>`).join('')}catch{el.innerHTML=`<p class="muted">The feed couldn’t refresh. Read the latest directly from the publisher.</p><div class="stack pad">${[['BBC News','https://www.bbc.com/news'],['Associated Press','https://apnews.com/'],['Maryland · WTOP',sources[2][1]]].map(([n,url])=>`<a class="story" href="${url}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`}
}
Object.assign(actions,{
 advice:()=>actions.addToday(null,advice[pick(advice)]),
 queue:(_,i)=>{toggle('queue',+i);render()},
 teams:(_,i)=>teamPicker(+i||0),
 follow:(btn,i)=>{toggle('teams',+i);btn.firstChild.textContent=btn.classList.toggle('soft')?'✓ ':'＋ '},
 news:(_,i)=>{prefs.topic=newsTab=+i;save();render()}, feeds
})




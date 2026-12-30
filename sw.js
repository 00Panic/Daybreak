const prefix='daybreak-'+self.registration.scope+'-'
const version=prefix+'9.0.1'
const shell=[
  "./",
  "./index.html",
  "./retro.html",
  "./css/retro.css",
  "./js/games/retro-vault.js",
  "./start.html",
  "./app.webmanifest",
  "./icon.png",
  "./icon.svg",
  "./assets/data/SCOWL-LICENSE.txt",
  "./assets/data/english.txt",
  "./assets/fonts/dm-sans.txt",
  "./assets/fonts/dm-sans400.ttf",
  "./assets/fonts/dm-sans700.ttf",
  "./assets/fonts/lora.txt",
  "./assets/fonts/lora400.ttf",
  "./assets/fonts/lora700.ttf",
  "./css/base.css",
  "./css/focus-timer.css",
  "./css/games.css",
  "./css/home.css",
  "./css/news.css",
  "./css/reader.css",
  "./css/studio.css",
  "./js/api/aesthetics.js",
  "./js/api/anime-schedule.js",
  "./js/api/daily.js",
  "./js/api/mangadex.js",
  "./js/api/movies.js",
  "./js/api/news.js",
  "./js/api/sources/index.js",
  "./js/api/sources/mangadex.js",
  "./js/api/sources/offline.js",
  "./js/api/sources/weebcentral.js",
  "./js/api/weather.js",
  "./js/audio.js",
  "./js/cloud-sync.js",
  "./js/config.js",
  "./js/economy.js",
  "./js/focus-timer.js",
  "./js/games/blackjack.js",
  "./js/games/crossword.js",
  "./js/games/grill.js",
  "./js/games/local-packs.js",
  "./js/games/pack-sources.js",
  "./js/games/packs.js",
  "./js/games/pairs.js",
  "./js/games/pool-engine.js",
  "./js/games/pool.js",
  "./js/games/tetris.js",
  "./js/games/wordle.js",
  "./js/games/words.js",
  "./js/main.js",
  "./js/offline-cache.js",
  "./js/scriptable.js",
  "./js/store.js",
  "./js/theme-engine.js",
  "./js/ui.js",
  "./js/views/arcade.js",
  "./js/views/discover.js",
  "./js/views/planner.js",
  "./js/views/progress.js",
  "./js/views/reader.js",
  "./js/views/settings.js",
  "./js/views/studio.js",
  "./js/views/today.js",
  "./js/widgets/board.js",
  "./js/widgets/common.js",
  "./js/widgets/focus-money.js",
  "./js/widgets/habits.js",
  "./js/widgets/live.js",
  "./js/widgets/money.js",
  "./js/widgets/movies.js",
  "./js/widgets/news.js",
  "./js/widgets/releases.js",
  "./js/widgets/rituals.js",
  "./js/widgets/wellness.js"
]
// Install the current entry together with its matching assets. Old releases must
// never answer a request for a new script with HTML or an older dependency.
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version)
    const files=shell.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))
    await cache.addAll(files)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const {request}=event
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return
  const url=new URL(request.url)
  if(request.mode==='navigate')url.search=''
  const file='./'+url.href.slice(self.registration.scope.length)
  if(!shell.includes(file))return
  event.respondWith((async()=>{
    const cache=await caches.open(version)
    const cached=await cache.match(url.href)
    try{
      const response=await fetch(request,{cache:'no-cache'})
      const type=response.headers.get('Content-Type')||''
      if(file.endsWith('.js')&&!/javascript/i.test(type))return response
      if(response.ok&&response.type==='basic'&&!response.redirected&&!url.search){
        try{await cache.put(url.href,response.clone())}catch{}
      }
      return response
    }catch{return cached||Response.error()}
  })())
})

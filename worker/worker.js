// Deploy as a separate ES module Worker. Do not forward browser credentials.
const hosts=new Set([
  'www.theguardian.com','feeds.nbcnews.com','rss.nytimes.com','feeds.bbci.co.uk',
  'www.espn.com','www.theverge.com','feeds.npr.org','anibg.com','www.anibg.com',
  'nekos.best','api.jikan.moe','cdn.myanimelist.net','images.myanimelist.net',
  'api.mangadex.org','uploads.mangadex.org','mangadex.org',
  'www.affirmations.dev','affirmations.dev','quotesapi.prayushadhikari.com.np',
  'randomapi.dev','www.randomapi.dev','random-word-api.herokuapp.com',
  'api.dictionaryapi.dev','dictionaryapi.dev','bible-api.com',
  'images.metahub.space','itunes.apple.com','image.tmdb.org',
  'site.api.espn.com','api.rss2json.com','hn.algolia.com'
])
export function allowed(u){
  if(u.protocol!=='https:'||u.username||u.password||u.port)return false
  return hosts.has(u.hostname)||/^(?:[a-z0-9-]+\.)+(?:mangadex\.network|mdah\.network)$/.test(u.hostname)
}
export default {
 async fetch(request,env={}){
   const origin=request.headers.get('Origin')
   const origins=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)
   if(origins.length&&!origins.includes(origin))return new Response('Origin not allowed',{status:403})
   const cors={'Access-Control-Allow-Origin':origins.length?origin:'*','Access-Control-Allow-Methods':'GET, OPTIONS',
     'Access-Control-Allow-Headers':'Content-Type, Cache-Control, Pragma','Vary':'Origin','X-Content-Type-Options':'nosniff'}
   const error=(text,status)=>new Response(text,{status,headers:cors})
   if(request.method==='OPTIONS')return error(null,204)
   if(request.method!=='GET')return error('GET only',405)
   const incoming=new URL(request.url)
   // Keep an existing /wc implementation on the Worker, or delegate to a configured JSON service.
   if(/^\/wc\/(search|series|chapters|pages|img)$/.test(incoming.pathname)){
     if(!env.WC_ORIGIN)return error('Configure WC_ORIGIN or keep the existing /wc handler',503)
     try{
       const upstream=new URL(env.WC_ORIGIN)
       if(upstream.protocol!=='https:'||upstream.origin===incoming.origin||upstream.username||upstream.password)return error('Invalid WC_ORIGIN',503)
       const result=await fetch(new URL(incoming.pathname+incoming.search,upstream.origin),{redirect:'error'})
       const type=result.headers.get('Content-Type')||''
       if(!/^(application\/json|image\/(jpeg|gif|png|webp|avif))(;|$)/i.test(type))return error('Unexpected WC response',502)
       return new Response(result.body,{status:result.status,headers:{...cors,'Content-Type':type}})
     }catch{return error('Reader service unavailable',502)}
   }
   const extra=(env.LOCAL_RSS_HOSTS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)
   let url
   try{url=new URL(new URL(request.url).searchParams.get('url'))}catch{return error('Provide an absolute url parameter',400)}
   try{
     for(let step=0;step<4;step++){
       const local=url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&extra.includes(url.hostname)
       if(!allowed(url)&&!local)return error('Host not allowed',403)
       const upstream=await fetch(url.href,{redirect:'manual',headers:{Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, image/*, audio/*','User-Agent':'Daybreak/3.0'}})
       const dest=upstream.headers.get('Location')
       if(upstream.status>=300&&upstream.status<400&&dest){
         url=new URL(dest,url);continue
       }
       if(!upstream.ok)return error('Upstream HTTP '+upstream.status,upstream.status)
       const type=upstream.headers.get('Content-Type')||''
       const xml=/^(application\/(rss\+xml|atom\+xml|xml)|text\/xml)(;|$)/i.test(type)
       if(local&&!xml)return error('RSS or Atom required',415)
       if(!xml&&!/^(?:application\/(?:[a-z.-]+\+)?json|image\/(?:jpeg|png|webp|gif|avif)|audio\/(?:mpeg|ogg|wav))(?:;|$)/i.test(type))return error('Unsupported response type',415)
       return new Response(upstream.body,{status:upstream.status,headers:{...cors,'Content-Type':xml?'text/plain;charset=utf-8':type,
         'Cache-Control':type.startsWith('image/')?'public, max-age=3600':'no-store'}})
     }
     return error('Too many redirects',502)
   }catch{return error('Upstream connection failed',502)}
 }
}

import {cacheRead,cacheWrite} from '../store.js'
import {json} from '../widgets/common.js'
export async function cities(q){
  const res=await json('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(q)+'&count=5&language=en&format=json')
  return (res.results||[]).map(x=>({name:[x.name,x.admin1,x.country_code].filter(Boolean).join(', '),lat:x.latitude,lon:x.longitude}))
}
export async function forecast({lat,lon},unit='fahrenheit',force=false){
  const code=[lat,lon,unit].join('/'),cached=cacheRead('weather')
  if(!force&&cached?.data.code===code&&Date.now()-cached.time<900000)return cached.data.value
  const value=await json(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&temperature_unit=${unit}&timezone=auto`)
  if(!value.current||!value.daily)throw Error('No forecast')
  cacheWrite('weather',{code,value});return value
}
export function sky({weather_code:c,is_day:day}){
  if((c>=71&&c<=77)||c===85||c===86)return 'snow'
  if(c>=51)return 'rain'
  if(c<=1)return day?'sakura':'stars'
  return day?'dust':'stars'
}
export function conditions(c){
  return c===0?'Clear':c<=3?'Cloudy':c<=48?'Fog':c<=57?'Drizzle':c>=95?'Thunderstorms':sky({weather_code:c})==='snow'?'Snow':'Rain'
}

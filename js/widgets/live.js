import {life,save} from '../store.js'
import {esc} from '../ui.js'
import {syncWeather} from '../theme-engine.js'
import {cities,forecast,conditions} from '../api/weather.js'
import {days,schedule} from '../api/anime-schedule.js'
import {row,btn,choices,controls,check} from './common.js'
export function weather(root){
  let places=[],value,request=0
  life.unit??='fahrenheit'
  root.innerHTML=`<div class="between"><h3>Weather</h3>${btn('unit',life.unit==='fahrenheit'?'°F':'°C')}</div>
    <div id="conditions"></div><form><input placeholder="City or ZIP" aria-label="City or ZIP" required><button class="active">Find</button></form>
    <div id="cityResults"></div>${row(btn('geo','Use my location'),btn('refresh','Refresh'))}<small>Location goes to Open-Meteo.</small>`
  const box=root.querySelector('#conditions'),results=root.querySelector('#cityResults')
  const setSky=()=>syncWeather(life.sky?value?.current:null)
  async function load(force=false){
    if(!life.place)return box.textContent='Choose a location'
    const token=++request
    box.textContent='Checking the sky…'
    try{
      const data=await forecast(life.place,life.unit,force)
      if(token!==request)return
      value=data
      const c=data.current,a=data.daily
      box.innerHTML=`<b>${esc(life.place.name)}</b><div class="lifeTemp">${Math.round(c.temperature_2m)}° <span>${conditions(c.weather_code)}</span></div>
        <p>Feels like ${Math.round(c.apparent_temperature)}° · ${+c.relative_humidity_2m}% humidity</p>
        <small>H ${Math.round(a.temperature_2m_max[0])}° · L ${Math.round(a.temperature_2m_min[0])}° · Sunrise ${esc(a.sunrise[0].slice(-5))} · Sunset ${esc(a.sunset[0].slice(-5))}</small>`
      setSky()
    }catch(e){if(token===request)box.textContent='Weather unavailable · '+e.message}
  }
  function choose(place){life.place=place;save();results.textContent='';load()}
  root.onsubmit=async e=>{
    e.preventDefault();results.textContent='Searching…'
    try{places=await cities(e.target.querySelector('input').value.trim());results.innerHTML=places.map((p,i)=>btn('place:'+i,p.name)).join('')||'No matches'}
    catch(e){results.textContent='Search unavailable · '+e.message}
  }
  controls(root,(key,v)=>{
    if(key==='unit'){life.unit=life.unit==='fahrenheit'?'celsius':'fahrenheit';root.querySelector('[data-do=unit]').textContent=life.unit==='fahrenheit'?'°F':'°C';save();load()}
    if(key==='refresh')load(true)
    if(key==='place')choose(places[v])
    if(key==='geo'){
      if(!navigator.geolocation)return results.textContent='Location unavailable. Search by city.'
      navigator.geolocation.getCurrentPosition(p=>choose({name:'Current location',lat:+p.coords.latitude.toFixed(2),lon:+p.coords.longitude.toFixed(2)}),()=>results.textContent='Location unavailable. Search by city.',{timeout:10000})
    }
  },(k,v)=>{life.sky=v;setSky();return true})
  load();const timer=setInterval(()=>{if(!document.hidden)load()},900000)
  return ()=>{request++;clearInterval(timer)}
}

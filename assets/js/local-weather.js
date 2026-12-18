import {places,scenery} from './weather-places.js?v=20261218-weather-art2';
 // Inline symbols share the site's palette. Only the current conditions move.
 const weatherCloud = '<path d="M6 16a3.5 3.5 0 0 1-.4-7 5 5 0 0 1 9.3-1.3A4.2 4.2 0 1 1 18 16Z"/>';
 const weatherIcons = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  moon:'<path d="M17 3v5m-2.5-2.5h5M21 10h.01"/><path d="M20.5 14A8.6 8.6 0 0 1 10 3.5 8.8 8.8 0 1 0 20.5 14Z"/>',
  partial:'<path d="M3 8h1m3-5v1m3.6.4-.7.7M4.4 4.4l.7.7M5 11.5a3.5 3.5 0 0 1 6-3.5M7 18a3 3 0 1 1 .1-6 4.2 4.2 0 0 1 7.6-1.2A3.6 3.6 0 1 1 18 18Z"/>',
  cloud:weatherCloud,
  fog:'<path d="M6 13a3 3 0 0 1-.3-6 5 5 0 0 1 9.2-1 3.6 3.6 0 1 1 3.4 7M4 17h16M7 21h10"/>',
  rain:weatherCloud+'<path class="wx-drops" d="m8 18-1.4 3m6-3-1.4 3m6-3-1.4 3"/>',
  snow:weatherCloud+'<path class="wx-drops" stroke-width="2.4" d="M7 19h.01m5 2h.01m5-2h.01"/>',
  storm:weatherCloud+'<path d="m13 13-4 5h4l-2 4 5-6h-4l1-3" fill="currentColor" stroke-width=".8"/>',
  unknown:'<path d="M9 12h6"/>'
 };

 function weatherCondition(code, isDay = true){
  if(!Number.isInteger(code)) return ['unknown', 'Нет данных'];
  if(code === 0) return [isDay ? 'sun' : 'moon', 'Ясно'];
  if(code <= 2) return [isDay ? 'partial' : 'cloud', code === 1 ? 'Малооблачно' : 'Переменная облачность'];
  if(code === 3) return ['cloud', 'Пасмурно'];
  if(code <= 48) return ['fog', 'Туман'];
  if(code <= 57) return ['rain', 'Морось'];
  if(code <= 67) return ['rain', 'Дождь'];
  if(code <= 77 || (code >= 85 && code <= 86)) return ['snow', 'Снег'];
  if(code <= 82) return ['rain', 'Ливень'];
  if(code >= 95) return ['storm', 'Гроза'];
  return ['unknown', 'Нет данных'];
 }

 function weatherIcon(name){
  return `<svg class="local-weather-symbol wx-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${weatherIcons[name]}</svg>`;
 }

 function weatherTemperature(value){
  if(!Number.isFinite(value)) return '—';
  const degrees = Math.round(value);
  return (degrees < 0 ? '−' : degrees > 0 ? '+' : '') + Math.abs(degrees) + '°';
 }

const zone='Europe/Moscow';
const localClock=new Intl.DateTimeFormat('ru-RU',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const localDate=new Intl.DateTimeFormat('ru-RU',{timeZone:zone,weekday:'long',day:'numeric',month:'long'});
const forecastLabel=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
const refreshEvery=20*60*1000;
const choiceKey='local-weather-place-v1';
const cityPhotoFocus={
 sukhum:'51% 48%',gagra:'56% 54%',pitsunda:'54% 53%',gudauta:'55% 51%',
 afon:'55% 43%',ochamchyra:'55% 55%',tkuarchal:'55% 54%',gal:'55% 62%'
};
const photoCredits=new URL('../weather-photos/credits.html',import.meta.url).href;
function setCityPhoto(widget,frame,place){
 delete widget.dataset.photo;
 frame.replaceChildren();
 const focus=cityPhotoFocus[place.id];
 if(!focus)return;
 const image=document.createElement('img');image.alt='';image.decoding='async';image.fetchPriority='low';
 image.style.objectPosition=focus;
 const current=()=>frame.firstElementChild===image&&widget.isConnected&&widget.dataset.place===place.id;
 image.onload=()=>{if(current())widget.dataset.photo='ready';};
 image.onerror=()=>{if(current())frame.replaceChildren();};
 frame.append(image);
 image.src=new URL('../weather-photos/'+place.id+'.webp?v=20261218-city-photos',import.meta.url).href;
}
const pin='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>';
const check='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 8 2.6 2.5L12 5"/></svg>';
const normalize=text=>text.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const forecastKey=p=>'local-forecast-v2:'+p.id;
function forecastUrl(place){
 return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
  latitude:String(place.lat),longitude:String(place.lon),timezone:zone,forecast_days:'4',
  current:'temperature_2m,weather_code,is_day',daily:'weather_code,temperature_2m_max,temperature_2m_min'
 });
}
function validWeather(data,today){
 const daily=data?.daily;
 return !!data?.current&&daily?.time?.[0]===today&&
  ['time','temperature_2m_max','temperature_2m_min','weather_code'].every(k=>Array.isArray(daily[k])&&daily[k].length>=4)&&
  daily.time.slice(0,4).every(day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z')));
}

function mountPicker(button,active,select){
 const dialog=document.createElement('dialog');
 dialog.className='wx-place-dialog';dialog.id='wx-place-dialog';dialog.setAttribute('aria-labelledby','wx-picker-title');
 dialog.innerHTML=`
  <div class="wx-picker-card">
   <header class="wx-picker-head">
    <h2 id="wx-picker-title">Город для прогноза</h2>
    <button class="wx-picker-close" type="button" aria-label="Закрыть"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    <label class="wx-picker-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" aria-label="Найти населённый пункт" placeholder="Город или посёлок" autocomplete="off" spellcheck="false"></label>
   </header>
   <div class="wx-picker-scroll"><div class="wx-picker-groups"></div><p class="wx-picker-empty" role="status" hidden>Ничего не найдено. Попробуй другое название.</p></div>
   <footer class="wx-picker-credits"><a target="_blank" rel="noopener">Авторы фотографий</a></footer>
  </div>`;
 const groups=dialog.querySelector('.wx-picker-groups'),scroll=dialog.querySelector('.wx-picker-scroll');
 dialog.querySelector('.wx-picker-credits a').href=photoCredits;
 const search=dialog.querySelector('input'),empty=dialog.querySelector('.wx-picker-empty'),close=dialog.querySelector('.wx-picker-close');
 const sections=[];
 for(const [title,urban] of [['Города',true],['Другие населённые пункты',false]]){
  const group=document.createElement('section');group.className='wx-picker-group';
  const h=document.createElement('h3');h.textContent=title;
  const options=document.createElement('div');options.className='wx-picker-options';group.append(h,options);
  const rows=places.filter(p=>p.urban===urban).map(place=>{
   const row=document.createElement('button');row.type='button';row.className='wx-picker-option';
   row.innerHTML=pin+'<span class="wx-picker-name"></span><span class="wx-picker-mark">'+check+'</span>';
   row.querySelector('.wx-picker-name').textContent=place.name;
   row.onclick=()=>{select(place);dialog.close();};
   options.append(row);return {row,place,key:normalize(place.name+' '+place.aliases)};
  });
  groups.append(group);sections.push({group,rows});
 }
 const rows=sections.flatMap(s=>s.rows);
 function filter(){
  const words=normalize(search.value).split(/\s+/).filter(Boolean);
  for(const {group,rows} of sections){
   for(const {row,key} of rows)row.hidden=!words.every(word=>key.includes(word));
   group.hidden=rows.every(({row})=>row.hidden);
  }
  empty.hidden=rows.some(({row})=>!row.hidden);
  scroll.scrollTop=0;
 }
 search.addEventListener('input',filter);
 close.onclick=()=>dialog.close();
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();dialog.close();return;}
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const options=rows.filter(({row})=>!row.hidden).map(({row})=>row);
  if(event.target===search&&event.key==='Enter'&&options.length===1){
   event.preventDefault();options[0].click();return;
  }
  if(!['ArrowUp','ArrowDown'].includes(event.key)||!options.length)return;
  const at=options.indexOf(document.activeElement);
  if(at<0&&document.activeElement!==search)return;
  event.preventDefault();
  options[at<0?(event.key==='ArrowDown'?0:options.length-1):(at+(event.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
 });
 dialog.addEventListener('close',()=>{
  button.setAttribute('aria-expanded','false');
  if(button.isConnected)button.focus({preventScroll:true});
 });
 document.body.append(dialog);
 button.disabled=false;button.setAttribute('aria-controls',dialog.id);
 button.onclick=()=>{
  if(dialog.open)return;
  search.value='';
  for(const {row,place} of rows)row.setAttribute('aria-pressed',String(place.id===active().id));
  filter();dialog.showModal();button.setAttribute('aria-expanded','true');
  if(!matchMedia('(pointer: coarse)').matches)search.focus({preventScroll:true});
 };
 return ()=>{dialog.remove();button.onclick=null;button.removeAttribute('aria-controls');button.setAttribute('aria-expanded','false');};
}

export function mountWeather(widget){
 const clock=widget.querySelector('.local-weather-clock'),date=widget.querySelector('.local-weather-date');
 const status=widget.querySelector('.local-weather-status'),current=widget.querySelector('.local-weather-current');
 const days=widget.querySelector('.local-weather-days'),button=widget.querySelector('.wx-place-button');
 const name=button.querySelector('.wx-place-name'),horizon=widget.querySelector('.wx-horizon'),photo=widget.querySelector('.wx-photo-layer');
 let place=places.find(p=>p.id===read(choiceKey))||places[0];
 let lastDay='',refreshAt=0,request=null,timer,disposed=false;
 function updatePlace(){
  name.textContent=place.name;
  button.setAttribute('aria-label',place.name+'. Выбрать город для прогноза');
  widget.dataset.place=place.id;
  delete widget.dataset.sky;
  widget.style.setProperty('--wx-place-land',place.color);
  horizon.innerHTML=scenery[place.id];
  if(photo)setCityPhoto(widget,photo,place);
 }
 function resetForecast(){
  current.hidden=true;days.hidden=true;
  status.textContent='Загружаем прогноз…';status.hidden=false;
  refreshAt=0;
 }
 function abort(){
  if(request){request.abort();request=null;}
 }
 function showForecast(data){
  const {daily}=data,now=data.current;
  const [symbol,condition]=weatherCondition(now.weather_code,now.is_day!==0);
  widget.dataset.sky=now.is_day===0?'night':'day';
  const temperature=weatherTemperature(now.temperature_2m);
  current.innerHTML=`<div class="wx-reading">${weatherIcon(symbol)}<b>${temperature}${temperature==='—'?'':'<small>C</small>'}</b></div><span>${condition}</span>`;
  current.hidden=false;
  days.innerHTML=daily.time.slice(0,4).map((day,index)=>{
   const [mark,description]=weatherCondition(daily.weather_code[index]);
   const label=index===0?'Сегодня':index===1?'Завтра':forecastLabel.format(new Date(day+'T00:00:00Z'));
   return `<li><div class="local-weather-day"><time datetime="${day}">${label}</time>${weatherIcon(mark)}</div><div class="local-weather-range" aria-label="Максимум и минимум"><b>${weatherTemperature(daily.temperature_2m_max[index])}</b><span>${weatherTemperature(daily.temperature_2m_min[index])}</span></div><span class="local-weather-condition">${description}</span></li>`;
  }).join('');
  days.hidden=false;status.hidden=true;
 }
 async function loadForecast(today,selected){
  const key=forecastKey(selected);
  const cached=read(key);
  const reusable=Number.isFinite(cached?.savedAt)&&validWeather(cached.data,today);
  if(reusable&&days.hidden)showForecast(cached.data);
  if(reusable&&Date.now()-cached.savedAt<refreshEvery){
   refreshAt=cached.savedAt+refreshEvery;return;
  }
  const controller=new AbortController();request=controller;
  const timeout=setTimeout(()=>controller.abort(),8000);
  const live=()=>request===controller&&!disposed&&widget.isConnected&&place===selected&&lastDay===today;
  try{
   const response=await fetch(forecastUrl(selected),{signal:controller.signal});
   if(!response.ok)throw new Error('weather_unavailable');
   const data=await response.json();
   if(!live())return;
   if(!validWeather(data,today))throw new Error('weather_incomplete');
   const savedAt=Date.now();
   save(key,{data,savedAt});
   refreshAt=savedAt+refreshEvery;
   showForecast(data);
  }catch{
   if(!live())return;
   refreshAt=Date.now()+5*60*1000;
   status.textContent=reusable?'Показан последний полученный прогноз':'Прогноз пока недоступен';
   status.hidden=false;
  }finally{
   clearTimeout(timeout);
   if(request===controller)request=null;
  }
 }
 function tick(){
  const now=new Date(),time=localClock.format(now),today=localDay.format(now);
  if(clock.textContent!==time){clock.textContent=time;clock.dateTime=time;clock.setAttribute('aria-label','Местное время '+time);}
  if(today!==lastDay){
   abort();lastDay=today;date.dateTime=today;date.textContent=localDate.format(now);resetForecast();
  }
  if(!request&&Date.now()>=refreshAt)void loadForecast(today,place);
 }
 function sync(){
  clearTimeout(timer);
  if(disposed||!widget.isConnected||document.hidden)return;
  tick();timer=setTimeout(sync,60000-Date.now()%60000+25);
 }
 function choose(selected){
  if(selected===place)return;
  abort();place=selected;save(choiceKey,selected.id);updatePlace();resetForecast();sync();
 }
 updatePlace();
 const stopPicker=mountPicker(button,()=>place,choose);
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',sync);
 window.addEventListener('online',sync);
 sync();
 return ()=>{
  disposed=true;clearTimeout(timer);abort();stopPicker();
  document.removeEventListener('visibilitychange',sync);
  window.removeEventListener('pageshow',sync);
  window.removeEventListener('online',sync);
 };
}

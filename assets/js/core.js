'use strict';
window.App = (() => {
 const $ = (s,root=document)=>root.querySelector(s);
 const esc = v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icons={
  claude:'<g fill="currentColor"><rect x="10.2" y="2" width="3.6" height="20" rx="1.8"/><rect x="10.2" y="2" width="3.6" height="20" rx="1.8" transform="rotate(45 12 12)"/><rect x="10.2" y="2" width="3.6" height="20" rx="1.8" transform="rotate(90 12 12)"/><rect x="10.2" y="2" width="3.6" height="20" rx="1.8" transform="rotate(135 12 12)"/></g>',
  shield:'<path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6Z"/><path d="m9 12 2 2 4-4"/>',
  chat:'<path d="M20.5 11.3a8.5 8.5 0 0 1-8.7 8.4 10 10 0 0 1-3.8-.8L3.5 20l1.1-4.2a8.3 8.3 0 0 1-1-4.1A8.4 8.4 0 0 1 12 3.5a8.3 8.3 0 0 1 8.5 7.8Z"/><path d="M8.5 10h7m-7 3.5h4"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  book:'<path d="M12 5v16M3 4c4-1 6-1 9 1 3-2 5-2 9-1v15c-4-1-6-1-9 1-3-2-5-2-9-1Z"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  back:'<path d="M19 12H5m5-5-5 5 5 5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m2-17a3 3 0 0 1 0 6m1 5a5 5 0 0 1 3 4v2"/>',
  chart:'<path d="M4 4v16h17M9 15v-4m5 4V7m5 8v-6"/>',
  settings:'<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  out:'<path d="M9 4H4v16h5m5-13 5 5-5 5m-6-5h11"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-9 4h4"/>',
  file:'<path d="M14 3H5v18h14V8Z M14 3v5h5M8 12h8m-8 4h8"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
 };
 const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.file}</svg>`;
 const storage={get:(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}},set:(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},del:key=>{try{localStorage.removeItem(key)}catch{}}};
 function toast(message){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.role='status';document.body.append(el)}el.textContent=message;el.classList.add('show');clearTimeout(el.timer);el.timer=setTimeout(()=>el.classList.remove('show'),3200)}
 const dayFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'});
 const yearFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric'});
 function date(v,year=false){
  if(!v)return 'Без даты';
  const d=new Date(v.length===10?v+'T12:00:00':v);
  return Number.isNaN(d.getTime())?'Invalid Date':(year?yearFormat:dayFormat).format(d)
 }
 function number(n,forms){n=Number(n)||0;const a=n%100,b=n%10;return `${n} ${forms[a>10&&a<20?2:b===1?0:b>=2&&b<=4?1:2]}`}
 function errorText(e){const t=e?.message||'Неизвестная ошибка';if(/Failed to fetch|NetworkError|fetch failed|timeout|aborted/i.test(t))return 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.';if(/anonymous.*disabled/i.test(t))return 'Доступ ещё не настроен. Обратитесь к владельцу.';if(/extra_text|extra_images|lecture-extras/.test(t))return 'Для дополнительных материалов примените SQL 07 из EXTRAS_UPDATE.html.';if(/assignment_text/.test(t))return 'Для вкладки «Задание» владелец должен выполнить SQL 06 из TASKS_UPDATE.html.';if(/PGRST|relation .*does not exist|schema cache/.test(t))return 'Структура базы не совпадает с версией сайта. Владельцу нужно применить обновление из UPDATE.html.';if(/Invalid login credentials/.test(t))return 'Неверная почта или пароль.';if(/blocked|access_denied/.test(t))return 'Доступ для этого посетителя ограничен.';if(/rate limit|too many/i.test(t))return 'Слишком много запросов. Попробуйте немного позже.';if(/Refresh Token|invalid.*token|JWT expired|session_expired/.test(t))return 'Сессия завершена. Обновите страницу и войдите снова.';return t}
 function empty(title,detail='',action=''){return `<div class="empty">${icon('claude')}<h2 style="font-family:var(--font-display)">${esc(title)}</h2><p>${esc(detail)}</p>${action}</div>`}
 function footer(){return '<footer><a href="privacy.html">О сайте</a></footer>'}
 function busy(button,on,label='Сохранение…'){if(!button)return;button.disabled=on;if(on){button.dataset.label=button.innerHTML;button.textContent=label}else button.innerHTML=button.dataset.label||button.innerHTML}

 return {$,esc,icon,storage,toast,date,number,errorText,empty,footer,busy};
})();

'use strict';
window.VisitorAdmin=(()=>{
 const {$,esc,icon,toast}=App;
 const date=x=>x?new Date(x).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
 const duration=value=>{const s=Math.max(0,Math.floor(Number(value)||0)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+' ч ':'')+(h||m?m+' мин ':'')+(s%60)+' с'};
 const statusNames={pending:'Ожидает решения',approved:'Одобрено',rejected:'Отказ',unsubmitted:'Нет заявки',legacy:'Старая запись'};
 const msg=e=>/admin_(guest|account)_visitors|schema cache/.test(e.message)?'Не удалось загрузить посещения. Обновите страницу.':App.errorText(e);
 let tab='signed',offset=0,run=0,pageRows=[],total=0,detailRun=0;let activityFlags=new Map();const limit=30;
 function dialog(title,body){const d=document.createElement('dialog');d.className='visitor-dialog';d.innerHTML=`<header><h2>${esc(title)}</h2><button type="button" class="icon-btn" aria-label="Закрыть" data-close>${icon('close')}</button></header><div class="visitor-dialog-body">${body}</div>`;document.body.append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>{detailRun++;d.remove()},{once:true});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});d.showModal();return d}
 const visitsRpc=()=>tab==='signed'?'admin_account_visitors':'admin_guest_visitors';
 const query=()=>({p_search:$('#people-search').value.trim(),p_status:$('#people-filter').value,p_offset:offset,p_limit:limit,p_sort:$('#people-sort').value});
 function renderPeople(rows){return `<div class="people-grid">${rows.map(r=>{const d=r.devices?.[0]||{},snap=d.snapshot||{},ip=d.ip_list?.[0]?.ip;return `<article class="person-card">${tab!=='signed'&&activityFlags.has(r.id)?`<p class="access-caption">⚑ Частые действия: ${Number(activityFlags.get(r.id))} за 10 минут</p>`:'' }<div class="person-heading"><button type="button" class="person-name" data-detail="${esc(r.id)}">${esc(r.display_name)}</button><span class="access-badge ${r.blocked||r.accounts?.every(a=>!a.active)?'rejected':r.accounts?.length?'approved':'legacy'}">${r.blocked?'Заблокирован':r.accounts?.length?(r.accounts.some(a=>a.active)?'Вход выполнен':'Доступ закрыт'):'Без входа'}</span></div><p class="person-submitted">${r.accounts?.length?'Логин · '+esc(r.accounts.map(a=>a.login).join(', ')):(r.submitted_names||[]).length?esc(r.submitted_names.join(', ')):'Гостевой визит'}</p><div class="person-network"><code>${esc(ip||'IP неизвестен')}</code><span>${esc([snap.browser,snap.os].filter(Boolean).join(' ')||'Нет сведений об устройстве')}</span></div>${r.shared_ips?.length?`<div class="shared-network">Общий IP с другими карточками: ${esc(r.shared_ips.join(', '))}</div>`:''}<div class="person-metrics"><span><b>${r.device_count}</b> браузеров</span><span><b>${r.visit_count}</b> визитов</span><span><b>${duration(r.active_seconds)}</b></span></div><div class="person-foot"><span>${date(r.last_seen)}${r.archived?' · В архиве':''}</span><button class="btn ghost" data-detail="${esc(r.id)}">Подробнее ${icon('arrow')}</button></div></article>`}).join('')}</div>`}
 async function load(){
  const id=++run;$('#people-error').textContent='';$('#people-list').setAttribute('aria-busy','true');$('#people-refresh').disabled=true;
  try{
   const [r,flags]=await Promise.all([
    DB.rpc(visitsRpc(),query()),
    tab==='signed'?[]:DB.rpc('admin_unusual_activity').catch(()=>[])
   ]);
   if(id!==run)return;
   activityFlags=new Map(Array.isArray(flags)?flags.map(x=>[x.id,x.events]):[]);
   total=Number(r.total)||0;if(offset&&offset>=total){offset=Math.max(0,Math.floor((total-1)/limit)*limit);return await load()}
   pageRows=r.rows||[];
   if(r.summary)$('#people-summary').innerHTML=[['Карточек',r.summary.groups],['Сессий браузеров',r.summary.devices],['Заблокировано',r.summary.blocked]].map(([k,v])=>`<div><span>${k}</span><b>${Number(v)||0}</b></div>`).join('');
   $('#people-summary').hidden=false;
   $('#people-list').innerHTML=pageRows.length?renderPeople(pageRows):App.empty(tab==='signed'?'Входов в аккаунты не найдено':'Посещений без входа не найдено','Попробуйте другой фильтр или поисковый запрос.');
   $('#people-page').textContent=total?`${offset+1}–${Math.min(offset+limit,total)} из ${total}`:'0 записей';$('#people-prev').disabled=offset===0;$('#people-next').disabled=offset+limit>=total;
   $('#people-export').disabled=!pageRows.length;$('#people-updated').textContent='Обновлено '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  }catch(e){if(id===run)$('#people-error').textContent=msg(e)}
  finally{if(id===run){$('#people-list').setAttribute('aria-busy','false');$('#people-refresh').disabled=false}}
 }
 async function detail(group, browserCard=false){
  const signed=tab==='signed'&&!browserCard;
  const card=browserCard?null:pageRows.find(row=>row.id===group);
  const d=dialog('Карточка посетителя','<p role="status">Загрузка…</p>'),ticket=++detailRun;
  try{const r=await DB.rpc(signed?'admin_signed_in_visitor_detail':'admin_visitor_detail',{p_group:group});if(!d.open||ticket!==detailRun)return;
   const devices=r.devices||[],ips=new Map();for(const device of devices)for(const ip of device.ip_list||[])if(!ips.has(ip.ip))ips.set(ip.ip,ip);
   d.querySelector('h2').textContent=card?.display_name||r.display_name;
   d.querySelector('.visitor-dialog-body').innerHTML=`<div class="visitor-detail-grid"><section><p class="detail-names">${card?.accounts?.length?`<strong>Аккаунты</strong><br>${card.accounts.map(a=>esc([a.label,a.login].filter(Boolean).join(' · '))).join('<br>')}`:`<strong>Указано посетителем</strong><br>${esc(r.submitted_names?.join(', ')||'Имя не указано')}`}</p>${signed?`<p class="small muted">В этой карточке собрана активность браузеров аккаунта.</p><button class="btn" type="button" id="account-visitor-manage">Аккаунты сайта</button>`:`<form id="visitor-name-form"><label class="visitor-field">Название карточки для администратора<input name="alias" maxlength="80" value="${esc(devices[0]?.display_name||'')}" placeholder="Оставьте пустым, чтобы показывать введённое имя"></label><label class="visitor-field">Заметка<textarea name="note" maxlength="500" rows="3">${esc(r.note||'')}</textarea></label><button class="btn primary" type="submit">Сохранить</button><p class="dialog-error" id="visitor-save-status" role="status"></p></form><div class="visitor-detail-actions"><button class="btn" id="person-require-name">Запросить имя и фамилию</button><button class="btn ghost" id="person-cancel-name">Отменить запрос имени</button><button class="btn" id="person-block">${r.blocked?'Снять блокировку':'Заблокировать доступ'}</button><button class="btn ghost" id="person-archive">${r.archived?'Вернуть из архива':'В архив'}</button><button class="btn ghost" id="person-link">Объединить карточки</button></div><p class="access-caption">Архив скрывает карточку из основного списка. Блокировка отдельно закрывает доступ.</p>`}</section><section><h3>Активность</h3><div class="person-metrics"><span><b>${r.visit_count}</b> визитов</span><span><b>${r.view_count}</b> открытий</span><span><b>${duration(r.active_seconds)}</b></span></div><p class="small muted">Первый визит: ${date(r.first_seen)}<br>Последний визит: ${date(r.last_seen)}</p><h3>Адреса сети</h3>${[...ips.values()].map(ip=>`<div class="network-detail"><code>${esc(ip.ip)}</code><span>${esc(window.AdminGeoLabels?.locationLabel(ip) ?? [ip.city,ip.country].filter(Boolean).join(', '))}</span><small>${date(ip.last_seen)}</small></div>`).join('')||'<p class="muted">Пока нет данных.</p>'}<h3>Последние 10 действий</h3><div class="visitor-events">${(r.events||[]).map(e=>`<div><span>${esc(e.event==='lecture_view'?((e.payload?.lecture_title||'Лекция')+' · '+({lecture:'Лекция',full:'Транскрипция',assignment:'Задание',extra:'Доп. материал'}[e.payload?.mode]||'')):e.event==='page_open'?'Открытие сайта':e.event)}</span><time>${date(e.created_at)}</time></div>`).join('')||'<p class="muted">Действий пока нет.</p>'}</div></section></div><section class="linked-devices"><h3>Сохранённые сессии (${devices.length})</h3><p class="small muted">Разные устройства и браузеры сохраняют разные сессии. Объединение относится к карточкам администратора и не подтверждает личность.</p>${devices.map(x=>`<div class="linked-device"><div><strong>${esc(x.submitted_name||'Без имени')}</strong><span>${esc([x.snapshot?.browser,x.snapshot?.os].filter(Boolean).join(' ')||'Старая запись')} · ${esc(statusNames[x.access_state]||x.access_state)}</span><code>${esc(x.id)}</code><small>${esc([x.snapshot?.device_type,x.snapshot?.screen,x.snapshot?.lang,x.snapshot?.timezone].filter(Boolean).join(' · ')||'Дополнительных сведений нет')}</small></div>${signed?`<button type="button" class="btn ghost" data-browser-card="${esc(x.visitor_group)}">Настройки карточки браузера</button>`:devices.length>1?`<button class="btn ghost" data-split="${esc(x.id)}">Отделить</button>`:''}</div>`).join('')}</section><p id="visitor-action-error" class="dialog-error" role="status"></p>`;
   if(signed){
    d.querySelector('#account-visitor-manage').onclick=()=>{d.close();ReaderAccounts.show()};
    d.querySelectorAll('[data-browser-card]').forEach(button=>button.onclick=()=>{d.addEventListener('close',()=>detail(button.dataset.browserCard,true),{once:true});d.close()});
    return;
   }
   if(browserCard)d.querySelector('#person-link').hidden=true;
   const action=async(button,fn)=>{button.disabled=true;try{await fn();d.close();await load()}catch(e){d.querySelector('#visitor-action-error').textContent=msg(e);button.disabled=false}};
   d.querySelector('#visitor-name-form').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{await DB.rpc('admin_update_visitor',{p_group:group,p_name:f.elements.alias.value,p_note:f.elements.note.value});d.querySelector('#visitor-save-status').textContent='Сохранено';d.querySelector('h2').textContent=f.elements.alias.value.trim()||r.submitted_names?.join(', ')||r.display_name;await load()}catch(e){d.querySelector('#visitor-save-status').textContent=msg(e)}finally{b.disabled=false}};
   d.querySelector('#person-require-name').onclick=e=>action(e.currentTarget,()=>DB.rpc('admin_require_visitor_name',{p_group:group,p_required:true}));
   d.querySelector('#person-cancel-name').onclick=e=>action(e.currentTarget,()=>DB.rpc('admin_require_visitor_name',{p_group:group,p_required:false}));
   d.querySelector('#person-block').onclick=e=>confirmState(d,r,'block',e.currentTarget);
   d.querySelector('#person-archive').onclick=e=>action(e.currentTarget,()=>DB.rpc('admin_visitor_state',{p_group:group,p_archived:!r.archived}));
   d.querySelector('#person-link').onclick=()=>link(d,r);
   d.querySelectorAll('[data-split]').forEach(b=>b.onclick=()=>action(b,()=>DB.rpc('admin_split_visitor',{p_device:b.dataset.split})));
  }catch(e){if(d.open)d.querySelector('.visitor-dialog-body').textContent=msg(e)}
 }
 function confirmState(parent,r){const d=dialog(r.blocked?'Снять блокировку?':'Заблокировать доступ?',`<p>${esc(r.display_name)}</p><p>${r.blocked?'Доступ вернётся у сессий этой карточки.':'Доступ закроется у всех сессий этой карточки. История сохранится.'}</p><p class="dialog-error" role="status"></p><button class="btn primary" data-state-confirm>Подтвердить</button>`);d.querySelector('[data-state-confirm]').onclick=async e=>{e.currentTarget.disabled=true;try{await DB.rpc('admin_visitor_state',{p_group:r.id,p_blocked:!r.blocked});d.close();parent.close();await load()}catch(e){d.querySelector('.dialog-error').textContent=msg(e);d.querySelector('button[data-state-confirm]').disabled=false}}}
 function link(parent,r){
  const d=dialog('Объединить карточки',`<p>Выберите другую карточку <strong>того же человека</strong>. История обеих сохранится. Общий IP или одинаковое имя сами по себе не подтверждают, что это один человек.</p><label class="visitor-field">Найти карточку<input id="link-search" type="search" placeholder="Имя, IP или ID"></label><div id="link-results"></div><p class="dialog-error" role="status"></p>`);let timer,request=0;
  const search=async()=>{const n=++request;try{const result=await DB.rpc(visitsRpc(),{p_search:d.querySelector('#link-search').value.trim(),p_status:'all',p_limit:20,p_offset:0});if(!d.open||n!==request)return;d.querySelector('#link-results').innerHTML=result.rows.filter(x=>x.id!==r.id).map(x=>`<button type="button" class="link-target" data-target="${esc(x.id)}"><span>${esc(x.display_name)}</span><small>${x.device_count} сессий · ${date(x.last_seen)}</small></button>`).join('')||'<p>Других карточек не найдено.</p>';d.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>{const x=result.rows.find(x=>x.id===b.dataset.target);const confirm=dialog('Подтвердить объединение',`<p>${esc(r.display_name)} → <strong>${esc(x.display_name)}</strong></p><p>Одобрения заявок останутся отдельными. Если одна карточка заблокирована, блокировка сохранится для объединённой карточки. Сессию можно отделить позже.</p><p class="dialog-error" role="status"></p><button class="btn primary" data-merge>Это один человек, объединить</button>`);confirm.querySelector('[data-merge]').onclick=async e=>{e.currentTarget.disabled=true;try{await DB.rpc('admin_link_visitors',{p_source:r.id,p_target:x.id});confirm.close();d.close();parent.close();await load();toast('Карточки объединены, история сохранена')}catch(e){confirm.querySelector('.dialog-error').textContent=msg(e);confirm.querySelector('[data-merge]').disabled=false}}})}catch(e){if(d.open)d.querySelector('.dialog-error').textContent=msg(e)}};
  d.querySelector('#link-search').oninput=()=>{clearTimeout(timer);timer=setTimeout(search,250)};search();
 }
 function exportPage(){const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const rows=[['Карточка','Логины','Имена посетителя','Браузеры','Визиты','Последний визит'],...pageRows.map(r=>[r.display_name,r.accounts?.map(a=>a.login).join(', '),(r.submitted_names||[]).join(', '),r.device_count,r.visit_count,r.last_seen])];const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='visitors-page.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function resetVisitors(){
  const phrase='ОЧИСТИТЬ СТАТИСТИКУ';
  const d=dialog('Очистить статистику посещений?','<p role="status">Проверяем количество записей…</p>');
  try{
   const info=await DB.rpc('admin_reset_visitors');if(!d.open)return;
   if(!info||!['events','presence','profiles'].every(key=>typeof info[key]==='number'&&Number.isSafeInteger(info[key])&&info[key]>=0))throw new Error('Безопасное очищение статистики пока недоступно. Данные не изменены.');
   d.querySelector('.visitor-dialog-body').innerHTML=`<p><strong>Очистится статистика по всему сайту, а не только по текущей странице или фильтру.</strong></p><p>Событий: ${info.events} · Записей активности: ${info.presence} · Профилей в учёте статистики: ${info.profiles}</p><p>Карточки и профили, заметки, заявки, IP-адреса, аккаунты и их сеансы, привязки браузеров, блокировки, объявления и уведомления сохранятся. Учебные материалы и документы не изменятся. Новые посещения продолжат учитываться.</p><label class="visitor-field">Введите ${phrase}<input id="reset-confirmation" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${phrase}"></label><p class="dialog-error" role="alert"></p><div class="visitor-detail-actions"><button class="btn" id="reset-cancel" type="button">Отмена</button><button class="btn danger" id="reset-execute" type="button" disabled>Очистить только статистику</button></div>`;
   const input=d.querySelector('#reset-confirmation'),button=d.querySelector('#reset-execute'),cancel=d.querySelector('#reset-cancel');
   let pending=false;
   input.oninput=()=>button.disabled=pending||input.value!==phrase;cancel.onclick=()=>{if(!pending)d.close()};
   d.addEventListener('cancel',e=>{if(pending)e.preventDefault()});cancel.focus();
   button.onclick=async()=>{
    if(pending||input.value!==phrase)return;
    pending=true;button.disabled=input.disabled=cancel.disabled=d.querySelector('[data-close]').disabled=true;
    const status=d.querySelector('.dialog-error');status.textContent='';
    try{
     await DB.rpc('admin_reset_visitors',{p_confirmation:phrase});d.close();offset=0;
     if($('#people-search'))await load();
     toast('Статистика посещений очищена. Доступы и блокировки сохранены.');
    }catch(e){if(d.open)status.textContent=msg(e)}
    finally{pending=false;input.disabled=cancel.disabled=d.querySelector('[data-close]').disabled=false;button.disabled=input.value!==phrase}
   };
  }catch(e){if(d.open)d.querySelector('.visitor-dialog-body').textContent=/admin_reset_visitors|schema cache/.test(e.message)?'Модуль очистки статистики пока недоступен. Данные не изменены.':msg(e)}
 }
 async function start(){
  $('#main').innerHTML=`<div class="page-head visitor-page-head"><h1>Посетители</h1><button type="button" class="btn primary" id="reader-accounts-open">Аккаунты сайта</button></div><div class="people-tabs visitor-access-tabs" role="tablist" aria-label="История посещений"><button type="button" role="tab" aria-selected="true" id="signed-tab" aria-controls="people-panel" data-people-tab="signed">Входы в аккаунты</button><button type="button" role="tab" aria-selected="false" tabindex="-1" id="people-tab" aria-controls="people-panel" data-people-tab="people">Посещения без входа</button></div><section id="people-panel" role="tabpanel" aria-labelledby="signed-tab"><div class="people-summary" id="people-summary" hidden></div><div class="people-toolbar"><label class="people-search">${icon('search')}<input id="people-search" type="search" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="Поиск посетителей" placeholder="Имя, логин, IP или заметка"></label><div class="custom-select-wrap" id="people-control"><select id="people-filter" aria-label="Карточки"><option value="active">Основной список</option><option value="all">Все карточки</option><option value="blocked">Заблокированные</option><option value="shared">Совпадение IP</option><option value="archived">Архив</option></select></div><div class="custom-select-wrap" id="sort-control"><select id="people-sort" aria-label="Сортировка"><option value="recent">Последний визит</option><option value="name">По имени</option><option value="visits">По визитам</option></select></div><button class="btn" id="people-refresh">Обновить</button></div><p id="people-error" class="dialog-error" role="alert"></p><div id="people-list"></div><div class="people-pagination"><button class="btn" id="people-prev">Назад</button><span id="people-page" role="status"></span><button class="btn" id="people-next">Далее</button></div><div class="people-foot"><span id="people-updated"></span><button class="btn ghost" id="people-export">CSV этой страницы</button></div></section><section class="visitor-reset-zone"><div><h2>Статистика посещений</h2><p>Очистить историю активности и счётчики, не меняя аккаунты, сеансы, карточки посетителей и их доступ.</p></div><button class="btn" id="reset-visitors">Очистить статистику</button></section>`;
  const moderation=document.createElement('details');
  moderation.className='visitor-explainer';
  moderation.innerHTML=`<summary>Модерация чатов</summary><form class="chat-admin-form">
    <label>Юзернейм в чатах<input name="handle" placeholder="@юзернейм" required maxlength="21" autocapitalize="none"></label>
    <label>Действие<select name="action"><option value="mute">Запретить писать</option><option value="ban">Заблокировать чаты</option><option value="clear">Снять ограничения</option></select></label>
    <label data-period>Срок<select name="minutes"><option value="15">15 минут</option><option value="60">1 час</option><option value="1440">1 день</option><option value="10080">7 дней</option></select></label>
    <p>Действует в общем чате, группах и личных переписках этого профиля.</p>
    <button class="btn" type="submit">Применить</button><span role="status"></span></form>`;
  $('#people-panel').after(moderation);
  const form=moderation.querySelector('form');
  form.elements.action.onchange=()=>{form.querySelector('[data-period]').hidden=form.elements.action.value!=='mute';};
  form.onsubmit=async e=>{
    e.preventDefault();
    const target=form.elements.handle.value.trim().replace(/^@/,'').toLowerCase(),action=form.elements.action.value;
    const status=form.querySelector('[role=status]'), button=form.querySelector('button');
    if(!window.confirm(form.elements.action.selectedOptions[0].text+' · @'+target+'?'))return;
    button.disabled=true;
    try { await DB.rpc('admin_chat_restrict',{p_target:target,p_action:action,p_minutes:Number(form.elements.minutes.value)});
      status.textContent='Готово · @'+target;
    } catch(error){status.textContent=error.message==='unknown_peer'?'Юзернейм не найден.':App.errorText(error);}
    finally{button.disabled=false;}
  };
  SearchUI.init(['people-filter','people-sort']);let timer;
  const switchTab=async next=>{
   tab=next;offset=0;run++;clearTimeout(timer);
   $('#people-panel').setAttribute('aria-labelledby',tab+'-tab');
   $('#people-search').placeholder=tab==='signed'?'Имя, логин, IP или заметка':'Имя, IP или заметка';
   $('#people-list').innerHTML='';
   document.querySelectorAll('[data-people-tab]').forEach(b=>{
    const selected=b.dataset.peopleTab===tab;
    b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
   });
   await load();
  };
  document.querySelectorAll('[data-people-tab]').forEach(b=>{
   b.onclick=()=>switchTab(b.dataset.peopleTab);
   b.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='Home'?'signed':e.key==='End'?'people':tab==='signed'?'people':'signed';
    switchTab(next);$('#'+next+'-tab').focus();
   };
  });
  $('#people-search').oninput=()=>{clearTimeout(timer);offset=0;timer=setTimeout(load,250)};for(const id of ['people-filter','people-sort'])$('#'+id).onchange=()=>{offset=0;load()};
  $('#people-prev').onclick=()=>{offset=Math.max(0,offset-limit);load()};$('#people-next').onclick=()=>{offset+=limit;load()};$('#people-refresh').onclick=load;$('#people-export').onclick=exportPage;$('#reset-visitors').onclick=resetVisitors;
  $('#people-list').onclick=e=>{const b=e.target.closest('button');if(!b||$('#people-list').getAttribute('aria-busy')==='true')return;if(b.dataset.detail)detail(b.dataset.detail)};
  $('#reader-accounts-open').onclick=()=>ReaderAccounts.show();
  mountOpenAccess();await switchTab('signed');
 }
function mountOpenAccess(){
 const panel=document.createElement('details');
 panel.className='visitor-explainer open-access-panel';
 panel.innerHTML=`<summary class="oa-heading"><span><strong>Свободный вход и блокировки</strong><small>Настройки доступа и гостевые профили</small></span><span class="oa-chevron" aria-hidden="true"></span></summary>
 <div class="oa-body">
  <div class="oa-mode"><div class="oa-mode-copy"><span class="oa-label">Режим входа</span><b aria-live="polite">Проверяем настройки…</b><p>При свободном входе новым посетителям нужен только уникальный никнейм. Существующие аккаунты сохраняются. Общая пауза сайта имеет приоритет.</p></div><button type="button" class="btn primary" data-switch hidden></button></div>
  <div class="oa-guest-area">
   <div class="oa-section-head"><h3>Гостевые профили</h3><p>Блокировки действуют только при свободном входе. IP может быть общим для нескольких человек. Браузер определяется по данным сайта, которые можно удалить.</p></div>
   <div class="oa-tools"><input type="search" placeholder="Найти никнейм" aria-label="Поиск гостей"><button class="btn" type="button" data-refresh>Обновить</button></div>
   <p class="oa-status" role="status"></p><div class="oa-rows" data-rows></div>
   <div class="oa-pagination"><span data-page-number>Страница 1</span><div><button class="btn" type="button" data-prev disabled>Назад</button><button class="btn" type="button" data-next disabled>Далее</button></div></div>
  </div>
 </div>`;
 $('#people-panel').before(panel);
 const find=s=>panel.querySelector(s),list=find('[data-rows]'),search=find('input'),msg=find('[role=status]'),toggle=find('[data-switch]'),prev=find('[data-prev]'),next=find('[data-next]');
 let offset=0,enabled=false,seq=0,timer,busy=false;
 const labels={profile:'Профиль',browser:'Браузер',ip:'IP-адрес',all:'Профиль, браузер и IP'};
 async function refresh(){
  const id=++seq;msg.textContent='Загрузка…';
  try{
   const r=await DB.rpc('open_admin',{p_action:'list',p_search:search.value.trim(),p_offset:offset});
   if(id!==seq)return;
   enabled=r.enabled;toggle.hidden=false;
   find('b').textContent=enabled?'Вход по никнейму':'Вход по логину и паролю';
   find('.oa-mode').dataset.enabled=String(enabled);
   toggle.textContent=enabled?'Вернуть вход по паролю':'Разрешить свободный вход';
   prev.disabled=offset===0;next.disabled=r.people.length<=30;
   find('[data-page-number]').textContent='Страница '+(Math.floor(offset/30)+1);
   list.replaceChildren();msg.textContent=r.people.length?'':'Гостей не найдено.';
   for(const g of r.people.slice(0,30)){
    const row=document.createElement('div');row.className='oa-person';
    row.innerHTML='<div class="oa-person-head"><strong>'+esc(g.nickname)+'</strong><div class="oa-person-meta"><code>'+esc(g.ip||'IP неизвестен')+'</code><span>'+esc(date(g.seen))+'</span></div></div>';
    if(g.scope){
     const reason=document.createElement('p');reason.className='oa-ban-reason';reason.textContent=labels[g.scope]+(g.banned_ip?' · '+g.banned_ip:'')+' — '+g.reason;row.append(reason);
     const clear=document.createElement('button');clear.className='btn oa-unban';clear.type='button';clear.textContent='Снять блокировку';clear.onclick=()=>change({p_action:'unban',p_id:g.aid});row.append(clear);
    }else if(enabled){
     const f=document.createElement('form');f.className='oa-actions';
     f.innerHTML='<select name="scope" aria-label="Тип блокировки">'+Object.entries(labels).filter(([k])=>g.ip||!["ip","all"].includes(k)).map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select><input required maxlength="240" name="reason" placeholder="Причина для посетителя" aria-label="Причина блокировки"><button class="btn danger" type="submit">Заблокировать</button>';
     f.onsubmit=e=>{e.preventDefault();const scope=f.elements.scope.value,reason=f.elements.reason.value.trim();if(!reason){f.elements.reason.focus();return}
      if(confirm('Заблокировать '+g.nickname+'? '+(['ip','all'].includes(scope)?'Будут заблокированы все посетители с IP '+g.ip+'. ': '')+'Причину увидят заблокированные посетители.'))change({p_action:'ban',p_id:g.aid,p_scope:scope,p_reason:reason,p_search:g.ip||''})};
     row.append(f);
    }
    list.append(row);
   }
  }catch{if(id===seq)msg.textContent='Не удалось получить данные. Обновите список.'}
 }
 async function change(args){
  if(busy)return;busy=true;panel.inert=true;msg.textContent='Сохранение…';
  try{await DB.rpc('open_admin',args);await refresh();toast('Изменения сохранены')}
  catch{msg.textContent='Не удалось сохранить. Обновите список и проверьте данные.';toast(msg.textContent)}
  finally{busy=false;panel.inert=false}
 }
 toggle.onclick=()=>{if(confirm(enabled?'Завершить гостевые сеансы и вернуть обязательный пароль?':'Открыть сайт всем посетителям по никнейму? Гостям будут доступны опубликованные материалы и чаты.'))change({p_action:enabled?'disable':'enable'})};
 search.oninput=()=>{clearTimeout(timer);offset=0;timer=setTimeout(refresh,250)};
 prev.onclick=()=>{offset=Math.max(0,offset-30);refresh()};next.onclick=()=>{offset+=30;refresh()};
 find('[data-refresh]').onclick=refresh;panel.ontoggle=()=>{if(panel.open)refresh()};
}
 return {start};
})();

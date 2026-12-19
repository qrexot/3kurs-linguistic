'use strict';
(()=>{
 const {esc,toast}=App;let dialog,loading=false;
 const passwordValid=value=>value.length>0&&new TextEncoder().encode(value).length<=72;
 function checkPassword(value){if(!passwordValid(value))throw new Error('Введите пароль длиной от 1 символа до 72 байт.');}
 const when=v=>v?new Date(v).toLocaleString('ru-RU'):'—';
 function limitValue(form){if(form.elements.unlimited.checked)return null;const n=Number(form.elements.limit.value);if(!Number.isInteger(n)||n<1||n>2147483647)throw new Error('Введите целое число браузеров от 1 или выберите «Без ограничений».');return n}
 function limitFields(limit=1){return `<div class="reader-limit"><label>Максимум браузеров<input name="limit" type="number" min="1" max="2147483647" step="1" value="${Number(limit||1)}" ${limit===null?'disabled':''}></label><label class="reader-checkbox"><input name="unlimited" type="checkbox" ${limit===null?'checked':''}>Без ограничений</label></div>`}
 function wireLimits(host){host.querySelectorAll('[name=unlimited]').forEach(b=>b.onchange=()=>{b.form.elements.limit.disabled=b.checked})}
 function render(rows,handles){
  dialog.querySelector('#reader-account-list').innerHTML=rows.length?rows.map(a=>`<article class="reader-account"><div class="reader-account-heading"><strong>${esc(a.label||a.login)}</strong><span class="reader-account-login">${esc(a.login)}</span>${handles[a.id] ? `<span class="reader-account-login">@${esc(handles[a.id])}</span>` : ''}<span class="reader-account-state">${a.active?'Доступ открыт':'Доступ закрыт'}</span></div><p class="small muted">Закреплено браузеров: <strong>${Number(a.browser_count)}</strong> / ${a.max_browsers===null?'без ограничений':Number(a.max_browsers)}${a.browsers.length?'':' · Входов пока не было'}</p><form class="reader-limit-form" data-limit-account="${esc(a.id)}">${limitFields(a.max_browsers)}<button class="btn" type="submit">Сохранить лимит</button><p class="reader-inline-message" role="status"></p></form><details class="reader-devices"><summary>Браузеры и история IP</summary>${a.browsers.length?a.browsers.map((b,i)=>`<section class="reader-device"><div class="spread"><strong>Браузер ${i+1}</strong><span class="small muted">${b.active?'Закреплён':'Отключён'}</span></div><p class="small muted reader-browser">${esc(b.last_browser||'Браузер не определён')}</p><p class="small muted">Первый вход: ${esc(when(b.created_at))}<br>Последняя активность: ${esc(when(b.last_seen))}</p><details><summary>IP-адреса: ${Number(b.ip_count)}</summary><ul class="reader-ip-list">${b.ips.map(ip=>`<li><code>${esc(ip.ip)}</code><span>${esc(when(ip.first_seen))} → ${esc(when(ip.last_seen))}</span></li>`).join('')||'<li>История пока пуста.</li>'}</ul>${b.ip_count>100?'<p class="small muted">Показаны последние 100 адресов. Полная история сохранена.</p>':''}</details>${b.active?`<button class="btn" type="button" data-revoke-binding="${esc(b.id)}">Отключить этот браузер</button>`:''}</section>`).join(''):'<p class="small muted">Входов пока не было.</p>'}</details><div class="reader-account-actions"><button class="btn" type="button" data-reader-action="copy" data-copy-disabled="${Boolean(a.copy_disabled)}" data-id="${esc(a.id)}">${a.copy_disabled?'Разрешить копирование':'Запретить копирование'}</button><button class="btn" type="button" data-reader-action="${a.active?'disable':'enable'}" data-id="${esc(a.id)}">${a.active?'Закрыть доступ':'Открыть доступ'}</button><button class="btn" type="button" data-reader-action="reset_browser" data-id="${esc(a.id)}" ${a.browsers.length?'':'disabled'}>Сбросить все браузеры</button><button class="btn" type="button" data-reader-action="sign_out" data-id="${esc(a.id)}" ${a.browser_count?'':'disabled'}>Завершить все сеансы</button><button class="btn" type="button" data-reader-action="password" data-id="${esc(a.id)}">Изменить пароль</button><button class="btn danger" type="button" data-reader-action="delete" data-id="${esc(a.id)}" data-login="${esc(a.login)}">Удалить аккаунт</button></div></article>`).join(''):'<div class="reader-account-empty">Аккаунты сайта ещё не выданы.<br>Создайте аккаунт, чтобы разрешить чтение при отключённом общем доступе.</div>';
  wireLimits(dialog.querySelector('#reader-account-list'));
  dialog.querySelectorAll('[data-limit-account]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),message=f.querySelector('[role=status]');b.disabled=true;try{await DB.rpc('admin_set_reader_limit',{p_id:f.dataset.limitAccount,p_limit:limitValue(f)});await refresh();toast('Лимит сохранён')}catch(x){message.textContent=App.errorText(x);b.disabled=false}});
 }
 async function refresh(){if(loading||!dialog?.isConnected)return;loading=true;const target=dialog;try{const [rows,handles]=await Promise.all([DB.rpc('admin_reader_accounts'),DB.rpc('admin_account_handles')]);if(dialog===target&&target.isConnected){target.querySelector('#reader-accounts-error').textContent='';render(rows,handles)}}catch(e){if(dialog===target&&target.isConnected)target.querySelector('#reader-accounts-error').textContent=App.errorText(e)}finally{loading=false}}
 async function deleteAccount(button){
  const {id,login}=button.dataset;
  const d=document.createElement('dialog');d.className='desk-dialog reader-confirm';
  d.setAttribute('aria-labelledby','reader-delete-title');
  d.innerHTML='<header><h2 id="reader-delete-title">Удалить аккаунт навсегда?</h2><button class="icon-btn" type="button" aria-label="Закрыть">✕</button></header><div class="desk-dialog-body"><p role="status">Проверяем, какие данные будут удалены…</p><button class="btn" type="button" data-cancel-delete>Отмена</button></div>';
  let pending=false;
  const close=()=>{if(!pending)d.close()};
  d.querySelector('header button').onclick=close;
  d.querySelector('[data-cancel-delete]').onclick=close;
  d.addEventListener('cancel',e=>{if(pending)e.preventDefault()});
  d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();
  const body=d.querySelector('.desk-dialog-body');
  try{
   const summary=await DB.rpc('admin_reader_deletion_summary',{p_id:id});
   if(!d.open)return;
   const {documents,versions,has_vault:hasVault,has_pending_vault:pendingVault=false}=summary||{};
   if(!Number.isSafeInteger(documents)||documents<0||!Number.isSafeInteger(versions)||versions<0||typeof hasVault!=='boolean'||typeof pendingVault!=='boolean')throw new Error('Не удалось проверить состав данных. Удаление недоступно.');
   const hasData=documents>0||versions>0||hasVault||pendingVault;
   body.innerHTML=`<p>Аккаунт: <strong>${esc(login)}</strong>.</p><p>Вместе с аккаунтом удалятся данные входа, привязки браузеров, история IP, профиль чата, его сообщения и личные переписки.</p><p>Документы Word (включая корзину): <strong>${documents}</strong><br>Версии документов: <strong>${versions}</strong><br>Хранилище «Пароли и ключи»: <strong>${hasVault?'будет удалено':'нет'}</strong>${pendingVault?'<br>Незавершённый перенос паролей: <strong>будет удалён</strong>':''}</p>${hasData?'<p>Перед удалением попросите владельца экспортировать документы и хранилище, если данные нужно сохранить.</p>':''}<p>Чтобы только запретить вход и сохранить данные, отмените удаление и выберите «Закрыть доступ» в списке аккаунтов.</p><form><label>Введите логин для подтверждения<input name="confirm_login" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>${hasData?'<label class="reader-checkbox"><input type="checkbox" name="confirm_data" required>Понимаю, что документы, их история и данные хранилища не восстановятся.</label>':''}<p class="reader-dialog-error" role="alert"></p><div class="visitor-detail-actions"><button class="btn" type="button" data-cancel-delete>Отмена</button><button class="btn danger" type="submit" disabled>Удалить навсегда</button></div></form>`;
   const form=body.querySelector('form'),input=form.elements.confirm_login,check=form.elements.confirm_data;
   const remove=form.querySelector('[type=submit]'),cancel=form.querySelector('[data-cancel-delete]'),cross=d.querySelector('header button');
   const ready=()=>input.value===login&&(!hasData||check.checked);
   const sync=()=>{remove.disabled=pending||!ready()};
   cancel.onclick=close;form.oninput=sync;form.onchange=sync;cancel.focus();
   form.onsubmit=async e=>{
    e.preventDefault();if(pending||!ready())return;
    const entered=input.value;
    pending=true;sync();input.disabled=true;if(check)check.disabled=true;cancel.disabled=cross.disabled=true;
    const status=form.querySelector('[role=alert]');status.textContent='';
    try{
     await DB.rpc('admin_delete_reader_account_confirmed',{p_id:id,p_login:entered,p_confirm_data:hasData});
     d.close();button.closest('.reader-account')?.remove();
     await refresh();toast('Аккаунт удалён');
    }catch(error){
     status.textContent=App.errorText(error);
     input.disabled=false;if(check){check.disabled=false;check.checked=false}cancel.disabled=cross.disabled=false;
    }finally{pending=false;sync()}
   };
  }catch(error){
   if(d.open)body.querySelector('[role=status]').textContent=App.errorText(error);
  }
 }
 function confirmAction(action,id){
  const d=document.createElement('dialog');d.className='desk-dialog reader-confirm';const password=action==='password',signOut=action==='sign_out';
  d.innerHTML=`<header><h2>${password?'Новый пароль':signOut?'Завершить все сеансы?':'Сбросить все браузеры?'}</h2><button class="icon-btn" type="button" aria-label="Закрыть">✕</button></header><form class="desk-dialog-body"><p>${signOut?'Пользователю потребуется снова ввести логин и пароль. Привязанные браузеры сохранятся.':'Все браузеры этого аккаунта потеряют доступ. Следующие входы с верным паролем займут свободные места заново.'}</p>${password?'<label>Новый пароль<input name="password" type="password" required maxlength="72" autocomplete="new-password"></label>':''}<p class="reader-dialog-error" role="alert"></p><button class="btn primary" type="submit">${password?'Сохранить пароль':signOut?'Завершить сеансы':'Сбросить привязки'}</button></form>`;
  document.body.append(d);d.querySelector('header button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;try{if(password)checkPassword(e.target.elements.password.value);await DB.rpc('admin_update_reader_account',{p_id:id,p_action:action,p_password:password?e.target.elements.password.value:null});d.close();await refresh();toast(signOut?'Сеансы завершены':'Сохранено')}catch(x){d.querySelector('.reader-dialog-error').textContent=App.errorText(x);b.disabled=false}};
 }
 async function show(){
  if(dialog?.open)return;
  dialog=document.createElement('dialog');dialog.className='desk-dialog reader-accounts-dialog';dialog.innerHTML=`<header><div><h2>Аккаунты сайта</h2><p class="muted small">Вход, профиль чата, устройства и история IP</p></div><button class="icon-btn" type="button" aria-label="Закрыть">✕</button></header><div class="desk-dialog-body"><form id="reader-account-create"><h3>Создать аккаунт</h3><label>Для кого<input name="label" maxlength="100" placeholder="Имя человека" autocomplete="off"></label><div class="reader-account-fields"><label>Логин<input name="login" required maxlength="16" pattern="[A-Za-z0-9_.-]{1,16}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Короткий логин"></label><label>Пароль<input name="password" type="password" required maxlength="72" autocomplete="new-password" placeholder="От 1 символа"></label></div>${limitFields()}<button class="btn primary" type="submit">Выдать доступ</button><p id="reader-create-message" role="status"></p></form><div class="spread"><h3>Выданные доступы</h3><button class="btn" id="reader-account-refresh" type="button">Обновить</button></div><p id="reader-accounts-error" class="reader-dialog-error" role="alert"></p><div id="reader-account-list">Загружаем…</div></div>`;
  document.body.append(dialog);dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();dialog=null};dialog.showModal();
  wireLimits(dialog);
  dialog.querySelector('#reader-account-refresh').onclick=refresh;
  dialog.querySelector('#reader-account-create').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('[type=submit]'),message=f.querySelector('#reader-create-message');b.disabled=true;try{checkPassword(f.elements.password.value);await DB.rpc('admin_create_reader_account_v3',{p_login:f.elements.login.value.trim(),p_password:f.elements.password.value,p_label:f.elements.label.value.trim(),p_limit:limitValue(f),p_pause_bypass:false});f.reset();f.elements.limit.disabled=false;message.textContent='Аккаунт создан.';await refresh()}catch(x){message.textContent=App.errorText(x)}finally{b.disabled=false}};
  dialog.querySelector('#reader-account-list').onclick=async e=>{const b=e.target.closest('[data-reader-action],[data-revoke-binding]');if(!b)return;const action=b.dataset.readerAction,id=b.dataset.id;if(action==='delete'){await deleteAccount(b);return}if(['reset_browser','password','sign_out'].includes(action)){confirmAction(action,id);return}b.disabled=true;try{if(b.dataset.revokeBinding)await DB.rpc('admin_revoke_reader_binding',{p_binding:b.dataset.revokeBinding});else if(action==='copy')await DB.rpc('admin_set_reader_copy_disabled',{p_id:id,p_disabled:b.dataset.copyDisabled!=='true'});else await DB.rpc('admin_update_reader_account',{p_id:id,p_action:action,p_password:null});await refresh();toast('Сохранено')}catch(x){if(dialog)dialog.querySelector('#reader-accounts-error').textContent=App.errorText(x);b.disabled=false}};
  await refresh();
 }
 window.ReaderAccounts={show};
})();


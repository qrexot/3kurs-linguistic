'use strict';
window.VisitorAccess=(()=>{
 const {esc,icon}=App;
 const messages={account_blocked:'Ваша учётная запись заблокирована. Обратитесь к администратору.',password_changed:'Администратор сменил пароль. Введите новый пароль.',signed_out:'Сеанс завершён. Войдите снова.',expired:'Срок входа истёк. Введите логин и пароль снова.',paused:'Администратор закрыл доступ к сайту.',credentials:'Неверный логин или пароль.',bound:'Этот аккаунт уже закреплён за другим браузером. Обратитесь к владельцу.',browser_in_use:'В этом браузере уже закреплён другой аккаунт. Обратитесь к владельцу.',capacity:'Достигнут лимит браузеров для этого аккаунта. Обратитесь к владельцу.',rate_limit:'Слишком много попыток. Попробуйте через 15 минут.',denied:'Доступ ограничен владельцем.',storage:'Разрешите сохранение данных сайта и откройте страницу снова.',session:'Сессия завершена. Обновите страницу.'};
 function error(e){return /reader_access_status|reader_login|schema cache/.test(e.message)?'Вход временно недоступен. Попробуйте позже.':App.errorText(e)}
 async function status(){return DB.rpc('reader_access_status')}
 async function guestGate(current,main){
 const key=localStorage.getItem('lecture-reader-device-v1');
 if(/^[a-f0-9]{64}$/.test(key||''))document.cookie='__Host-agu-visitor='+key+'; Path=/; Max-Age=31536000; Secure; SameSite=Lax';
 document.documentElement.classList.remove('access-boot');
 if(current.code==='guest_ban'){
  document.title='Доступ заблокирован';
  main.innerHTML='<section class="access-card reader-login"><h1>Доступ заблокирован</h1><p>Причина блокировки</p><p role="alert" style="overflow-wrap:anywhere;white-space:pre-wrap"></p><button class="btn reader-submit" type="button">Проверить доступ</button></section>';
  main.querySelector('[role=alert]').textContent=current.reason;
  main.querySelector('button').onclick=()=>location.reload();
  return new Promise(()=>{});
 }
 const saved=current.nickname||'';
 main.innerHTML=`<section class="access-card reader-login guest-entry" aria-labelledby="guest-heading"><div class="reader-login-brand">Свободный вход</div><h1 id="guest-heading">${saved?'С возвращением':'Выберите никнейм'}</h1><p class="access-lead">${saved?'Ваш никнейм закреплён за этим браузером.':'От 1 до 12 латинских букв. Заглавные и строчные буквы считаются одинаковыми.'}</p><form id="reader-login-form"><label for="reader-login">Никнейм<input id="reader-login" required maxlength="12" pattern="[A-Za-z]{1,12}" name="nickname" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Например, Alex" value="${esc(saved)}" ${saved?'readonly':''}></label><p id="reader-login-error" role="alert"></p><button class="btn primary reader-submit" type="submit">Продолжить</button></form><button class="btn ghost" type="button" id="existing-account">Войти по паролю</button><p class="guest-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><span>Вход сохранится в этом браузере. Для модерации мы сохраняем IP-адрес и идентификатор браузера.</span></p></section>`;
 const form=main.querySelector('form'),input=form.elements.nickname,msg=form.querySelector('[role=alert]'),button=form.querySelector('button'),other=main.querySelector('#existing-account');
 input.oninput=()=>{msg.textContent=input.value&&!/^[A-Za-z]{1,12}$/.test(input.value)?'Только английские буквы A–Z.':''};
 return new Promise(resolve=>{
  other.onclick=()=>{sessionStorage.setItem('agu-password-once','1');location.reload()};
  form.onsubmit=async e=>{
   e.preventDefault();if(button.disabled)return;
   button.disabled=other.disabled=true;msg.textContent='Проверяем…';
   try{
    DB.startReaderLogin();
    const result=await DB.rpc('open_join',{p_name:input.value});
    if(!result?.ok){
     if(result?.code==='denied'){const latest=await status();if(!latest.open){location.reload();return}}
     msg.textContent=({taken:'Этот никнейм уже занят. Попробуйте другой.',invalid:'Введите от 1 до 12 английских букв.',bound:'Этот браузер уже связан с другим профилем.'})[result?.code]||messages[result?.code]||messages.denied;return;
    }
    const checked=await status();
    if(!checked.allowed){location.reload();return}
    if(!DB.rememberReader())throw Error(messages.storage);
    document.documentElement.classList.add('access-boot');resolve(checked);
   }catch(err){msg.textContent=error(err)}finally{button.disabled=other.disabled=false}
  };
 });
}
 async function ensure(){
  const current=await status();
  if(current?.allowed)return current;
  DB.forgetReader();
  DB.rpc('record_guest_visit').catch(()=>{});
  document.title='Материалы · Вход';document.body.classList.add('awaiting-access');
  const main=document.querySelector('#main');
  const passwordOnce=sessionStorage.getItem('agu-password-once');sessionStorage.removeItem('agu-password-once');
  if(current?.code==='guest_ban'||(current?.open&&!passwordOnce))return guestGate(current,main);
  main.innerHTML=`<section class="access-card reader-login" aria-labelledby="access-title"><div class="reader-login-brand"><div class="access-emblem">${icon('lock')}</div><span>Личный доступ</span></div><h1 id="access-title">Вход в материалы</h1><p class="access-lead">Введите свой логин и пароль.</p><form id="reader-login-form"><label for="reader-login">Логин<input id="reader-login" name="login" required maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Ваш логин"></label><label for="reader-password">Пароль<div class="reader-password-field"><input id="reader-password" name="password" type="password" required maxlength="72" autocomplete="current-password" placeholder="Ваш пароль"><button class="reader-reveal" type="button" aria-label="Показать пароль" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><label class="reader-remember" for="reader-remember"><span class="reader-remember-copy"><strong id="reader-remember-title">Запомнить меня</strong><small id="reader-remember-note">Автовход на 7 дней</small></span><input id="reader-remember" name="remember" type="checkbox" role="switch" aria-labelledby="reader-remember-title" aria-describedby="reader-remember-note"><span class="reader-remember-switch" aria-hidden="true"></span></label><p id="reader-login-error" role="alert" aria-live="polite"></p><button class="btn primary reader-submit" type="submit"><span>Войти</span>${icon('arrow')}</button></form></section>`;
  document.documentElement.classList.remove('access-boot');
  if(current?.open){const back=document.createElement('button');back.className='btn ghost';back.type='button';back.textContent='Войти по никнейму';back.onclick=()=>location.reload();main.querySelector('section').append(back)}
  const form=main.querySelector('form'),password=form.elements.password;
  const message=form.querySelector('#reader-login-error');
  message.textContent=messages[current?.code]||'';
  form.querySelector('.reader-reveal').onclick=e=>{const show=password.type==='password';password.type=show?'text':'password';e.currentTarget.setAttribute('aria-pressed',String(show));e.currentTarget.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль')};
  return new Promise(resolve=>{
   const button=form.querySelector('[type=submit]');
   form.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled)return;
    const remember=form.elements.remember.checked;
    button.disabled=true;
    form.setAttribute('aria-busy','true');
    message.textContent='Проверяем…';
    try{
     DB.startReaderLogin();
     const answer=await DB.rpc('reader_login',{
      p_login:form.elements.login.value.trim(),
      p_password:password.value,
      p_remember:remember
     });
     if(!answer?.ok){
      message.textContent=messages[answer?.code]||'Не удалось войти.';
      return;
     }
     const checked=await status();
     if(!checked?.allowed){
      message.textContent=messages[checked?.code]||messages.denied;
      return;
     }
     if(remember&&!DB.rememberReader()){
      await DB.rpc('reader_sign_out');
      message.textContent='Браузер не сохранил вход. Попробуйте войти без отметки «Запомнить меня».';
      return;
     }
     password.value='';
     document.documentElement.classList.add('access-boot');
     resolve(checked);
    }catch(e){message.textContent=error(e)}
    finally{
     button.disabled=false;
     form.removeAttribute('aria-busy');
    }
   };
  });
 }
 return {ensure,status,error};
})();

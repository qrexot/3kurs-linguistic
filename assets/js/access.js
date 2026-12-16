'use strict';
window.VisitorAccess=(()=>{
 const {esc,icon}=App;
 const messages={account_blocked:'Ваша учётная запись заблокирована. Обратитесь к администратору.',password_changed:'Администратор сменил пароль. Введите новый пароль.',signed_out:'Сеанс завершён. Войдите снова.',expired:'Срок входа истёк. Введите логин и пароль снова.',paused:'Администратор закрыл доступ к сайту.',credentials:'Неверный логин или пароль.',bound:'Этот аккаунт уже закреплён за другим браузером. Обратитесь к владельцу.',browser_in_use:'В этом браузере уже закреплён другой аккаунт. Обратитесь к владельцу.',capacity:'Достигнут лимит браузеров для этого аккаунта. Обратитесь к владельцу.',rate_limit:'Слишком много попыток. Попробуйте через 15 минут.',denied:'Доступ ограничен владельцем.',storage:'Разрешите сохранение данных сайта и откройте страницу снова.',session:'Сессия завершена. Обновите страницу.'};
 function error(e){return /reader_access_status|reader_login|schema cache/.test(e.message)?'Вход временно недоступен. Попробуйте позже.':App.errorText(e)}
 async function status(){return DB.rpc('reader_access_status')}
 async function ensure(){
  const current=await status();
  if(current?.allowed)return current;
  DB.forgetReader();
  DB.rpc('record_guest_visit').catch(()=>{});
  document.title='Материалы · Вход';document.body.classList.add('awaiting-access');
  const main=document.querySelector('#main');
  main.innerHTML=`<section class="access-card reader-login" aria-labelledby="access-title"><div class="reader-login-brand"><div class="access-emblem">${icon('lock')}</div><span>Личный доступ</span></div><h1 id="access-title">Вход в материалы</h1><p class="access-lead">Введите свой логин и пароль.</p><form id="reader-login-form"><label for="reader-login">Логин<input id="reader-login" name="login" required maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Ваш логин"></label><label for="reader-password">Пароль<div class="reader-password-field"><input id="reader-password" name="password" type="password" required maxlength="72" autocomplete="current-password" placeholder="Ваш пароль"><button class="reader-reveal" type="button" aria-label="Показать пароль" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><label class="reader-remember" for="reader-remember"><span class="reader-remember-copy"><strong id="reader-remember-title">Запомнить меня</strong><small id="reader-remember-note">Автовход на 7 дней</small></span><input id="reader-remember" name="remember" type="checkbox" role="switch" aria-labelledby="reader-remember-title" aria-describedby="reader-remember-note"><span class="reader-remember-switch" aria-hidden="true"></span></label><p id="reader-login-error" role="alert" aria-live="polite"></p><button class="btn primary reader-submit" type="submit"><span>Войти</span>${icon('arrow')}</button></form></section>`;
  document.documentElement.classList.remove('access-boot');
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

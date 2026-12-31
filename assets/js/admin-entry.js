'use strict';
(()=>{
 const callback=new URLSearchParams(location.hash.slice(1));
 let recoveryToken=callback.get('type')==='recovery'?callback.get('access_token'):null;
 const recoveryError=callback.get('error_code')==='otp_expired';
 if(recoveryToken||recoveryError) history.replaceState(history.state,'',location.pathname+location.search);
 const sessionKey='lecture-admin-session';

 const button=document.createElement('button');
 button.type='button';
 button.className='owner-entry';
 button.innerHTML='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Вход</span>';
 button.setAttribute('aria-label','Вход администратора');
 button.setAttribute('aria-haspopup','dialog');
 button.setAttribute('aria-controls','owner-login');

 const modal=document.createElement('dialog');
 modal.id='owner-login';
 modal.className='owner-login';
 modal.setAttribute('aria-labelledby','owner-title');
 modal.innerHTML=`
  <div class="owner-modal-card">
    <div class="owner-card-header">
      <div class="owner-brand">
        <div class="owner-eyebrow"><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg></span>AGU Notes · Управление</div>
        <h2 id="owner-title">Вход в панель</h2>
      </div>

      <button type="button" class="owner-close" aria-label="Закрыть окно входа">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <form id="owner-form" class="owner-panel-form">
      <label for="owner-email" class="owner-field">
        <span>Почта</span>
        <input id="owner-email" name="email" placeholder="name@example.com" type="email" autocomplete="username" required maxlength="254" autocapitalize="none" spellcheck="false">
      </label>
      <div class="owner-field">
        <label for="owner-password">Пароль</label>
        <div class="owner-password-wrap">
          <input id="owner-password" placeholder="Введите пароль" name="password" type="password" autocomplete="current-password" required maxlength="256">
          <button type="button" class="owner-reveal" aria-label="Показать пароль" aria-pressed="false">Показать</button>
        </div>
      </div>
      <p class="owner-message" role="status" aria-live="polite"></p>
      <button type="submit" class="owner-submit">
        <span class="owner-submit-label">Войти в панель</span>
        <span class="owner-submit-spinner" aria-hidden="true"></span>
        <svg class="icon owner-submit-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
        <svg class="icon owner-submit-arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>
      </button>
      <button class="owner-recover-link" type="button">Восстановить пароль</button>
    </form>
    <form class="owner-panel-form owner-recovery-form" hidden>
      <p class="owner-form-note">Укажи свою почту. На неё придёт ссылка для смены пароля.</p>
      <label class="owner-field"><span>Почта владельца</span><input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      <button class="owner-submit" type="submit">Отправить ссылку</button>
      <p class="owner-message" role="status"></p>
      <button class="owner-recovery-back" type="button">Вернуться ко входу</button>
    </form>
    <form class="owner-panel-form owner-recovery-form owner-new-password" hidden>
      <p class="owner-form-note">Придумай пароль длиной не менее 8 символов.</p>
      <label class="owner-field"><span>Новый пароль</span><input name="newPassword" type="password" autocomplete="new-password" required minlength="8" maxlength="72"></label>
      <label class="owner-field"><span>Повтори пароль</span><input name="repeatPassword" type="password" autocomplete="new-password" required minlength="8" maxlength="72"></label>
      <button class="owner-submit" type="submit">Сохранить пароль</button>
      <p class="owner-message" role="status"></p>
    </form>
  </div>
 `;

 document.body.append(modal);
 let controller=null,busy=false,closing=false,closeTimer;
 const recoverForm=modal.querySelector('.owner-recovery-form'),newForm=modal.querySelector('.owner-new-password'),title=modal.querySelector('#owner-title');
 let recoveryRequest;
 const form=modal.querySelector('form'),password=form.elements.password,message=modal.querySelector('.owner-message'),submit=modal.querySelector('[type=submit]'),reveal=modal.querySelector('.owner-reveal');

 function mount(){
  const topbar=document.querySelector('#app:not([hidden]) .top-right');
  if(topbar){
   if(button.parentElement!==topbar)topbar.prepend(button);
   button.classList.remove('owner-floating');
   button.style.display='';
   return;
  }
  const side=document.querySelector('#app:not([hidden]) .side-bottom');
  if(side){
   if(button.parentElement!==side)side.prepend(button);
   button.classList.remove('owner-floating');
   button.style.display='';
   return;
  }
  const loading=document.querySelector('.loading');
  if(!loading){
   if(button.parentElement!==document.body)document.body.append(button);
   button.classList.add('owner-floating');
   button.style.display='';
  }else{
   button.style.display='none';
  }
 }

 mount();
 // The app shell owns the entry. Message and lecture updates live below it.
 const appRoot=document.getElementById('app');
 if(appRoot)new MutationObserver(mount).observe(appRoot,{childList:true,attributes:true,attributeFilter:['hidden']});

 function resetPassword(){
  password.value='';
  password.type='password';
  reveal.textContent='Показать';
  reveal.setAttribute('aria-pressed','false');
  reveal.setAttribute('aria-label','Показать пароль');
 }

 function stop(){
  controller?.abort();
  controller=null;
  busy=false;
  submit.disabled=false;
  submit.querySelector('.owner-submit-label').textContent='Войти в панель';
  delete submit.dataset.state;
  form.removeAttribute('aria-busy');
 }

 function mode(next){
  form.hidden=next!=='login';
  recoverForm.hidden=next!=='recover';
  newForm.hidden=next!=='new';
  title.textContent=next==='new'?'Новый пароль':next==='recover'?'Восстановление пароля':'Вход в панель';
 }
 function cancelRecovery(){
  recoveryRequest?.abort();
  recoveryRequest=null;
  for(const panel of [recoverForm,newForm]){
   panel.reset();panel.querySelector('[type=submit]').disabled=false;
   panel.querySelector('[role=status]').textContent='';
  }
 }
 function lockScroll(){
  document.documentElement.classList.add('modal-open');
  document.body.classList.add('modal-open');
 }
 function unlockScroll(){
  document.documentElement.classList.remove('modal-open');
  document.body.classList.remove('modal-open');
 }

 function close(){
  if(!modal.open||closing)return;
  closing=true;
  if(recoveryToken){void revoke(recoveryToken);recoveryToken=null;}
  cancelRecovery();
  stop();
  resetPassword();
  unlockScroll();
  modal.classList.add('is-closing');
  closeTimer=setTimeout(()=>{
   modal.close();
   modal.classList.remove('is-closing');
   closing=false;
   button.focus({preventScroll:true});
  },matchMedia('(prefers-reduced-motion: reduce)').matches?0:180);
 }

 button.onclick=()=>{
  clearTimeout(closeTimer);
  closing=false;
  modal.classList.remove('is-closing');
  message.textContent='';
  resetPassword();
  mode(recoveryToken?'new':'login');
  lockScroll();
  modal.showModal();
  (recoveryToken?newForm.elements.newPassword:form.elements.email).focus({preventScroll:true});
 };

 modal.querySelector('.owner-close').onclick=close;
 modal.addEventListener('cancel',e=>{e.preventDefault();close()});
 modal.addEventListener('close',()=>{unlockScroll();stop();resetPassword();cancelRecovery()});
 modal.addEventListener('click',e=>{
  if(e.target===modal){
   const r=modal.querySelector('.owner-modal-card').getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  }
 });

 reveal.onclick=()=>{
  const show=password.type==='password';
  password.type=show?'text':'password';
  reveal.textContent=show?'Скрыть':'Показать';
  reveal.setAttribute('aria-pressed',String(show));
  reveal.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');
  password.focus();
 };

 form.querySelector('.owner-recover-link').onclick=()=>{
  mode('recover');recoverForm.elements.email.value=form.elements.email.value;
  recoverForm.elements.email.focus();
 };
 recoverForm.querySelector('.owner-recovery-back').onclick=()=>{cancelRecovery();mode('login');form.elements.email.focus()};
 async function runRecovery(panel,action){
  if(recoveryRequest)return;
  const controller=new AbortController();
  recoveryRequest=controller;
  const submit=panel.querySelector('[type=submit]'),status=panel.querySelector('[role=status]');
  submit.disabled=true;status.textContent='';
  const timer=setTimeout(()=>controller.abort(),20000);
  try{await action(controller.signal,status)}
  catch(error){if(recoveryRequest===controller)status.textContent=controller.signal.aborted?'Запрос занял слишком много времени. Попробуйте снова.':error instanceof TypeError?'Не удалось подключиться. Попробуйте снова.':error.message;}
  finally{clearTimeout(timer);if(recoveryRequest===controller){recoveryRequest=null;submit.disabled=false;}}
 }
 recoverForm.onsubmit=event=>{
  event.preventDefault();
  runRecovery(recoverForm,async(signal,status)=>{
   const redirect=encodeURIComponent(new URL('./',location.href).href);
   await request('/auth/v1/recover?redirect_to='+redirect,{method:'POST',body:JSON.stringify({email:recoverForm.elements.email.value.trim()})},signal);
   status.textContent='Если для этой почты доступно восстановление, придёт письмо со ссылкой. Проверь и папку «Спам».';
  });
 };
 newForm.onsubmit=event=>{
  event.preventDefault();
  runRecovery(newForm,async(signal)=>{
   const value=newForm.elements.newPassword.value;
   if(value!==newForm.elements.repeatPassword.value)throw new Error('Пароли не совпадают.');
   if(new TextEncoder().encode(value).length>72)throw new Error('Пароль слишком длинный.');
   const token=recoveryToken;
   if(!token)throw new Error('Открой новую ссылку для восстановления пароля.');
   const headers={Authorization:'Bearer '+token};
   const user=await request('/auth/v1/user',{headers},signal);
   const profiles=await request('/rest/v1/profiles?select=id,is_admin,blocked&id=eq.'+encodeURIComponent(user.id),{headers},signal);
   if(!profiles?.some(p=>p.id===user.id&&p.is_admin===true&&p.blocked===false))throw new Error('У этого аккаунта нет доступа к панели управления.');
   await request('/auth/v1/user',{method:'PUT',headers,body:JSON.stringify({password:value})},signal);
   recoveryToken=null;void revoke(token);
   newForm.reset();mode('login');form.elements.email.value=user.email||'';
   message.textContent='Пароль обновлён. Войди с новым паролем.';
   password.focus();
  });
 };
 if(recoveryToken||recoveryError){
  button.onclick();
  if(recoveryError){mode('recover');recoverForm.querySelector('[role=status]').textContent='Ссылка истекла или уже использована. Запроси новую.';recoverForm.elements.email.focus();}
 }

 async function request(path,options,signal){
  const response=await fetch(CONFIG.url+path,{
   ...options,
   signal,
   headers:{apikey:CONFIG.key,'Content-Type':'application/json',...options.headers}
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok){
   const error=new Error(
    response.status===429?'Слишком много попыток. Подождите немного и попробуйте снова.':
    response.status>=500?'Сервис входа временно недоступен. Попробуйте позже.':
    path.startsWith('/auth/v1/recover')?'Не удалось отправить ссылку. Попробуйте позже.':
    path==='/auth/v1/user'?(response.status===401||response.status===403?'Ссылка недействительна. Закрой окно и запроси новую.':'Попробуй другой пароль.'): 
    'Не удалось войти. Проверьте почту и пароль.'
   );
   throw error;
  }
  return data;
 }

 async function revoke(token){
  if(!token)return;
  try{
   await fetch(CONFIG.url+'/auth/v1/logout?scope=local',{
    method:'POST',
    headers:{apikey:CONFIG.key,Authorization:'Bearer '+token},
    signal:AbortSignal.timeout(5000)
   });
  }catch{}
 }

 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(busy)return;
  busy=true;
  controller=new AbortController();
  const activeController=controller,signal=activeController.signal;
  const timeout=setTimeout(()=>activeController.abort(),20000);
  let session=null,stored=false;
  submit.disabled=true;
  submit.dataset.state='pending';
  submit.querySelector('.owner-submit-label').textContent='Проверяем…';
  form.setAttribute('aria-busy','true');
  message.textContent='';

  try{
   session=await request('/auth/v1/token?grant_type=password',{
    method:'POST',
    body:JSON.stringify({email:form.elements.email.value.trim(),password:password.value})
   },signal);

   if(!session?.access_token||!session?.user?.id)throw new Error('Сервис не подтвердил вход. Попробуйте ещё раз.');

   const profiles=await request('/rest/v1/profiles?select=id,is_admin,blocked&id=eq.'+encodeURIComponent(session.user.id),{
    headers:{Authorization:'Bearer '+session.access_token}
   },signal);

   if(!Array.isArray(profiles)||!profiles.some(p=>p.id===session.user.id&&p.is_admin===true&&p.blocked===false)){
    throw new Error('У этого аккаунта нет прав доступа к управлению.');
   }

   if(signal.aborted)return;
   const value=JSON.stringify({...session,expires_at:session.expires_at||Math.floor(Date.now()/1000)+(session.expires_in||3600)});

   try{
    localStorage.setItem(sessionKey,value);
    if(localStorage.getItem(sessionKey)!==value)throw new Error();
   }catch{
    throw new Error('Разрешите хранение данных в браузере и попробуйте снова.');
   }

   stored=true;
   resetPassword();
   submit.dataset.state='success';
   submit.querySelector('.owner-submit-label').textContent='Вход выполнен';
   const adminTarget=new URL('admin/overview.html',location.href);adminTarget.searchParams.set('build','20261228-studio6');location.assign(adminTarget.href);
  }catch(error){
   if(controller===activeController&&modal.open&&!closing){
    message.textContent=signal.aborted?'Проверка заняла слишком много времени. Попробуйте снова.':
     error instanceof TypeError?'Не удалось подключиться. Проверьте интернет.':
     error.message;
   }
   if(controller===activeController)resetPassword();
  }finally{
   clearTimeout(timeout);
   if(session&&!stored)void revoke(session.access_token);
   if(!stored&&controller===activeController)stop();
  }
 };
})();

'use strict';
window.VaultPage=(()=>{
 let view=null;
 function close(){
   if(!view)return;
   const old=view;view=null;
   old.abort.abort();old.lock?.();old.host.remove()
 }
 function lock(){view?.lock?.()}
 function open(main){
   close();
   document.title='Пароли и ключи — Материалы занятий';
   const host=document.createElement('section');
   host.className='vault-page';host.setAttribute('aria-label','Пароли и ключи');
   const scope=host.attachShadow({mode:'closed'});
   const abort=new AbortController(),current=view={host,abort};
   scope.innerHTML='<link rel="stylesheet" href="assets/css/vault.css?v=vault-organize-stage1"><div class="loading" role="status">Открываем хранилище…</div>';
   const css=scope.querySelector('link');
   const ready=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject});
   main.replaceChildren(host);
   Promise.all([ready,import('./vault.js?v=vault-organize-stage1')]).then(([,module])=>{
     if(view!==current||!host.isConnected)return;
     scope.querySelector('.loading').remove();
     current.lock=module.mount(scope,abort.signal)
   }).catch(()=>{
     if(view!==current)return;
     scope.replaceChildren();
     const retry=document.createElement('button');
     retry.className='btn';retry.textContent='Не удалось загрузить раздел. Повторить';
     retry.onclick=()=>open(main);scope.append(retry)
   })
 }
 window.addEventListener('storage',e=>{
  if(!e.key||/^lecture-(visitor-session|pause-visitor-session|remembered-reader-v1|reader-device-v1)$/.test(e.key))lock()
 });
 window.addEventListener('pagehide',lock);
 return {open,close,lock}
})();

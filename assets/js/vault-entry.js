'use strict';
(()=>{
 let dialog, mounted=false;
 const key='<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M14 13a6 6 0 1 0-3-3l-8 8v4h4v-3h3v-3z"/><circle cx="17" cy="7" r="1"/></svg>';
 const blocked=()=>document.body.classList.contains('awaiting-access')||document.documentElement.classList.contains('access-boot');
 const close=()=>{if(dialog){dialog.close();dialog.remove();dialog=null}};
 function open(){
   if(dialog||blocked())return;
   dialog=document.createElement('dialog');
   dialog.className='agu-vault-shell';
   dialog.setAttribute('aria-label','Менеджер паролей');
   dialog.innerHTML='<iframe title="Личное хранилище" src="vault.html?v=1"></iframe><button type="button" aria-label="Закрыть хранилище" title="Закрыть">×</button>';
   dialog.querySelector('button').onclick=close;
   dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
   document.body.append(dialog);dialog.showModal();
 }
 function mount(){
   if(blocked()){close();return}
   const side=document.querySelector('.side-nav'),top=document.querySelector('.top-right');
   if(mounted||!side||!top)return;
   mounted=true;
   const style=document.createElement('style');
   style.textContent=`
   .vault-launch{display:flex;align-items:center;justify-content:flex-start;gap:11px;background:transparent;border:0;border-radius:9px;min-height:40px;color:var(--muted);padding:0 12px;font:500 13.5px var(--font, sans-serif);cursor:pointer}
   .vault-launch:hover{background:#302927;color:var(--accent)}
   .top-right .vault-launch{display:none}
   @media(max-width:900px){.top-right .vault-launch{display:grid;place-items:center;padding:0;width:var(--top-action-size);height:var(--top-action-size);border:1px solid #403d3a;color:#e49b81}}
   html:has(.agu-vault-shell[open]){overflow:hidden}
   dialog.agu-vault-shell{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;background:#191919;border:none;margin:0;padding:0;overflow:hidden;color:#fff}
   .agu-vault-shell iframe{width:100%;height:100%;border:none;display:block}
   .agu-vault-shell>button{position:absolute;right:12px;top:calc(11px + env(safe-area-inset-top));width:40px;height:40px;background:transparent;border:none;color:#c9c3bf;font:24px/1 system-ui;border-radius:10px;cursor:pointer}
   .agu-vault-shell>button:hover{background:#383432;color:white}`;
   document.head.append(style);
   for(const host of [side,top]){
     const b=document.createElement('button');b.type='button';b.className='vault-launch';
     b.title='Менеджер паролей';b.setAttribute('aria-label',b.title);
     b.innerHTML=key+(host===side?'<span>Пароли и ключи</span>':'');
     b.onclick=open;host===side?host.append(b):host.prepend(b)
   }
 }
 new MutationObserver(mount).observe(document.body,{attributes:true,attributeFilter:['class']});
 new MutationObserver(mount).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 for(const e of ['session-lost','pagehide','storage','popstate'])window.addEventListener(e,event=>{
   if(e!=='storage'||!event.key||/lecture-(visitor-session|pause-visitor-session|remembered-reader-v1|reader-device-v1)/.test(event.key))close()
 });
 mount()
})();

'use strict';
/* Admin release navigation; never clear cookies/session/storage or discard editor input. */
(()=>{
 const embedded=document.querySelector('meta[name="agu-admin-build"]')?.content||'20261227-neutral3';
 const scope=new URL('.',location.href).pathname;
 const paths=new Set(['index.html','overview.html','structure.html','schedule.html','editor.html','trash.html','visitors.html','stats.html','about.html','help.html','chat-moderation.html']);
 let current=embedded,interacted=false;
 function url(value,version=current){
  const raw=String(value||'');if(!raw||raw.startsWith('#'))return raw;
  let target;try{target=new URL(raw,location.href)}catch{return raw}
  if(target.origin!==location.origin||!target.pathname.startsWith(scope))return raw;
  const file=target.pathname.slice(scope.length);if(file!==''&&!paths.has(file))return raw;
  if(target.searchParams.get('build')===version)return raw;target.searchParams.set('build',version);
  const rawPath=raw.split('#')[0].split('?')[0];return rawPath+target.search+target.hash;
 }
 function stamp(a){
  if(!a||a.nodeType!==1||a.tagName!=='A'||a.hasAttribute('download'))return;
  const old=a.getAttribute('href');if(!old)return;const next=url(old);if(next!==old)a.setAttribute('href',next);
 }
 function scan(root){if(root?.nodeType===1)stamp(root);root?.querySelectorAll?.('a[href]').forEach(stamp);}
 window.AdminRelease={url,get build(){return current}};
 scan(document);
 document.addEventListener('pointerdown',e=>{interacted=true;stamp(e.target.closest?.('a[href]'))},true);
 document.addEventListener('click',e=>{interacted=true;stamp(e.target.closest?.('a[href]'))},true);
 document.addEventListener('auxclick',e=>stamp(e.target.closest?.('a[href]')),true);
 document.addEventListener('keydown',()=>{interacted=true},true);
 document.addEventListener('input',()=>{interacted=true},true);
 new MutationObserver(records=>{for(const r of records){if(r.type==='attributes')stamp(r.target);else r.addedNodes.forEach(scan)}})
  .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
 async function check(){
  try{
   const res=await fetch(new URL('release.json?check='+Date.now(),location.href),{cache:'no-store',credentials:'same-origin'});
   if(!res.ok)return;const data=await res.json(),latest=data?.build;
   if(typeof latest!=='string'||!(/^[a-zA-Z0-9_-]{1,64}$/).test(latest)||latest===current)return;
   current=latest;scan(document);
   // Reload only before interaction, and never in the editor.
   if(!interacted&&document.body?.dataset.page!=='editor'){
    const next=new URL(location.href);
    if(next.searchParams.get('build')!==latest){next.searchParams.set('build',latest);location.replace(next.href)}
   }
  }catch{}
 }
 check();
 addEventListener('pageshow',e=>{if(e.persisted){interacted=true;check()}});
})();

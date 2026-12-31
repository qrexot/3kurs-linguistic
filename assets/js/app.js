'use strict';
(async()=>{
 const {$,esc,icon,date,number,toast,errorText,storage,empty}=App;
 const sectionNames={"library":"Все лекции","subjects":"Предметы","archive":"Архив","chats":"Чаты","saved":"Избранное","vault":"Пароли и ключи","docs":"Документы","transfer":"Передача","together":"Вместе","privacy":"О сайте"};
 let switches=null, pendingSwitches, lastCheck=0;
 const closed=k=>switches?.[k]?.reason||'';
 const navSelector='.side-nav a,.mobile-nav a,.side-bottom a,.mobile-more-links a';
 function paintSwitches(){
  document.body.classList.toggle('no-saving',!!closed('saved'));
  document.querySelectorAll(navSelector).forEach(a=>{
   const url=a.dataset.sectionUrl||a.getAttribute('href');
   if(!url)return;
   const key=resolvePage(url).page,reason=closed(key);
   if(reason){
    a.dataset.sectionUrl=url;a.removeAttribute('href');a.tabIndex=0;
    a.setAttribute('aria-disabled','true');a.setAttribute('role','link');
    a.setAttribute('aria-label',sectionNames[key]+'. Закрыто. '+reason);
    a.dataset.sectionReason=reason;a.classList.remove('active');
   }else if(a.dataset.sectionUrl){
    a.href=url;delete a.dataset.sectionUrl;delete a.dataset.sectionReason;
    for(const attr of ['aria-disabled','tabindex','title','role','aria-label'])a.removeAttribute(attr)
   }
  })
 }
 function blockedScreen(k){
  const reason=closed(k);
  document.title=sectionNames[k]+' — раздел закрыт';
  $('#main').innerHTML='<section class="section-off" role="status">'+icon('lock')+'<h1>'+esc(sectionNames[k])+'</h1><strong>Раздел временно закрыт</strong><p>'+esc(reason)+'</p></section>';
 }
 function refreshSwitches(){
  if(!pendingSwitches)pendingSwitches=DB.rpc('section_status').then(data=>{
   if(!Object.keys(sectionNames).every(k=>typeof data?.[k]?.reason==='string'))throw Error('Не удалось проверить доступ к разделам');
   const old=switches;switches=data;lastCheck=Date.now();
   if(old&&Object.keys(sectionNames).every(k=>old[k].rev===data[k].rev))return;
   document.body.classList.toggle('section-chats-off',!!closed('chats'));
   paintSwitches();
   if(!old)return;
   const changed=k=>old[k]?.rev!==data[k].rev;
   if(changed('transfer')&&closed('transfer'))window.TransferPage?.shutdown();
   if(changed('chats')){chatWarmup=null;if(closed('chats'))window.Chats?.close()}
   const catalog=['library','archive','subjects','saved'].some(changed);
   if(catalog){catalogLoaded=false;favoritesLoaded=false;favoriteIds=[]}
   if(changed(page)||(catalog&&['library','archive','subjects','saved','reader'].includes(page))){
    locked=true;++navigationId;
    if(page==='together')window.Together?.leave();
    if(page==='vault')VaultPage.close();
    document.documentElement.classList.add('access-boot');location.reload()
   }
  }).finally(()=>pendingSwitches=null);
  return pendingSwitches
 }
 const hint=document.createElement('div');hint.className='section-hint';hint.hidden=true;
 let hintTimer;
 function hideHint(){if(hint.hidden)return;hint.hidden=true;clearTimeout(hintTimer)}
 function showHint(a){
  hideHint();(a.closest('dialog')||document.body).append(hint);
  hint.textContent=a.dataset.sectionReason;hint.hidden=false;
  const b=a.getBoundingClientRect();
  hint.style.left=Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,b.left))+'px';
  hint.style.top=(b.bottom+hint.offsetHeight+12<innerHeight?b.bottom+6:b.top-hint.offsetHeight-6)+'px';
  hintTimer=setTimeout(hideHint,4300)
 }
 for(const type of ['mouseover','focusin','click','auxclick','keydown'])document.addEventListener(type,e=>{
  const a=e.target.closest?.('[data-section-url]');
  if(!a||type==='keydown'&&!['Enter',' '].includes(e.key))return;
  if(['click','auxclick','keydown'].includes(type)){e.preventDefault();e.stopImmediatePropagation()}
  showHint(a)
 },true);
 for(const type of ['mouseout','focusout','scroll','resize'])window.addEventListener(type,hideHint,true);
 const style=document.createElement('style');
 style.textContent=`
 body a[data-section-url]{color:#898989!important;filter:grayscale(1);opacity:.76;background:none!important;border-color:transparent!important;cursor:not-allowed!important;transform:none!important}
 body a[data-section-url]::after,body.no-saving [data-save]{display:none!important}
 .section-hint{position:fixed;z-index:2147483646;max-width:min(290px,92vw);padding:10px 14px;border-radius:11px;background:#302d2b;border:1px solid #514945;color:#eee7e1;font:13px/1.5 Inter,sans-serif;pointer-events:none;overflow-wrap:anywhere;box-shadow:0 8px 24px #0004}
 body .shell #main:has(.section-off){display:grid;place-items:center;min-height:55vh;overflow:auto}
 .section-off{text-align:center;padding:32px;max-width:480px;overflow-wrap:anywhere}
 .section-off svg{width:32px;height:32px;color:#da9373}
 .section-off h1{margin:18px 0}.section-off p{margin-top:8px;color:var(--muted)}
 `;document.head.append(style);
 function resolvePage(urlStr=location.href){
  try{
   const u=new URL(urlStr,location.href),vp=u.searchParams.get('view');
   if(vp==='military')return {page:'library',params:u.searchParams};
   if(vp&&['library','subjects','saved','reader','privacy','chats','vault','docs','transfer','together','archive'].includes(vp))return {page:vp,params:u.searchParams};
   const path=u.pathname.split('/').pop().toLowerCase();
   if(path==='subjects.html')return {page:'subjects',params:u.searchParams};
   if(path==='vault.html')return {page:'vault',params:u.searchParams};
   if(path==='chats.html')return {page:'chats',params:u.searchParams};
   if(path==='saved.html')return {page:'saved',params:u.searchParams};
   if(path==='lecture.html'||u.searchParams.has('id')||u.searchParams.has('l'))return {page:'reader',params:u.searchParams};
   if(path==='privacy.html')return {page:'privacy',params:u.searchParams};
   return {page:'library',params:u.searchParams};
  }catch{return {page:'library',params:new URLSearchParams()}}
 }
 function lectureHref(lecture, version='lecture'){
  const link=lecture.short_id ? './?l='+Number(lecture.short_id).toString(36) : 'lecture.html?id='+encodeURIComponent(lecture.id);
  return version==='lecture' ? link : link+'&mode='+encodeURIComponent(version);
 }
 function updateReaderUrl(){
  if(!current.short_id)return;
  const target=new URL(lectureHref(current,mode),location.href);
  target.hash=location.hash;
  if(target.href!==location.href)history.replaceState({...history.state,url:target.href},'',target.href);
  routePath=target.pathname+target.search;
  params=target.searchParams;
 }
 const initResolved=resolvePage();
 let page=initResolved.page,params=initResolved.params;let routePath=location.pathname+location.search;
 let subjects=[],subjectById=new Map(),lectures=[],profile=null,deviceId=null,currentIp='',selected=params.get('subject')||'',search='',current=null,mode='lecture',poll=null,tracking=null,accessExpiry=null,activity=Date.now(),hiddenAt=0,locked=false,accessReady=false;
 let copyDisabled=false;
 let pdfModule=null;
 const pdfSubject=()=>!closed(page)&&accessReady&&!locked&&((page==='library')||(page==='archive'))&&selected
  ?subjects.find(subject=>subject.id===selected&&!!subject.archived_at===(page==='archive')):null;
 const pdfVisible=()=>!!pdfSubject();
 const pdfAllowed=()=>pdfVisible()&&!copyDisabled;
 function pdfContext(){
  const glyph='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg>';
  return `<section class="reader-pdf-entry" aria-labelledby="reader-subject-title" hidden><div class="reader-subject-heading"><span class="reader-subject-symbol" aria-hidden="true">${icon('book')}</span><div class="reader-subject-copy"><span class="reader-subject-label">Предмет</span><h2 class="reader-subject-name" id="reader-subject-title"></h2></div></div><button type="button" class="reader-pdf-trigger" aria-haspopup="dialog" aria-label="Скачать PDF по этому предмету">${glyph}<span>Скачать PDF</span></button></section>`;
 }
 function syncPdfExport(){
  const entry=$('.reader-pdf-entry'),subject=pdfSubject();
  if(entry){
   entry.hidden=!subject;
   if(subject)entry.querySelector('.reader-subject-name').textContent=subject.name;
  }
  if(!pdfAllowed())pdfModule?.closeSubjectPdf();
 }
 function bindPdfExport(){
  const button=$('.reader-pdf-trigger');
  if(!button)return;
  button.onclick=async()=>{
   const subject=pdfSubject();
   if(!subject||button.disabled)return;
   button.disabled=true;
   const visible=()=>button.isConnected&&pdfSubject()?.id===subject.id;
   try{
    pdfModule??=await import('./subject-pdf.js?v=20261228-path1');
    if(visible())pdfModule.openSubjectPdf({subject,trigger:button,allowed:()=>visible()&&!copyDisabled,visible});
   }catch{
    if(visible())toast('Не удалось открыть выгрузку PDF. Попробуй ещё раз.');
   }finally{button.disabled=false;}
  };
 }

 function syncCopyButton(){
  const button=$('#copy-reading');
  if(!button)return;
  const reading=$('#reading-text');
  if(reading){
   reading.style.userSelect=copyDisabled?'none':'';
   reading.style.webkitUserSelect=copyDisabled?'none':'';
   reading.style.webkitTouchCallout=copyDisabled?'none':'';
   const selection=window.getSelection();
   if(copyDisabled&&selection?.rangeCount&&selection.getRangeAt(0).intersectsNode(reading))selection.removeAllRanges()
  }
  const field={extra:'extra_text',assignment:'assignment_text',lecture:'lecture_text'}[mode]||'full_text';
  button.disabled=locked||copyDisabled||!current?.[field]?.trim();
  button.title=copyDisabled?'Копирование отключено администратором':'Скопировать текст';
  button.setAttribute('aria-label',button.title);
  $('#copy-status').textContent=copyDisabled?'Копирование отключено администратором.':'';
 }
 const CATALOG_CACHE='lecture_catalog_v4';
 let tasksOnly=false,visibleLimit=40,lastFilter='';
 const singleLecture=l=>l?.presentation_mode==='single';
 const hasTask=l=>!singleLecture(l)&&(l.has_task??!!l.assignment_text?.trim());
 let favoriteIds=[],favoriteRequest=null,favoritesLoaded=false;
 const favorites=()=>favoriteIds;
 function loadFavorites(){
  if(closed('saved'))return Promise.resolve(false);
  if(favoritesLoaded)return Promise.resolve(true);
  if(!favoriteRequest)favoriteRequest=DB.rpc('lecture_favorites_v1').then(ids=>{
   if(locked||!Array.isArray(ids))return false;
   favoriteIds=ids.filter(id=>typeof id==='string');favoritesLoaded=true;return true
  }).catch(()=>false).finally(()=>{favoriteRequest=null});
  return favoriteRequest
 }
 let lecturesBySubject=new Map(),archivedKeys=new Set();
 const subjectArchived=id=>!!subjectById.get(id)?.archived_at;
 const belongsToSection=l=>page==='archive'?subjectArchived(l.subject_id)&&(!termFilter()||termKey(subjectById.get(l.subject_id))===termFilter()):page!=='library'||!subjectArchived(l.subject_id);
 const sub=id=>subjectById.get(id)?.name||'Предмет';
 const mobilePrimary=['library','subjects','chats'];
 const moreIcon='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>';
 const closeIcon='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
 const navCheck='<svg class="icon mobile-more-check" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';
 function closeMobileMore(restore=false){
  const d=$('#mobile-more-dialog'),trigger=$('#mobile-more-trigger');
  if(!d?.open)return;
  d.close();trigger?.setAttribute('aria-expanded','false');
  if(restore&&trigger?.getClientRects().length)trigger.focus({preventScroll:true})
 }
 function bindMobileMore(){
  const d=$('#mobile-more-dialog'),trigger=$('#mobile-more-trigger'),closer=$('#mobile-more-close');
  if(!d||!trigger||!closer)return;
  trigger.addEventListener('click',()=>{
   if(!accessReady||locked||d.open||!trigger.getClientRects().length)return;
   d.showModal();trigger.setAttribute('aria-expanded','true');
   (d.querySelector('[aria-current="page"]')||closer).focus({preventScroll:true})
  });
  closer.addEventListener('click',()=>closeMobileMore(true));
  d.addEventListener('cancel',e=>{e.preventDefault();closeMobileMore(true)});
  d.addEventListener('click',e=>{
   if(e.target!==d)return;
   const r=d.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMobileMore(true)
  });
  window.addEventListener('resize',()=>{if(d.open&&!trigger.getClientRects().length)closeMobileMore()})
 }
 function updateChrome(p){
  const titles={library:'Все лекции',archive:'Архив',subjects:'Предметы',saved:'Избранное',reader:'Чтение',privacy:'О сайте',chats:'Чаты',docs:'Документы',transfer:'Передача файлов',together:'Вместе',vault:'Пароли и ключи'};
  const b=document.querySelector('.topbar .crumb b');if(b)b.textContent=titles[p]||'Все лекции';
  const section=p==='reader'?(subjectArchived(current?.subject_id)?'archive':'library'):p;
  document.querySelectorAll('.side-nav a, .mobile-nav a, .side-bottom a, .mobile-more-links a').forEach(a=>{
   const href=a.dataset.sectionUrl||a.getAttribute('href')||'';
   const active=resolvePage(href).page===section;
   a.classList.toggle('active',!!active);
   if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  $('#mobile-more-trigger')?.classList.toggle('active',!mobilePrimary.includes(section));
 }
 function shell(){
  const nav=[['library','index.html','grid','Все лекции'],['subjects','subjects.html','book','Предметы'],['archive','index.html?view=archive','archive','Архив'],['chats','chats.html','chat','Чаты'],['saved','saved.html','star','Избранное'],['vault','vault.html','lock','Пароли и ключи'],['docs','index.html?view=docs','file','Документы'],['transfer','index.html?view=transfer','transfer','Передача'],['together','index.html?view=together','together','Вместе']];
  const navLinks=nav.map(([id,file,ic,label])=>{const on=page===id||(page==='reader'&&id==='library');return `<a href="${file}" class="${on?'active':''}" ${on?'aria-current="page"':''}>${ic==='together'?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h14v12H3zM9 20h12V8M9 8l3 2-3 2z"/></svg>':ic==='transfer'?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16l-4-4M20 17H4l4 4"/></svg>':icon(ic)}<span>${label}</span></a>`});
  const links=navLinks.join('');
  const primary=mobilePrimary.map(id=>navLinks[nav.findIndex(entry=>entry[0]===id)]).join('');
  const mobileExtra=[nav[6],nav[7],nav[8],nav[2],nav[4],['privacy','privacy.html','file','О сайте'],nav[5]];
  const extras=mobileExtra.map(([id,file,ic,label])=>`<a href="${file}" ${page===id?'class="active" aria-current="page"':''}>${ic==='together'?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h14v12H3zM9 20h12V8M9 8l3 2-3 2z"/></svg>':ic==='transfer'?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16l-4-4M20 17H4l4 4"/></svg>':icon(ic)}<span>${label}</span>${navCheck}</a>`).join('');
  $('#app').innerHTML=`<a class="skip-link" href="#main">К материалам</a><aside class="sidebar"><a class="side-mark" href="index.html" aria-label="Материалы занятий"><div class="mark">${icon('sparkle')}</div><span>Материалы</span></a><div class="nav-label">БИБЛИОТЕКА</div><nav class="side-nav" aria-label="Основная навигация">${links}</nav><div class="side-bottom"><a href="privacy.html" ${page==='privacy'?'aria-current="page"':''}><span class="side-about-icon" aria-hidden="true">${icon('file')}</span><span>О сайте</span></a></div></aside><div class="shell"><header class="topbar"><div class="crumb"><a class="crumb-root" href="index.html">Материалы</a> ${icon('chevron')} <b>${({library:'Все лекции',archive:'Архив',subjects:'Предметы',saved:'Избранное',reader:'Чтение',privacy:'О сайте',chats:'Чаты',docs:'Документы',transfer:'Передача файлов',together:'Вместе',vault:'Пароли и ключи'})[page]}</b></div><div class="top-right"><button class="reader-relogin" type="button" hidden title="Выйти и войти под другим аккаунтом" aria-label="Выйти и войти под другим аккаунтом">${icon('out')}<span>Выйти</span></button></div></header><main class="content" id="main" tabindex="-1">${UI.skeleton(page)}</main></div><nav class="mobile-nav" aria-label="Основная навигация на телефоне">${primary}<button id="mobile-more-trigger" type="button" class="${page==='reader'||mobilePrimary.includes(page)?'':'active'}" aria-haspopup="dialog" aria-controls="mobile-more-dialog" aria-expanded="false" aria-label="Ещё">${moreIcon}</button></nav><dialog id="mobile-more-dialog" aria-labelledby="mobile-more-title"><div class="mobile-more-head"><h2 id="mobile-more-title">Ещё разделы</h2><button id="mobile-more-close" type="button" aria-label="Закрыть меню">${closeIcon}</button></div><nav class="mobile-more-links" aria-label="Дополнительные разделы">${extras}</nav></dialog>`;
 }
 let catalogLoaded=false,catalogPending=null;
 async function loadCatalog(){
  if(locked||catalogLoaded)return;
  if(!catalogPending)catalogPending=fetchCatalog().finally(()=>{catalogPending=null});
  return catalogPending;
 }
 async function fetchCatalog(){
  const loaded=await Promise.all([
   closed('subjects')?DB.rpc('section_labels_v2'):DB.select('subjects','select=*&order=sort_order.asc,name.asc'),
   pagedPublished('lecture_catalog_compact','*'),loadFavorites()
  ]);
  if(locked)return;
  const [newSubs,newLecs]=loaded;
  newLecs.sort((a,b)=>(b.lecture_date+(b.starts_at||'')).localeCompare(a.lecture_date+(a.starts_at||'')));
  subjects=newSubs;subjectById=new Map(subjects.map(s=>[s.id,s]));lectures=newLecs;
  lecturesBySubject=new Map();
  for(const row of lectures){
   let entries=lecturesBySubject.get(row.subject_id);
   if(!entries)lecturesBySubject.set(row.subject_id,entries=[]);
   entries.push(row);
  }
  archivedKeys=new Set(subjects.filter(s=>s.archived_at).map(termKey));
  catalogLoaded=true;
 }
 async function pagedPublished(table,columns){
  const out=[],batch=800;
  for(let offset=0;!locked;offset+=batch){
   const rows=await DB.select(table,'select='+columns+'&order=id.asc&limit='+batch+'&offset='+offset);
   out.push(...rows);
   if(rows.length<batch)return out;
  }
 }
 let searchData=null;
 async function loadSearchMatches(q,isCurrent){
  if(searchData?.q===q)return searchData.rows;
  const matches=new Map();let after=null;
  for(;;){
   const rows=await DB.rpc('lecture_search_v1',{p_query:q,p_after:after});
   if(!isCurrent())return null;
   if(!Array.isArray(rows))throw Error('search_unavailable');
   for(const row of rows)if(typeof row?.id==='string')matches.set(row.id,row);
   if(rows.length<200)return matches;
   const cursor=rows.at(-1)?.id;
   if(typeof cursor!=='string'||cursor===after)throw Error('search_cursor_invalid');
   after=cursor
  }
 }
 let navigationId=0, chatWarmup=null,routeMotion=null;
 function stopRouteMotion(){
  if(routeMotion){routeMotion.cancel();routeMotion=null}
 }
 function paintRouteMotion(main,frames,options){
  stopRouteMotion();
  const animation=main.animate(frames,options);
  routeMotion=animation;return animation
 }
 function canAnimateRoute(main,nextPage){
  return nextPage!==page&&nextPage!=='vault'&&page!=='vault'&&typeof main.animate==='function'&&
   !matchMedia('(prefers-reduced-motion: reduce)').matches
 }
 // Keep call signalling and audio available even when the chat UI has never opened.
 const featureScripts={
  chats:[['ChatControls','chat-controls.js?v=1'],['Chats','chats.js?v=20261231-perf1']],
  transfer:[['TransferPage','transfer.js?v=voice1']],
  together:[['Together','together.js?v=8']]
 };
 const assetsInFlight=new Map();
 function loadAsset(node,src,globalName){
  if(assetsInFlight.has(src))return assetsInFlight.get(src);
  const task=new Promise((resolve,reject)=>{
   function done(ok){
    node.onload=node.onerror=null;
    if(ok){resolve();return}
    assetsInFlight.delete(src);
    if(globalName)node.remove();else node.removeAttribute('href');
    reject(Error('Не удалось загрузить раздел'));
   }
   node.onload=()=>done(!globalName||!!window[globalName]);
   node.onerror=()=>done(false);
   if(globalName){node.src=src;document.head.append(node)}
   else node.href=src;
  });
  assetsInFlight.set(src,task);
  return task;
 }
 function loadFeature(name){
  const scripts=featureScripts[name];
  if(!scripts)return;
  const css=document.querySelector('link[data-feature="'+name+'"]');
  const pending=[];
  if(css)pending.push(loadAsset(css,css.dataset.href));
  for(const [key,file] of scripts){
   if(!window[key])pending.push(loadAsset(document.createElement('script'),'assets/js/'+file,key));
  }
  return Promise.all(pending);
 }
 function hintFeature(name){
  if(!navigator.connection?.saveData)loadFeature(name)?.catch(()=>{});
 }
 window.ensureTransferPage=async()=>{
  if(locked||!accessReady||closed('transfer'))throw Error('unavailable');
  await loadFeature('transfer');
  if(locked||!accessReady||closed('transfer'))throw Error('unavailable');
  return window.TransferPage;
 };
 const needsCatalog=name=>['library','archive','subjects','reader','saved'].includes(name);
 function warmChats(){
  if(!switches||closed('chats'))return;
  if(!accessReady||locked||page==='chats'||chatWarmup)return;
  const pending=loadFeature('chats').then(()=>{
   if(!locked&&accessReady&&!closed('chats'))return Chats.prepare();
  });
  pending.catch(()=>{if(chatWarmup===pending)chatWarmup=null});
  chatWarmup=pending;
  setTimeout(()=>{if(chatWarmup===pending)chatWarmup=null},3000);
 }
 async function prepareChatRoute(peer){
  const pending=peer?null:chatWarmup;
  chatWarmup=null;
  if(pending)return pending;
  await loadFeature('chats');
  if(!locked&&!closed('chats'))return Chats.prepare(peer);
 }

 function openWriter(){
  if(!document.getElementById('writer-layout')){
   const style=document.createElement('style');style.id='writer-layout';
   style.textContent=`
   body[data-page="docs"]:not(.awaiting-access) .shell:has(#writer-frame){height:100vh;height:100dvh;min-height:0;box-sizing:border-box}
   body[data-page="docs"] #main:has(#writer-frame){max-width:none;width:100%;padding:0;min-height:0;flex:1 1 0;overflow:hidden;position:relative}
   body[data-page="docs"] .shell:has(#writer-frame.editing)>.topbar{min-height:44px;padding-block:env(safe-area-inset-top,0px) 0;padding-inline:18px}
   #writer-frame,.writer-wait{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#191919;color-scheme:dark}
   @media screen and (max-width:760px){
    body[data-page="docs"] .mobile-nav{background:#262321;border-color:#403a36;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
    body[data-page="docs"] .mobile-nav::before{background:#352b26;border-color:#5e493e;box-shadow:none}
    body[data-page="docs"] .mobile-nav>.active{color:#e2bdaa;filter:none;text-shadow:none}
   }
   .writer-wait{display:grid;place-content:center;justify-items:center;gap:18px;color:var(--muted);font-size:13px;transition:opacity .22s}
   .writer-wait i{width:42px;height:52px;border-radius:7px;border:2px solid #d9896b;position:relative;transform:rotate(-5deg);box-shadow:6px 5px #d9896b22}
   .writer-wait i:after{content:'';position:absolute;inset:13px 7px auto;height:2px;background:#d9896b;box-shadow:0 9px #d9896b,0 18px #d9896b;transform-origin:left;animation:writer-lines 1.35s ease-in-out infinite}
   @keyframes writer-lines{0%,100%{transform:scaleX(.2);opacity:.4}50%{transform:scaleX(1);opacity:1}}
   @media(prefers-reduced-motion:reduce){.writer-wait i:after{animation:none}.writer-wait{transition:none}}`;
   document.head.append(style);
  }
  const frame=document.createElement('iframe'),wait=document.createElement('div');
  frame.id='writer-frame';frame.title='Документы';frame.src='writer.html?v=20261231-perf1';
  wait.className='writer-wait';wait.setAttribute('role','status');
  wait.innerHTML='<i aria-hidden="true"></i>Открываем документы…';
  let fallback;
  frame.writerReady=()=>{clearTimeout(fallback);wait.style.opacity='0';wait.style.pointerEvents='none';setTimeout(()=>wait.remove(),230)};
  fallback=setTimeout(()=>frame.writerReady(),12000);
  $('#main').replaceChildren(frame,wait)
 }
 async function navigateTo(href,{replace=false,pop=false,swipe=0}={}){
  if(page==='docs' && $('#main iframe')?.contentWindow?.writerDirty){
    if(pop)history.pushState({},'',routePath);
    toast('Сначала сохраните документ');return;
  }
  if(locked||!accessReady)return;
  closeMobileMore();
  const target=new URL(href,location.href);
  const request=++navigationId;
  if(target.pathname+target.search===routePath){
   stopRouteMotion();
   if(target.hash!==location.hash&&!pop)history.pushState(history.state,'',target.href);
   UI.followHash();
   return;
  }

  const resolved=resolvePage(target.href);
  const main=$('#main');
  const nextPage=resolved.page;
  if(!closed(nextPage))hintFeature(nextPage);
  const chatPeer=pop?history.state?.chatPeer:null;
  let outgoing=null;
  try{
   if(Date.now()-lastCheck>3000)await refreshSwitches();
   if(request!==navigationId||locked)return;
   const [,content,lecture]=closed(nextPage)?[]:await Promise.all([
    needsCatalog(nextPage)?loadCatalog():null,
    nextPage==='privacy'?loadAbout().then(info=>({info}),error=>({error})):
    nextPage==='chats'?prepareChatRoute(chatPeer):loadFeature(nextPage),
    nextPage==='reader'?loadLecture(resolved.params):null
   ]);
   if(request!==navigationId||locked)return;
   const animate=canAnimateRoute(main,nextPage),offset=Math.sign(swipe)*9;
   // Fetch first. The outgoing page stays visible while a destination is waiting on the network.
   if(animate&&offset){
    const current=getComputedStyle(main);
    outgoing=paintRouteMotion(main,[{opacity:current.opacity,transform:current.transform==='none'?'translateX(0px)':current.transform},{opacity:.58,transform:'translateX('+offset+'px)'}],{duration:86,easing:'cubic-bezier(.42,0,.75,.48)',fill:'forwards'});
    await outgoing.finished.catch(()=>{});
    if(request!==navigationId||locked){if(routeMotion===outgoing)stopRouteMotion();return}
   }else stopRouteMotion();

   if(page==='docs' && $('#main iframe')?.contentWindow?.writerDirty){stopRouteMotion();if(pop)history.pushState({},'',routePath);toast('Сначала сохраните документ');return}
   if(page==='reader'){UI.saveReader();window.Extras?.stopGallery?.()}
   else if(page==='library'||page==='saved'||page==='archive')UI.saveList();
   if(page==='chats')window.Chats?.close();
   if(page==='together')window.Together?.leave();
   if(page==='transfer')window.TransferPage?.leave();
   if(page==='vault')VaultPage.close();
   if(!pop){
    if(replace)history.replaceState({url:target.href},'',target.href);
    else history.pushState({url:target.href},'',target.href);
   }
   page=nextPage;
   params=resolved.params;
   routePath=target.pathname+target.search;
   selected=params.get('subject')||'';
   document.body.dataset.page=page;
   updateChrome(page);paintSwitches();
   if(deviceId)DB.rpc('record_navigation',{p_device_id:deviceId,p_page:page}).catch(()=>{});
   if(page!=='reader')document.body.classList.remove('reading-focus');

   cancelWeather?.();
   pdfModule?.closeSubjectPdf();
   if(closed(page))blockedScreen(page);
   else if(page==='subjects')subjectPage();
   else if(page==='reader')await reader(lecture);
   else if(page==='privacy')await privacy(content);
   else if(page==='together')Together.open($('#main'));
   else if(page==='transfer')TransferPage.open($('#main'));
   else if(page==='docs')openWriter();
   else if(page==='vault')VaultPage.open($('#main'));
   else if(page==='chats')await Chats.open(main,content);
   else library();
   if(request!==navigationId||locked){if(outgoing&&routeMotion===outgoing)stopRouteMotion();return}
   if($('#list')&&!closed(page)&&(page==='library'||page==='saved'||page==='archive'))UI.restoreList(true);
   else if(page!=='reader')window.scrollTo({top:0,behavior:'instant'});
   if(animate){
    const frames=offset
     ?[{opacity:.58,transform:'translateX('+(-offset)+'px)'},{opacity:1,transform:'translateX(0px)'}]
     :[{opacity:.65},{opacity:1}];
    const incoming=paintRouteMotion(main,frames,{duration:offset?190:220,easing:'cubic-bezier(.2,.72,.25,1)'});
    incoming.finished.then(()=>{if(routeMotion===incoming)routeMotion=null},()=>{});
   }else UI.ready();
  }catch(err){
   if(outgoing&&routeMotion===outgoing)stopRouteMotion();
   if(request!==navigationId||locked)return;
   if(pop && routePath!==location.pathname+location.search)history.replaceState({},'',routePath);
   console.warn('Navigation failed:',err);
   toast('Не удалось открыть раздел. Попробуйте ещё раз.');
  }
 }
 function fail(e){document.documentElement.classList.remove('access-boot');if(window.VisitorAccess&&/visitor_access_status|submit_access_request/.test(e.message))e=new Error(VisitorAccess.error(e));$('#main').innerHTML=empty(e.message==='blocked'?'Доступ ограничен':'Не удалось открыть материалы',errorText(e),`<button class="btn primary" id="retry">Попробовать снова</button>`);$('#retry')?.addEventListener('click',()=>location.reload())}
 function endSession(title,detail,action=''){
  locked=true;accessReady=false;++navigationId;
  clearInterval(poll);clearInterval(tracking);clearTimeout(accessExpiry);
  subjects=[];subjectById.clear();lecturesBySubject.clear();archivedKeys.clear();searchData=null;chatWarmup=null;lectures=[];current=null;favoriteIds=[];
  try{sessionStorage.removeItem(CATALOG_CACHE)}catch{}
  document.body.classList.add('awaiting-access');
  try{
   stopRouteMotion();closeMobileMore();cancelWeather?.();window.Extras?.stopGallery?.();
   window.Together?.leave();window.TransferPage?.shutdown();window.VaultPage?.close();window.Chats?.close();syncPdfExport();
  }finally{
   $('#main').innerHTML=empty(title,detail,action);
   document.title=title;
   document.documentElement.classList.remove('access-boot');
  }
 }
 function lock(){endSession('Доступ ограничен','Владелец ограничил доступ для этого посетителя.')}
 const fullLectureDate=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'});
 const lectureMonth=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'});
 const lectureDay=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'});
 const lectureWeekday=new Intl.DateTimeFormat('ru-RU',{weekday:'long'});
 function meta(l){const values=[l.lecture_date?fullLectureDate.format(new Date(l.lecture_date+'T12:00:00')):'Без даты',l.pair_number?`${l.pair_number}-я пара`:'',l.starts_at?l.starts_at.slice(0,5):''].filter(Boolean);return `<div class="lecture-meta" aria-label="Дата и время занятия">${values.map(value=>`<span>${esc(value)}</span>`).join('<span class="sep" aria-hidden="true">·</span>')}</div>`}
 const normalizeSearch=t=>String(t||'').toLocaleLowerCase('ru').replace(/ё/g,'е');
 const searchKey=value=>normalizeSearch(value).trim().slice(0,160).trimEnd();
 function card(l,savedIds,match){
  const saved=savedIds.has(l.id);
  let snippetHtml='';
  let badgeHtml='';
  if(match){
   const snippet=searchData.rows.get(l.id)?.snippet;
   if(snippet){
    badgeHtml=`<span class="search-match-badge">${icon('search')} найдено в тексте</span>`;
    snippetHtml=`<div class="search-snippet">${SiteSearch.highlight(snippet,searchData.q,esc)}</div>`;
   }else if(match(l.title)){
    badgeHtml=`<span class="search-match-badge">в заголовке</span>`;
   }else if(match(l.summary)){
    badgeHtml=`<span class="search-match-badge">в описании</span>`;
   }else if(match(sub(l.subject_id))){
    badgeHtml=`<span class="search-match-badge">по предмету</span>`;
   }
  }
  const extraCount=l.extra_count??Extras.normalize(l.extra_images).length;
  const extraLink=!singleLecture(l)&&((l.has_extra_text??!!l.extra_text?.trim())||extraCount)?`<a class="extra-link" href="${lectureHref(l,'extra')}">${icon('file')} Доп. материал${extraCount?'<span>'+extraCount+' фото</span>':''}</a>`:'';
  const taskLink=hasTask(l)?`<a class="task-link" href="${lectureHref(l,'assignment')}">${icon('arrow')} Задание</a>`:'';
  const timeStr=l.starts_at?esc(l.starts_at.slice(0,5)):'';
  const pairStr=l.pair_number?`${l.pair_number}-я пара`:'Занятие';

  return `<div class="lecture-row" data-lecture-date="${esc(l.lecture_date)}">
    <div class="lecture-time">
      <span class="time-main">${timeStr||'—'}</span>
      <span class="pair-tag">${pairStr}</span>
    </div>
    <div class="lecture-info">
      <div class="lecture-card-top">
        <span class="subject-badge">${esc(sub(l.subject_id))}</span>
        ${badgeHtml}
      </div>
      <a class="lecture-link" href="${lectureHref(l)}">
        <h3>${esc(l.title)}</h3>
        ${snippetHtml}
      </a>
      ${taskLink||extraLink?`<div class="material-links">${taskLink}${extraLink}</div>`:''}
    </div>
    <button class="icon-btn ${saved?'saved':''}" data-save="${esc(l.id)}" aria-pressed="${saved}" aria-label="${saved?'Убрать из избранного':'В избранное'}">${icon('star')}</button>
  </div>`;
 }
 function bindSave(){
  const paint=(button,saved)=>{button.classList.toggle('saved',saved);button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',saved?'Убрать из избранного':'В избранное')};
  const saved=new Set(favoriteIds);
  document.querySelectorAll('[data-save]').forEach(b=>{
   if(b.onclick)return;
   const id=b.dataset.save;
   if(!b.hasAttribute('aria-pressed')||b.classList.contains('saved')!==saved.has(id))paint(b,saved.has(id));
   b.onclick=async()=>{
    if(locked||!accessReady||b.disabled)return;
    b.disabled=true;
    try{
     if(!await loadFavorites())throw Error('favorites_unavailable');
     const was=favoriteIds.includes(id);
     await DB.rpc('lecture_favorites_v1',{p_lecture:id,p_saved:!was});
     if(locked)return;
     favoriteIds=was?favoriteIds.filter(v=>v!==id):[...new Set([...favoriteIds,id])];
     document.querySelectorAll('[data-save]').forEach(button=>{if(button.dataset.save===id)paint(button,!was)});
     UI.announce(was?'Убрано из избранного':'Добавлено в избранное');
     if(page==='saved'&&$('#list'))drawList()
    }catch{if(!locked)toast('Не удалось обновить избранное. Повторите попытку.')}
    finally{b.disabled=false}
   }
  })
 }

 function dateGroups(list,savedIds,match,lastMonth=''){
  const groups=new Map();
  for(const l of list){const day=l.lecture_date||'';if(!groups.has(day))groups.set(day,[]);groups.get(day).push(l)}
  const ascending=$('#sort')?.value==='old';
  const days=[...groups.keys()].sort((a,b)=>ascending?a.localeCompare(b):b.localeCompare(a));
  return days.map(day=>{
   const items=groups.get(day).slice().sort((a,b)=>{
    const ta=a.starts_at||'99:99',tb=b.starts_at||'99:99';
    return ta.localeCompare(tb)||(a.pair_number||99)-(b.pair_number||99)||a.title.localeCompare(b.title,'ru');
   });
   const d=new Date(day+'T12:00:00'),valid=!Number.isNaN(d.getTime());
   const month=valid?day.slice(0,7):'unknown';
   const monthLabel=valid?lectureMonth.format(d).replace(/\s*г\.$/,''):'Без даты';
   const monthHead=month!==lastMonth?`<h2 class="month-heading">${esc(monthLabel)}</h2>`:'';lastMonth=month;
   const dayDate=valid?lectureDay.format(d):'—';
   const weekday=valid?lectureWeekday.format(d):'';
   return `${monthHead}<details open class="date-group" data-date="${esc(day)}" aria-label="${esc(valid?fullLectureDate.format(d):'Без даты')}"><summary class="date-label"><div class="date-label-content"><span class="date-title">${esc(dayDate)}</span><span class="date-dot">·</span><span class="date-sub">${esc(weekday)}</span></div><span class="day-count">${number(items.length,['занятие','занятия','занятий'])}</span>${icon('chevron','day-chevron')}</summary><div class="lecture-list">${items.map(l=>card(l,savedIds,match)).join('')}</div></details>`;
  }).join('');
 }
 function resumeCard(activeLectures){
  if(page!=='library'||!activeLectures.length)return '';
  const recent=storage.get('lecture-last-read'),resumed=recent&&activeLectures.find(l=>l.id===recent.id),item=resumed||activeLectures[0];
  const label=resumed?'Продолжить чтение':'Последнее занятие';
  const version=singleLecture(item)?'Лекция':resumed?({extra:'Доп. материал',assignment:'Задание',full:'Полная транскрипция',lecture:'Лекция'}[recent.mode]||'Лекция'):date(item.lecture_date,true);
  return `<a class="resume-card hero-feature" href="${lectureHref(item,!singleLecture(item)&&resumed&&['lecture','full','assignment','extra'].includes(recent.mode)?recent.mode:'lecture')}"><div class="feature-top"><span class="eyebrow">${label}</span><span class="feature-arrow">${icon('arrow')}</span></div><div class="feature-art" aria-hidden="true"><svg viewBox="0 0 360 92" fill="none"><path d="M1 73h358" stroke="currentColor" opacity=".2"/><g stroke="currentColor" stroke-width="1.1"><rect x="189" y="13" width="105" height="63" rx="5" transform="rotate(-9 189 13)" opacity=".35"/><rect x="205" y="10" width="105" height="63" rx="5" transform="rotate(-4 205 10)" opacity=".55"/><rect x="220" y="7" width="105" height="63" rx="5" fill="#e6eadf"/><path d="M235 24h40m-40 9h74m-74 9h63m-63 9h48" opacity=".6"/><circle cx="53" cy="44" r="22"/><path d="M53 12v64M21 44h64M30 21l46 46M30 67l46-46"/><path d="M102 44h73m-8-5 8 5-8 5" opacity=".4"/></g></svg></div><div class="feature-copy"><span class="feature-subject">${esc(sub(item.subject_id))}</span><h2>${esc(item.title)}</h2><p>${esc(version)}</p></div></a>`;
 }
 function initSubjectScroll(){
  const rail=$('.chips'),previous=$('.chip-scroll-prev'),next=$('.chip-scroll-next');
  if(!rail||!previous||!next)return;
  const update=()=>{
   const max=rail.scrollWidth-rail.clientWidth,left=rail.scrollLeft;
   if(previous.disabled!==(left<=1))previous.disabled=left<=1;
   if(next.disabled!==(left>=max-1))next.disabled=left>=max-1;
   if(previous.hidden!==(max<=1))previous.hidden=next.hidden=max<=1;
  };
  previous.onclick=()=>rail.scrollBy({left:-Math.max(180,rail.clientWidth*.7),behavior:'smooth'});
  next.onclick=()=>rail.scrollBy({left:Math.max(180,rail.clientWidth*.7),behavior:'smooth'});
  rail.addEventListener('scroll',update,{passive:true});
  rail.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;const before=rail.scrollLeft;rail.scrollLeft+=e.deltaY;if(rail.scrollLeft!==before)e.preventDefault()},{passive:false});
  let drag=null,suppress=false;
  rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,left:rail.scrollLeft,moved:false}});
  rail.addEventListener('pointermove',e=>{if(!drag)return;if(!drag.moved&&Math.abs(e.clientX-drag.x)>5){drag.moved=true;rail.classList.add('is-dragging');rail.setPointerCapture(e.pointerId)}if(drag.moved)rail.scrollLeft=drag.left-(e.clientX-drag.x)});
  const finish=()=>{if(!drag)return;suppress=drag.moved;drag=null;rail.classList.remove('is-dragging');if(suppress)setTimeout(()=>{suppress=false},0)};
  rail.addEventListener('pointerup',finish);rail.addEventListener('pointercancel',finish);
  rail.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}},{capture:true});
  if(window.ResizeObserver)new ResizeObserver((entries,observer)=>{if(!rail.isConnected){observer.disconnect();return}update()}).observe(rail);
  requestAnimationFrame(update);
 }
 function localWeatherMarkup(){
  return `<section class="local-weather" aria-labelledby="local-weather-title">
   <div class="wx-layout">
    <div class="local-weather-now">
      <svg class="wx-horizon" aria-hidden="true" viewBox="0 0 420 64" preserveAspectRatio="none"></svg>
      <div class="wx-local">
        <h2 id="local-weather-title"><button type="button" class="wx-place-button" aria-haspopup="dialog" aria-expanded="false" disabled>
         <svg class="wx-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>
         <span class="wx-place-name">Сухум</span>
         <svg class="wx-place-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button></h2>
        <time class="local-weather-clock" aria-label="Местное время"></time>
        <time class="local-weather-date"></time>
      </div>
      <div class="local-weather-current" hidden></div>
    </div>
    <div class="local-weather-outlook">
      <h3 class="local-weather-header">Прогноз на 4 дня</h3>
      <p class="local-weather-status" role="status">Загружаем прогноз…</p>
      <ul class="local-weather-days" hidden></ul>
    </div>
   </div>
  </section>`;
 }

 let cancelWeather;
 let weatherModule;
 function startLocalWeather(widget){
  cancelWeather?.();
  if(!widget)return;
  let dispose,abandoned=false;
  const cancel=()=>{abandoned=true;dispose?.();if(cancelWeather===cancel)cancelWeather=null;};
  cancelWeather=cancel;
  (weatherModule??=import('./local-weather.js?v=panoramas-13b')).then(module=>{
   if(!abandoned&&widget.isConnected)dispose=module.mountWeather(widget);
  }).catch(()=>{
   weatherModule=null;
   if(!abandoned&&widget.isConnected)widget.querySelector('.local-weather-status').textContent='Прогноз пока недоступен';
  });
 }
  function termKey(s){return s?.academic_year?s.academic_year+'-'+s.semester:'none'}
 function termDates(s){return !s?.academic_year?'':s.semester===1?'Сентябрь — декабрь '+s.academic_year:'Январь — май '+(s.academic_year+1)}
 function termTitle(s){return s?.academic_year?s.semester+'-й семестр · '+termDates(s).toLowerCase():'Без семестра'}
 function archiveTerms(){
  const map=new Map();
  for(const s of subjects.filter(s=>s.archived_at)){
   const key=termKey(s);if(!map.has(key))map.set(key,[]);map.get(key).push(s)
  }
  return [...map].sort(([a],[b])=>a==='none'?1:b==='none'?-1:b.localeCompare(a))
 }
 function termFilter(){
  const k=params.get('term');return page==='archive'&&k&&archivedKeys.has(k)?k:''
 }
 function archiveIndex(){
  const groups=archiveTerms(),current=termFilter(),count=id=>lecturesBySubject.get(id)?.length||0;
  let year=null;
  return '<div class="ar-title"><h1>Архив</h1>'+(current&&groups.length>1?'<a class="term-back" href="index.html?view=archive">← Все семестры</a>':'')+'</div>'+
   '<section class="ar-periods" aria-label="Семестры">'+groups.filter(([k])=>!current||current===k).map(([k,items],i)=>{
    const row=items[0],y=row.academic_year,total=items.reduce((n,s)=>n+count(s.id),0);
    const heading=y&&y!==year?'<h2>'+y+'–'+(y+1)+' <span>учебный год</span></h2>':'';
    year=y;
    const href='index.html?view=archive&amp;term='+k;
    const tile=(id,name,n)=>`<a href="${href}${id?'&amp;subject='+id:''}" data-ar-id="${id}" data-ar-key="${k}"><span>${name}</span><b aria-label="${number(n,['лекция','лекции','лекций'])}">${n}</b></a>`;
    return heading+`<details class="ar-period" ${(selected?items.some(s=>s.id===selected):!i)?'open':''}>
    <summary><div><strong>${y?row.semester+'-й семестр':'Без семестра'}</strong><span>${termDates(row)}</span></div>
    <small>${number(items.length,['предмет','предмета','предметов'])} · ${number(total,['лекция','лекции','лекций'])}</small>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>
    <div class="ar-subjects">${tile('',groups.length>1?'Весь семестр':'Все предметы',total)}${items.map(s=>tile(s.id,esc(s.name),count(s.id))).join('')}</div></details>`
   }).join('')+'</section>'
 }
 function byTerm(list,savedIds,match){
  const ids=subjectById,buckets=new Map();
  for(const l of list){const s=ids.get(l.subject_id),key=termKey(s);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(l)}
  if(buckets.size<2)return dateGroups(list,savedIds,match);
  return [...buckets.values()].map(items=>'<h2 class="term-divider">'+termTitle(ids.get(items[0].subject_id))+'</h2>'+dateGroups(items,savedIds,match)).join('')
 }
 function noCurrent(title){
  selected='';syncPdfExport();document.title=title+' — Материалы занятий';
  const archived=subjects.some(s=>s.archived_at);
  $('#main').innerHTML=`<div class="page-head"><h1>${title}</h1></div><section class="term-empty"><span>${icon('archive')}</span><h2>Сейчас нет активных предметов</h2><p>${closed('archive')?'Архив временно закрыт. '+esc(closed('archive')):archived?'Предметы прошлых семестров и все их лекции можно посмотреть в архиве.':'Новые предметы и лекции появятся здесь после публикации.'}</p>${archived&&!closed('archive')?'<a class="btn primary" href="index.html?view=archive">Перейти в архив '+icon('arrow')+'</a>':''}</section>`
 }
function library(){
  if(page==='library'&&!subjects.some(s=>!s.archived_at))return noCurrent('Все лекции');
  const archived=page==='archive',saved=page==='saved';
  const prior=saved?storage.get('lecture-favorites',[]):[];
  const selectable=saved&&prior?.length?new Set(lectures.map(lecture=>lecture.id)):null;
  const localFavorites=(Array.isArray(prior)?[...new Set(prior)]:[]).filter(id=>selectable?.has(id)&&!favoriteIds.includes(id));

  const listedSubjects=subjects.filter(s=>saved||!!s.archived_at===archived&&(!termFilter()||termKey(s)===termFilter()));
  const labelFor=s=>s.name+(s.archived_at&&!termFilter()?' · '+termTitle(s):'');
  const sectionLectures=lectures.filter(belongsToSection);
  document.title=(archived?'Архив':saved?'Избранное':'Все лекции')+' — Материалы занятий';
  const view=UI.beginList(); selected=params.get('subject')||(params.get('view')==='military'?subjects.find(s=>s.name.trim().toLocaleLowerCase('ru')==='военная кафедра')?.id:'')||(archived&&termFilter()?'':view.subject)||''; search=view.search||''; tasksOnly=view.tasksOnly===true;visibleLimit=Math.max(40,Number(view.visibleLimit)||40);if(selected&&!listedSubjects.some(s=>s.id===selected))selected='';
  $('#main').innerHTML=`${archived?archiveIndex():`<div class="page-head library-heading ${saved||archived?'saved-heading':''} ${archived?'archive-heading':''}"><div class="hero-lead">${saved?'<div class="eyebrow"><span class="section-dot" aria-hidden="true"></span>Личная подборка</div>':''}<h1>${archived?'Архив':saved?'Избранное':'Материалы занятий'}</h1>${archived?'<p>Выберите семестр или откройте нужный предмет.</p>':''}${saved?'<p>Всё, к чему хочется вернуться. Сохранено в аккаунте.</p>'+(localFavorites.length?'<button class="btn" type="button" id="favorite-import">Перенести избранное из этого браузера</button>':'')+'':''}${!saved?`<div class="library-counts"><span><b>${sectionLectures.length}</b> ${number(sectionLectures.length,['лекция','лекции','лекций']).split(' ').slice(1).join(' ')}</span><span><b>${listedSubjects.length}</b> ${number(listedSubjects.length,['предмет','предмета','предметов']).split(' ').slice(1).join(' ')}</span></div>`:''}</div>${resumeCard(sectionLectures)}${saved||archived?'':localWeatherMarkup()}</div>`}<section class="library-browser" aria-label="Список лекций"><div class="filter-panel"><div class="toolbar"><div class="search-field" role="search"><span class="search-symbol" aria-hidden="true">${icon('search')}</span><input id="search" type="search" maxlength="160" placeholder="${archived?'Поиск в архиве':'Поиск по лекциям и текстам'}" aria-label="Поиск по теме, словам и тексту лекций" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-controls="list" aria-describedby="search-description"><span class="search-shortcut" aria-hidden="true">/</span><button id="clear-search" class="search-dismiss" type="button" aria-label="Очистить поиск" hidden>${icon('close')}</button></div><button class="btn library-filter-toggle" id="library-filter-toggle" type="button" aria-expanded="false" aria-controls="library-filter-options">${icon('settings')}<span>Фильтры</span><span id="filter-total" hidden></span></button></div><div class="library-filter-options" id="library-filter-options"><div class="custom-select-wrap library-sort"><select id="sort" aria-label="Сортировка"><option value="new">Сначала новые</option><option value="old">Сначала ранние</option></select>${icon('chevron')}</div><div class="mobile-subject-field custom-select-wrap"><select id="mobile-subject" aria-label="Предмет"><option value="">Все предметы</option>${listedSubjects.map(s=>`<option value="${esc(s.id)}">${esc(labelFor(s))}</option>`).join('')}</select>${icon('chevron')}</div><div class="chips-shell"><button class="chip-scroll chip-scroll-prev" type="button" aria-label="Предыдущие предметы">${icon('back')}</button><div class="chips" role="region" tabindex="0" aria-label="Фильтр по предмету. Прокрутите, чтобы увидеть остальные предметы"><button class="chip ${!selected?'active':''}" data-subject="" aria-pressed="${!selected}">Все предметы</button>${listedSubjects.map(s=>`<button class="chip ${s.name.trim().toLocaleLowerCase('ru')==='военная кафедра'?'chip-military':''} ${selected===s.id?'active':''}" data-subject="${esc(s.id)}" aria-pressed="${selected===s.id}">${s.name.trim().toLocaleLowerCase('ru')==='военная кафедра'?icon('shield'):''}${esc(labelFor(s))}</button>`).join('')}</div><button class="chip-scroll chip-scroll-next" type="button" aria-label="Следующие предметы">${icon('arrow')}</button></div><div class="library-quick-filters"><button type="button" class="task-filter" id="tasks-only" aria-pressed="${tasksOnly}">${icon('book')}<span>С заданием</span><span class="task-total">${sectionLectures.filter(hasTask).length}</span></button><span class="search-hint" id="search-description">Ищет во всех текстах и подписях к фото</span></div></div></div><div class="results-line"><button class="text-button reset-filters" id="reset-filters" type="button" hidden>Сбросить фильтры</button><span id="list-caption">Хронология</span><div class="results-actions"><span id="result-count" aria-live="polite"></span><button id="collapse-days" class="text-button" type="button">Свернуть дни</button></div></div>${!saved?pdfContext():''}<div id="list"></div><div class="load-more" id="load-more-wrap" hidden><span id="shown-count"></span><button class="btn" type="button" id="load-more">Показать ещё</button></div></section>`;
  startLocalWeather($('.local-weather'));
  bindPdfExport();
  if(archived){
   $('.chips-shell')?.remove();
   $('#main .library-browser').classList.add('ar-browser');
  }else initSubjectScroll();
  const filterToggle=$('#library-filter-toggle'),filterPanel=$('.filter-panel');
  filterToggle.onclick=()=>{const open=filterToggle.getAttribute('aria-expanded')!=='true';filterToggle.setAttribute('aria-expanded',String(open));filterPanel.classList.toggle('filters-expanded',open)};
  $('#mobile-subject').value=selected;
  $('#mobile-subject').onchange=e=>{selected=e.target.value;document.querySelectorAll('[data-subject]').forEach(b=>{const on=b.dataset.subject===selected;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});drawList(true)};
  $('#tasks-only').onclick=()=>{tasksOnly=!tasksOnly;drawList(true)};
  $('#load-more').onclick=()=>{visibleLimit+=40;drawList(false,true)};
  $('#reset-filters').onclick=()=>{search='';selected='';if(archived&&params.has('subject')){const u=new URL(location.href);u.searchParams.delete('subject');params=u.searchParams;routePath=u.pathname+u.search;history.replaceState({...history.state,url:u.href},'',u.href)}tasksOnly=false;$('#search').value='';$('#sort').value='new';document.querySelectorAll('[data-subject]').forEach(b=>{const on=b.dataset.subject==='';b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});runSearch()};
  $('#search').value=search; $('#sort').value=view.sort||'new';
  let composing=false,searchTimer;const input=$('#search'),field=$('.search-field');
  field.addEventListener('click',e=>{if(e.target===field)input.focus({preventScroll:true})});
  let searchRun=0;
  const runSearch=async()=>{
   const run=++searchRun,q=searchKey(search);
   clearTimeout(searchTimer);
   if(!input.isConnected)return;
   try{
    const data=q?await loadSearchMatches(q,()=>run===searchRun&&input.isConnected&&!locked):null;
    if(run===searchRun&&input.isConnected&&!locked&&q===searchKey(search)){
     if(data)searchData={q,rows:data};
     drawList(true)
    }
   }catch{if(input.isConnected&&run===searchRun&&!locked)toast('Не удалось выполнить поиск. Повторите попытку.')}
   finally{if(input.isConnected&&run===searchRun){field.classList.remove('is-searching');$('#list').setAttribute('aria-busy','false')}}
  };
  const importer=$('#favorite-import');
  if(importer)importer.onclick=async()=>{
   if(locked||importer.disabled||!window.confirm('Перенести старые отметки из этого браузера в текущий аккаунт? Продолжайте только если эти отметки ваши.'))return;
   importer.disabled=true;
   try{
    if(!await loadFavorites())throw Error('favorites_unavailable');
    for(const id of localFavorites){
     if(locked)return;
     if(favoriteIds.includes(id))continue;
     await DB.rpc('lecture_favorites_v1',{p_lecture:id,p_saved:true});
     if(locked)return;
     favoriteIds.push(id)
    }
    importer.hidden=true;toast('Избранное перенесено');if(page==='saved')drawList()
   }catch{if(!locked){toast('Не все отметки удалось перенести. Можно повторить.');if(page==='saved')drawList()}}
   finally{importer.disabled=false}
  };
  const updateSearch=()=>{++searchRun;search=input.value;UI.searchState(search);clearTimeout(searchTimer);field.classList.add('is-searching');$('#list').setAttribute('aria-busy','true');searchTimer=setTimeout(runSearch,160)};
  input.addEventListener('compositionstart',()=>{++searchRun;composing=true;clearTimeout(searchTimer);field.classList.remove('is-searching');$('#list').setAttribute('aria-busy','false')});
  input.addEventListener('compositionend',()=>{composing=false;updateSearch()});
  input.addEventListener('input',()=>{if(!composing)updateSearch()});
  $('#clear-search').onclick=()=>{input.value='';search='';UI.searchState('');runSearch();input.focus({preventScroll:true})};
  input.addEventListener('keydown',e=>{if(e.isComposing||composing)return;if(e.key==='Escape'&&input.value){e.preventDefault();$('#clear-search').click()}else if(e.key==='Enter'){e.preventDefault();search=input.value;runSearch()}});
  $('#sort').onchange=drawList;
  document.querySelectorAll('[data-subject]').forEach(b=>b.onclick=()=>{selected=b.dataset.subject;document.querySelectorAll('[data-subject]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});drawList()});SearchUI.init(archived?['sort']:['sort','mobile-subject']);if(search.trim())runSearch();else drawList();
 }
 // A page boundary may fall inside a day. Rebuild just that day so pair order
 // and counts match a single render, preserving the existing month heading.
 const previousRows=new WeakMap();
 function appendDays(host,rows,savedIds){
  const prior=previousRows.get(host),tail=host.lastElementChild;
  if(!prior?.length||rows.length<=prior.length||!tail?.matches('details.date-group'))return false;
  if(!prior.every((item,i)=>item===rows[i]))return false;
  let start=prior.length;
  const day=tail.dataset.date;
  if(!day||rows[start-1].lecture_date!==day||!rows[start].lecture_date)return false;
  while(start>0&&rows[start-1].lecture_date===rows[prior.length].lecture_date)start--;
  const html=dateGroups(rows.slice(start),savedIds,null,day.slice(0,7));
  if(start<prior.length)tail.remove();
  host.insertAdjacentHTML('beforeend',html);
  return true;
 }
 function drawList(animate=false,extend=false){
  syncPdfExport();
  SearchUI.sync();UI.searchState(search);const filtered=!!(search.trim()||selected||tasksOnly);$('#tasks-only').setAttribute('aria-pressed',String(tasksOnly));const signature=JSON.stringify([search,selected,tasksOnly,$('#sort')?.value]);if(lastFilter&&lastFilter!==signature)visibleLimit=40;lastFilter=signature;$('#reset-filters').hidden=!filtered;$('#list-caption').hidden=filtered;
  const q=searchKey(search);
  const savedIds=new Set(favorites());
  const source=selected?(lecturesBySubject.get(selected)||[]):lectures;
  let list=source.filter(l=>{
   if(!belongsToSection(l))return false;
   if(page==='saved'&&!savedIds.has(l.id))return false;
   if(tasksOnly&&!hasTask(l))return false;
   if(selected&&l.subject_id!==selected)return false;
   if(!q)return true;
   const hit=searchData?.q===q?searchData.rows.get(l.id):null;
   if(!hit)return false;
   return true;
  });
  const oldest=$('#sort')?.value==='old';
  if(oldest)list.reverse();
  if(page==='archive'){
   const terms=archiveTerms();
   const order=new Map(terms.flatMap(([,items],i)=>items.map(s=>[s.id,i])));
   list.sort((a,b)=>(order.get(a.subject_id)-order.get(b.subject_id))*(oldest?-1:1));
   const key=termFilter(),single=terms.length===1;
   document.querySelectorAll('.ar-subjects a').forEach(a=>a.setAttribute('aria-current',String(a.dataset.arId===selected&&(!!selected||single||key===a.dataset.arKey))));
   $('#search').placeholder=selected?'Поиск по предмету':key?'Поиск по семестру':'Поиск в архиве';
   $('#list-caption').textContent='Лекции'
  }
  const misses=l=>Number(searchData?.rows.get(l.id)?.missing)||0;
  if(q)list.sort((a,b)=>misses(a)-misses(b));
  const mobileSubject=$('#mobile-subject');if(mobileSubject)mobileSubject.value=selected;
  const filterTotal=$('#filter-total'),activeFilters=Number(!!selected)+Number(tasksOnly)+Number($('#sort')?.value==='old');if(filterTotal){filterTotal.hidden=!activeFilters;filterTotal.textContent=activeFilters;}
  $('#result-count').textContent=number(list.length,page==='archive'?['лекция','лекции','лекций']:['занятие','занятия','занятий']);
  const shown=list.slice(0,visibleLimit);
  const match=q?SiteSearch.compile(q):null;
  const host=$('#list');
  const chronological=!q&&(page!=='archive'||!!termFilter()||!!selected||archiveTerms().length<2);
  if(!extend||!chronological||!appendDays(host,shown,savedIds))host.innerHTML=list.length?(q?[0,1]:[0]).map(n=>{
   const rows=q?shown.filter(l=>misses(l)===n):shown;
   return rows.length? (n?'<h2 class="term-divider">Без одного слова</h2>':'')+(page==='archive'?byTerm:dateGroups)(rows,savedIds,match):'';
  }).join(''):page==='archive'&&!lectures.some(belongsToSection)?empty(archiveTerms().length?'Пока нет опубликованных лекций':'Архив пока пуст','Здесь появятся материалы завершённых предметов.','<a class="btn" href="index.html">Все лекции</a>'):empty(page==='saved'&&!favorites().length?'Пока ничего не сохранено':'Лекции не найдены',page==='saved'&&!favorites().length?'Нажмите на звёздочку рядом с лекцией.':lectures.length?'Попробуйте другой запрос или выберите все предметы.':'Когда владелец опубликует материалы, они появятся здесь.');
  if(chronological)previousRows.set(host,shown);else previousRows.delete(host);
  $('#load-more-wrap').hidden=list.length<=visibleLimit;$('#shown-count').textContent=`Показано ${Math.min(visibleLimit,list.length)} из ${list.length}`;$('#list').dataset.visibleLimit=visibleLimit;
  bindSave();UI.listRendered();if(animate===true)UI.searchResults();
 }
 function subjectPage(){if(!subjects.some(s=>!s.archived_at))return noCurrent('Предметы');const activeSubjects=subjects.filter(s=>!s.archived_at);document.title='Предметы — материалы занятий';$('#main').innerHTML=`<div class="page-head collection-heading"><div class="eyebrow"><span class="section-dot" aria-hidden="true"></span>По дисциплинам</div><h1>Предметы<span class="heading-period" aria-hidden="true">.</span></h1><p>Каждая тема — на своём месте.</p></div>${activeSubjects.length?`<div class="subjects-grid">${activeSubjects.map((s,i)=>{const items=lecturesBySubject.get(s.id)||[],n=items.length;const latest=items[0]?.lecture_date;return `<a class="subject-card ${s.name.trim().toLocaleLowerCase('ru')==='военная кафедра'?'military-card':''}" data-tone="${i%3}" href="index.html?subject=${encodeURIComponent(s.id)}"><div class="subject-cover" aria-hidden="true"><span class="subject-number">${String(i+1).padStart(2,'0')}</span><span class="subject-orbit">${icon(s.name.trim().toLocaleLowerCase('ru')==='военная кафедра'?'shield':'book')}</span></div><h2>${s.archived_at?'<s>'+esc(s.name)+'</s>':esc(s.name)}</h2>${s.archived_at?'<p class="subject-last">Предмет завершён · Только чтение</p>':''}<p class="subject-last">${latest?'Последнее занятие · '+esc(date(latest,true)):'Материалы появятся здесь'}</p><div class="spread"><span>${number(n,['лекция','лекции','лекций'])}</span>${icon('arrow')}</div></a>`}).join('')}</div>`:empty('Предметов пока нет','Они появятся после добавления владельцем.')}`}
 async function loadLecture(query){
  const code=query.get('l');
  const id=query.get('id');
  if(code!==null&&!/^[0-9a-z]{1,6}$/i.test(code))return null;
  const shortId=code===null ? null : parseInt(code,36);
  if(shortId!==null&&(shortId<1||shortId>2147483647))return null;
  if(shortId===null&&!id)return null;
  const key=shortId===null?'id':'short_id';
  const value=shortId===null?id:shortId;
  return (await DB.select('lectures','select=*&'+key+'=eq.'+encodeURIComponent(value)+'&published=eq.true&deleted_at=is.null'))[0]||null;
 }
 async function reader(lecture){
  const result=lecture===undefined?await loadLecture(params):lecture;
  if(locked)return;
  current=result;
  if(!current){
   $('#main').innerHTML=empty('Лекция недоступна','Возможно, она ещё не опубликована или была удалена.',`<a class="btn" href="index.html">Все лекции</a>`);
   return;
  }
  const l=current, archived=subjectArchived(l.subject_id);
  if(closed(archived?'archive':'library'))return blockedScreen(archived?'archive':'library');
  updateChrome('reader');paintSwitches();
  document.title=l.title+' — материалы занятий';
  $('#main').innerHTML=`<a class="back-link" href="${archived?'index.html?view=archive&amp;term='+termKey(subjectById.get(l.subject_id))+'&amp;subject='+l.subject_id:'index.html'}">${icon('back')} ${archived?'В архив':'Все лекции'}</a><div class="read-layout"><article><header class="reader-head"><span class="badge">${esc(sub(l.subject_id))}</span>${archived?'<span class="badge archived-reader-badge">'+termTitle(subjectById.get(l.subject_id))+'</span>':''}<h1>${esc(l.title)}</h1>${meta(l)}</header><div class="reader-controls"><div class="tabs" role="tablist" aria-label="Версия транскрипции"><button role="tab" id="tab-lecture" aria-controls="reading-text" aria-selected="true" data-mode="lecture" class="active">Лекция</button>${singleLecture(l)?'':`<button role="tab" id="tab-full" aria-controls="reading-text" aria-selected="false" data-mode="full">Полная транскрипция</button><button role="tab" id="tab-assignment" aria-controls="reading-text" aria-selected="false" data-mode="assignment">Задание</button><button role="tab" id="tab-extra" aria-controls="reading-text" aria-selected="false" data-mode="extra">Доп. материал</button>`}</div><div class="reader-tools"><button class="icon-btn" id="font-down" aria-label="Уменьшить текст">A-</button><button class="icon-btn" id="font-up" aria-label="Увеличить текст">A+</button><button class="icon-btn save-reader ${favorites().includes(l.id)?'saved':''}" data-save="${esc(l.id)}" aria-label="В избранное">${icon('star')}</button></div></div><div class="copy-text-bar"><span id="copy-version-label">Текст лекции</span><button class="btn" id="copy-reading" type="button"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M5 16H4V6a2 2 0 0 1 2-2h10v1"/></svg><span>Скопировать текст</span></button><span id="copy-status" class="sr-only" role="status" aria-live="polite"></span></div><div class="prose" id="reading-text" role="tabpanel" aria-labelledby="tab-lecture" tabindex="0"></div><div class="reading-end spread"><span>Конец материала</span><button class="btn ghost" id="scroll-top">Наверх</button></div></article><aside class="toc"><details open><summary>В этой лекции</summary><nav id="toc-links" aria-label="Оглавление"></nav></details></aside></div><div class="related-lectures" id="related-lectures" aria-label="Другие лекции по предмету"></div><div class="progress" id="reading-progress"></div>`;
  const related=(lecturesBySubject.get(l.subject_id)||[]).slice(0,3).filter(x=>x.id!==l.id).slice(0,2);
  $('#related-lectures').innerHTML=related.length?`<h2>Ещё по этому предмету</h2><div>${related.map(x=>`<a href="${lectureHref(x)}"><span>${date(x.lecture_date,true)}</span><strong>${esc(x.title)}</strong>${icon('arrow')}</a>`).join('')}</div>`:'';
  const reading=$('#reading-text'),copyButton=$('#copy-reading');
  for(const event of ['copy','cut','contextmenu','dragstart','selectstart'])reading.addEventListener(event,e=>{if(copyDisabled||locked)e.preventDefault()});
  copyButton.onclick=async()=>{
   if(copyButton.disabled||locked||copyDisabled)return;
   const text=Markdown.copyText(mode==='extra'?reading.querySelector('.extra-copy'):reading.querySelector('.single-lecture-text')||reading),version=mode;
   copyButton.disabled=true;
   try{
    let copied=false;
    if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);copied=true}catch{}}
    if(!copied){
     const area=document.createElement('textarea');area.value=text;area.readOnly=true;area.className='clipboard-buffer';area.setAttribute('aria-label','Копируемый текст');document.body.append(area);
     const x=scrollX,y=scrollY;
     try{area.focus({preventScroll:true});area.select();area.setSelectionRange(0,area.value.length);copied=document.execCommand('copy')}finally{area.remove();copyButton.focus({preventScroll:true});window.scrollTo(x,y)}
    }
    if(!copied)throw new Error('copy_failed');
    const message=version==='extra'?'Дополнительный текст скопирован':version==='assignment'?'Задание скопировано':version==='lecture'?'Текст лекции скопирован':'Полная транскрипция скопирована';
    if($('#copy-reading')===copyButton){$('#copy-status').textContent=message;toast(message);}
   }catch{if($('#copy-reading')!==copyButton)return;const message='Не удалось скопировать. Разрешите браузеру доступ к буферу обмена и попробуйте снова.';$('#copy-status').textContent=message;toast(message)}
   finally{if($('#copy-reading')===copyButton){const message=$('#copy-status').textContent;syncCopyButton();if(!copyDisabled)$('#copy-status').textContent=message}}
  };
  let font=Number(storage.get('lecture-font',19));if(!Number.isFinite(font))font=19;font=Math.min(24,Math.max(16,font));
  const setFont=()=>{$('#reading-text').style.fontSize=font+'px';storage.set('lecture-font',font)};
  $('#font-down').onclick=()=>{font=Math.max(16,font-1);setFont()};
  $('#font-up').onclick=()=>{font=Math.min(24,font+1);setFont()};
  setFont();
  $('#scroll-top').onclick=()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  document.querySelectorAll('[data-mode]').forEach(b=>{
   b.onclick=()=>{UI.saveReader();mode=b.dataset.mode;updateReaderUrl();drawText()};
   b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const modes=Array.from(document.querySelectorAll('[data-mode]'),tab=>tab.dataset.mode);const other=$(`[data-mode="${modes[(modes.indexOf(mode)+(e.key==='ArrowRight'?1:modes.length-1))%modes.length]}"]`);other.click();other.focus()}}
  });
  bindSave();
  mode=!singleLecture(l)&&['lecture','full','assignment','extra'].includes(params.get('mode'))?params.get('mode'):'lecture';
  updateReaderUrl();
  drawText();
 }
 function drawText(){if(!current||locked)return;window.Extras?.stopGallery?.();const text=mode==='extra'?current.extra_text:mode==='assignment'?current.assignment_text:mode==='lecture'?current.lecture_text:current.full_text;syncCopyButton();
  const host=$('#reading-text'),hasText=!!text?.trim();
  const html=hasText?Markdown.render(text):'';
  if(singleLecture(current)||mode==='extra'){
   const extra=mode==='extra',gallery=extra?'extra-gallery':'lecture-photo-gallery';
   const copy=extra?'<div class="extra-copy">'+html+'</div>':hasText?'<div class="single-lecture-text">'+html+'</div>':'';
   host.innerHTML=copy+'<div id="'+gallery+'"></div>';
   Extras.gallery($('#'+gallery),current.extra_images);
   if(!hasText&&!Extras.normalize(current.extra_images).length)host.innerHTML=extra?'<p class="muted">Дополнительные материалы пока не добавлены.</p>':'<p class="muted">Материал пока не добавлен.</p>';
  }else host.innerHTML=hasText?html:(mode==='assignment'?'<p class="muted">Задание пока не добавлено.</p>':'<p class="muted">Эта версия пока не добавлена.</p>');
  $('#reading-text').setAttribute('aria-labelledby','tab-'+mode);const words=$('#reading-text').innerText.trim().split(/\s+/).filter(Boolean).length;$('#copy-version-label').textContent=(mode==='extra'?'Доп. материал':mode==='assignment'?'Задание':mode==='lecture'?'Лекция':'Полная транскрипция')+(text?.trim()&&mode!=='assignment'?' · ≈ '+Math.max(1,Math.ceil(words/180))+' мин чтения':'');document.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1});const headings=Array.from($('#reading-text').querySelectorAll('h2,h3'));headings.forEach((h,i)=>h.id='reading-section-'+i);$('#toc-links').innerHTML=headings.map(h=>`<a class="${h.tagName==='H3'?'toc-subheading':''}" href="#${h.id}">${esc(h.textContent)}</a>`).join('')||'<span class="small muted">Нет разделов</span>';UI.readerRendered(current.id,mode,headings);if(deviceId)DB.rpc('log_lecture_view',{p_device_id:deviceId,p_lecture_id:current.id,p_mode:mode,p_ip:currentIp}).catch(()=>{})}
 let aboutDataCache=null;
 async function loadAbout(){
  if(aboutDataCache)return aboutDataCache;
  const rows=await DB.select('site_about','select=title,body,updated_at&id=eq.1');
  if(!rows?.[0])throw new Error('Описание ещё не опубликовано');
  aboutDataCache=rows[0];
  return aboutDataCache;
 }
 async function privacy(prepared){
  try{
   if(prepared?.error)throw prepared.error;
   const info=prepared?prepared.info:await loadAbout();
   if(page==='privacy'&&!locked)renderAbout(info);
  }catch{
   if(page!=='privacy'||locked)return;
   $('#main').innerHTML=empty('Не удалось загрузить описание','Попробуйте ещё раз через несколько секунд.','<button class="btn" id="about-retry">Повторить</button>');
   $('#about-retry').onclick=()=>privacy();
  }
 }
 function renderAbout(info){
  document.title=info.title+' — материалы занятий';
  const description=String(info.body||'').trim();
  const body=description&&!/^(?:\.{3,}|…)$/.test(description)?description:'Здесь собраны материалы занятий по разным предметам: лекции, полные транскрипции, задания и дополнительные материалы. Найти нужное можно по предмету, дате или словам из текста.';
  $('#main').innerHTML=`<div class="about-layout"><a class="back-link" href="index.html">${icon('back')} К материалам</a><header class="about-heading"><span class="eyebrow">От автора</span><h1>${esc(info.title)}</h1></header><article class="prose about-copy">${Markdown.render(body)}</article></div>`;
 }


 /* ─── Fingerprint ─── */
 async function buildFingerprint(){return 'auth:'+DB.session.user.id}

 /* ─── Сбор технических данных ─── */
 function getDeviceInfo(){
  const ua=navigator.userAgent;
  let os='';
  if(/Windows/i.test(ua))os='Windows';
  else if(/iPhone|iPad/i.test(ua))os='iOS';
  else if(/Android/i.test(ua))os='Android';
  else if(/Mac OS X/i.test(ua))os='macOS';
  else if(/Linux/i.test(ua))os='Linux';
  else os='Other';
  let browser='';
  if(/Edg\//i.test(ua))browser='Edge';
  else if(/OPR\//i.test(ua)||/Opera/i.test(ua))browser='Opera';
  else if(/YaBrowser/i.test(ua))browser='Яндекс';
  else if(/Chrome/i.test(ua))browser='Chrome';
  else if(/Safari/i.test(ua))browser='Safari';
  else if(/Firefox/i.test(ua))browser='Firefox';
  else browser='Other';
  const isTouch='ontouchstart' in window||navigator.maxTouchPoints>0;
  const isCoarse=matchMedia('(pointer:coarse)').matches;
  let deviceType='desktop';
  if(isCoarse){
   if(/tablet|ipad|playbook|silk/i.test(ua)||(screen.width>=768&&screen.height>=768))deviceType='tablet';
   else deviceType='mobile';
  }
  return{
   ua:ua.slice(0,512),
   os,browser,
   deviceType,
   screen:screen.width+'x'+screen.height,
   lang:(navigator.languages||[navigator.language]).slice(0,3).join(','),
   timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'',
   referrer:(document.referrer||'').slice(0,500),
   entryPage:(location.pathname+location.search).slice(0,500),
   hwCores:navigator.hardwareConcurrency||null,
   deviceMem:navigator.deviceMemory>=1?Math.round(navigator.deviceMemory):null,
   dark:matchMedia('(prefers-color-scheme:dark)').matches,
   touch:isTouch
  };
 }

 /* ─── Получение IP и Geo с мульти-фоллбэком (CORS + HTTPS) ─── */
 async function fetchGeo(){
  // 1. Попытка через ipwho.is (бесплатный, HTTPS, CORS, подробное гео)
  try{
   const r=await fetch('https://ipwho.is/',{signal:AbortSignal.timeout(3500)});
   if(r.ok){
    const d=await r.json();
    if(d&&d.success!==false&&d.ip){
     return{ip:d.ip||'',country:d.country||'',countryCode:d.country_code||'',city:d.city||'',isp:d.connection?.isp||d.connection?.org||''};
    }
   }
  }catch(e){}

  // 2. Попытка через freeipapi.com (запасной geo)
  try{
   const r=await fetch('https://freeipapi.com/api/json',{signal:AbortSignal.timeout(3500)});
   if(r.ok){
    const d=await r.json();
    if(d&&d.ipAddress){
     return{ip:d.ipAddress||'',country:d.countryName||'',countryCode:d.countryCode||'',city:d.cityName||'',isp:''};
    }
   }
  }catch(e){}

  // 3. Гарантированный резерв: ipify.org (только чистый IP)
  try{
   const r=await fetch('https://api.ipify.org?format=json',{signal:AbortSignal.timeout(3000)});
   if(r.ok){
    const d=await r.json();
    if(d&&d.ip)return{ip:d.ip,country:'',countryCode:'',city:'',isp:''};
   }
  }catch(e){}

  return{ip:'',country:'',countryCode:'',city:'',isp:''};
 }

 /* ─── Основной трекинг ─── */
 async function track(){
  const fingerprint=await buildFingerprint();
  const dev=getDeviceInfo();
  const geo={ip:'',country:'',countryCode:'',city:'',isp:''};
  currentIp=geo.ip;

  const result=await DB.rpc('upsert_device',{
   p_fingerprint:fingerprint,
   p_ip:geo.ip,
   p_country:geo.country,
   p_country_code:geo.countryCode,
   p_city:geo.city,
   p_isp:geo.isp,
   p_ua:dev.ua,
   p_device_type:dev.deviceType,
   p_os:dev.os,
   p_browser:dev.browser,
   p_screen:dev.screen,
   p_lang:dev.lang,
   p_timezone:dev.timezone,
   p_referrer:dev.referrer,
   p_entry_page:dev.entryPage,
   p_hw_cores:dev.hwCores,
   p_device_mem:dev.deviceMem,
   p_dark:dev.dark,
   p_touch:dev.touch
  });

  if(locked)return;
  if(result?.blocked){lock();return}
  if(!result?.device_id)throw new Error('Не удалось зарегистрировать сессию');
  deviceId=result.device_id;
  fetchGeo().then(async g=>{if(locked||!g.ip)return;currentIp=g.ip;await DB.rpc('update_device_network',{p_device_id:deviceId,p_ip:g.ip,p_country:g.country,p_country_code:g.countryCode,p_city:g.city,p_isp:g.isp})}).catch(()=>{});

  // Count time while a page is visible; the database timestamps each transition.
  const presenceId=crypto.randomUUID();
  let presenceQueue=Promise.resolve();
  const tick=visible=>{if(!deviceId||locked)return Promise.resolve();presenceQueue=presenceQueue.catch(()=>{}).then(()=>DB.rpc('device_presence_tick',{p_device_id:deviceId,p_session_id:presenceId,p_visible:visible}));return presenceQueue};
  await tick(!document.hidden);
  if(locked)return;
  tracking=setInterval(()=>{if(deviceId&&!locked&&!document.hidden)tick(true).catch(()=>{})},15000);
  document.addEventListener('visibilitychange',()=>{tick(!document.hidden).catch(()=>{})});
  window.addEventListener('pagehide',()=>{if(!deviceId||locked)return;DB.request('/rest/v1/rpc/device_presence_tick',{method:'POST',keepalive:true,body:JSON.stringify({p_device_id:deviceId,p_session_id:presenceId,p_visible:false})}).catch(()=>{})});

 }

 window.addEventListener('site-paused',()=>{window.Extras?.stopGallery?.();stopRouteMotion();closeMobileMore();window.Together?.leave();window.TransferPage?.shutdown();window.VaultPage?.close();window.Chats?.close();locked=true;syncPdfExport();clearInterval(poll);clearInterval(tracking);clearTimeout(accessExpiry);lecturesBySubject.clear();searchData=null;chatWarmup=null;lectures=[];current=null});
 for(const type of ['copy','cut'])document.addEventListener(type,e=>{
  if(!copyDisabled&&!locked)return;
  const reading=$('#reading-text'),selection=window.getSelection();
  if(reading&&selection?.rangeCount&&selection.getRangeAt(0).intersectsNode(reading))e.preventDefault()
 });
 window.addEventListener('session-lost',()=>endSession('Сессия завершена','Обновите страницу, чтобы снова открыть материалы.','<button class="btn" onclick="location.reload()">Обновить</button>'));
 const availabilityReady=SiteAvailability.start();
 hintFeature(page);

 document.body.dataset.page=page;
 shell();bindMobileMore();
 // Content is never rendered from cache before server-side authorization.
 let cached=null;
 try{sessionStorage.removeItem(CATALOG_CACHE)}catch{}
 document.body.classList.add('awaiting-access');

 try{
  await availabilityReady;
  if(locked)return;
  await DB.ensureVisitor();
  if(locked)return;
  await NameGate.ensure();
  if(locked)return;
  const readerAccess=await VisitorAccess.ensure();
  if(locked)return;
  copyDisabled=readerAccess.copy_disabled===true;
  const relogin=$('.reader-relogin');
  if(!readerAccess.admin){
   relogin.hidden=false;
   relogin.onclick=async()=>{
    window.Together?.leave();window.TransferPage?.shutdown();if(page==='vault')VaultPage.lock();
    relogin.disabled=true;
    try{
     await DB.rpc('reader_sign_out');
     DB.forgetReader();
     location.reload();
    }catch(error){
     toast(errorText(error));
     relogin.disabled=false;
    }
   };
  }
  profile=await DB.profile();
  if(locked)return;
  if(profile.blocked){lock();return}
  // Both checks must finish before loading any materials.
  await Promise.all([
   track().catch(e=>{if(/blocked|access_denied/.test(e.message)){lock();return}toast('Связь со статистикой временно недоступна.')}),
   refreshSwitches()
  ]);
  if(locked)return;
  accessReady=true;
  const pollSections=()=>{if(!locked&&(!document.hidden||['transfer','together','chats'].includes(page)))refreshSwitches().catch(()=>{})};
  setInterval(pollSections,10000);document.addEventListener('visibilitychange',pollSections);

  let initialLecture;
  if(!closed(page)){
   if(page==='reader')[,initialLecture]=await Promise.all([loadCatalog(),loadLecture(params)]);
   else if(needsCatalog(page))await loadCatalog();
   else await loadFeature(page);
  }
  if(locked)return;
  // Do not persist lecture text in browser storage.


  let checkingAccess=false;
  function reloadForLogin(){
   window.Together?.leave();window.TransferPage?.shutdown();stopRouteMotion();locked=true;syncPdfExport();
   clearInterval(poll);
   clearInterval(tracking);
   clearTimeout(accessExpiry);
   document.documentElement.classList.add('access-boot');
   location.reload();
  }
  function scheduleExpiry(access){
   clearTimeout(accessExpiry);
   if(Number.isFinite(access.remaining_ms)){
    accessExpiry=setTimeout(reloadForLogin,Math.max(0,access.remaining_ms));
   }
  }
  async function checkReaderAccess(){
   if(document.hidden||locked||checkingAccess)return;
   checkingAccess=true;
   try{
    const access=await VisitorAccess.status();
    if(locked)return;
    if(!access?.allowed){reloadForLogin();return}
    const nextCopyDisabled=access.copy_disabled===true;
    if(copyDisabled!==nextCopyDisabled){copyDisabled=nextCopyDisabled;pdfModule?.closeSubjectPdf();syncCopyButton();syncPdfExport()}
    scheduleExpiry(access);
   }catch{ /* Retry on the next check. The local deadline stays in place. */ }
   finally{checkingAccess=false}
  }
  scheduleExpiry(readerAccess);
  poll=setInterval(checkReaderAccess,20000);
  document.addEventListener('visibilitychange',checkReaderAccess);
  window.addEventListener('online',checkReaderAccess);

  if(!cached){
   if(closed(page))blockedScreen(page);
   else if(page==='subjects')subjectPage();
   else if(page==='reader')await reader(initialLecture);
   else if(page==='privacy')await privacy();
   else if(page==='together')Together.open($('#main'));
   else if(page==='transfer')TransferPage.open($('#main'));
   else if(page==='docs')openWriter();
   else if(page==='vault')VaultPage.open($('#main'));
   else if(page==='chats')await Chats.open($('#main'));
   else {library();if($('#list'))UI.restoreList(true);}
   if(locked)return;
   document.body.classList.remove('awaiting-access');document.documentElement.classList.remove('access-boot');
   UI.ready();
  }
 }catch(e){if(!cached&&!locked)fail(e)}

 document.addEventListener('click',ev=>{
  if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
  const a=ev.target.closest('a[href]');
  if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
  const rawHref=a.getAttribute('href');
  if(!rawHref||rawHref.startsWith('#')||rawHref.startsWith('mailto:')||rawHref.startsWith('tel:')||rawHref.startsWith('javascript:'))return;
  let target;
  try{target=new URL(a.href,location.href)}catch{return}
  if(target.protocol!==location.protocol)return;
  if(location.protocol!=='file:'&&target.origin!==location.origin)return;
  if(location.protocol==='file:'){
   const curDir=location.pathname.slice(0,location.pathname.lastIndexOf('/'));
   const targetDir=target.pathname.slice(0,target.pathname.lastIndexOf('/'));
   if(curDir!==targetDir)return;
  }
  if(target.pathname.includes('/admin/'))return;
  const isAppUrl=target.pathname.slice(0,target.pathname.lastIndexOf('/')+1)===location.pathname.slice(0,location.pathname.lastIndexOf('/')+1)&&/^(?:(?:index|lecture|subjects|saved|privacy|chats|vault)\.html)?$/.test(target.pathname.split('/').pop());
  if(!isAppUrl)return;
  ev.preventDefault();
  navigateTo(target.href);
 });

 // Horizontal touch gestures stay within the three pinned routes.
 const swipeSurface=$('#main');
 let sectionSwipe=null;
 function swipeTarget(dx){
  const links=Array.from(document.querySelectorAll('.mobile-nav>a'));
  const active=links.findIndex(link=>link.getAttribute('aria-current')==='page');
  if(active<0)return page==='reader'&&dx>0?$('.mobile-more-links a[href="index.html?view=archive"]'):null;
  return page==='reader'&&dx>0?links[active]:links[active+(dx<0?1:-1)];
 }
 function hintLink(event){
  if(!accessReady||locked)return;
  const link=event.target.closest?.('.side-nav a[href],.mobile-nav a[href],.mobile-more-links a[href]');
  if(!link||link.contains(event.relatedTarget))return;
  const name=resolvePage(link.href).page;
  if(!closed(name))hintFeature(name);
 }
 document.addEventListener('pointerover',hintLink,{passive:true});
 document.addEventListener('focusin',hintLink);
 document.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  if(event.target.closest('.side-nav a[href="chats.html"],.mobile-nav a[href="chats.html"]'))warmChats();
  else hintLink(event);
 },{passive:true});
 swipeSurface.addEventListener('touchstart',event=>{
  sectionSwipe=null;
  if(locked||!accessReady||event.touches.length!==1||!$('.mobile-nav')?.getClientRects().length)return;
  if(event.defaultPrevented||event.target.closest('.wg-root,input,textarea,select,dialog,[contenteditable],.chips,.table-scroll,.tabs,.chat-post'))return;
  if(window.getSelection()?.type==='Range')return;
  const touch=event.touches[0];
  if(touch.clientX<24||touch.clientX>innerWidth-24)return;
  sectionSwipe={id:touch.identifier,x:touch.clientX,y:touch.clientY,route:routePath,horizontal:false};
 },{passive:true});
 swipeSurface.addEventListener('touchmove',event=>{
  const swipe=sectionSwipe;
  if(!swipe)return;
  const touch=event.touches[0];
  if(event.touches.length!==1||touch.identifier!==swipe.id){sectionSwipe=null;return}
  const x=Math.abs(touch.clientX-swipe.x),y=Math.abs(touch.clientY-swipe.y);
  if(!swipe.horizontal){
   if(y>12&&y>=x){sectionSwipe=null;return}
   if(x<16||x<y*1.5)return;
   swipe.horizontal=true;
   if(swipeTarget(touch.clientX-swipe.x)?.getAttribute('href')==='chats.html')warmChats();
  }
 },{passive:true});
 swipeSurface.addEventListener('touchend',event=>{
  const swipe=sectionSwipe;
  sectionSwipe=null;
  if(!swipe?.horizontal||swipe.route!==routePath||event.touches.length)return;
  const touch=Array.from(event.changedTouches).find(item=>item.identifier===swipe.id);
  if(!touch)return;
  const x=touch.clientX-swipe.x,y=touch.clientY-swipe.y;
  if(Math.abs(x)<Math.max(64,Math.min(104,innerWidth*.18))||Math.abs(x)<Math.abs(y)*1.5)return;
  const destination=swipeTarget(x);
  if(destination?.hasAttribute("href"))void navigateTo(destination.href,{swipe:Math.sign(x)});
 },{passive:true});
 swipeSurface.addEventListener('touchcancel',()=>{sectionSwipe=null},{passive:true});

 window.addEventListener('popstate',()=>{
  if(location.pathname+location.search===routePath){++navigationId;UI.followHash();return}
  navigateTo(location.href,{pop:true});
 });

 window.addEventListener('pagehide',stopRouteMotion);

 window.addEventListener('offline',()=>toast('Нет интернета. Новые материалы пока не загрузятся.'));
})();



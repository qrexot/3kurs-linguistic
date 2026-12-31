'use strict';
window.UI=(()=>{
 const {$,esc,icon,storage}=App;const page=document.body.dataset.page;
 const viewKey=()=>'lecture-view:'+document.body.dataset.page+':'+(new URLSearchParams(location.search).get('subject')||'');
 const get=(k,d={})=>{try{return JSON.parse(sessionStorage.getItem(k))||d}catch{return d}};
 const set=(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}};
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let initialList=true,restoreFrame=0,restoreInnerFrame=0,anchorFrame=0,readerId=null,readerMode=null,readingReady=false,readerTimer,progressFrame=0;
 let activeListKey=viewKey();
 const listState=()=>get(activeListKey);
 function beginList(){activeListKey=viewKey();initialList=true;return listState()}
 function announce(text){let live=$('#ui-announcement');if(!live){live=document.createElement('div');live.id='ui-announcement';live.className='sr-only';live.role='status';document.body.append(live)}live.textContent=text}
 function saveList(){if(!$('#search'))return;const old=listState();set(activeListKey,{...old,search:$('#search').value,sort:$('#sort').value,subject:$('.chip.active')?.dataset.subject||'',tasksOnly:$('#tasks-only')?.getAttribute('aria-pressed')==='true',visibleLimit:Number($('#list')?.dataset.visibleLimit)||40,y:scrollY})}
 function restoreList(immediate=false){
  const state=listState();
  cancelAnimationFrame(restoreFrame);cancelAnimationFrame(restoreInnerFrame);
  const restore=()=>{window.scrollTo({top:state.y||0,behavior:'instant'});initialList=false};
  if(immediate)restore();
  else restoreFrame=requestAnimationFrame(()=>{restoreInnerFrame=requestAnimationFrame(restore)});
 }
 function listRendered(){
  const state=listState(),closed=new Set(state.closed||[]),query=$('#search')?.value.trim();
  const groups=[...document.querySelectorAll('.date-group')],button=$('#collapse-days');
  function updateCollapse(){
   if(!button)return;
   button.hidden=!groups.length;
   const label=groups.some(x=>x.open)?'Свернуть дни':'Развернуть дни';
   if(button.textContent!==label)button.textContent=label;
   button.setAttribute('aria-label',label);
  }
  function remember(changed){
   if(!query){
    const next=listState(),days=new Set(next.closed||[]);
    for(const group of changed){
     if(group.open)days.delete(group.dataset.date);else days.add(group.dataset.date);
    }
    set(activeListKey,{...next,closed:[...days]});
   }
   updateCollapse();
  }
  const previous=new WeakMap();
  for(const group of groups){
   const show=!!query||!closed.has(group.dataset.date);
   if(group.open!==show)group.open=show;
   previous.set(group,group.open);
   group.ontoggle=()=>{
    if(!group.isConnected||previous.get(group)===group.open)return;
    previous.set(group,group.open);
    group.classList.toggle('day-expanded',group.open);
    remember([group]);
   };
  }
  if(button)button.onclick=()=>{
   const expand=!groups.some(x=>x.open);
   for(const group of groups){
    group.classList.remove('day-expanded');
    previous.set(group,expand);
    if(group.open!==expand)group.open=expand;
   }
   remember(groups);
  };
  updateCollapse();if(!initialList)saveList();
 }
 function skeleton(kind){if(kind==='privacy')return '';return `<div class="loading-layout ${kind==='reader'?'reading-skeleton':''}" role="status" aria-label="Загружаем материалы" aria-busy="true"><span class="sr-only">Загружаем материалы…</span><div class="sk sk-heading"></div><div class="sk sk-description"></div><div class="sk sk-toolbar"></div><div class="sk sk-filter"></div>${[1,2,3].map(()=>'<div class="sk-row"><div class="sk sk-date"></div><div><div class="sk sk-subject"></div><div class="sk sk-title"></div><div class="sk sk-copy"></div></div></div>').join('')}</div>`}
 function ready(){
  if(reduced())return;
  const heading=$('#main h1');
  heading?.animate?.([{opacity:.82},{opacity:1}],{duration:165,easing:'ease-out'});
 }
 function readerState(){return storage.get('lecture-position:'+readerId)||get('lecture-position:'+readerId)}
 function saveReader(){if(!readerId||!$('#reading-text')||!readingReady)return;const old=readerState();const value={...old,mode:readerMode,[readerMode]:scrollY};set('lecture-position:'+readerId,value);storage.set('lecture-position:'+readerId,value);storage.set('lecture-last-read',{id:readerId,mode:readerMode,at:Date.now()})}
 const readerLayouts=new WeakMap();
 function readerRendered(id,mode,headings){
  const first=readerId!==id;readerId=id;readerMode=mode;readingReady=false;
  if(!$('#reading-actions')){
   const actions=document.createElement('div');actions.id='reading-actions';actions.className='reading-actions';actions.innerHTML=`<div class="reader-action-buttons"><button type="button" class="reader-action" id="focus-reading" aria-pressed="false">${icon('book')}<span>Режим чтения</span></button><button type="button" class="reader-action" id="open-contents">${icon('menu')}<span>Содержание</span></button></div><span class="read-percent" id="read-percent" aria-label="Прогресс чтения">0%</span>`;$('.reader-head').after(actions);
   const dialog=document.createElement('dialog');dialog.id='contents-dialog';dialog.className='contents-dialog';dialog.setAttribute('aria-labelledby','contents-title');dialog.innerHTML=`<div class="contents-head"><h2 id="contents-title">Содержание</h2><button type="button" class="icon-btn" id="close-contents" aria-label="Закрыть содержание">${icon('close')}</button></div><nav id="mobile-contents" aria-label="Разделы лекции"></nav>`;$('#main').append(dialog);
   $('#focus-reading').onclick=()=>{const on=!document.body.classList.contains('reading-focus');document.body.classList.toggle('reading-focus',on);storage.set('lecture-focus',on);syncFocus()};
   $('#open-contents').onclick=()=>{dialog.showModal();document.documentElement.classList.add('contents-open')};$('#close-contents').onclick=()=>dialog.close();dialog.addEventListener('close',()=>document.documentElement.classList.remove('contents-open'));dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
   document.body.classList.toggle('reading-focus',storage.get('lecture-focus',false)===true);syncFocus();
  }
  const text=$('#reading-text');
  let layout=readerLayouts.get(text);
  if(!layout){
   layout={};
   readerLayouts.set(text,layout);
   const invalidate=()=>{layout.positions=null;if(text.isConnected)scheduleProgress()};
   text.addEventListener('toggle',invalidate,true);
   if(window.ResizeObserver)new ResizeObserver(invalidate).observe(text);
  }
  Object.assign(layout,{headings,links:[...document.querySelectorAll('#toc-links a')],positions:null,active:-1});
  $('#mobile-contents').innerHTML=headings.length?headings.map((h,i)=>`<button type="button" class="contents-link ${h.tagName==='H3'?'subheading':''}" data-heading="${esc(h.id)}"><span class="contents-label">${esc(h.textContent)}</span></button>`).join(''):'<p class="muted">В этой версии нет разделов.</p>';
  $('#mobile-contents').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('#contents-dialog').close();document.documentElement.classList.remove('contents-open');jumpToHeading(document.getElementById(b.dataset.heading))});
  const saved=readerState();if(first&&!['lecture','full','assignment','extra'].includes(new URLSearchParams(location.search).get('mode'))&&saved.mode&&saved.mode!==mode){const tab=$(`[data-mode="${['lecture','full','assignment','extra'].includes(saved.mode)?saved.mode:'lecture'}"]`);if(tab){tab.click();return}}
  cancelAnimationFrame(restoreFrame);cancelAnimationFrame(restoreInnerFrame);restoreFrame=requestAnimationFrame(()=>{restoreInnerFrame=requestAnimationFrame(()=>{if(!text.isConnected)return;const y=Number(readerState()[readerMode]);if(Number.isFinite(y))window.scrollTo({top:y,behavior:'instant'});else if(!first)window.scrollTo({top:Math.max(0,$('.reader-controls').getBoundingClientRect().top+scrollY-12),behavior:'instant'});else window.scrollTo({top:0,behavior:'instant'});readingReady=true;if(location.hash&&document.getElementById(location.hash.slice(1)))followHash();else progress()})});
 }
 function syncFocus(){const active=document.body.classList.contains('reading-focus'),b=$('#focus-reading');if(!b)return;b.setAttribute('aria-pressed',String(active));b.querySelector('span').textContent=active?'Обычный вид':'Режим чтения'}
 function scheduleProgress(){
  if(!progressFrame)progressFrame=requestAnimationFrame(()=>{progressFrame=0;progress()});
 }
 function progress(){
  const text=$('#reading-text'),label=$('#read-percent'),layout=readerLayouts.get(text);
  if(!layout||!label)return;
  // Keep positions relative to the article so moving the header doesn't invalidate them.
  const top=text.getBoundingClientRect().top,height=text.offsetHeight;
  const p=Math.max(0,Math.min(100,Math.round((innerHeight-top)/Math.max(1,height)*100)));
  const denom=document.documentElement.scrollHeight-innerHeight;
  if(!layout.positions||!window.ResizeObserver){
   layout.positions=[];
   layout.headings.forEach((h,index)=>{
    const rect=h.getClientRects()[0];
    if(rect)layout.positions.push({index,y:rect.top-top});
   });
   layout.ordered=layout.positions.every((entry,i,arr)=>!i||arr[i-1].y<=entry.y);
  }
  const positions=layout.positions,threshold=160-top;
  let lo=0,hi=positions.length;
  if(layout.ordered){
   while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(positions[mid].y<threshold)lo=mid+1;else hi=mid;
   }
  }else{
   lo=hi;
   while(lo&&positions[lo-1].y>=threshold)lo--;
  }
  const active=lo?positions[lo-1].index:layout.headings.length?0:-1;
  const bar=$('#reading-progress');
  if(bar)bar.style.transform='scaleX('+(denom>0?Math.max(0,Math.min(1,scrollY/denom)):1)+')';
  if(label.textContent!==p+'%'){
   label.textContent=p+'%';label.setAttribute('aria-label','Прочитано примерно '+p+'%');
  }
  if(active===layout.active)return;
  const old=layout.links[layout.active],next=layout.links[active];
  old?.classList.remove('current-section');old?.removeAttribute('aria-current');
  next?.classList.add('current-section');next?.setAttribute('aria-current','location');
  layout.active=active;
 }
 window.addEventListener('scroll',()=>{
  if(!readerId||!$('#reading-text'))return;
  scheduleProgress();clearTimeout(readerTimer);readerTimer=setTimeout(saveReader,180);
 },{passive:true});
 window.addEventListener('resize',()=>{if($('#reading-text'))scheduleProgress()});
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(restoreFrame);saveList();saveReader()});
 function jumpToHeading(target){
  if(!target)return;cancelAnimationFrame(restoreFrame);cancelAnimationFrame(restoreInnerFrame);cancelAnimationFrame(anchorFrame);
  Markdown.reveal(target);readingReady=true;
  const url=new URL(location.href);url.hash=target.id;history.replaceState(history.state,'',url.href);
  anchorFrame=requestAnimationFrame(()=>{
   if(!target.isConnected)return;
   const bar=document.querySelector(document.body.classList.contains('reading-focus')?'.reading-actions':'.topbar');
   const offset=(bar?.getBoundingClientRect().height||0)+16;
   const top=Math.max(0,target.getBoundingClientRect().top+scrollY-offset);
   const article=target.closest('.read-layout article');
   const extra=Math.ceil(top+innerHeight-document.documentElement.scrollHeight);
   if(article&&extra>0){
    let spacer=article.querySelector('.reading-anchor-space');
    if(!spacer){spacer=document.createElement('div');spacer.className='reading-anchor-space';spacer.setAttribute('aria-hidden','true');article.append(spacer)}
    spacer.style.height=(spacer.offsetHeight+extra+1)+'px';
   }
   target.setAttribute('tabindex','-1');
   target.focus({preventScroll:true});
   window.scrollTo({top,behavior:reduced()?'instant':'smooth'});
  });
 }
 function followHash(){let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}jumpToHeading(document.getElementById(id))}
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&$('#search'))saveList();if(!a||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const href=a.getAttribute('href');if(href?.startsWith('#')){let id;try{id=decodeURIComponent(href.slice(1))}catch{return}const target=document.getElementById(id);if(target){e.preventDefault();jumpToHeading(target)}}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){saveList();saveReader()}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('reading-focus')&&!$('#contents-dialog')?.open){document.body.classList.remove('reading-focus');storage.set('lecture-focus',false);syncFocus()}});
 let searchAnimations=[];
 function searchState(value){const box=$('.search-field'),clear=$('#clear-search');if(!box||!clear)return;const filled=!!value;box.classList.toggle('has-query',filled);clear.hidden=!filled}
 function searchResults(){
  searchAnimations.forEach(a=>a.cancel());searchAnimations=[];if(reduced())return;
  const list=$('#list');if(!list||typeof list.animate!=='function')return;
  // Animate one surface, avoiding a separate animation for every lecture.
  searchAnimations.push(list.animate([{opacity:.65,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'}));

 }
 return {searchState,searchResults,saveList,beginList,listState,restoreList,listRendered,announce,skeleton,ready,readerRendered,saveReader,jumpToHeading,followHash};
})();

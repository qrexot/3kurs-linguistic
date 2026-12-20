const rpc=(action,params={})=>DB.rpc('agu_instagram_gallery_v1',{p_action:action,...params});
const pathPattern=/^(p|reel)\/[A-Za-z0-9_-]{5,32}$/;
const toUrl=path=>'https://www.instagram.com/'+path+'/';
function parseLink(text){
 try{
  const u=new URL(text.trim());
  if(u.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(u.hostname)||u.port||u.username||u.password)return null;
  return u.pathname.match(/^\/(p|reel)\/([A-Za-z0-9_-]{5,32})\/?$/)?.slice(1).join('/')||null;
 }catch{return null}
}
function profileLink(value){
 const input=value.trim();
 let name=input.replace(/^@/,''),story='';
 if(!/^@?[\w.]{1,30}$/.test(input)){
  let u;
  try{u=new URL(input.replace(/^(?=(?:www\.|m\.)?instagram\.com\/)/i,'https://'))}catch{return null}
  if(u.protocol!=='https:'||!['instagram.com','www.instagram.com','m.instagram.com'].includes(u.host)||u.username||u.password)return null;
  const match=u.pathname.match(/^\/(?:stories\/([\w.]+)(?:\/(\d{1,30}))?|(?:_u\/)?([\w.]+)(?:\/(?:reels|tagged))?)\/?$/i);
  if(!match)return null;
  name=match[1]||match[3];story=match[2]||'';
  if(match[1]?.toLowerCase()==='highlights'&&story)return {highlight:story};
 }
 name=name.toLowerCase();
 if(!/^[\w.]{1,30}$/.test(name)||/^\.|\.$|\.\./.test(name)||/^(accounts|p|reels?|stories|highlights|explore|direct|share|about|tv|s|www|instagram\.com|www\.instagram\.com)$/.test(name))return null;
 return {name,story};
}
const glyph='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1" fill="currentColor" stroke="none"/></svg>';
const closeGlyph='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
let trigger,dialog,pending,cycle=0,canUse=()=>false;
function hide(){
 cycle++;
 if(trigger){trigger.hidden=true;trigger.disabled=true}
 dialog?.close();
 dialog?.remove();
 dialog=null;
}
export function shutdown(){canUse=()=>false;hide()}
export async function refresh(allowed){
 canUse=allowed;
 if(!canUse()){hide();return}
 if(pending)return pending;
 const version=cycle;
 pending=(async()=>{
  let enabled=false;
  try{enabled=(await rpc('status'))?.enabled===true}catch{}
  if(version!==cycle)return;
  if(!enabled||!canUse()){hide();return}
  if(!trigger){
   const top=document.querySelector('.top-right');if(!top)return;
   const css=document.createElement('link');css.rel='stylesheet';css.href='assets/css/instagram-gallery.css?v=ig-viewer2';document.head.append(css);
   trigger=document.createElement('button');trigger.type='button';trigger.id='ig-gallery-trigger';trigger.hidden=true;trigger.disabled=true;
   trigger.title='Медиагалерея';trigger.setAttribute('aria-label','Открыть медиагалерею');
   trigger.setAttribute('aria-haspopup','dialog');trigger.innerHTML=glyph;trigger.onclick=open;
   top.prepend(trigger);
  }
  trigger.hidden=false;trigger.disabled=false;
 })().finally(()=>{pending=null});
 return pending;
}
function node(tag,cls,txt){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(txt)el.textContent=txt;
 return el;
}
function open(){
 if(!trigger||trigger.disabled||trigger.hidden||!canUse()||dialog?.open)return;
 const d=dialog=document.createElement('dialog');d.className='ig-gallery';d.setAttribute('aria-labelledby','ig-gallery-title');
 d.innerHTML=`<header class="ig-head"><div><div class="ig-eyebrow">INSTAGRAM</div><h2 id="ig-gallery-title">Медиагалерея</h2></div><button type="button" class="ig-icon" data-close aria-label="Закрыть">${closeGlyph}</button></header>
 <div class="ig-body"><form class="ig-form ig-search">
 <label>Профиль или ссылка на историю<input name="profile" maxlength="2048" required placeholder="@ник или instagram.com/ник" spellcheck="false" autocomplete="off" autocapitalize="none"></label>
 <button class="ig-button" type="submit">Смотреть</button></form>
 <p class="ig-note">Только открытые профили. При просмотре ник передаётся сервису Shyview. Вход в Instagram не нужен.</p>
 <div class="ig-result" aria-live="polite"></div>
 <details class="ig-saved"><summary>Посты и Reels · моя коллекция</summary>
 <form class="ig-form"><label>Ссылка на пост или Reel<input name="url" type="url" required maxlength="300" placeholder="https://www.instagram.com/p/…" autocomplete="off"></label>
 <label>Подпись <span>(необязательно)</span><input name="caption" maxlength="100" autocomplete="off" placeholder="Для себя"></label><button class="ig-button" type="submit" disabled>Добавить</button></form>
 <p class="ig-status" role="status" aria-live="polite">Загружаем коллекцию…</p>
 <div class="ig-preview" hidden></div>
 <div class="ig-list"></div>
 </details></div>`;
 const query=s=>d.querySelector(s), close=query('[data-close]'), form=query('details form'), preview=query('.ig-preview'), status=query('.ig-status'), list=query('.ig-list'), url=form.elements.namedItem('url'), caption=form.elements.namedItem('caption'), button=form.querySelector('button');
 const search=query('.ig-search'), field=search.elements.profile, result=query('.ig-result'), saved=query('details');
 let busy=false, lookup=0;
 function clearViewer(){lookup++;result.replaceChildren()}
 saved.ontoggle=()=>{if(saved.open)clearViewer();else resetPreview()};
 field.oninput=clearViewer;
 search.onsubmit=async e=>{
  e.preventDefault();
  clearViewer();
  const post=parseLink(field.value);
  if(post){
   resetPreview();saved.open=true;url.value=toUrl(post);caption.focus();return;
  }
  const profile=profileLink(field.value);
  if(!profile){
   result.append(node('p','ig-status','Укажи ник или ссылку на профиль Instagram, например instagram.com/nasa/'));return;
  }
  saved.open=false;resetPreview();
  if(profile.highlight){
   result.append(node('p','ig-status','В ссылке на подборку нет ника. Вставь ссылку на профиль автора и выбери «Актуальное».'),outside('stories/highlights/'+profile.highlight));return;
  }
  const ticket=lookup;
  result.append(node('p','ig-status','Проверяем доступ…'));
  await refresh(canUse);
  if(ticket!==lookup||dialog!==d||!d.open||!canUse()||trigger.hidden)return;
  const {name,story}=profile;
  const tabs=node('div','ig-switch'),stage=node('div','ig-stage');
  const footer=node('div','ig-preview-head'),retry=node('button','ig-button ig-secondary','Обновить');
  const link=outside(story?'stories/'+name+'/'+story:name);
  if(story)link.textContent='Исходная история ↗';
  footer.append(retry,link);
  const modes=[['Истории',''],['Актуальное','instagram-highlights-viewer/'],['Профиль','instagram-profile-viewer/']];
  function show(index){
   if(!canUse()||!d.open||ticket!==lookup)return;
   Array.from(tabs.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
   const frame=node('iframe','ig-frame');
   frame.title=modes[index][0]+' · @'+name;
   frame.referrerPolicy='no-referrer';
   frame.setAttribute('sandbox','allow-scripts allow-same-origin');
   frame.allow='fullscreen; picture-in-picture';
   frame.src='https://getunfollowerstracker.com/'+modes[index][1]+'?u='+encodeURIComponent(name);
   const loading=node('span','ig-loading','Загрузка…');
   frame.onload=()=>loading.remove();
   stage.replaceChildren(loading,frame);
   retry.onclick=()=>show(index);
  }
  modes.forEach(([label],index)=>{
   const btn=node('button','ig-button',label);btn.type='button';btn.onclick=()=>show(index);tabs.append(btn);
  });
  result.replaceChildren(tabs,stage,footer);
  if(story)result.prepend(node('p','ig-status','Показаны все доступные истории @'+name+'.'));
  show(0);tabs.scrollIntoView({block:'start'});
 };
 function resetPreview(){preview.hidden=true;preview.replaceChildren()}
 function display(path,title){
  resetPreview();
  const head=node('header','ig-preview-head');
  head.append(node('strong','',title),outside(path));
  const dismiss=node('button','ig-icon');dismiss.type='button';dismiss.innerHTML=closeGlyph;dismiss.setAttribute('aria-label','Закрыть превью');
  dismiss.onclick=resetPreview;head.append(dismiss);
  const frame=node('iframe','ig-frame');frame.title='Instagram: '+title;
  frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('allow','encrypted-media; fullscreen');frame.src=toUrl(path)+'embed/';
  preview.append(head,frame);preview.hidden=false;preview.scrollIntoView({block:'nearest'});
 }
 function outside(path){
  const a=node('a','ig-external','Открыть в Instagram');
  a.href=toUrl(path);a.target='_blank';a.rel='noreferrer noopener';return a;
 }
 function render(rows){
  list.replaceChildren();
  const items=Array.isArray(rows)?rows.filter(x=>pathPattern.test(x?.path)):[];
  status.textContent=items.length?'В коллекции: '+items.length+' / 100':'Коллекция пока пуста. Добавь ссылку на публичную публикацию.';
  for(const row of items){
   const reel=row.path.startsWith('reel/'),title=row.title||(reel?'Reel':'Публикация');
   const card=node('article','ig-card'),label=node('div','ig-card-type',reel?'REEL':'ПОСТ');
   const heading=node('h3','',title), actions=node('div','ig-card-actions');
   const watch=node('button','ig-button ig-secondary','Показать');watch.type='button';
   watch.onclick=async()=>{
    watch.disabled=true;
    await refresh(canUse);
    if(d.open&&canUse()&&!trigger.hidden)display(row.path,title);
    watch.disabled=false;
   };
   const remove=node('button','ig-remove','Убрать');remove.type='button';
   remove.setAttribute('aria-label','Убрать из коллекции: '+title);
   remove.onclick=()=>{
    if(busy)return;
    if(!window.confirm('Убрать эту ссылку из коллекции? Публикация в Instagram не изменится.'))return;
    resetPreview();request('remove',{p_path:row.path});
   };
   actions.append(watch,outside(row.path),remove);card.append(label,heading,actions);list.append(card);
  }
 }
 async function request(action,args={}){
  if(busy||!canUse()||dialog!==d)return;
  busy=true;button.disabled=true;list.inert=true;
  status.textContent=action==='list'?'Загружаем коллекцию…':'Сохраняем…';
  try{
   const response=await rpc(action,args);
   if(dialog!==d||!d.open)return;
   if(response?.enabled!==true){hide();return}
   render(response.items);
   if(action==='save'){form.reset();url.focus()}
  }catch(e){
   if(dialog!==d||!d.open)return;
   if(e?.code==='42501'||e?.message==='gallery_denied'){hide();return}
   status.textContent=e?.message==='gallery_limit_reached'?'В коллекции максимум 100 ссылок.':'Не удалось обновить коллекцию. Попробуй ещё раз.';
   if(action==='list'){
    const retry=node('button','ig-button ig-secondary','Повторить');retry.type='button';retry.onclick=()=>request('list');
    list.replaceChildren(retry);
   }
  }finally{busy=false;button.disabled=false;list.inert=false}
 }
 form.onsubmit=e=>{
  e.preventDefault();if(busy)return;
  const path=parseLink(url.value);
  if(!path){status.textContent='Нужна прямая HTTPS-ссылка на пост или Reel в Instagram.';url.focus();return}
  request('save',{p_path:path,p_title:caption.value.trim()});
 };
 close.onclick=()=>{clearViewer();d.close()};
 d.addEventListener('click',e=>{
  if(e.target!==d)return;
  const box=d.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)d.close();
 });
 d.addEventListener('close',()=>{clearViewer();resetPreview();d.remove();if(dialog===d)dialog=null;if(!trigger.hidden)trigger.focus({preventScroll:true})},{once:true});
 document.body.append(d);d.showModal();close.focus();request('list');
}

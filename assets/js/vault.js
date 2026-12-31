'use strict';
import * as Device from './vault-device.js?v=device1';
export function mount(scope,signal){
const root=document.createElement('div'),status=document.createElement('div'),actions=document.createElement('div');
root.id='root';status.id='status';status.setAttribute('role','status');actions.id='actions';
scope.append(root,status);
const $=s=>scope.querySelector(s);
const paths={
 history:'M3 12a9 9 0 1 1 2.7 6.4M3 5v7h7M12 7v5l3 2',close:'M6 6l12 12M6 18L18 6',
 down:'M6 9l6 6 6-6',check:'M5 12l4 4L19 6',
 sort:'M4 5h11M4 10h8M4 15h5M17 10v10m-4-4 4 4 4-4',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
 otp:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4M9 21H5q-2 0-2-2v-4M7 12h.3m4.5 0h.3m4.5 0h.3',
 tag:'M3 4h9l10 10-8 8L3 11z M8 8h.3',

 lock:'M6 10V7a6 6 0 0 1 12 0v3 M4 10h16v11H4z M12 14v3',
 key:'M14 13a6 6 0 1 0-3-3l-8 8v4h4v-3h3v-3z M17 7h.1',
 all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 star:'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1z',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
 note:'M5 3h14v14l-4 4H5z M9 8h6m-6 4h6m-6 4h3',
 login:'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 copy:'M9 9h12v12H9z M5 15H3V3h12v2',
 edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hide:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 8l-3 4q6 9 13 6',
 back:'M19 12H4m7-7-7 7 7 7',plus:'M12 4v16M4 12h16',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 refresh:'M21 4v6h-6M3 20v-6h6M20 9a8 8 0 0 0-15-2M4 15a8 8 0 0 0 15 2',
 safe:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6'
};
Object.assign(paths,{card:'M3 5h18v14H3z M3 10h18 M7 15h4',identity:'M3 4h18v16H3z M11 9a2 2 0 1 0-4 0 2 2 0 0 0 4 0z M6 16c0-4 6-4 6 0 M15 9h3 M15 14h3',folder:'M3 6h6l2 2h10v11H3z',file:'M6 3h8l4 4v14H6z M14 3v5h4'});
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,i,title,cls='',show=false)=>'<button type="button" data-a="'+id+'" title="'+title+'" aria-label="'+title+'" class="'+cls+'">'+(i?icon(i):'')+(show||!i?'<span>'+title+'</span>':'')+'</button>';
const types={login:'Логины',key:'Ключи',note:'Заметки',card:'Банковские карты',identity:'Личные данные'},filters={all:'Все записи',star:'Избранное',...types,trash:'Корзина'};
const bytes=n=>crypto.getRandomValues(new Uint8Array(n)),enc=new TextEncoder();
function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(pass,salt,extractable=false){
 const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt},base,{name:'AES-GCM',length:256},extractable,['encrypt','decrypt'])
}
const params=(owner,iv)=>({name:'AES-GCM',iv,additionalData:enc.encode('agu-v1:'+owner)});
const FILE_LIMIT=128*1024, FILE_COUNT=4, HISTORY_LIMIT=10, HISTORY_MASK='••••••••';
function carryHistory(old,next){
 if(old?.type!=='login'||next.type!=='login')return next;
 let entries=old.passwordHistory||[];
 if(old.secret!==next.secret){
  entries=entries.filter(v=>v.secret!==next.secret&&v.secret!==old.secret);
  if(old.secret)entries=[{secret:old.secret,at:next.updated},...entries];
 }
 if(entries.length)next.passwordHistory=entries.slice(0,HISTORY_LIMIT);
 else delete next.passwordHistory;
 return next
}
const extraFields={card:{holder:'Держатель карты',number:'Номер карты',expiry:'Срок действия'},identity:{fullname:'Полное имя',email:'Электронная почта',phone:'Телефон',address:'Адрес',document:'Номер документа'}};
const emptyOrg=()=>({vaults:[],folders:[]});
const idOk=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const kindLabels={login:'Логин',key:'Ключ или токен',note:'Защищённая заметка',card:'Банковская карта',identity:'Личные данные'};
const nameOk=x=>typeof x==='string'&&!!x.trim()&&x.length<=60;
function decodePayload(payload){
 const legacy=Array.isArray(payload);
 const {items,org}=legacy?{items:payload,org:emptyOrg()}:payload||{};
 if((!legacy&&![2,3].includes(payload?.format))||!Array.isArray(items)||!org||!Array.isArray(org.vaults)||!Array.isArray(org.folders)||org.vaults.length>24||org.folders.length>96)throw Error('format');
 const vaultIds=new Set(), folderMap=new Map(), itemIds=new Set();
 for(const v of org.vaults){if(!v||!idOk(v.id)||!nameOk(v.name)||vaultIds.has(v.id))throw Error('format');vaultIds.add(v.id)}
 for(const f of org.folders){if(!f||!idOk(f.id)||!nameOk(f.name)||folderMap.has(f.id)||!(f.vault===''||vaultIds.has(f.vault)))throw Error('format');folderMap.set(f.id,f);}
 for(const x of items){
  if(!x||!Object.hasOwn(types,x.type)||!idOk(x.id)||itemIds.has(x.id)||['title','login','secret','note','url','seed'].some(k=>typeof x[k]!=='string'))throw Error('format');
  itemIds.add(x.id);
  if(x.passwordHistory!==undefined){
   const seen=new Set([x.secret]),h=x.passwordHistory;
   if(payload?.format!==3||x.type!=='login'||!Array.isArray(h)||!h.length||h.length>HISTORY_LIMIT||h.some(v=>{
    if(!v||typeof v.secret!=='string'||!v.secret||v.secret.length>32768||seen.has(v.secret)||!Number.isSafeInteger(v.at)||v.at<0||v.at>8640000000000000)return true;
    seen.add(v.secret);return false
   }))throw Error('format');
  }
  if(x.vault&&!vaultIds.has(x.vault)||x.folder&&folderMap.get(x.folder)?.vault!==(x.vault||''))throw Error('format');
  if(x.details!==undefined&&(!x.details||!extraFields[x.type]||Object.entries(x.details).some(([k,v])=>!Object.hasOwn(extraFields[x.type],k)||typeof v!=='string'||v.length>320)))throw Error('format');
  if(x.files!==undefined&&(!Array.isArray(x.files)||x.files.length>FILE_COUNT||x.files.some(f=>!f||typeof f.name!=='string'||!f.name||f.name.length>120||!Number.isInteger(f.size)||f.size<1||f.size>FILE_LIMIT||typeof f.data!=='string'||f.data.length!==4*Math.ceil(f.size/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(f.data))))throw Error('format');
 }
 return {items,org};
}
async function seal(key,salt,owner,items,org=emptyOrg()){
 const extended=org.vaults.length||org.folders.length||items.some(x=>x.vault||x.folder||x.details||x.files?.length);
 // Older clients must refuse this payload rather than silently discard the history during edits.
 const history=items.some(x=>x.passwordHistory?.length);
 const payload=history?{format:3,items,org}:extended?{format:2,items,org}:items;
 decodePayload(payload);
 const iv=bytes(12),plain=enc.encode(JSON.stringify(payload));
 if(plain.length>1048000)throw Error('limit');
 const cipher=await crypto.subtle.encrypt(params(owner,iv),key,plain);
 return JSON.stringify({v:1,s:b64(salt),i:b64(iv),c:b64(new Uint8Array(cipher))})
}
function boxFor(record){
 const box=JSON.parse(record.envelope);
 if(box.v!==1)throw Error('version');
 return box
}
async function openWithKey(record,box,key){
 const raw=await crypto.subtle.decrypt(params(record.owner,un64(box.i)),key,un64(box.c));
 const clear=new Uint8Array(raw);
 try{
  const decoded=decodePayload(JSON.parse(new TextDecoder().decode(clear)));
  return {...decoded,key,salt:un64(box.s),owner:record.owner,revision:record.revision}
 }finally{clear.fill(0)}
}
async function unlock(pass,record,extractable=false){
 const box=boxFor(record),key=await derive(pass,un64(box.s),extractable);
 return openWithKey(record,box,key)
}
function usableDevice(){
 try{return row?.revision&&Device.available()?Device.readDevice(row.owner,boxFor(row).s):null}
 catch{return null}
}
let deviceDraft=null,deviceAbort=null;
function cancelDevice(){deviceAbort?.abort();deviceAbort=null;deviceDraft=null}
function deviceRequest(){
 deviceAbort?.abort();deviceAbort=new AbortController();return deviceAbort.signal
}
function generate(n){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-_?';
 let out='';while(out.length<n)for(const v of bytes(64))if(v<256-256%chars.length&&out.length<n)out+=chars[v%chars.length];return out
}
function base32(s){
 s=s.toUpperCase().replace(/\s/g,'').replace(/=+$/,'');
 if(!/^[A-Z2-7]{16,256}$/.test(s)||[1,3,6].includes(s.length%8))throw Error('seed');
 let bits=0,x=0,out=[];
 for(const c of s){x=(x<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c);bits+=5;if(bits>=8){bits-=8;out.push((x>>>bits)&255)}}
 if(x&((1<<bits)-1))throw Error('seed');
 return new Uint8Array(out)
}
async function totp(seed,now){
 const key=await crypto.subtle.importKey('raw',base32(seed),{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const block=new ArrayBuffer(8);new DataView(block).setUint32(4,Math.floor(now/30000));
 const mac=new DataView(await crypto.subtle.sign('HMAC',key,block));
 return String((mac.getUint32(mac.getUint8(19)&15)&0x7fffffff)%1000000).padStart(6,'0')
}
let viewVault='*',viewFolder='',draftFiles=[];
let pending=null,session=null,row=null,epoch=0,busy=false,filter='all',selected='',search='',mode='',order='recent',idle,notice,clock,hiddenAt=0,deadline=0;
const rpc=args=>DB.rpc('account_vault_v1',args);
const current=()=>session.items.find(x=>x.id===selected);
function say(s){
 clearTimeout(notice);
 const target=$('#password-history[open] .history-status')||status;
 status.textContent='';target.textContent=s;notice=setTimeout(()=>target.textContent='',4200)
}
function active(){
 if(session&&deadline&&Date.now()>=deadline){lock();return}
 if(session){deadline=Date.now()+300000;clearTimeout(idle);idle=setTimeout(lock,300000)}
}
const gateMast=()=>'<div class="vault-gate-mast"><span class="vault-gate-icon">'+icon('lock')+'</span><span>Пароли и ключи</span></div>';
function lock(){
 closePasswordHistory(false);closeEntryPicker(false);++epoch;root.inert=false;root.removeAttribute('aria-busy');clearTimeout(idle);clearInterval(clock);cancelDevice();viewVault='*';viewFolder='';draftFiles=[];pending=session=row=null;deadline=0;busy=false;hiddenAt=0;search=selected='';filter='all';mode='locked';actions.replaceChildren();$('#status').textContent='';
 root.className='gate vault-access-gate';root.innerHTML='<section class="vault-access-card" aria-labelledby="vault-access-title"><div class="vault-access-head">'+gateMast()+'<h1 id="vault-access-title">Хранилище закрыто</h1><p>Чтобы вернуться к записям, разблокируй сейф.</p></div><div class="vault-access-actions">'+btn('load','','Открыть','primary')+'</div></section>'
}
async function load(){
 lock();const token=epoch;root.innerHTML='<div class="loading" role="status">Открываем хранилище…</div>';
 try{
  const data=await rpc({});
  if(token!==epoch)return;
  if(!data?.owner||!Number.isInteger(data.revision)||Boolean(data.revision)!==Boolean(data.envelope))throw Error();
  row=data;gate(false);
  if(data.revision)DB.rpc('vault_import_v1',{}).then(pack=>{
   if(token!==epoch||!pack?.batch||pack.owner!==data.owner)return;
   pending=pack;if(mode==='home')showImport()
  }).catch(()=>{if(epoch===token)say('Не удалось проверить наличие импорта. Откройте хранилище заново.')})
 }catch{if(token===epoch){lock();say('Не удалось открыть. Проверьте сеть и вход в аккаунт.')}}
}
function password(id,label,repeat=false){
 return '<label>'+label+'<div class="inline"><input id="'+id+'" type="password" autocomplete="'+(repeat?'new-password':'off')+'" required maxlength="512">'+btn('peek-'+id,'eye','Показать пароль')+'</div></label>'
}
function gate(change){
 const create=change||!row.revision;
 mode=change?'change':'gate';root.className='gate';
 root.innerHTML='<section><div class="introhead"><div class="emblem">'+icon(change?'key':'lock')+'</div><h1>'+(change?'Смена мастер-пароля':create?'Личное хранилище':'Открыть хранилище')+'</h1><p>'+(create?'Придумайте отдельный мастер-пароль из 14 или более символов. Без него восстановить записи не получится.':'Введите мастер-пароль, чтобы расшифровать записи на этом устройстве.')+'</p></div><form autocomplete="off">'+(change?password('old','Текущий мастер-пароль'):'')+password('master',change?'Новый мастер-пароль':'Мастер-пароль',create)+(create?password('again','Повторите пароль',true):'')+'<button class="primary">'+(change?'Сменить пароль':create?'Создать хранилище':'Разблокировать')+'</button>'+(change?btn('cancel','','Отмена'):'')+'</form><small>'+icon('safe')+'Автоблокировка через 5 минут бездействия</small></section>';
 if(!create){
  root.classList.add('vault-access-gate');
  const card=root.firstElementChild;
  card.className='vault-access-card';
  card.setAttribute('aria-labelledby','vault-access-title');
  const head=$('.introhead'),form=$('form'),hint=card.lastElementChild;
  head.className='vault-access-head';
  head.innerHTML=gateMast()+'<h1 id="vault-access-title">Разблокируйте хранилище</h1><p>Введи мастер-пароль, чтобы открыть записи.</p>';
  const controls=document.createElement('div');
  controls.className='vault-access-actions';
  controls.append(form);
  if(usableDevice()){
   const shortcut=document.createElement('div');shortcut.className='device-shortcut';
   shortcut.innerHTML=btn('device-open','safe','Разблокировать устройством','',true)+btn('device-forget','trash','Отключить для этого браузера');
   controls.append(shortcut);
  }
  card.append(controls,hint);
 }
 if(change)$('.introhead').append(actions);
 if(matchMedia('(hover:hover) and (pointer:fine)').matches)$('input').focus({preventScroll:true})
}
async function save(s,items,token,batch=null){
 const payload=await seal(s.key,s.salt,s.owner,items,s.org);
 if(token!==epoch)return;
 const result=batch?await DB.rpc('vault_import_v1',{p_batch:batch,p_revision:s.revision,p_envelope:payload}):await rpc({p_owner:s.owner,p_revision:s.revision,p_envelope:payload});
 if(token!==epoch)return;
 if(result?.owner!==s.owner||result?.revision!==s.revision+1)throw Error('response');
 row={...result,envelope:payload};session={...s,org:s.org||emptyOrg(),items,revision:result.revision};active()
}
async function run(task){
 if(busy)return;const token=epoch;busy=true;root.inert=true;root.setAttribute('aria-busy','true');
 try{await task(token)}catch(e){
  if(epoch!==token)return;
  if(e.message==='vault_denied'||e.status===401){lock();say('Сессия завершена. Войдите снова.')}
  else say(({device_failed:'Не удалось разблокировать устройством. Введите мастер-пароль.',device_unsupported:'Браузер или устройство не поддерживает этот способ. Мастер-пароль по-прежнему работает.',transfer_code:'Проверьте одноразовый код переноса.',vault_conflict:'Записи изменены на другом устройстве. Заблокируйте и откройте хранилище заново.',limit:'Хранилище заполнено. Удалите ненужные записи.',seed:'Проверьте секрет 2FA в формате Base32.',pass:'Неверный мастер-пароль или данные повреждены.',match:'Пароли не совпадают.',short:'Введите не менее 14 символов.',space:'Такое название уже есть или достигнут лимит.',file_size:'Вложение должно быть от 1 байта до 128 КБ. До четырёх файлов на запись.',title:'Укажите название.',empty:'Добавьте содержимое записи.'})[e.message]||'Не удалось подтвердить сохранение. Проверьте сеть и откройте хранилище заново.')
 }finally{if(epoch===token){busy=false;root.inert=false;root.removeAttribute('aria-busy')}}
}
function badge(x){
 if(x.type!=='login')return '<i class="'+x.type+'">'+icon(x.type)+'</i>';
 const initial=Array.from(x.title.trim())[0]||'•';
 const tone=Array.from(x.title).reduce((h,c)=>(h*31+c.codePointAt(0))%5,0);
 return '<i class="login tone'+tone+'" aria-hidden="true">'+esc(initial.toLocaleUpperCase('ru'))+'</i>'
}
function list(){
 const q=search.trim().toLowerCase(),items=session.items.filter(x=>(viewVault==='*'||(x.vault||'')===viewVault)&&(!viewFolder||x.folder===viewFolder));
 const matches=(x,k)=>k==='trash'?x.trash:!x.trash&&(k==='all'||(k==='star'?x.star:x.type===k));
 const counts=Object.entries(filters).map(([k,v])=>[k,v,items.filter(x=>matches(x,k)).length]);
 $('#filters').innerHTML=icon(filter)+'<span>'+filters[filter]+'</span><b>'+counts.find(([k])=>k===filter)[2]+'</b>'+icon('down');
 const filterRow=([k,v,count])=>'<button type="button" data-a="filter-'+k+'" aria-pressed="'+(filter===k)+'">'+icon(k)+'<span>'+v+'</span><i class="filter-tick">'+icon('check')+'</i><b>'+count+'</b></button>';
 $('#choices').innerHTML='<div class="filter-heading">Показать записи</div><div class="filter-block">'+counts.slice(0,2).map(filterRow).join('')+'</div><div class="filter-heading filter-types">Тип записи</div><div class="filter-block">'+counts.slice(2,-1).map(filterRow).join('')+'</div><div class="filter-trash">'+filterRow(counts.at(-1))+'</div>';

 const match=q?SiteSearch.compile(q):null;
 const rows=items.filter(x=>matches(x,filter)&&(!match||match([x.title,x.login,x.url].join(' ')))).sort((a,b)=>order==='recent'?b.updated-a.updated:a.title.localeCompare(b.title,'ru'));
 if(!rows.some(x=>x.id===selected))selected=rows[0]?.id||'';
 $('#rows').innerHTML=rows.map(x=>'<button type="button" data-a="item-'+esc(x.id)+'" aria-pressed="'+(selected===x.id)+'">'+badge(x)+'<span><b>'+esc(x.title)+'</b><small>'+esc(x.login||x.url||types[x.type])+'</small></span>'+(x.star?icon('star'):'')+'</button>').join('')||'<div class="empty">'+icon(q?'search':filter==='trash'?'trash':'key')+'<p>'+(q?'Ничего не найдено':filter==='trash'?'Корзина пуста':'Здесь пока нет записей')+'</p></div>';
 detail()
}
function showImport(){
 if(!pending||!session||pending.owner!==session.owner||$('.transfer'))return;
 const panel=document.createElement('form');
 panel.className='transfer';panel.autocomplete='off';
 panel.innerHTML='<div><strong>Импорт из Proton Pass</strong><p>Введите одноразовый код переноса. Ваши записи сохранятся.</p><input id="transfer-code" aria-label="Код переноса" type="password" autocomplete="off" placeholder="Код переноса" required maxlength="64"><button class="primary">Импортировать</button></div>';
 $('.create').before(panel)
}
async function mergeImport(token){
 const pack=pending,s=session,field=$('#transfer-code');
 if(!pack||pack.owner!==s.owner)return;
 let incoming;
 try{incoming=(await unlock(field.value.trim(),{...pack,owner:'transfer:'+s.owner})).items}
 catch{field.value='';throw Error('transfer_code')}
 if(token!==epoch)return;
 const combined=s.items.slice();
 for(const x of incoming){
  if(!['login','key','note'].includes(x.type)||x.vault||x.folder||x.details||x.files?.length)throw Error('format');
  if(x.seed)base32(x.seed);
  if(!combined.some(y=>!y.trash&&['type','title','login','url','secret','note','seed'].every(k=>x[k]===y[k])))combined.push(x)
 }
 await save(s,combined,token,pack.batch);
 if(token!==epoch)return;
 pending=null;search=selected='';filter='all';home();
 say('Импорт завершён. Добавлено '+(combined.length-s.items.length)+' из '+incoming.length+'.')
}
function home(focus=false){
 draftFiles=[];mode='home';root.scrollTop=0;root.className='workspace'+(focus?' focus':'');
 actions.innerHTML=btn('device-settings','safe','Быстрая разблокировка')+btn('change','key','Сменить мастер-пароль')+btn('lock','lock','Заблокировать');
 root.innerHTML='<section class="catalog"><div class="sidehead"><div class="toolbar"><h1>Хранилище</h1></div><label class="inline">'+icon('search')+'<input id="query" type="search" aria-label="Поиск записей" autocomplete="off" placeholder="Поиск записей"></label><div class="tools"><div class="picker"><button type="button" id="filters" data-a="pick" aria-expanded="false" aria-controls="choices"></button><div id="choices" role="group" aria-label="Разделы хранилища" hidden></div></div><button data-a="order" title="Сортировка">'+icon('sort')+(order==='recent'?'Недавние':'А–Я')+'</button></div></div><div id="rows"></div><div class="create">'+btn('new','plus','Создать запись','primary',true)+'</div></section><article></article>';
 $('.sidehead .toolbar').append(actions);
 $('.sidehead .toolbar').after(spaceBar());
 $('#query').value=search;list();showImport()
}
const vaultName=id=>session.org.vaults.find(v=>v.id===id)?.name||'Основной';
const foldersFor=v=>session.org.folders.filter(f=>f.vault===v);
function spaceBar(){
 const bar=document.createElement('div');bar.className='vault-location';
 const title=viewVault==='*'?'Все сейфы':vaultName(viewVault);
 const folder=session.org.folders.find(f=>f.id===viewFolder);
 bar.innerHTML='<button type="button" id="space-trigger" class="space-trigger" data-a="location" aria-haspopup="dialog" aria-expanded="false" aria-controls="location-picker"><span class="location-mark">'+icon(folder?'folder':'safe')+'</span><span class="location-text"><small>Расположение</small><strong>'+esc(folder?folder.name:title)+'</strong>'+(folder?'<small class="location-parent">'+esc(title)+'</small>':'')+'</span>'+icon('down')+'</button>';
 return bar
}
function openLocation(){
 if(mode!=='home'||$('#location-picker'))return;
 const d=document.createElement('dialog');
 d.id='location-picker';d.className='location-dialog';d.setAttribute('aria-labelledby','location-title');
 const rowFor=(name,subtitle,id,folder,ic)=>{
  const on=id===viewVault&&folder===viewFolder;
  return '<button type="button" class="location-option'+(folder?' is-folder':'')+'" data-a="locate" data-vault="'+esc(id)+'" data-folder="'+esc(folder)+'" aria-pressed="'+on+'"><span class="location-icon">'+icon(ic)+'</span><span class="location-name"><strong>'+esc(name)+'</strong>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</span>'+(on?'<span class="location-current">'+icon('check')+'</span>':'')+'</button>';
 };
 d.innerHTML='<header class="location-head"><div><h2 id="location-title">Сейфы и папки</h2><p>Выбери, какие записи показать</p></div><button type="button" data-a="location-close" class="location-close" aria-label="Закрыть">×</button></header><div class="location-scroll">'+rowFor('Все сейфы','Записи из всех расположений','*','','safe')+'<p class="location-kicker">Личные сейфы</p>'+[{id:'',name:'Основной'},...session.org.vaults].map(v=>'<div class="location-group">'+rowFor(v.name,'',v.id,'','lock')+foldersFor(v.id).map(f=>rowFor(f.name,'',v.id,f.id,'folder')).join('')+'</div>').join('')+'</div><footer class="location-foot">'+btn('spaces','folder','Управление сейфами и папками','location-manage',true)+'</footer>';
 root.append(d);
 d.addEventListener('cancel',e=>{e.preventDefault();closeLocation()});
 d.addEventListener('click',e=>{if(e.target===d)closeLocation()});
 d.showModal();
 $('#space-trigger')?.setAttribute('aria-expanded','true');
 d.querySelector('.location-option[aria-pressed="true"]')?.focus()
}
function closeLocation(restore=true){
 const d=$('#location-picker');if(!d)return;
 d.close();d.remove();
 const trigger=$('#space-trigger');
 trigger?.setAttribute('aria-expanded','false');
 if(restore)trigger?.focus({preventScroll:true})
}
function editSpaces(){
 clearInterval(clock);mode='spaces';root.className='editor space-editor';root.scrollTop=0;
 const places=[{id:'',name:'Основной'},...session.org.vaults];
 const counts=new Map(), folderCounts=new Map();
 for(const item of session.items){if(!item.trash){const v=item.vault||'';counts.set(v,(counts.get(v)||0)+1);if(item.folder)folderCounts.set(item.folder,(folderCounts.get(item.folder)||0)+1)}}
 const caption=n=>n+' '+((n%100>=11&&n%100<=14)?'записей':n%10===1?'запись':[2,3,4].includes(n%10)?'записи':'записей');
 const manageRow=(item,folder=false)=>{
  const iconKey=folder?'folder':'lock',n=(folder?folderCounts:counts).get(item.id)||0;
  return '<div class="space-group-row'+(folder?' space-subfolder':'')+'"><span class="space-badge">'+icon(iconKey)+'</span><span class="space-row-name"><strong>'+esc(item.name)+'</strong><small>'+(!item.id?'Сейф по умолчанию · ':'')+caption(n)+'</small></span>'+(item.id?'<div class="space-row-actions">'+btn('rename-'+item.id,'edit',folder?'Переименовать папку':'Переименовать сейф')+btn('remove-'+item.id,'trash',folder?'Удалить пустую папку':'Удалить пустой сейф')+'</div>':'')+'</div>';
 };
 root.innerHTML='<form class="space-form" autocomplete="off"><header class="space-heading"><div class="space-back">'+btn('cancel','back','К записям')+'<span>Хранилище</span></div><h2>Сейфы и папки</h2><p>Разложи записи по личным сейфам и папкам внутри них.</p></header><div class="space-layout"><section class="card space-directory"><div class="space-card-heading"><h3>Личные сейфы</h3><span>'+places.length+'</span></div><div class="space-list">'+places.map(v=>'<div class="space-group">'+manageRow(v)+foldersFor(v.id).map(f=>manageRow(f,true)).join('')+'</div>').join('')+'</div></section><section class="card space-create"><div class="space-card-heading"><h3 id="group-heading">Добавить</h3></div><div class="space-type" role="group" aria-label="Тип"><input type="hidden" id="group-type" value="vault"><button type="button" data-a="grouptype-vault" aria-pressed="true">'+icon('lock')+'<span>Сейф</span></button><button type="button" data-a="grouptype-folder" aria-pressed="false">'+icon('folder')+'<span>Папка</span></button></div><p id="group-help">Отдельная группа для личных записей.</p><div id="group-parent" hidden><label for="group-vault-title">В каком сейфе</label><input type="hidden" id="group-vault" value=""><details class="space-parent-picker"><summary id="group-vault-title"><span>'+icon('lock')+'<b>Основной</b></span>'+icon('down')+'</summary><div class="space-parent-options">'+places.map(v=>'<button type="button" data-a="groupvault" data-vault="'+esc(v.id)+'" aria-pressed="'+(!v.id)+'">'+icon('lock')+'<span>'+esc(v.name)+'</span>'+icon('check')+'</button>').join('')+'</div></details></div><label>Название<input id="group-name" maxlength="60" required placeholder="Например, Личное"></label><div class="space-form-actions"><button type="button" data-a="groupreset" id="group-reset" hidden>Отмена</button><button class="primary" id="group-save">'+icon('plus')+'Создать сейф</button></div></section></div><p class="space-privacy">'+icon('safe')+'<span>Сейфы и папки защищены твоим мастер-паролем и видны только тебе.</span></p></form>';
}
function setGroupType(kind){
 $('#group-type').value=kind;
 scope.querySelectorAll('.space-type button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.a==='grouptype-'+kind)));
 $('#group-parent').hidden=kind!=='folder';
 $('#group-help').textContent=kind==='folder'?'Папка внутри выбранного сейфа.':'Отдельная группа для личных записей.';
 $('#group-save').innerHTML=icon('plus')+(kind==='folder'?'Создать папку':'Создать сейф');
 $('#group-name').placeholder=kind==='folder'?'Например, Учёба':'Например, Личное';
}
function setGroupParent(id){
 $('#group-vault').value=id;
 $('#group-vault-title b').textContent=vaultName(id);
 scope.querySelectorAll('.space-parent-options button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vault===id)));
 $('.space-parent-picker').open=false;
}
async function saveSpaces(token,org,msg){
 await save({...session,org},session.items,token);
 if(token!==epoch)return;
 if(viewVault&&!session.org.vaults.some(v=>v.id===viewVault))viewVault='*';
 if(!session.org.folders.some(f=>f.id===viewFolder))viewFolder='';
 editSpaces();say(msg)
}
function takeFileName(name){return String(name).replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,120)||'Вложение'}
function renderDraftFiles(){
 const list=$('#file-draft'),count=draftFiles.length,full=count>=FILE_COUNT;
 list.hidden=!count;
 list.innerHTML=draftFiles.map((f,i)=>'<div class="file-draft-row"><span class="file-draft-icon">'+icon('file')+'</span><span class="file-draft-meta"><strong>'+esc(f.name)+'</strong><small>'+(f.size<1024?f.size+' Б':Math.ceil(f.size/1024)+' КБ')+'</small></span>'+btn('dropfile-'+i,'trash','Убрать вложение')+'</div>').join('');
 $('#file-count').textContent=count+' из '+FILE_COUNT;
 $('#entry-files').disabled=full;
 $('#file-select-label').classList.toggle('is-full',full);
 $('#file-select-action').textContent=full?'Лимит достигнут':count?'Добавить ещё':'Выбрать файлы';
}

function downloadFile(f){
 const data=un64(f.data);if(data.length!==f.size)throw Error('format');
 const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download=takeFileName(f.name);a.click();
 setTimeout(()=>URL.revokeObjectURL(url),15000)
}
const valueFor=(x,k)=>x?.details?.[k]??x?.[k];
function deviceSettings(){
 clearInterval(clock);mode='device';root.className='editor device-settings';root.scrollTop=0;
 const enabled=!!usableDevice(),step=!!deviceDraft;
 root.innerHTML='<form autocomplete="off"><div class="toolbar">'+btn('cancel','back','К записям')+'<h2>Быстрая разблокировка</h2>'+btn('lock','lock','Заблокировать')+'</div><section class="card"><p>После настройки на этом устройстве можно открывать хранилище системным PIN-кодом или биометрией. Мастер-пароль остаётся для новых устройств и восстановления.</p>'+(step?password('device-master','Подтвердите мастер-пароль')+'<button class="primary">Подтвердить и включить</button>':enabled?'<strong>Включена в этом браузере</strong>'+btn('device-forget','trash','Отключить','',true):Device.available()?btn('device-enroll','safe','Настроить на этом устройстве','primary',true):'<p>В этом браузере быстрая разблокировка недоступна.</p>')+'</section></form>';
}
const date=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
let historyReveal=0,historyRestore=-1;
function historyTrigger(x){
 if(x.type!=='login'||x.trash||(!x.secret&&!x.passwordHistory?.length))return '';
 return '<div class="history-access"><button type="button" id="history-trigger" data-a="history" aria-haspopup="dialog">'+icon('history')+'<span>История паролей</span>'+(x.passwordHistory?.length?'<b aria-hidden="true">'+x.passwordHistory.length+'</b>':'')+icon('down')+'</button></div>'
}
function closePasswordHistory(restore=true){
 clearTimeout(historyReveal);historyRestore=-1;
 const d=$('#password-history');
 if(!d)return;
 if(d.open)d.close();
 d.remove();if(restore)$('#history-trigger')?.focus({preventScroll:true})
}
function maskHistory(d){
 clearTimeout(historyReveal);
 for(const node of d.querySelectorAll('.history-secret[data-shown]')){
  node.textContent=HISTORY_MASK;node.removeAttribute('data-shown');
  const button=node.closest('li').querySelector('[data-a^="history-show-"]');
  button.innerHTML=icon('eye');button.setAttribute('aria-pressed','false')
 }
}
function openPasswordHistory(x){
 if(!x||x.type!=='login'||x.trash||$('#password-history'))return;
 const d=document.createElement('dialog'),entries=x.passwordHistory||[];
 d.id='password-history';d.className='history-dialog';d.setAttribute('aria-labelledby','history-title');
 d.innerHTML=`<header class="history-head"><div><h2 id="history-title">История паролей</h2><p>${esc(x.title)}</p></div>${btn('history-close','close','Закрыть историю','history-close')}</header>
 <div class="history-body">${entries.length?`<ol class="history-list">${entries.map((v,i)=>`<li>
 <div class="history-data"><small>Заменён <time datetime="${new Date(v.at).toISOString()}">${date(v.at)}</time></small><div id="history-secret-${i}" class="history-secret value">${HISTORY_MASK}</div></div>
 <div class="history-row-actions"><button type="button" data-a="history-show-${i}" title="Показать пароль" aria-label="Показать пароль, версия ${i+1}" aria-pressed="false">${icon('eye')}</button>
 ${btn('history-copy-'+i,'copy','Копировать пароль, версия '+(i+1))}<button type="button" data-a="history-restore-${i}" aria-label="Восстановить пароль, версия ${i+1}">${icon('refresh')}<span>Вернуть</span></button></div></li>`).join('')}</ol>`:`<div class="history-empty">${icon('history')}<strong>Предыдущих паролей пока нет</strong><p>Когда вы измените пароль в этой записи, прежний появится здесь.</p></div>`}</div>
 <footer class="history-foot"><div class="history-confirm" hidden></div><p class="history-status" role="status"></p><small>${icon('safe')}До ${HISTORY_LIMIT} предыдущих паролей · зашифрованы в сейфе</small></footer>`;
 d.addEventListener('cancel',e=>{e.preventDefault();if(!busy)closePasswordHistory()});
 d.addEventListener('click',e=>{
  if(e.target!==d||busy)return;
  const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePasswordHistory()
 });
 $('article').append(d);d.showModal();d.querySelector('.history-close').focus({preventScroll:true})
}
async function historyAction(a,b,x){
 const d=$('#password-history');
 if(!d?.open||x?.type!=='login'||x.trash)return;
 if(a==='history-close'){closePasswordHistory();return}
 const [,action,index]=a.split('-'),i=Number(index);
 const confirmBox=d.querySelector('.history-confirm');
 if(action==='cancel'){
  const old=historyRestore;historyRestore=-1;confirmBox.hidden=true;
  d.querySelector('[data-a="history-restore-'+old+'"]')?.focus({preventScroll:true});return
 }
 const item=x.passwordHistory?.[action==='apply'?historyRestore:i];
 if(!item)return;
 if(action==='show'){
  const el=$('#history-secret-'+i),wasShown=el.hasAttribute('data-shown');maskHistory(d);
  if(!wasShown){el.textContent=item.secret;el.setAttribute('data-shown','');b.innerHTML=icon('hide');b.setAttribute('aria-pressed','true');historyReveal=setTimeout(()=>maskHistory(d),15000)}
 }else if(action==='copy'){
  const t=epoch;
  try{await navigator.clipboard.writeText(item.secret);if(epoch===t&&d.isConnected)say('Пароль скопирован')}
  catch{if(epoch===t&&d.isConnected)say('Браузер запретил копирование')}
 }else if(action==='restore'){
  maskHistory(d);historyRestore=i;confirmBox.hidden=false;
  confirmBox.innerHTML='<strong>Вернуть выбранную версию?</strong><p>Изменится только пароль в сейфе. На самом сайте пароль останется прежним.</p><div>'+btn('history-cancel','','Отмена')+btn('history-apply','','Вернуть пароль','primary')+'</div>';
  confirmBox.querySelector('[data-a="history-cancel"]').focus();
 }else if(action==='apply'){
  const {secret}=item,updated=Date.now(),next=carryHistory(x,{...x,secret,updated});
  await run(async token=>{
   const items=session.items.map(v=>v.id===x.id?next:v);
   await save(session,items,token);if(epoch!==token)return;
   closePasswordHistory(false);list();say('Пароль восстановлен в сейфе')
  });
  if(!d.isConnected)$('#history-trigger')?.focus({preventScroll:true})
 }
}
function detail(){
 closePasswordHistory(false);clearInterval(clock);
 const x=current(),article=$('article');article.scrollTop=0;
 if(!x){root.classList.remove('focus');article.innerHTML='<div class="intro"><div class="emblem">'+icon('key')+'</div><h2>'+(search?'Нет совпадений':'Пароли и ключи')+'</h2><p>'+(search?'Измените запрос.':'Сохраните логин, ключ доступа или личную заметку.')+'</p>'+btn('new','plus','Создать запись','primary',true)+'</div>';return}
 const field=(k,label,secret=false)=>valueFor(x,k)?'<div class="field"><div><small>'+label+'</small><div class="value" id="v-'+k+'">'+(secret?'••••••••••••':esc(valueFor(x,k)))+'</div></div>'+(secret?btn('show-'+k,'eye','Показать'):'')+btn('copy-'+k,'copy','Копировать')+'</div>':'';
 article.innerHTML='<div class="toolbar">'+btn('back','back','К списку','back')+'<h2>'+esc(x.title)+'</h2>'+(x.trash?btn('restore','refresh','Вернуть','',true)+btn('delete','trash','Удалить навсегда','red'):btn('star','star',x.star?'Убрать из избранного':'В избранное',x.star?'gold':'')+btn('edit','edit','Изменить')+btn('trash','trash','В корзину'))+btn('lock','lock','Заблокировать','mobileLock')+'</div><div class="sheet"><div class="kind">'+icon(x.type)+kindLabels[x.type]+'</div><div class="group">'+field('login','Логин или почта')+field('secret',x.type==='key'?'Ключ':'Пароль',true)+historyTrigger(x)+(x.seed?'<div class="field"><div><small>Код 2FA · <span id="remaining"></span></small><b id="code">··· ···</b></div>'+btn('copy-code','copy','Копировать код')+'</div>':'')+field('url','Сайт')+field('note','Заметка',true)+Object.entries(extraFields[x.type]||{}).map(([k,label])=>field(k,label,true)).join('')+'</div>'+(x.files?.length?'<div class="group attachments"><h3>Вложения</h3>'+x.files.map((f,i)=>'<div class="field"><div>'+esc(f.name)+' <small>'+Math.ceil(f.size/1024)+' КБ</small></div>'+btn('download-'+i,'file','Скачать', '',true)+'</div>').join('')+'</div>':'')+'<p class="dates">Изменено '+date(x.updated)+'<br>Создано '+date(x.created)+'</p></div>';
 if(x.seed){
  const el=$('#code'),left=$('#remaining');let last=-1;
  const tick=async()=>{const now=Date.now(),period=Math.floor(now/30000);left.textContent=(30-Math.floor(now/1000)%30)+' с';if(period===last)return;last=period;
   try{const c=await totp(x.seed,now);if(el.isConnected)el.textContent=c.slice(0,3)+' '+c.slice(3)}catch{el.textContent='Ошибка кода'}};
  tick();clock=setInterval(tick,1000)
 }
}
function edit(x={}){
 clearInterval(clock);mode=x.id?'edit':'new';root.className='editor';root.scrollTop=0;actions.innerHTML=btn('lock','lock','Заблокировать');
 const labels={login:'Логин',key:'Ключ',note:'Заметка',card:'Карта',identity:'Личные данные'};
 draftFiles=(x.files||[]).slice();
 root.innerHTML=`<form autocomplete="off" spellcheck="false">
  <div class="toolbar">
   ${btn('cancel','back','Назад')}
   <h2>${x.id?'Изменить запись':'Новая запись'}</h2>
   <input type="hidden" id="type">
   <div class="segments" role="group" aria-label="Тип записи">
    ${Object.entries(labels).map(([k,label])=>'<button type="button" '+(x.id?'disabled':'')+' data-a="type-'+k+'">'+icon(k)+'<span>'+label+'</span></button>').join('')}
   </div>
  </div>
  <div class="panels">
   <section class="card identity">
    <h3>${icon('key')}<span id="category"></span></h3>
    <label>Название<input id="title" required maxlength="120" placeholder="Например, личная почта"></label>
    <div class="location-fields">${entryPickerField('vault','Сейф','safe')}${entryPickerField('folder','Папка','folder')}</div>
    <div id="special-fields"></div>
    <label class="loginOnly">Логин или почта<input id="login" maxlength="512" autocapitalize="off" placeholder="Имя пользователя или email"></label>
    <label class="credential" id="secretBox"></label>
    <div class="loginOnly generator">
     <label>Длина <output id="length">24</output><input type="range" min="14" max="64" value="24" id="size"></label>
     ${btn('generate','refresh','Сгенерировать','',true)}
    </div>
    <label class="credential">Сайт<div class="inline">${icon('globe')}<input id="url" maxlength="2048" autocapitalize="off" placeholder="https://"></div></label>
   </section>
   <section class="card loginOnly auth">
    <h3>${icon('otp')}Код 2FA</h3>
    <label>Секретный ключ<input id="seed" type="password" autocomplete="new-password" maxlength="400" placeholder="Необязательно"></label>
    <small>Base32 · SHA-1 · 6 цифр · 30 секунд</small>
   </section>
   <section class="card notes">
    <h3><label for="note">${icon('note')}Заметка</label></h3>
    <textarea id="note" rows="4" maxlength="32000" placeholder="Добавьте пояснение или коды восстановления"></textarea>
   </section>
   <section class="card file-card">
    <div class="file-card-head"><h3>${icon('file')}Вложения</h3><span id="file-count" aria-live="polite"></span></div>
    <div id="file-draft" class="file-list" hidden></div>
    <label id="file-select-label" class="file-select">
     <input id="entry-files" type="file" multiple aria-describedby="file-limits">
     <span class="file-draft-icon">${icon('plus')}</span>
     <span class="file-select-text"><strong id="file-select-action">Выбрать файлы</strong><small id="file-limits">До 4 файлов по 128 КБ</small></span>
    </label>
    <small class="file-secure">${icon('safe')}Файлы шифруются вместе с записью.</small>
   </section>
  </div>
  <div class="foot"><small>${icon('safe')}Шифрование на устройстве</small>${btn('cancel','','Отмена')}<button class="primary">${icon('check')}Сохранить</button></div>
 </form>`;
 $('.editor .toolbar').append(actions);
 $('#type').value=x.type||(Object.hasOwn(types,filter)?filter:'login');
 $('#entry-vault').value=x.id?(x.vault||''):(viewVault==='*'?'':viewVault);
 editFolders(x.id?(x.folder||''):viewFolder);renderDraftFiles();
 for(const k of ['title','login','url','seed','note'])$('#'+k).value=x[k]||'';
 fields(x.secret||'',x.details);if(matchMedia('(pointer:fine)').matches)$('#title').focus({preventScroll:true})
}
function entryPickerField(kind,label,glyph){
 return '<div class="entry-picker-field"><span id="entry-'+kind+'-label">'+label+'</span><input id="entry-'+kind+'" type="hidden"><button id="entry-'+kind+'-trigger" type="button" data-a="entrypick-'+kind+'" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="entry-'+kind+'-label entry-'+kind+'-value">'+icon(glyph)+'<span id="entry-'+kind+'-value"></span>'+icon('down')+'</button></div>'
}
function entryChoices(kind){
 return kind==='vault'?[{id:'',name:'Основной'},...session.org.vaults]:[{id:'',name:'Без папки'},...foldersFor($('#entry-vault').value)]
}
function editFolders(selectedFolder=''){
 for(const [kind,wanted] of [['vault',$('#entry-vault').value],['folder',selectedFolder]]){
  const choices=entryChoices(kind),selected=choices.find(o=>o.id===wanted)||choices[0];
  $('#entry-'+kind).value=selected.id;
  $('#entry-'+kind+'-value').textContent=selected.name
 }
}
function closeEntryPicker(restore=true){
 const d=$('#entry-picker');
 if(!d)return;
 const trigger=$('#entry-'+d.dataset.kind+'-trigger');
 if(d.open)d.close();d.remove();
 trigger?.setAttribute('aria-expanded','false');
 if(restore)trigger?.focus({preventScroll:true})
}
function openEntryPicker(kind){
 if(!['edit','new'].includes(mode)||!['vault','folder'].includes(kind))return;
 closeEntryPicker(false);
 const trigger=$('#entry-'+kind+'-trigger'),anchor=trigger.getBoundingClientRect(),d=document.createElement('dialog');
 const choices=entryChoices(kind),selected=$('#entry-'+kind).value,glyph=kind==='vault'?'safe':'folder';
 d.id='entry-picker';d.className='entry-picker-dialog';d.dataset.kind=kind;d.setAttribute('aria-labelledby','entry-picker-title');
 d.innerHTML='<div class="entry-picker-head"><div><h3 id="entry-picker-title">'+(kind==='vault'?'Выбрать сейф':'Выбрать папку')+'</h3>'+(kind==='folder'?'<small>'+esc(vaultName($('#entry-vault').value))+'</small>':'')+'</div>'+btn('entrypick-close','close','Закрыть список')+'</div><div class="entry-picker-options" role="group" aria-labelledby="entry-picker-title">'+choices.map((o,i)=>'<button type="button" data-a="entrychoose-'+i+'" aria-pressed="'+(o.id===selected)+'"><span class="entry-choice-icon">'+icon(glyph)+'</span><span>'+esc(o.name)+'</span><span class="entry-choice-check">'+icon('check')+'</span></button>').join('')+'</div>'+(kind==='folder'&&choices.length===1?'<p class="entry-picker-note">В этом сейфе пока нет папок.</p>':'');
 d.addEventListener('cancel',e=>{e.preventDefault();closeEntryPicker()});
 d.addEventListener('click',e=>{
  if(e.target!==d)return;
  const r=d.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeEntryPicker()
 });
 root.append(d);trigger.setAttribute('aria-expanded','true');
 if(!matchMedia('(max-width:600px)').matches){
  const width=Math.min(Math.max(anchor.width,240),360,window.innerWidth-24);
  d.style.setProperty('--picker-width',width+'px');
  d.style.setProperty('--picker-left',Math.max(12,Math.min(anchor.left,window.innerWidth-width-12))+'px');
  const below=window.innerHeight-anchor.bottom-16,above=anchor.top-16;
  const flip=below<Math.min(270,58+45*choices.length)&&above>below;
  d.style.setProperty('--picker-edge',(flip?window.innerHeight-anchor.top+6:anchor.bottom+6)+'px');
  d.style.setProperty('--picker-height',Math.min(360,Math.max(120,flip?above:below))+'px');
  d.classList.toggle('entry-picker-up',flip)
 }
 d.showModal();d.querySelector('[aria-pressed="true"]')?.focus()
}

function fields(value='',details={}){
 const t=$('#type').value;
 root.dataset.kind=t;
 $('#category').textContent=kindLabels[t];
 $('#special-fields').innerHTML=Object.entries(extraFields[t]||{}).map(([k,label])=>'<label>'+label+'<input id="special-'+k+'" maxlength="320" autocomplete="off" '+(k==='number'?'inputmode="numeric"':'')+'></label>').join('');
 for(const k of Object.keys(extraFields[t]||{}))$('#special-'+k).value=details[k]||'';
 scope.querySelectorAll('.segments button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.a==='type-'+t)));

 scope.querySelectorAll('.loginOnly').forEach(e=>e.hidden=t!=='login');
 scope.querySelectorAll('.credential').forEach(e=>e.hidden=!['login','key'].includes(t));
 $('#secretBox').innerHTML=t!=='login'?'Значение ключа<textarea id="secret" rows="5" maxlength="32000" autocapitalize="off"></textarea>':'Пароль<div class="inline"><input id="secret" placeholder="Введите пароль" type="password" autocomplete="new-password" maxlength="2048">'+btn('peek-secret','eye','Показать пароль')+btn('copydraft','copy','Копировать пароль')+'</div>';
 $('#secret').value=value
}
async function commit(token,x,remove=false,keepOpen=false){
 const items=session.items.filter(v=>v.id!==x.id);
 if(!remove)items.push(x);
 await save(session,items,token);
 if(epoch!==token)return;
 const editing=mode==='edit'||mode==='new';
 if(editing){filter='all';search='';selected=x.id;if(viewVault!=='*')viewVault=x.vault||'';if(viewFolder)viewFolder=x.folder||''}
 home(editing||(keepOpen&&!(filter==='star'&&!x.star)));say(remove?'Запись удалена':'Сохранено')
}
scope.addEventListener('submit',e=>{
 e.preventDefault();
 run(async token=>{
  if(e.target.matches('.transfer'))return mergeImport(token);
  if(mode==='device'){
   const reg=deviceDraft,record=row;
   if(!reg||!record?.revision)return;
   const passwordInput=$('#device-master'),pass=passwordInput.value;passwordInput.value='';
   let wrap;
   try{wrap=await Device.confirmDevice(reg,deviceRequest())}catch(e){throw Error(e.message==='device_unsupported'?'device_unsupported':'device_failed')}
   if(epoch!==token)return;
   let verified;
   try{verified=await unlock(pass,record,true)}catch{throw Error('pass')}
   if(epoch!==token)return;
   const saved=await Device.protectDevice(record.owner,boxFor(record).s,reg,verified.key,wrap);
   if(epoch!==token)return;
   Device.saveDevice(record.owner,saved);cancelDevice();deviceSettings();say('Быстрая разблокировка включена');return
  }
  if(mode==='spaces'){
   const org=structuredClone(session.org),label=$('#group-name').value.trim(),kind=$('#group-type').value,vault=$('#group-vault').value,editId=e.target.dataset.rename;
   const list=kind==='folder'?org.folders:org.vaults;
   if(!nameOk(label)||list.some(v=>v.id!==editId&&(kind!=='folder'||v.vault===vault)&&v.name.toLocaleLowerCase('ru')===label.toLocaleLowerCase('ru'))||(!editId&&list.length>=(kind==='folder'?96:24)))throw Error('space');
   if(editId){const target=list.find(v=>v.id===editId);if(!target)throw Error('space');target.name=label;}
   else list.push({id:crypto.randomUUID(),name:label,...(kind==='folder'?{vault}:{})});
   await saveSpaces(token,org,editId?'Название изменено':'Создано');return
  }
  if(mode==='gate'||mode==='change'){
   const pass=$('#master').value;
   if($('#again')){
    if(pass.trim().length<14)throw Error('short');
    if(pass!==$('#again').value)throw Error('match');
    if(mode==='change'){try{await unlock($('#old').value,row)}catch{throw Error('pass')}}
    if(epoch!==token)return;
    const salt=bytes(16),s={salt,org:session?.org||emptyOrg(),owner:row.owner,revision:row.revision,key:await derive(pass,salt)};
    if(epoch!==token)return;
    await save(s,session?.items||[],token);
    if(mode==='change'&&epoch===token)try{Device.forgetDevice(row.owner)}catch{}
   }else{
    let s;try{s=await unlock(pass,row)}catch{if(token===epoch)$('#master').value='';throw Error('pass')}
    if(token!==epoch)return;session=s;active()
   }
   if(token===epoch)home();return
  }
  const type=$('#type').value,v=k=>$('#'+k).value,old=mode==='edit'?current():null;
  const x={id:old?.id||crypto.randomUUID(),type,title:v('title').trim(),login:type==='login'?v('login').trim():'',secret:type==='note'?'':v('secret'),url:type==='note'?'':v('url').trim(),note:v('note'),seed:type==='login'?v('seed').trim():'',star:!!old?.star,created:old?.created||Date.now(),updated:Date.now()};
  if(!x.title)throw Error('title');
  if(v('entry-vault'))x.vault=v('entry-vault');
  if(v('entry-folder'))x.folder=v('entry-folder');
  if(draftFiles.length)x.files=draftFiles.slice();
  if(extraFields[type]){
   x.secret='';x.url='';
   x.details=Object.fromEntries(Object.keys(extraFields[type]).map(k=>[k,v('special-'+k).trim()]));
   if(type==='card')x.details.number=x.details.number.replace(/\s|-/g,'');
  }
  if(!x.note.trim()&&!x.secret&&!x.login&&!x.seed&&!x.files?.length&&!Object.values(x.details||{}).some(Boolean))throw Error('empty');
  if(x.seed)base32(x.seed);
  await commit(token,carryHistory(old,x))
 })
});
scope.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b)return;
 const a=b.dataset.a,[verb,k]=a.split('-');
 if(a==='lock'){lock();return}
 if(busy)return;
 if(a==='load'){load();return}
 if(verb==='peek'){const input=$('#'+k),reveal=input.type==='password';input.type=reveal?'text':'password';b.innerHTML=icon(reveal?'hide':'eye');b.title=reveal?'Скрыть пароль':'Показать пароль';b.setAttribute('aria-label',b.title);return}
 if(a==='device-open'&&mode==='gate'&&row?.revision){
  const reg=usableDevice(),record=row;
  if(!reg)return;
  run(async t=>{
   let s;
   try{const box=boxFor(record),key=await Device.openDevice(record.owner,box.s,reg,deviceRequest());s=await openWithKey(record,box,key)}
   catch(e){throw Error(e.message==='device_unsupported'?'device_unsupported':'device_failed')}
   if(t!==epoch)return;
   deviceAbort=null;session=s;active();home()
  });return
 }
 if(a==='device-forget'&&row?.revision&&(mode==='device'||mode==='gate')){
  try{Device.forgetDevice(row.owner)}catch{say('Не удалось изменить настройки браузера.');return}
  cancelDevice();if(mode==='gate')gate(false);else deviceSettings();say('Быстрая разблокировка отключена');return
 }
 if(!session)return;
 if(a==='device-settings'){cancelDevice();deviceSettings();return}
 if(a==='device-enroll'&&mode==='device'){
  run(async t=>{
   let reg;
   try{reg=await Device.enrollDevice(session.owner,deviceRequest())}catch(e){throw Error(e.message==='device_unsupported'?'device_unsupported':'device_failed')}
   if(t!==epoch)return;
   deviceDraft=reg;deviceAbort=null;deviceSettings();$('#device-master').focus({preventScroll:true})
  });return
 }
 const x=current();
 if(a==='entrypick-close'){closeEntryPicker();return}
 if(verb==='entrypick'){openEntryPicker(k);return}
 if(verb==='entrychoose'){
  const d=$('#entry-picker'),kind=d?.dataset.kind;
  if(!kind||!d.open)return;
  const option=entryChoices(kind)[Number(k)];if(!option)return;
  if(kind==='vault'){
   const previous=$('#entry-vault').value;$('#entry-vault').value=option.id;
   editFolders(previous===option.id?$('#entry-folder').value:'')
  }else editFolders(option.id);
  closeEntryPicker();return
 }
 if(a==='history'){openPasswordHistory(x);return}
 if(verb==='history'){await historyAction(a,b,x);return}
 if(a==='location'){openLocation();return}
 if(a==='location-close'){closeLocation();return}
 if(a==='locate'){
  viewVault=b.dataset.vault;viewFolder=b.dataset.folder;
  selected='';filter='all';closeLocation(false);home();
  $('#space-trigger')?.focus({preventScroll:true});return
 }
 if(a==='spaces'){closeLocation(false);editSpaces();return}
 if(verb==='grouptype'&&!$('.space-form')?.dataset.rename){setGroupType(k);return}
 if(a==='groupvault'&&!$('.space-form')?.dataset.rename){setGroupParent(b.dataset.vault);$('#group-vault-title').focus();return}
 if(a==='groupreset'){editSpaces();return}
 if(verb==='rename'){
  const id=a.slice(7),folder=session.org.folders.find(v=>v.id===id),obj=folder||session.org.vaults.find(v=>v.id===id);
  if(!obj)return;
  const form=$('.space-form');form.dataset.rename=id;setGroupType(folder?'folder':'vault');setGroupParent(folder?.vault||'');
  $('.space-type').hidden=true;$('#group-parent').hidden=true;$('#group-help').hidden=true;
  $('#group-heading').textContent=folder?'Переименовать папку':'Переименовать сейф';
  $('#group-name').value=obj.name;$('#group-save').innerHTML=icon('check')+'Сохранить';$('#group-reset').hidden=false;$('#group-name').focus();return
 }
 if(verb==='remove'){
  const id=a.slice(7);
  if(session.items.some(x=>x.vault===id||x.folder===id)||session.org.folders.some(f=>f.vault===id)){say('Сначала переместите записи и папки, включая записи в корзине.');return}
  if(!confirm('Удалить пустую группу?'))return;
  run(t=>saveSpaces(t,{vaults:session.org.vaults.filter(v=>v.id!==id),folders:session.org.folders.filter(f=>f.id!==id)},'Группа удалена'));return
 }
 if(verb==='dropfile'){draftFiles=draftFiles.filter((_,i)=>i!==Number(k));renderDraftFiles();return}
 if(verb==='download'){const f=x?.files?.[Number(k)];if(f)try{downloadFile(f)}catch{say('Не удалось скачать вложение.')}return}
 if(a==='pick'){showFilters($('#choices').hidden);return}
 if(verb==='filter'){
  showFilters(false);filter=k;search='';$('#query').value='';selected='';list();$('#rows').scrollTop=0;$('#filters').focus();return
 }
 if(verb==='type'){
  if(mode!=='new'||k===$('#type').value)return;
  const value=$('#secret').value;
  if(k==='login'&&(/[\r\n]/.test(value)||value.length>2048)){say('Для многострочного ключа выберите тип «Ключ или токен».');return}
  $('#type').value=k;fields(value);return
 }
 if(verb==='item'){selected=a.slice(5);root.classList.add('focus');list()}
 else if(a==='back')root.classList.remove('focus');
 else if(a==='order'){order=order==='recent'?'alpha':'recent';b.innerHTML=icon('sort')+(order==='recent'?'Недавние':'А–Я');list()}
 else if(a==='change'){clearInterval(clock);actions.innerHTML=btn('lock','lock','Заблокировать');gate(true)}
 else if(a==='new')edit();
 else if(a==='edit')edit(x);
 else if(a==='cancel'){cancelDevice();home(mode==='edit')}
 else if(a==='generate'){if(!$('#secret').value||confirm('Заменить пароль в форме?'))$('#secret').value=generate(+$('#size').value)}
 else if(verb==='show'){
  const el=$('#v-'+k),show=!el.dataset.visible;
  el.textContent=show?valueFor(x,k):'••••••••••••';el.dataset.visible=show?'1':'';
  b.innerHTML=icon(show?'hide':'eye');b.title=show?'Скрыть':'Показать';b.setAttribute('aria-label',b.title)
 }else if(verb==='copy'||a==='copydraft'){
  try{const value=a==='copydraft'?$('#secret').value:k==='code'?$('#code').textContent.replace(' ',''):valueFor(x,k);if(!value||(k==='code'&&!/^\d{6}$/.test(value)))return;await navigator.clipboard.writeText(value);say('Скопировано в буфер обмена')}catch{say('Браузер запретил копирование')}
 }else if(['star','trash','restore','delete'].includes(a)){
  if(a==='delete'&&!confirm('Удалить запись навсегда? Восстановить её не получится.'))return;
  const updated={...x,updated:Date.now()};
  if(a==='star')updated.star=!x.star;else updated.trash=a==='trash';
  run(t=>commit(t,updated,a==='delete',a==='star'))
 }
});
scope.addEventListener('change',e=>{
 const id=e.target.id;
 if(id==='entry-files'){
  const input=e.target,files=[...input.files];input.value='';
  if(!files.length)return;
  run(async t=>{
   if(files.length+draftFiles.length>FILE_COUNT||files.some(f=>f.size<1||f.size>FILE_LIMIT))throw Error('file_size');
   const added=await Promise.all(files.map(async f=>({name:takeFileName(f.name),size:f.size,data:b64(new Uint8Array(await f.arrayBuffer()))})));
   if(t!==epoch||!['new','edit'].includes(mode))return;
   draftFiles.push(...added);renderDraftFiles();
  })
 }
});
scope.addEventListener('input',e=>{
 if(e.target.id==='query'){search=e.target.value;list();$('#rows').scrollTop=0}
 if(e.target.id==='size'){$('#length').textContent=e.target.value;e.target.style.setProperty('--fill',((e.target.value-14)*2)+'%')}
});
function showFilters(open){
 const panel=$('#choices');if(!panel)return;
 panel.hidden=!open;
 $('#filters').setAttribute('aria-expanded',String(open));
 if(open){
  const trigger=$('#filters'),box=trigger.getBoundingClientRect();
  const bounds=$('.catalog').getBoundingClientRect();
  const below=Math.min(window.innerHeight,bounds.bottom)-box.bottom-13,above=box.top-Math.max(0,bounds.top)-13;
  const up=below<365&&above>below;
  panel.classList.toggle('opens-up',up);
  panel.style.setProperty('--filter-room',Math.max(82,Math.floor(up?above:below))+'px');
  const checked=panel.querySelector('[aria-pressed=true]');
  checked?.focus({preventScroll:true});
  if(checked){const outer=panel.getBoundingClientRect(),inner=checked.getBoundingClientRect();if(inner.bottom>outer.bottom)panel.scrollTop+=inner.bottom-outer.bottom+5;else if(inner.top<outer.top)panel.scrollTop-=outer.top-inner.top+5}
 }
}
function outside(e){
 if(!e.target.closest?.('.picker'))showFilters(false)
}
scope.addEventListener('pointerdown',outside);
scope.addEventListener('focusin',outside);
document.addEventListener('pointerdown',e=>{if(e.target!==scope.host)showFilters(false)},{signal});
scope.addEventListener('focusout',e=>{if(e.relatedTarget&&!scope.contains(e.relatedTarget))showFilters(false)});
for(const event of ['pointerdown','keydown','input','wheel','touchstart'])scope.addEventListener(event,active,{capture:true,passive:true});
window.addEventListener('resize',()=>closeEntryPicker(),{signal});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();if(session&&mode==='home')detail();
  for(const el of scope.querySelectorAll('input[autocomplete="new-password"],input[autocomplete="off"][id="master"],#old'))el.type='password'}
 else if(hiddenAt&&Date.now()-hiddenAt>=60000)lock()
},{signal});
scope.addEventListener('touchstart',e=>{
 if(mode==='edit'||mode==='new'||mode==='change'||e.target.closest('input,textarea,select,.value'))e.stopPropagation()
},{passive:true});
scope.addEventListener('keydown',e=>{
 e.stopPropagation();
 if(e.target.closest('#entry-picker')){
  if(e.key==='Escape'){e.preventDefault();closeEntryPicker();return}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   e.preventDefault();
   const rows=Array.from($('#entry-picker').querySelectorAll('[data-a^="entrychoose-"]')),i=rows.indexOf(e.target);
   const index=e.key==='Home'?0:e.key==='End'?rows.length-1:i<0?(e.key==='ArrowDown'?0:rows.length-1):(i+(e.key==='ArrowDown'?1:rows.length-1))%rows.length;
   rows[index]?.focus();return
  }
 }
 if(e.target.closest('.entry-picker-field')&&['ArrowDown','ArrowUp'].includes(e.key)){
  const trigger=e.target.closest('button[data-a^="entrypick-"]');
  if(trigger){e.preventDefault();openEntryPicker(trigger.dataset.a.slice(10));return}
 }
 if(e.target.closest('.picker')){
  const panel=$('#choices');
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   e.preventDefault();
   if(panel.hidden){showFilters(true);return}
   const choices=Array.from(panel.querySelectorAll('button[data-a]')),i=choices.indexOf(e.target),n=choices.length;
   choices[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:n-1))%n].focus();return
  }
  if(e.key==='Escape'&&!panel.hidden){e.preventDefault();showFilters(false);$('#filters').focus();return}
 }
 if(e.key==='Escape'&&$('.space-parent-picker')?.open){e.preventDefault();$('.space-parent-picker').open=false;$('#group-vault-title').focus();return}
 if(e.key==='Escape'&&$('#password-history')?.open){e.preventDefault();if(!busy)closePasswordHistory();return}
 if(e.key==='Escape'&&$('#location-picker')?.open){e.preventDefault();closeLocation();return}
 if(e.key==='Escape'&&!busy){
  if(mode==='edit'||mode==='new'||mode==='change'||mode==='spaces'||mode==='device'){cancelDevice();home(mode==='edit')}
  else if(root.classList.contains('focus'))root.classList.remove('focus');
  else lock()
 }
});
signal.addEventListener('abort',()=>{clearTimeout(notice);lock()},{once:true});
if(window!==window.top||!crypto.subtle)root.textContent='Откройте сайт по HTTPS в отдельной вкладке.';
else load();
return lock
}

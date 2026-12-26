'use strict';
window.DB = (()=>{
 const admin=document.body.dataset.admin==='true';
 const handoffKey='lecture-reader-pause-handoff';
 let handoff=null;try{handoff=sessionStorage.getItem(handoffKey);sessionStorage.removeItem(handoffKey)}catch{}
 let key=admin?'lecture-admin-session':(/^[a-f0-9]{64}$/.test(handoff||'')?'lecture-pause-visitor-session':'lecture-visitor-session');
 let session=App.storage.get(key),refreshPromise=null;
 const rememberedReaderKey='lecture-remembered-reader-v1';
 const validProof=value=>/^[a-f0-9]{64}$/.test(value||'');
 const createReaderProof=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
 const rememberedReaderProof=()=>admin?null:App.storage.get(rememberedReaderKey);
 const savedReaderProof=rememberedReaderProof();
 let readerProof=admin?null:validProof(handoff)?handoff:validProof(savedReaderProof)?savedReaderProof:createReaderProof();
 function startReaderLogin(){readerProof=createReaderProof()}
 function rememberReader(){
  App.storage.set(rememberedReaderKey,readerProof);
  return rememberedReaderProof()===readerProof;
 }
 function forgetReader(){
  if(rememberedReaderProof()===readerProof)App.storage.del(rememberedReaderKey);
 }
 function carryReaderProof(){try{sessionStorage.setItem(handoffKey,readerProof);if(sessionStorage.getItem(handoffKey)!==readerProof)throw new Error()}catch{throw new Error('Разрешите хранение данных в браузере и повторите вход.')}}
 let readerDevice=null;
 function browserKey(){if(admin)return null;if(readerDevice)return readerDevice;const name='lecture-reader-device-v1';let value=localStorage.getItem(name);
 if(!value){const old=document.cookie.match(/(?:^|;\s*)__Host-agu-visitor=([a-f0-9]{64})(?:;|$)/);if(old){value=old[1];localStorage.setItem(name,value)}}if(!/^[a-f0-9]{64}$/.test(value||'')){value=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');localStorage.setItem(name,value);if(localStorage.getItem(name)!==value)throw new Error('Разрешите сохранение данных сайта.')}readerDevice=value;return value}

 function save(s){session=s?.access_token?{...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)}:null;if(session)App.storage.set(key,session);else App.storage.del(key)}
 async function request(path,options={},auth=true,retry=true){
  if(auth&&session&&session.expires_at<Date.now()/1000+45)await refresh();
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),options.body instanceof Blob?180000:18000);
  try{const r=await fetch(CONFIG.url+path,{...options,signal:abort.signal,headers:{apikey:CONFIG.key,'Content-Type':'application/json',...(!admin&&auth?{'x-client-info':'reader/'+browserKey()+'.'+readerProof}:{}),...(auth?{Authorization:'Bearer '+(session?.access_token||CONFIG.key)}:{}),...options.headers}});
   const raw=await r.text();let data;try{data=raw?JSON.parse(raw):null}catch{if(r.ok)throw new Error('Сервер вернул некорректный ответ. Повторите попытку.');data=null}
   if(r.status===401&&auth&&session&&retry){await refresh();return request(path,options,auth,false)}
   if(!r.ok){const e=new Error(data?.msg||data?.message||data?.error_description||data?.error||`Ошибка сервера (${r.status})`);e.status=r.status;e.code=data?.code;throw e}return data;
  }catch(error){if(error?.name==='AbortError')throw new Error('Сервер не ответил вовремя. Проверьте соединение и повторите попытку.');throw error}finally{clearTimeout(timer)}
 }
 // Web Locks serializes signup/refresh. IndexedDB provides an atomic fallback.
 let lockDb;
 async function lockStore(){
  if(lockDb)return lockDb;
  lockDb=new Promise((resolve,reject)=>{const r=indexedDB.open('lecture-session-locks',1);r.onupgradeneeded=()=>r.result.createObjectStore('locks');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error('Разрешите хранение данных сайта для сохранения доступа.'))});
  return lockDb;
 }
 async function lease(owner,release=false){
  const db=await lockStore();return new Promise((resolve,reject)=>{const tx=db.transaction('locks','readwrite'),st=tx.objectStore('locks');let ok=false;const r=st.get(key);r.onsuccess=()=>{const row=r.result;if(release){if(row?.owner===owner)st.delete(key);ok=true}else if(!row||row.until<Date.now()||row.owner===owner){st.put({owner,until:Date.now()+45000},key);ok=true}};tx.oncomplete=()=>resolve(ok);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Не удалось сохранить сессию.'))});
 }
 async function exclusive(fn){
  if(navigator.locks?.request)return navigator.locks.request(key+'-auth',fn);
  const owner=crypto.randomUUID(),until=Date.now()+35000;
  while(!await lease(owner)){if(Date.now()>until)throw new Error('В другой вкладке обновляется доступ. Подождите несколько секунд и повторите.');await new Promise(r=>setTimeout(r,150))}
  const timer=setInterval(()=>lease(owner).catch(()=>{}),10000);
  try{return await fn()}finally{clearInterval(timer);await lease(owner,true).catch(()=>{})}
 }
 async function refresh(){if(refreshPromise)return refreshPromise;refreshPromise=exclusive(async()=>{const current=App.storage.get(key)||session;if(current&&current.access_token!==session?.access_token&&current.expires_at>Date.now()/1000+45){session=current;return}try{if(!current?.refresh_token)throw new Error('session_expired');save(await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:current.refresh_token})},false))}catch(e){if(e.status===400||e.status===401||e.message==='session_expired'){const newer=App.storage.get(key);if(newer?.refresh_token&&newer.refresh_token!==current?.refresh_token){session=newer;return}save(null);window.dispatchEvent(new Event('session-lost'))}throw e}}).finally(()=>refreshPromise=null);return refreshPromise}
 let visitorPromise=null;
 async function ensureVisitor(){if(visitorPromise)return visitorPromise;visitorPromise=(async()=>{await exclusive(async()=>{session=App.storage.get(key)||session;if(!admin)browserKey();if(!session){try{const probe=key+'-probe';localStorage.setItem(probe,'1');if(localStorage.getItem(probe)!=='1')throw new Error();localStorage.removeItem(probe)}catch{throw new Error('Браузер не сохраняет данные сайта. Разрешите локальное хранилище и откройте сайт снова.')}save(await request('/auth/v1/signup',{method:'POST',body:JSON.stringify({data:{source:'lecture-browser'}})},false));if(!App.storage.get(key)?.refresh_token)throw new Error('Не удалось сохранить сессию браузера. Разрешите хранение данных сайта.')}});if(!session)throw new Error('Анонимный доступ недоступен. Обратитесь к владельцу.');if(session.expires_at<Date.now()/1000+45)await refresh();return session})().finally(()=>visitorPromise=null);return visitorPromise}
 async function usePauseIdentity(){if(admin)throw new Error('Недоступно');if(visitorPromise)await visitorPromise.catch(()=>{});if(refreshPromise)await refreshPromise.catch(()=>{});key='lecture-pause-visitor-session';session=App.storage.get(key);}
 async function login(email,password){save(await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false));return session}
 async function logout(){try{if(session)await request('/auth/v1/logout',{method:'POST'})}finally{save(null)}}
 function select(table,query=''){return request('/rest/v1/'+table+'?'+query)}
 function rpc(name,args={}){return request('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(args)})}
 function insert(table,data){return request('/rest/v1/'+table,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(data)})}
 function update(table,id,data,expected){return request('/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id)+(expected?'&updated_at=eq.'+encodeURIComponent(expected):''),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(data)})}
 function remove(table,id){return request('/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=representation'}})}
 async function profile(){if(!session?.user?.id)throw new Error('session_expired');const rows=await select('profiles','select=*&id=eq.'+session.user.id);if(!rows[0])throw new Error('Профиль не найден. Проверьте настройку базы.');return rows[0]}
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){session=App.storage.get(key);if(!session)window.dispatchEvent(new Event('session-lost'))}});
 return {request,ensureVisitor,login,logout,select,rpc,insert,update,remove,profile,carryReaderProof,usePauseIdentity,startReaderLogin,rememberReader,forgetReader,get session(){return session}};
})();


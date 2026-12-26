'use strict';
window.TransferPage=(()=>{
const BLOCK=1048576,FRAME=16384,WINDOW=4,wait=ms=>new Promise(r=>setTimeout(r,ms));
const bytes=n=>{let k=0;while(n>=1000&&k<4){k++;n/=1000}return n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' '+['Б','КБ','МБ','ГБ','ТБ'][k]};
const duration=s=>s>=3600?Math.floor(s/3600)+' ч '+Math.floor(s/60)%60+' мин':s>=60?Math.floor(s/60)+' мин '+Math.floor(s%60)+' с':Math.ceil(s)+' с';
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const count=n=>Math.ceil(n/BLOCK);
async function fingerprint(file,progress){
 const hashes=new Uint8Array(32*count(file.size));
 for(let i=0;i<count(file.size);i++){
  hashes.set(await digest(await file.slice(i*BLOCK,(i+1)*BLOCK).arrayBuffer()),i*32);
  progress(Math.min(file.size,(i+1)*BLOCK));
 }
 return {id:hex(await digest(hashes)),hashes};
}
let db,owner,root,job,history=[],mode='send',notice='',pending=null;
const $=sel=>root?.querySelector(sel),esc=App.esc;
function openDB(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open('agu-direct-v1',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('items',{keyPath:'key'});r.result.createObjectStore('parts')};
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
})}
function tx(write,action){return new Promise((resolve,reject)=>{
 const t=db.transaction(['items','parts'],write?'readwrite':'readonly');
 t.onabort=()=>reject(t.error||Error('storage'));
 let req;try{req=action(t.objectStore('items'),t.objectStore('parts'))}catch(e){t.abort();reject(e);return}
 t.oncomplete=()=>resolve(req?.result);
})}
const get=k=>tx(false,i=>i.get(k)),put=r=>tx(true,i=>i.put({...r,time:Date.now()}));
const part=(key,index)=>tx(false,(_,p)=>p.get([key,index]));
const keyFor=(side,id)=>owner+':'+side+':'+id;
const remove=key=>tx(true,(i,p)=>{p.delete(IDBKeyRange.bound([key,0],[key,Number.MAX_SAFE_INTEGER]));i.delete(key)});
async function persistBlock(r,n,data,hash){
 const next={...r,n:n+1,time:Date.now()};
 await tx(true,(i,p)=>{p.put({blob:new Blob(data),hash},[r.key,n]);i.put(next)});
 return next;
}
async function verify(r,update){
 const hashes=new Uint8Array(r.n*32);
 for(let i=0;i<r.n;i++){
  const piece=await part(r.key,i);if(!piece||piece.blob.size!==Math.min(BLOCK,r.size-i*BLOCK))throw Error('lost');
  hashes.set(piece.hash,i*32);update?.(Math.min(r.size,(i+1)*BLOCK));
 }
 if(hex(await digest(hashes))!==r.id)throw Error('integrity');
}
async function save(r){
 let out;
 try{
  const name=r.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
  if(window.showSaveFilePicker)out=await (await showSaveFilePicker({suggestedName:name})).createWritable();
  const chunks=[];
  for(let i=0;i<r.n;i++){
   const piece=await part(r.key,i);if(!piece)throw Error('lost');
   if(out)await out.write(piece.blob);else chunks.push(piece.blob);
  }
  if(out)await out.close();
  else{
   const href=URL.createObjectURL(new Blob(chunks,{type:'application/octet-stream'}));
   const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),120000);
  }
 }catch(e){if(out)await out.abort().catch(()=>{});if(e.name!=='AbortError')App.toast('Не удалось сохранить файл. Проверьте место на устройстве.')}
}
const words={storage:'Браузер не разрешил локальное хранение.',lost:'Браузер удалил часть данных. Удалите запись и начните заново.',integrity:'Проверка файла не пройдена. Удалите запись и повторите передачу.',wrong:'Выбран другой файл. Нужен тот же исходный файл.',missing:'Код не найден или истёк. Запросите новый код у отправителя.',busy:'К этому коду уже подключено другое устройство.',room_limit:'Слишком много открытых подключений. Попробуйте через 15 минут.',space:'Недостаточно места в браузере. Освободите место и продолжите.',network:'Прямое соединение недоступно. Попробуйте другую сеть или общий Wi-Fi.',access_denied:'Сеанс завершён. Войдите снова.',invalid:'Получены некорректные данные. Передача остановлена.',stale:'Передача завершена на другом устройстве.',decline:'Получатель отклонил файл.',other:'Передача остановлена на другом устройстве. Сохранённые части остались в браузере.',tabs:'Передача уже открыта в другой вкладке.'};
const explain=e=>e.name==='QuotaExceededError'?words.space:words[e.message]||'Не удалось продолжить. Проверьте интернет и разрешения браузера.';
function end(j,message,notify=true){
 if(job!==j)return;
 if(notify&&j.dc?.readyState==='open')try{j.dc.send(JSON.stringify({type:'stop'}))}catch{}
 job=null;j.pc?.close();clearInterval(j.timer);j.release?.();
 if(j.rev&&j.send)signal(j,'close').catch(()=>{});
 notice=message;pending=null;refresh();
 if(!root&&message)App.toast(message);
}
function fail(j,e){if(job===j)end(j,explain(e))}
function check(j){if(job!==j)throw Error('stale')}
function requireTrue(ok){if(!ok)throw Error('invalid')}
function signal(j,action,sdp=null){
 return DB.rpc('transfer_link',{p_action:action,p_room:j.code,p_key:j.secret,p_rev:j.rev||null,p_sdp:sdp});
}
function code(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')}
function emit(j,type,data={}){check(j);j.dc.send(JSON.stringify({type,...data}))}
function setPhase(j,phase){check(j);j.phase=phase;j.stamp=Date.now();render()}
function metric(j,n){
 const now=Date.now();j.done=n;j.stamp=now;
 if(now-j.last>=500){const rate=(n-j.prev)*1000/(now-j.last);j.speed=j.speed ? .65*j.speed+.35*rate : rate;j.last=now;j.prev=n}
 paint();
}
function resetRate(j){j.speed=0;j.prev=j.done;j.last=Date.now();j.stamp=j.last}
async function lock(j){
 if(!navigator.locks)return;
 await new Promise((resolve,reject)=>navigator.locks.request('agu-transfer:'+owner,{ifAvailable:true},l=>{
  if(!l||job!==j){reject(Error('tabs'));return}
  return new Promise(done=>{j.release=done;resolve()})
 }).catch(reject));
}
async function start(file,room,prior){
 if(job)return;
 const j=job={send:!!file,file,secret:crypto.randomUUID(),code:room||code(),phase:file?'hash':'link',done:0,size:file?.size||0,name:file?.name||'',attempt:0,expected:prior?.id};
 notice='';pending=null;resetRate(j);
 try{
  render();
  await lock(j);check(j);
  if(file){
   const {id,hashes}=await fingerprint(file,n=>{check(j);metric(j,n)});check(j);
   if(prior&&prior.id!==id)throw Error('wrong');
   j.hashes=hashes;
   const key=keyFor('send',id);
   j.r={key,id,name:file.name,size:file.size,send:true,n:prior?.n||0};
   await put(j.r);check(j);j.done=Math.min(file.size,j.r.n*BLOCK);resetRate(j);
  }
  j.timer=setInterval(()=>{
   if(job!==j)return;
   if(j.phase==='run'&&Date.now()-j.stamp>60000)retry(j,j.pc);
   else paint();
  },1000);
  await connect(j);
 }catch(e){fail(j,e)}
}

async function retry(j,pc){
 if(job!==j||j.pc!==pc||j.retrying||['verify','done'].includes(j.phase)||j.r?.complete&&j.send)return;
 j.retrying=true;j.pc=null;pc?.close();
 if(++j.attempt>3){end(j,words.network);return}
 setPhase(j,'retry');
 try{await j.chain;await wait(1600*j.attempt);check(j);j.retrying=false;await connect(j)}catch(e){fail(j,e)}
}
async function connect(j){
 check(j);
 const pc=j.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
 const live=()=>job===j&&pc===j.pc;
 j.chain=Promise.resolve();j.parts=[];j.head=null;j.pumping=false;j.remotePause=false;j.started=false;
 if(!j.attempt)setPhase(j,'link');
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')retry(j,pc);
 if(pc.connectionState==='disconnected')setTimeout(()=>{if(pc.connectionState==='disconnected')retry(j,pc)},6500)};
 function attach(dc){
  if(!live()||j.channelPC===pc){dc.close();return}
  j.channelPC=pc;j.dc=dc;dc.binaryType='arraybuffer';
  dc.onclose=()=>retry(j,pc);
  dc.onopen=()=>{
   if(!live()||j.opened===pc)return;
   j.opened=pc;setPhase(j,'wait');
   if(j.send){
    signal(j,'connected').catch(()=>{});
    if(j.reconnectKey)emit(j,'reconnect');
    else{j.reconnectKey=crypto.randomUUID();emit(j,'meta',{id:j.r.id,size:j.size,name:j.name,paused:!!j.paused,token:j.reconnectKey})}
   }
  };
  dc.onmessage=e=>{
   if(!live())return;
   j.chain=j.chain.then(()=>live()?message(j,e.data,pc):null).catch(err=>{if(live())fail(j,err)});
  };
  if(dc.readyState==='open')dc.onopen();
 }
 async function local(desc){
  await pc.setLocalDescription(desc);
  for(let i=0;i<60&&live()&&pc.iceGatheringState!=='complete';i++)await wait(100);
  return pc.localDescription.sdp;
 }
 const until=Date.now()+(j.attempt?65000:900000);
 try{
  if(j.send){
   j.rev=crypto.randomUUID();attach(pc.createDataChannel('agu-transfer'));
   const sdp=await local(await pc.createOffer());if(!live())return;
   await signal(j,'offer',sdp);if(!live())return;
   j.deadline=until;if(!j.attempt)setPhase(j,'code');
   while(live()){
    await wait(j.attempt?1300:Date.now()+840000<until?2000:5000);
    if(!live())return;
    const result=await signal(j,'poll');
    if(result.state)throw Error('missing');
    if(result.sdp){await pc.setRemoteDescription({type:'answer',sdp:result.sdp});break}
    if(Date.now()>until)throw Error('missing');
   }
  }else{
   pc.ondatachannel=e=>attach(e.channel);
   while(live()){
    const result=await signal(j,'join');if(!live())return;
    if(result.rev){
     j.rev=result.rev;await pc.setRemoteDescription({type:'offer',sdp:result.sdp});
     const sdp=await local(await pc.createAnswer());if(!live())return;
     const ok=await signal(j,'answer',sdp);if(!ok.ok)throw Error('missing');break;
    }
    if(result.state==='busy'||!j.attempt||Date.now()>until)throw Error(result.state==='busy'?'busy':'missing');
    await wait(1700);
   }
  }
  if(!live())return;
  if(j.dc?.readyState!=='open')setPhase(j,'link');
  setTimeout(()=>{if(live()&&j.dc?.readyState!=='open')retry(j,pc)},22000);
 }catch(e){if(live()){if(words[e.message])throw e;retry(j,pc)}}
}
async function accept(j){
 check(j);if(j.phase!=='accept')return;
 setPhase(j,'prepare');
 const estimate=await navigator.storage?.estimate?.().catch(()=>null);
 check(j);
 if(estimate?.quota&&estimate.quota-estimate.usage<(j.size-j.done)*1.01)throw Error('space');
 navigator.storage?.persist?.().catch(()=>{});
 await put(j.r);check(j);if(j.phase!=='prepare')return;j.accepted=j.r.id;
 begin(j);emit(j,'ready',{n:j.r.n,paused:!!j.paused});
 if(j.done===j.size)await finish(j);
}
function begin(j){
 j.started=true;resetRate(j);setPhase(j,j.paused||j.remotePause?'paused':'run');
 if(j.send)pump(j);
}
function pause(j){
 if(!j.started||j.dc.readyState!=='open')return;
 j.paused=!j.paused;emit(j,'pause',{value:j.paused});begin(j);
}
async function pump(j){
 if(j.pumping||j.phase!=='run')return;
 const pc=j.pc,dc=j.dc;j.pumping=true;
 try{
  while(job===j&&j.pc===pc&&j.phase==='run'&&j.next<count(j.size)&&j.next<j.r.n+WINDOW){
   const n=j.next,offset=n*BLOCK;
   const buf=await j.file.slice(offset,offset+BLOCK).arrayBuffer();
   if(job!==j||j.pc!==pc||j.phase!=='run')return;
   emit(j,'block',{n,hash:hex(j.hashes.subarray(n*32,n*32+32))});
   for(let k=0;k<buf.byteLength;k+=FRAME){
    while(dc.bufferedAmount>2*BLOCK&&job===j&&j.pc===pc)await wait(15);
    if(job!==j||j.pc!==pc)return;
    dc.send(buf.slice(k,k+FRAME));j.stamp=Date.now();
   }
   j.next++;
  }
 }catch(e){if(j.pc===pc)retry(j,pc)}finally{if(j.pc===pc)j.pumping=false}
}
async function finish(j){
 j.checked=0;setPhase(j,'verify');await verify(j.r,n=>{check(j);j.checked=n;paint()});check(j);
 j.r.complete=true;await put(j.r);check(j);
 if(j.dc.readyState==='open')emit(j,'done');
 setPhase(j,'done');
}
async function message(j,data,pc){
 if(typeof data!=='string'){
  requireTrue(!j.send&&j.started&&j.head&&data instanceof ArrayBuffer&&data.byteLength>0&&data.byteLength<=FRAME);
  j.stamp=Date.now();j.parts.push(data);j.head.left-=data.byteLength;
  requireTrue(j.head.left>=0&&j.parts.length<=BLOCK/FRAME);
  if(j.head.left)return;
  const h=await digest(await new Blob(j.parts).arrayBuffer());
  requireTrue(hex(h)===j.head.hash);
  j.r=await persistBlock(j.r,j.head.n,j.parts,h);j.parts=[];j.head=null;
  if(job!==j||pc!==j.pc)return;
  metric(j,Math.min(j.size,j.r.n*BLOCK));j.attempt=0;
  emit(j,'ack',{n:j.r.n});
  if(j.done===j.size)await finish(j);return;
 }
 requireTrue(data.length<4096);
 const m=JSON.parse(data);
 if(j.phase==='done')return;
 if(m.type==='stop'){end(j,words.other,false);return}
 if(m.type==='decline'){end(j,words.decline,false);return}
 if(m.type==='pause'){
  requireTrue(j.started);j.remotePause=!!m.value;begin(j);return
 }
 if(j.send){
  if(m.type==='proof'){
   requireTrue(!j.started&&j.phase==='wait'&&j.reconnectKey&&m.token===j.reconnectKey);
   emit(j,'meta',{id:j.r.id,size:j.size,name:j.name,paused:!!j.paused,token:j.reconnectKey});return;
  }
  if(m.type==='ready'){
   requireTrue(!j.started&&Number.isSafeInteger(m.n)&&m.n>=0&&m.n<=count(j.size));
   j.r.n=j.next=m.n;j.done=Math.min(j.size,m.n*BLOCK);j.remotePause=!!m.paused;begin(j);return
  }
  if(m.type==='ack'){
   requireTrue(j.started&&m.n===j.r.n+1&&m.n<=j.next);
   j.r.n=m.n;j.attempt=0;metric(j,Math.min(m.n*BLOCK,j.size));pump(j);await put(j.r);return
  }
  if(m.type==='done'){
   requireTrue(j.started&&j.done===j.size);
   j.r.complete=true;await put(j.r);end(j,'Файл получен и проверен.',false);return
  }
 }else{
  if(m.type==='reconnect'){
   requireTrue(j.phase==='wait'&&j.reconnectKey);emit(j,'proof',{token:j.reconnectKey});return
  }
  if(m.type==='meta'){
   if(j.reconnectKey)requireTrue(m.token===j.reconnectKey);
   j.reconnectKey=m.token;
   requireTrue(j.phase==='wait'&&typeof m.name==='string'&&m.name.length<=512&&Number.isSafeInteger(m.size)&&m.size>=0&&m.size<=2**41&&typeof m.id==='string'&&/^[a-f0-9]{64}$/.test(m.id));
   if((j.expected&&m.id!==j.expected)||(j.accepted&&m.id!==j.accepted))throw Error('wrong');
   const key=keyFor('receive',m.id),old=await get(key);
   if(job!==j||pc!==j.pc)return;
   if(old)requireTrue(old.size===m.size);
   j.r=old||{key,id:m.id,size:m.size,name:m.name.replace(/[\u0000-\u001f\u202a-\u202e]/g,''),send:false,n:0};
   j.name=j.r.name;j.size=m.size;j.done=Math.min(m.size,j.r.n*BLOCK);j.remotePause=!!m.paused;
   setPhase(j,'accept');if(j.accepted===m.id)await accept(j);return;
  }
  if(m.type==='block'){
   requireTrue(j.started&&!j.head&&m.n===j.r.n&&m.n<count(j.size)&&/^[a-f0-9]{64}$/.test(m.hash));
   j.head={n:m.n,hash:m.hash,left:Math.min(BLOCK,j.size-m.n*BLOCK)};return
  }
 }
 throw Error('invalid');
}

const titles={hash:'Проверка файла',link:'Соединяем устройства',retry:'Восстанавливаем связь',code:'Ожидаем получателя',wait:'Ожидаем подтверждения',accept:'Входящий файл',prepare:'Подготовка',run:'Передача идёт',paused:'На паузе',verify:'Проверяем целостность',done:'Получено'};
const glyph=which=>'<svg aria-hidden="true" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+({send:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',receive:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',pair:'M4 7h16l-4-4M20 17H4l4 4',pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8z',copy:'M9 9h11v12H9zM4 15V4h11',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'}[which])+'"/></svg>';
const button=(id,label,primary=false)=>'<button type="button" class="btn '+(primary?'primary':'ghost')+'" data-do="'+id+'">'+label+'</button>';
const progress=(n,size)=>size?Math.min(100,n/size*100):0;
function paint(){
 const j=job;if(!j)return;
 const clock=$('#tx-expiry');
 if(clock){const s=Math.max(0,Math.ceil((j.deadline-Date.now())/1000));clock.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 const meter=$('#tx-meter');if(!meter)return;
 const now=Date.now(),checking=j.phase==='verify',n=checking?j.checked||0:j.done;
 if(n<j.size&&now-(j.drawAt||0)<120)return;
 j.drawAt=now;
 const p=j.phase==='done'?100:progress(n,j.size);
 const write=(id,text)=>{const el=$('#tx-'+id);if(el)el.textContent=text};
 meter.value=p;
 write('pct',p>0&&p<0.1?'<0,1%':(p===100?100:Math.floor(p*10)/10).toLocaleString('ru-RU')+'%');
 write('bytes',bytes(n)+' из '+bytes(j.size));
 const speed=['run','hash'].includes(j.phase)&&now-j.stamp<5000?j.speed:0;
 write('speed',speed?bytes(speed)+'/с':'—');
 write('time',speed&&n<j.size?'≈ '+duration((j.size-n)/speed):'—');
 write('left',bytes(Math.max(0,j.size-n)));
}
function active(j){
 const phase=j.phase,hash=phase==='hash',done=phase==='done',verify=phase==='verify',paused=phase==='paused';
 const moving=['run','paused','verify','hash','done'].includes(phase);
 const ext=(j.name.match(/\.([a-z0-9]{1,8})$/i)?.[1]||'').toUpperCase();
 const step=hash?0:done?3:verify?2:phase==='run'||paused||j.accepted&&phase==='retry'?2:1;
 const steps=(j.send?['Проверка','Связь','Отправка','Готово']:['Связь','Приём','Готово']).map((label,i)=>{
  const k=j.send?i:i+1;
  return '<li class="'+(k<step?'past':k===step?'now':'')+'" '+(k===step?'aria-current="step"':'')+'>'+label+'</li>';
 }).join('');
 let detail='';
 if(phase==='code')detail='<div class="tx-pair"><div>Код для получателя <b id="tx-expiry"></b></div><button class="tx-code" type="button" data-do="copy" aria-label="Скопировать код '+j.code+'">'+j.code.match(/.{4}/g).join(' ')+glyph('copy')+'</button><p>На втором устройстве выберите «Получить» и введите этот код. Нажмите на код, чтобы скопировать.</p></div>';
 if(moving){
  const label=hash||verify?'Проверено':j.send?'Передано':'Получено';
  const stats=hash||paused||phase==='run';
  detail='<div class="tx-readout"><strong id="tx-pct"></strong><div>'+label+'<b id="tx-bytes"></b></div></div><progress aria-label="'+label+'" id="tx-meter" max="100"></progress>'+
  (stats?'<div class="tx-stats"><div>'+(hash?'Проверка':'Скорость')+'<b id="tx-speed"></b></div><div>Осталось<b id="tx-left"></b></div><div>До конца<b id="tx-time"></b></div></div>':'');
 }
 const hints={
  hash:'Проверяем файл на этом устройстве. После проверки появится код для получателя.',
  link:'Устанавливаем прямое соединение. Оставьте обе вкладки открытыми.',
  wait:j.send?'Получатель должен подтвердить приём файла.':'Получаем сведения о файле.',
  accept:(j.done?'Уже сохранено '+bytes(j.done)+'. ':'')+'Для приёма потребуется ещё '+bytes(Math.max(0,j.size-j.done))+' в хранилище браузера.',
  prepare:'Проверяем свободное место на устройстве.',
  paused:(j.remotePause?'Пауза на другом устройстве. ':'')+'Чтобы продолжить позже, откройте историю в тех же браузерах и подключитесь по новому коду.',
  retry:'Попытка '+j.attempt+' из 3. Сохранённые части останутся на устройстве.',
  run:j.done===j.size?'Ждём подтверждения целостности.':'Прогресс сохраняется автоматически. Для непрерывной передачи держите обе вкладки открытыми.',
  verify:'Сверяем контрольные суммы полученных частей.',
  done:'Целостность подтверждена. Сохраните копию файла на устройство.'
 };
 const buttons=(phase==='accept'?button('accept',j.done?'Продолжить приём':'Принять',true):'')+
 (['run','paused'].includes(phase)&&(!j.remotePause||j.paused)?button('pause',glyph(j.paused?'play':'pause')+(j.paused?'Продолжить':'Пауза'),true):'')+
 (done?button('save',glyph('receive')+'Сохранить файл',true):'')+button('stop',phase==='accept'?'Отклонить':done?'Готово':j.started?'Завершить сеанс':'Отменить');
 return '<div class="tx-session" data-phase="'+phase+'"><ol class="tx-steps">'+steps+'</ol>'+
 (j.name?'<div class="tx-filecard"><i>'+glyph(j.send?'send':'receive')+'</i><div><h2 title="'+esc(j.name)+'" dir="auto">'+esc(j.name)+'</h2><small>'+(ext?ext+' · ':'')+bytes(j.size)+'</small></div></div>':'')+
 '<div class="tx-status" role="status">'+titles[phase]+'</div>'+detail+
 (hints[phase]?'<p class="tx-hint">'+hints[phase]+'</p>':'')+'<div class="tx-actions">'+buttons+'</div></div>';
}
function idle(){
 return '<div class="tx-tabs">'+['send','receive'].map(m=>'<button type="button" aria-pressed="'+(mode===m)+'" data-do="'+m+'">'+glyph(m)+(m==='send'?'Отправить':'Получить')+'</button>').join('')+'</div>'+
 (mode==='send'?'<button type="button" class="tx-drop" data-do="pick"><i>'+glyph('send')+'</i><strong>Выбрать файл</strong><span>или перетащите его в эту область</span></button><p>Сначала проверим файл, затем покажем код для получателя.</p>':
 '<form id="tx-join"><label for="tx-input">Код отправителя</label><input id="tx-input" placeholder="XXXX XXXX XXXX" autocapitalize="characters" autocomplete="off" maxlength="18" required spellcheck="false"><button class="btn primary" type="submit">Подключиться</button></form><p>'+(pending?'Продолжаем приём файла «'+esc(pending.name)+'».':'Введите 12 символов с экрана отправителя.')+'</p>');
}
function list(){
 return history.length?history.map((r,i)=>{
 const n=Math.min(r.n*BLOCK,r.size);
 return '<div class="tx-row" data-i="'+i+'"><i>'+glyph(r.send?'send':'receive')+'</i><div><strong dir="auto">'+esc(r.name)+'</strong><small>'+(r.send?'Отправка':'Приём')+' · '+(r.complete?'Готово':Math.floor(progress(n,r.size))+'%')+' · '+bytes(n)+' / '+bytes(r.size)+'</small></div><div class="tx-controls">'+
 (r.complete&&!r.send?button('save','Сохранить'):button('resume',r.complete?'Повторить':'Продолжить'))+'<button type="button" aria-label="Удалить локальную запись" data-do="delete">'+glyph('trash')+'</button></div></div>';
 }).join(''):'<p>Здесь появятся завершённые и приостановленные передачи.</p>';
}
function render(){
 if(!root?.isConnected)return;
 if(job)job.drawAt=0;
 root.innerHTML='<div class="tx"><header><h1>Передача файлов</h1><p>Напрямую между устройствами, без загрузки файла на сервер.</p></header><div class="tx-grid'+(job?' tx-busy':'')+'"><section class="tx-box">'+(notice?'<p class="tx-notice" role="status">'+esc(notice)+'</p>':'')+(job?active(job):idle())+'</section><aside class="tx-info">'+glyph('pair')+'<h2>Как это работает</h2><p>Откройте «Передачу» на обоих устройствах. Выберите файл, введите код на втором устройстве и подтвердите приём.</p><p>Держите обе вкладки открытыми. Если связь прервётся, попробуем подключиться снова.</p><details><summary>Как продолжить завтра</summary><p>На тех же устройствах в тех же браузерах нажмите «Продолжить». Отправителю нужно снова выбрать исходный файл и сообщить новый код. Передадутся только недостающие части.</p><p>Не очищайте данные сайта. Приватный режим и нехватка места могут привести к потере прогресса. После приёма сохраните файл на устройство.</p></details><details><summary>Соединение и приватность</summary><p>WebRTC шифрует передачу. Другой участник может узнать ваш IP-адрес. Для связи сервер временно обрабатывает параметры соединения. Если сеть блокирует прямое подключение, попробуйте общий Wi-Fi.</p></details></aside></div>'+
 (!job?'<section class="tx-history"><h2>На этом устройстве</h2>'+list()+'</section>':'')+'<input type="file" id="tx-file" hidden></div>';
 paint();
 const f=$('#tx-join');if(f)f.onsubmit=e=>{e.preventDefault();const input=$('#tx-input'),room=input.value.replace(/[\s-]/g,'').toUpperCase();if(!/^[A-Z2-9]{12}$/.test(room)){input.setCustomValidity('Введите 12 символов кода');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}start(null,room,pending)};
 const drop=$('.tx-drop');if(drop){
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
 drop.ondragleave=()=>drop.classList.remove('over');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');if(e.dataTransfer.files.length===1)start(e.dataTransfer.files[0]);else App.toast('Выберите один файл')};
 }
}
function pick(prior){
 const f=$('#tx-file');f.value='';f.onchange=()=>{if(f.files[0])start(f.files[0],null,prior)};f.click()
}
async function action(e){
 const b=e.target.closest('[data-do]');if(!b)return;
 const a=b.dataset.do,j=job,r=history[b.closest('[data-i]')?.dataset.i];
 try{
  if(a==='save'){b.disabled=true;try{await save(r||j.r)}finally{b.disabled=false}return}
  if(j){
   if(a==='copy'){await navigator.clipboard.writeText(j.code);App.toast('Код скопирован')}
   if(a==='accept')await accept(j);
   if(a==='pause')pause(j);
   if(a==='stop'){
    if(j.started&&j.phase!=='done'&&!confirm('Завершить сеанс? Сохранённые части останутся. Для продолжения понадобится новый код.'))return;
    if(j.phase==='accept'&&j.dc.readyState==='open')emit(j,'decline');
    end(j,j.started&&j.phase!=='done'?'Сеанс завершён. Прогресс сохранён.':'',j.phase!=='accept'&&j.phase!=='done');
   }
   return
  }
  if(a==='pick')pick();
  if(a==='send'||a==='receive'){mode=a;pending=null;notice='';render()}
  if(a==='resume'){
   if(r.send)pick(r);
   else{pending=r;mode='receive';notice='';render();$('#tx-input').focus()}
  }
  if(a==='delete'&&confirm('Удалить запись и сохранённые в браузере части файла? Скачанная копия останется.')){
   const del=()=>remove(r.key);
   if(navigator.locks)await navigator.locks.request('agu-transfer:'+owner,{ifAvailable:true},l=>{if(!l)throw Error('tabs');return del()});else await del();
   pending=null;await refresh()
  }
 }catch(err){if(a==='copy')App.toast('Скопируйте код вручную');else if(j)fail(j,err);else App.toast(explain(err))}
}
async function refresh(){
 if(!root||!db)return;
 try{history=(await tx(false,i=>i.getAll())).filter(r=>r.key.startsWith(owner+':')).sort((a,b)=>b.time-a.time);render()}
 catch{if(root)root.textContent=words.storage}
}
async function open(main){
 const host=document.createElement('div');main.replaceChildren(host);root=host;root.textContent='Подготовка передачи…';root.onclick=action;
 try{
  if(!window.RTCPeerConnection||!crypto.subtle||!window.indexedDB){root.textContent='Для передачи нужен современный браузер с WebRTC и локальным хранилищем.';return}
  const user=await DB.rpc('transfer_link',{p_action:'identity'});
  if(root!==host)return;
  if(owner&&owner!==user.id){shutdown();root=host}
  owner=user.id;db??=await openDB();await refresh();
 }catch(e){host.textContent=explain(e)}
}
function shutdown(){root=null;if(job)end(job,'');pending=null;history=[];notice=''}
window.addEventListener('pagehide',shutdown);
window.addEventListener('pageshow',e=>{if(e.persisted&&document.body.dataset.page==='transfer')location.reload()});
window.addEventListener('session-lost',shutdown);
return {open,shutdown,leave(){root=null}};
})();
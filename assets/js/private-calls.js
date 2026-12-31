'use strict';
window.PrivateCalls=(()=>{
 const tab=crypto.randomUUID(), E=App.esc;
 const paths={phone:'M22 16.9v3a2 2 0 0 1-2.2 2 18 18 0 0 1-7.9-2.8 18 18 0 0 1-5.5-5.5A18 18 0 0 1 3.6 5.7 2 2 0 0 1 5.6 3.5h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 2.1L9.2 11.4a14 14 0 0 0 3.4 3.4l1.3-1.3a2 2 0 0 1 2.1-.5l2.8.5a2 2 0 0 1 1.7 2Z',video:'M15 10l6-4v12l-6-4M3 6h12v12H3z',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8',screen:'M2 3h20v14H2zM12 17v4M7 21h10',flip:'M4 7h16v12H4zM8 7l2-3h4l2 3M8 13a4 4 0 0 1 7-2l2 2M17 10v3h-3',end:'M3 15c5-6 13-6 18 0l-3 4-4-2v-3h-4v3l-4 2z'};
 const icon=n=>'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>';
 const err=e=>({call_offline:'Собеседник не в сети.',call_busy:'Один из участников уже разговаривает.',call_restricted:'Звонок недоступен из-за ограничений чата.',call_ended:'Вызов уже завершён.',call_rate:'Слишком много попыток. Подождите.',NotAllowedError:'Не предоставлен доступ к камере, микрофону или экрану.',NotFoundError:'Микрофон или камера не найдены.',NotReadableError:'Устройство занято или недоступно.'}[e.name]||({call_offline:'Собеседник не в сети.',call_busy:'Один из участников уже разговаривает.',call_restricted:'Звонок недоступен из-за ограничений чата.',call_ended:'Вызов уже завершён.',call_rate:'Слишком много попыток. Подождите.'}[e.message])||'Не удалось выполнить действие. Проверьте подключение и разрешения.');
 let binding=null,status={},call=null,pc=null,stream=null,display=null,cam=null,front=true,remote=new MediaStream(),last=0,ice=[],localIce=[],remoteVideo=false,sending=false,polling=false,working=false,offerMade=false,ready=false,connected=false,connectionTimeout=null,overlay=null,notice=null,typingAt=0,timer=null,ringTimer=null,ac=null,muted=false,stopped=false,failures=0,outageAt=0;
 let iceRestartDue=Infinity, iceRestartTried=false, pendingRestartOffer=null, answeredOffer=null, iceGeneration=0;
 const rpc=(action='tick',params={})=>DB.rpc('chat_call_v1',{p_tab:tab,p_action:action,p_peer:binding?.peer||null,p_after:last,p_typing:!!binding&&Date.now()-typingAt<3500&&document.visibilityState==='visible',p_read:readId(),...params});
 function readId(){
  if(overlay||!binding||!document.hasFocus()||document.visibilityState!=='visible'||
     !binding.root.isConnected||binding.root.dataset.pane!=='thread'||binding.state.restriction?.mode==='ban')return null;
  const log=binding.root.querySelector('.chat-log');
  if(!log)return null;
  const rect=log.getBoundingClientRect();
  if(!rect.height||!rect.width)return null;
  // The message column is ordered vertically. Only measure the visible range,
  // never infer visibility from a previous scroll position.
  if(!binding.incoming||binding.incomingRevision!==binding.state.drawRevision){
   binding.incoming=log.querySelectorAll('.chat-post:not(.mine)');
   binding.incomingRevision=binding.state.drawRevision;
  }
  const nodes=binding.incoming;
  let lo=0,hi=nodes.length,last=0;
  while(lo<hi){
   const mid=(lo+hi)>>>1;
   if(nodes[mid].getBoundingClientRect().bottom<=rect.top)lo=mid+1;else hi=mid;
  }
  for(let i=lo;i<nodes.length;i++){
   const box=nodes[i].getBoundingClientRect();
   if(box.top>=rect.bottom)break;
   if(box.bottom>rect.top)last=Math.max(last,Number(nodes[i].dataset.postId));
  }
  return last||null;
 }
 function showNotice(s){if(!notice){notice=document.createElement('div');notice.className='pc-notice';notice.setAttribute('role','status');document.body.append(notice)}notice.textContent=s;notice.hidden=false;
 const r=binding?.root.querySelector('.chat-log')?.getBoundingClientRect();
 const inChat=!overlay&&r?.width>0&&r.height>100;
 notice.style.left=inChat?(r.left+r.width/2)+'px':'50%';
 notice.style.top=inChat?(r.top+12)+'px':'max(20px,env(safe-area-inset-top))';
 clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,2400)}
 const lastSeenFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const receiptFormat=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'});
 function paintStatus(){
  if(!binding||!binding.root.isConnected)return;
  const {root,state}=binding;
  const label=root.querySelector('.pc-status');
  if(label){
   const text=status.typing?'печатает…':status.online?'В сети':status.last_seen?'Был(а) в сети '+lastSeenFormat.format(new Date(status.last_seen)):'Не в сети';
   if(label.textContent!==text)label.textContent=text;
   label.classList.toggle('online',!!status.online);
  }
  root.querySelectorAll('.pc-start').forEach(b=>{
   const disabled=!!(!status.online||call||working||state.restriction||state.checking);
   const title=status.online?b.getAttribute('aria-label'):'Собеседник не в сети';
   if(b.disabled!==disabled)b.disabled=disabled;
   if(b.title!==title)b.title=title;
  });
  // A presence update alone never changes read receipts. Also invalidate on
  // older-history loads and on timeline replacements of the same length.
  const id=Number(status.read_id||0),at=status.read_at;
  if(binding.receipts && binding.receipts.id===id && binding.receipts.at===at &&
     binding.receipts.revision===state.drawRevision)return;
  binding.receipts={id,at,revision:state.drawRevision};
  root.querySelectorAll('.chat-post.mine').forEach(p=>{
   const foot=p.querySelector('.chat-post-foot');if(!foot)return;
   let el=foot.querySelector('.pc-receipt');
   if(!el){el=document.createElement('span');el.className='pc-receipt';foot.append(el)}
   const post=Number(p.dataset.postId),read=post<=id;
   const stamp=post===id&&at?new Date(at):null;
   const text=read?'Прочитано'+(stamp?' '+receiptFormat.format(stamp):''):'Отправлено';
   const title=stamp?'Прочитано '+stamp.toLocaleString('ru-RU'):'';
   if(el.textContent!==text)el.textContent=text;
   if(el.title!==title)el.title=title;
   el.classList.toggle('read',read);
  });
 }
 function bind(peer,state,root){binding=null;status={};typingAt=0;if(!peer||peer.startsWith('~'))return;binding={peer,state,root};let head=root.querySelector('.chat-threadhead'),small=head?.querySelector('h2+small');if(!head||!small)return;small.className='pc-status';small.textContent='Проверяем статус…';let btns=document.createElement('div');btns.className='pc-starts';for(let [video,name] of [[false,'Голосовой звонок'],[true,'Видеозвонок']]){let b=document.createElement('button');b.type='button';b.className='pc-start';b.disabled=true;b.setAttribute('aria-label',name);b.innerHTML=icon(video?'video':'phone');b.onclick=()=>start(video);btns.append(b)}const sound=document.createElement('button');sound.type='button';sound.className='vl-open';sound.title='Микрофон и запись';sound.setAttribute('aria-label',sound.title);sound.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg>';sound.onclick=()=>VoiceLab.open();btns.prepend(sound);head.append(btns);root.querySelector('textarea')?.addEventListener('input',e=>{typingAt=e.target.value.trim()?Date.now():0;schedule(100)});schedule(0)}
 function unbind(){binding=null;status={}}
 function unlock(){try{ac||=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive',sampleRate:48000});if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{})}catch{}}
 for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,()=>{unlock();if(ringTimer&&ac)ac.resume().then(()=>{if(ringTimer)hint('')}).catch(()=>{})},{passive:true});
 function ring(){
   if(ringTimer)return;
   previousTitle=document.title;unlock();
   const outgoing=call.outgoing;
   if(!outgoing&&document.hidden)document.title='Входящий вызов · @'+call.peer;
   if(!ac)return;
   const rate=ac.sampleRate, buffer=ac.createBuffer(1,Math.round(rate*(outgoing?4:3.6)),rate),data=buffer.getChannelData(0);
   function note(start,duration,hz,gain,decay=0){
     const offset=Math.round(start*rate);
     for(let i=0;i<duration*rate;i++){
       const t=i/rate,env=Math.min(1,t/.017,(duration-t)/.045)*Math.exp(-decay*t);
       data[offset+i]+=gain*env*Math.sin(2*Math.PI*hz*t)
     }
   }
   if(outgoing)note(0,1,425,.105);
   else for(const start of [0,.92]){
     for(const [delay,hz] of [[0,659.25],[.165,880],[.33,987.77],[.495,880]]){
       note(start+delay,.68,hz,.113,5);
       note(start+delay,.35,hz*2,.027,11);
       note(start+delay,.78,hz/2,.048,4);
       note(start+delay+.1,.42,hz,.018,7)
     }
   }
   const source=ac.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(ac.destination);
   source.onended=()=>{source.disconnect();ringNodes=ringNodes.filter(n=>n!==source)};
   source.start();ringNodes.push(source);ringTimer=true;
   if(ac.state!=='running')ac.resume().catch(()=>{});
   setTimeout(()=>{if(ringNodes.includes(source)&&ac.state!=='running')hint('Нажмите в окне, чтобы включить звук звонка.')},450)
 }
 function silence(){if(!ringTimer)return;ringTimer=null;for(const n of ringNodes)try{n.stop()}catch{}if(document.title.startsWith('Входящий вызов'))document.title=previousTitle;hint('')}
let remoteScreen=false, previousTitle='', ringNodes=[];
 function initPanel(){
   const box=overlay, stage=box.querySelector('.pc-stage');installShare(box);
   const expand=document.createElement('button');
   expand.className='pc-expand';expand.type='button';
   expand.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg><span>Развернуть</span>';
   stage.append(expand);
   const update=()=>{expand.lastChild.textContent=box.classList.contains('wide')?'Свернуть':'Развернуть'};
   expand.onclick=async()=>{
     const wide=box.classList.toggle('wide');update();
     try{if(wide)await box.requestFullscreen?.();else if(document.fullscreenElement===box)await document.exitFullscreen()}catch{}
   };
   box.onfullscreenchange=()=>{if(!document.fullscreenElement)box.classList.remove('wide');update()};
   stage.ondblclick=e=>{if(!e.target.closest('button')&&!expand.hidden)expand.click()};
   for(const select of box.querySelectorAll('select')){
     const wrap=document.createElement('div'),title=select.parentElement.firstChild.textContent.trim();
     wrap.className='pc-choice';select.parentElement.replaceWith(wrap);select.hidden=true;
     const btn=document.createElement('button'),list=document.createElement('div');
     btn.type='button';btn.className='pc-picker';btn.setAttribute('aria-haspopup','listbox');
     list.className='pc-options';list.setAttribute('role','listbox');list.setAttribute('aria-label',title);list.hidden=true;
     wrap.append(select,btn,list);
     const format=v=>select.classList.contains('pc-fps')?v+' FPS':v+'p';
     const sync=()=>{btn.innerHTML='<span>'+title+'</span><b>'+format(select.value)+'</b><i></i>';btn.setAttribute('aria-expanded',String(!list.hidden));for(const b of list.children)b.setAttribute('aria-selected',String(b.value===select.value))};
     const close=()=>{list.hidden=true;sync()};
     for(const o of select.options){
       let b=document.createElement('button');b.type='button';b.value=o.value;b.textContent=format(b.value);b.setAttribute('role','option');b.tabIndex=-1;
       b.onclick=()=>{select.value=b.value;close();btn.focus({preventScroll:true});quality()};list.append(b)
     }
     btn.onclick=()=>{list.hidden=!list.hidden;sync();if(!list.hidden)list.children[select.selectedIndex].focus({preventScroll:true})};
     wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))close()};
     wrap.onkeydown=e=>{
       if(e.key==='Escape'){e.stopPropagation();close();btn.focus();return}
       if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
       e.preventDefault();if(list.hidden){btn.click();return}
       const n=list.children.length,j=[...list.children].indexOf(document.activeElement);
       list.children[e.key==='Home'?0:e.key==='End'?n-1:(j+(e.key==='ArrowUp'?-1:1)+n)%n].focus({preventScroll:true})
     };sync()
   }
   box.onkeydown=e=>{if(e.key==='Escape'&&box.classList.contains('wide')&&!document.fullscreenElement)expand.click()};
   box.addEventListener('pointerdown',e=>{if(!e.target.closest('.pc-choice'))box.querySelector('.pc-options:not([hidden]) [role=option]:focus')?.blur()});
 }
  function render(){if(!call){overlay?.remove();overlay=null;silence();return}if(!overlay){overlay=document.createElement('section');overlay.className='pc-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','Личный звонок');overlay.innerHTML='<div class="pc-window"><header><div><small>AGU Notes · личный звонок</small><h2></h2><p class="pc-phase" role="status"></p></div><time class="pc-time"></time></header><div class="pc-stage"><div class="pc-placeholder"><div class="pc-letter"></div><strong></strong></div><video class="pc-remote" autoplay playsinline></video><video class="pc-local" autoplay playsinline muted></video></div><div class="pc-settings"><label>Качество экрана <select class="pc-resolution"><option value="480">480p</option><option value="720" selected>720p</option><option value="1080">1080p</option><option value="1440">1440p</option></select></label><label>Частота кадров <select class="pc-fps"><option>15</option><option>24</option><option selected>30</option><option>60</option></select></label></div><div class="pc-controls"></div><p class="pc-hint" role="status"></p></div>';document.body.append(overlay);overlay.querySelector('.pc-remote').srcObject=remote;overlay.querySelector('.pc-remote').play().catch(()=>{});initPanel()}
 const $=s=>overlay.querySelector(s);$('.pc-window h2').textContent='@'+call.peer;$('.pc-letter').textContent=call.peer.charAt(0).toUpperCase();$('.pc-placeholder strong').textContent='@'+call.peer;$('.pc-phase').textContent=call.state==='ringing'?(call.outgoing?'Ожидание ответа':call.video?'Входящий видеозвонок':'Входящий голосовой звонок'):bridge?.recovering?'Восстанавливаем связь…':failures>=3?'Восстанавливаем связь с сайтом…':connected?(bridge?.stats||'Соединение установлено'):'Соединение…';
 $('.pc-time').textContent=call.started_at?duration(Date.now()-Date.parse(call.started_at)):'';
 let active=call.state!=='ringing';VoiceLab.active(active);$('.pc-settings').hidden=!active||!navigator.mediaDevices?.getDisplayMedia;
 overlay.classList.toggle('ringing',!active);
 overlay.classList.toggle('visual',remoteVideo||!!display||!!cam);
 overlay.classList.toggle('sharing',remoteScreen);
 $('.pc-expand').hidden=!remoteVideo&&!display&&!cam&&!overlay.classList.contains('wide');
 $('.pc-window header small').textContent=remoteScreen?'Демонстрация экрана':display?'Вы показываете экран':call.video?'Видеозвонок':'Голосовой звонок';
 $('.pc-remote').classList.toggle('has-video',remoteVideo);let local=display?.getVideoTracks()[0]||cam;$('.pc-local').hidden=!local;if(local&&$('.pc-local').srcObject?.getVideoTracks()[0]!==local){$('.pc-local').srcObject=new MediaStream([local]);$('.pc-local').play().catch(()=>{})}
 paintSound();let ctl=$('.pc-controls');let signature=[call.id,call.state,call.outgoing,muted,!!cam,!!display].join(':');if(ctl.dataset.signature===signature)return;ctl.dataset.signature=signature;let button=(n,label,fn,klass='',pressed=null)=>{let b=document.createElement('button');b.type='button';b.className='pc-control '+klass;b.innerHTML=icon(n)+'<span>'+E(label)+'</span>';b.setAttribute('aria-label',label);if(pressed!==null)b.setAttribute('aria-pressed',String(pressed));b.onclick=fn;ctl.append(b);return b};ctl.replaceChildren();
 if(!active){if(!call.outgoing){button(call.video?'video':'phone',call.video?'С видео':'Ответить',()=>accept(call.video),'accept');if(call.video)button('phone','Без видео',()=>accept(false),'audio-only')}button('end',call.outgoing?'Отменить':'Отклонить',()=>end(call.outgoing?'end':'decline'),'end');ring()}
 else{silence();button('mic',muted?'Включить микрофон':'Микрофон',()=>{muted=!muted;VoiceLab.mute(muted);stream?.getAudioTracks().forEach(t=>t.enabled=!muted);render()},muted?'off':'',!muted);button('video',cam?'Выключить камеру':'Камера',toggleCam,cam?'':'off',!!cam);let share=button('screen',display?'Завершить показ':'Показ экрана',toggleScreen,display?'accept':'',!!display);share.disabled=!navigator.mediaDevices?.getDisplayMedia;if(share.disabled)share.title='Браузер не поддерживает демонстрацию экрана';button('flip','Сменить камеру',flipCam).disabled=!cam;button('end','Завершить',()=>end(),'end')}
 }
 function duration(ms){let n=Math.max(0,Math.floor(ms/1000));return [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')}
 function hint(s){if(overlay)overlay.querySelector('.pc-hint').textContent=s;else showNotice(s)}
 async function media(video){if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('unsupported');VoiceLab.preload(ac);let m=await navigator.mediaDevices.getUserMedia({audio:microphone(),video:video?{facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720}}:false});stream=m;try{VoiceLab.attach(ac,m,()=>connected&&!muted)}catch{}cam=m.getVideoTracks()[0]||null;muted=false}
 async function start(video){if(!binding||!status.online||call||working)return;let peer=binding.peer;working=true;paintStatus();try{unlock();await media(video);let x=await rpc('start',{p_peer:peer,p_video:video});call=x.call;if(!call)throw Error('call_ended');render();schedule(0)}catch(e){cleanup();showNotice(err(e))}finally{working=false;paintStatus()}}
 async function accept(video){if(!call||working)return;let id=call.id;working=true;silence();try{unlock();let fallback=false;try{await media(video)}catch(e){if(!video)throw e;await media(false);fallback=true} let x=await rpc('accept',{p_call:id});if(!x.call)throw Error('call_ended');call=x.call;render();if(fallback)hint('Камера недоступна. Вы подключены без видео.');schedule(0)}catch(e){cleanup();showNotice(err(e))}finally{working=false}}
 function cleanup(){VoiceLab.close();failures=outageAt=0;closeBridge();clearMix();iceRestartDue=Infinity;iceRestartTried=false;pendingRestartOffer=answeredOffer=null;iceGeneration++;remoteScreen=false;silence();clearTimeout(connectionTimeout);connectionTimeout=null;pc?.close();pc=null;for(let t of [...(stream?.getTracks()||[]),...(display?.getTracks()||[]),...(cam?[cam]:[])])t.stop();stream=null;display=null;cam=null;remote=new MediaStream();ice=[];localIce=[];remoteVideo=false;last=0;offerMade=false;ready=false;connected=false;muted=false;call=null;render();paintStatus()}
 async function end(action='end'){if(!call||working)return;let id=call.id;working=true;cleanup();try{await rpc(action,{p_call:id});if(action==='end')showNotice('Вызов завершён.')}catch(e){showNotice(err(e))}finally{working=false;schedule(0)}}
 const send=(kind,data)=>call?rpc('signal',{p_call:call.id,p_kind:kind,p_data:data}):Promise.resolve();
 async function flushIce(){if(sending||!localIce.length||!call||!ready)return;sending=true;const generation=iceGeneration,candidates=localIce.splice(0);try{await send('ice',candidates)}catch{if(call&&generation===iceGeneration)localIce.unshift(...candidates)}finally{sending=false}}
 // Encrypted fallback for peers behind incompatible NATs.
 let bridge=null;
 const bytes64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
 const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 function closeBridge(){
   const b=bridge;bridge=null;if(!b)return;
   b.reader?.cancel().catch(()=>{});clearInterval(b.timer);clearInterval(b.pump);resetEncoder(b);if(b.dec?.state==="configured")b.dec.close();b.ws?.close();b.input?.disconnect();b.audio?.disconnect();
   b.video.srcObject=null;b.canvasStream?.getTracks().forEach(t=>t.stop());
   b.sink?.disconnect()
 }
 async function updateStats(b){
   if(!connected||b.live||b.measuring||document.hidden||Date.now()-(b.sampleAt||0)<3000)return;
   b.measuring=true;b.sampleAt=Date.now();
   try{
     const reports=await pc.getStats();
     if(bridge!==b||!connected||b.live)return;
     let pair,video;
     reports.forEach(r=>{
       if(r.type==='transport'&&r.selectedCandidatePairId)pair=reports.get(r.selectedCandidatePairId);
       if(r.type===(display?'outbound-rtp':'inbound-rtp')&&r.kind==='video'&&r.framesPerSecond>0)video=r;
     });
     const parts=['На связи'];
     if(Number.isFinite(pair?.currentRoundTripTime))parts.push(Math.round(pair.currentRoundTripTime*1000)+' мс');
     if(video&&(display||remoteVideo))parts.push((video.frameHeight?video.frameHeight+'p · ':'')+Math.round(video.framesPerSecond)+' кадр/с');
     b.stats=parts.join(' · ');render()
   }catch{}finally{b.measuring=false}
 }
 function prepareBridge(){
   const b=bridge={id:call.id,created:Date.now(),side:call.outgoing?1:2,seq:0,video:document.createElement('video'),canvas:document.createElement('canvas'),out:document.createElement('canvas'),next:0,last:0,ref:0};
   Object.assign(b,{frameId:0,queued:0,decodeErrors:0,sending:Promise.resolve(),waitKey:true,keyAt:0});b.video.muted=true;b.video.playsInline=true;
   b.keys=crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
   b.timer=setInterval(()=>{if(bridge!==b)return;
     updateStats(b);
     if(b.live){
       const gap=Date.now()-b.last;
       if(gap>18000){showNotice('Потеряна связь с собеседником.');end();return}
       if(gap>4000&&!b.recovering){b.recovering=true;render()}
       if(b.ws&&Date.now()-Math.max(b.last,b.dialAt)>5500)b.retry();
       if(!b.ws&&!b.opening&&Date.now()>=b.retryAt)openBridge(b,b.pub).catch(()=>{b.retryAt=Date.now()+1500})
     }
     if(!connected&&!b.requested&&Date.now()-(b.retryKey||0)>1200){b.retryKey=Date.now();requestBridge(b)}
     if(!connected&&b.pub&&!b.ws&&!b.opening&&!b.live&&Date.now()-b.dialAt>3500){b.dialAt=Date.now();openBridge(b,b.pub).catch(()=>{})}
     if(b.joined){
       if(!connected&&!b.live&&Date.now()-(b.droppedAt||b.created)>1800)packet(b,7,new Uint8Array(0));
       else if(b.live&&Date.now()-b.last>2000)packet(b,0,new Uint8Array(0));
       if(b.live&&!b.pump)sendFrame(b)
     }
     if(b.ws?.readyState===1&&Date.now()-b.ping>18000){b.ping=Date.now();wire(b,'heartbeat',{},'phoenix')}
   },250)
 }
 async function requestBridge(b){
   if(b.requested||bridge!==b)return;b.requested=true;
   try{
     const pub=await crypto.subtle.exportKey('raw',(await b.keys).publicKey);
     if(bridge!==b)return;
     await send('media',{vp8:!!window.VideoDecoder,bridge:bytes64(new Uint8Array(pub))});
     
   }catch{b.requested=false}
 }
 function wire(b,event,payload,topic=b.topic){
   if(b.ws?.readyState===1)b.ws.send(JSON.stringify({topic,event,payload,ref:String(++b.ref),join_ref:topic==='phoenix'?null:'1'}))
 }
 async function openBridge(b,pub){
   if(!b||b.ws||b.opening)return;b.opening=true;
   try{
     const key=await crypto.subtle.importKey('raw',un64(pub),{name:'ECDH',namedCurve:'P-256'},false,[]);
     b.key=await crypto.subtle.deriveKey({name:'ECDH',public:key},(await b.keys).privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
     if(bridge!==b)return;
     await requestBridge(b);if(bridge!==b)return;
     b.topic='realtime:agu-call-'+b.id;
     b.pub=pub;b.dialAt=Date.now();
     const ws=b.ws=new WebSocket(CONFIG.url.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(CONFIG.key)+'&vsn=1.0.0');
     ws.onopen=()=>{if(bridge!==b||b.ws!==ws)return;b.ping=Date.now();wire(b,'phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false,key:''},postgres_changes:[],private:false},access_token:DB.session?.access_token||CONFIG.key})};
     ws.onmessage=async e=>{try{
       if(bridge!==b||b.ws!==ws||typeof e.data!=='string'||e.data.length>102400)return;
       const m=JSON.parse(e.data);
       if(m.event==='phx_reply'&&m.ref==='1'){if(m.payload.status==='ok'){b.joined=true;packet(b,0,new Uint8Array(0))}else ws.close();return}
       if(m.event!=='broadcast'||m.topic!==b.topic||m.payload.event!=='frame')return;
       const buf=un64(m.payload.payload.d),iv=buf.slice(0,12);
       if(iv[0]!==3-b.side)return;
       // Preserve fragment order even if WebCrypto completes out of order.
       const decrypt=()=>crypto.subtle.decrypt({name:'AES-GCM',iv},b.key,buf.slice(12));
       let result;
       if(iv[1]===3){
         result=(b.videoRead||Promise.resolve()).then(decrypt);
         b.videoRead=result.then(()=>{},()=>{});
       }else result=decrypt();
       const data=new Uint8Array(await result);
       if(bridge!==b||b.ws!==ws)return;
       const seq=new DataView(iv.buffer).getUint32(8),kind=iv[1];
       if(seq<=(b['last'+kind]||0))return;b['last'+kind]=seq;b.last=Date.now();
       if(b.recovering){b.recovering=false;b.tries=0;b.forceKey=true;b.next=0;packet(b,4,new Uint8Array(0));render()}
       if(!b.live&&kind===0)return;
       if(!b.live){b.stats='';b.tries=0;b.live=true;packet(b,7,new Uint8Array(0));activateBridge(b)}
       if(kind===3)decodePart(b,data);
       if(kind===4){b.forceKey=true;if(b.adapt)b.adapt.loss=true}
       if(kind===6)b.vp8=false;
       if(kind===5&&display&&b.format&&b.vp8){const [w,h]=b.format.split('/');hint('У собеседника · '+w+' × '+h+' · '+data[0]+' кадр/с')}
       if(kind===1)playAudio(b,data);
       if(kind===2&&!b.drawing){b.drawing=true;try{
         const im=await createImageBitmap(new Blob([data],{type:'image/jpeg'}));
         if(bridge===b){if(b.out.width!==im.width||b.out.height!==im.height){b.out.width=im.width;b.out.height=im.height}b.out.getContext('2d').drawImage(im,0,0);remoteVideo=true;overlay?.querySelector('.pc-remote')?.classList.add('has-video')}
         im.close()
       }finally{b.drawing=false}}
     }catch{}};
     ws.onclose=b.retry=()=>{
       if(bridge!==b||b.ws!==ws)return;
       b.joined=false;b.ws=null;b.ref=0;ws.close();
       if(b.live){
         b.recovering=true;b.tries=(b.tries||0)+1;
         b.retryAt=Date.now()+Math.min(2500,400*b.tries);render();return
       }
       if(!b.live&&!connected&&Date.now()-b.created<30000&&(b.tries||0)<3){
         b.tries=(b.tries||0)+1;b.ref=0;b.ws=null;
         setTimeout(()=>{if(bridge===b&&!connected)openBridge(b,pub).catch(()=>{})},800*b.tries);return
       }if(!connected)hint('Резервный канал недоступен. Проверяем сеть…');}
   }finally{b.opening=false}
 }
 async function packet(b,kind,bytes){
   if(!b.joined||bridge!==b||bytes.length>68000||b.ws.bufferedAmount>(kind===2?24000:120000))return false;
   const iv=crypto.getRandomValues(new Uint8Array(12));iv[0]=b.side;iv[1]=kind;new DataView(iv.buffer).setUint32(8,++b.seq);
   const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},b.key,bytes)),buf=new Uint8Array(12+cipher.length);
   buf.set(iv);buf.set(cipher,12);if(b!==bridge||!b.joined||b.ws?.readyState!==1)return false;wire(b,'broadcast',{type:'broadcast',event:'frame',payload:{d:bytes64(buf)}});return true
 }
 function activateBridge(b){
   clearTimeout(connectionTimeout);connected=true;pc.getSenders().forEach(s=>s.replaceTrack(null).catch(()=>{}));
   const player=overlay.querySelector('.pc-remote');player.muted=true;
   player.srcObject=null;b.out.className=player.className;player.replaceWith(b.out);
   b.sink=ac.createGain();b.sink.connect(ac.destination);try{VoiceLab.listen(ac,b.sink,()=>connected)}catch{}ac.resume().catch(()=>{});
   const audio=b.audio=ac.createScriptProcessor(4096,1,1);
   audio.onaudioprocess=e=>{
     if(bridge!==b)return;
     const input=e.inputBuffer.getChannelData(0),step=ac.sampleRate/16000,out=new Int16Array(Math.round(input.length/step));
     for(let i=0;i<out.length;i++){let sum=0,n=0;for(let j=Math.floor(i*step);j<Math.min(input.length,Math.floor((i+1)*step));j++){sum+=input[j];n++}out[i]=Math.max(-1,Math.min(1,sum/(n||1)))*32767}
     packet(b,1,new Uint8Array(out.buffer))
   };
   audio.connect(ac.destination);sendFrame(b);b.pump=setInterval(()=>{if(bridge===b)sendFrame(b)},1000/48);rpc('live',{p_call:b.id}).catch(()=>{});render();hint('Резервная связь · экономное видео')
 }
 function playAudio(b,data){
   if(!data.length||data.length>16384||data.length%2)return;
   const pcm=new Int16Array(data.buffer),buf=ac.createBuffer(1,pcm.length,16000),dst=buf.getChannelData(0);
   for(let i=0;i<pcm.length;i++)dst[i]=pcm[i]/32768;
   const src=ac.createBufferSource();src.buffer=buf;src.connect(b.sink);
   if(b.next<ac.currentTime||b.next>ac.currentTime+.65)b.next=ac.currentTime+.12;
   src.start(b.next);b.next+=buf.duration
 }
 function resetEncoder(b){
   if(b.enc?.state==='configured')b.enc.close();
   b.enc=null;b.format='';b.forceKey=true
 }
 function showDecoded(b,frame){
   if(bridge===b){
     if(b.out.width!==frame.displayWidth||b.out.height!==frame.displayHeight){b.out.width=frame.displayWidth;b.out.height=frame.displayHeight}
     b.out.getContext('2d').drawImage(frame,0,0);remoteVideo=true;
     overlay?.querySelector('.pc-remote')?.classList.add('has-video');
     b.frames=(b.frames||0)+1;
     const now=performance.now();b.sampleAt??=now;
     if(now-b.sampleAt>1500){
       packet(b,5,new Uint8Array([Math.min(60,Math.round(b.frames*1000/(now-b.sampleAt)))]));
       b.frames=0;b.sampleAt=now
     }
   }
   frame.close()
 }
 function decodePart(b,d){
   const id=new DataView(d.buffer).getUint32(0),key=d[4],index=d[5],total=d[6];
   if(!total||total>12||index>=total)return;
   if(!index)b.parts={id,parts:[],total};
   const group=b.parts;
   if(!group||id!==group.id||group.parts.length!==index)return;
   group.parts.push(d.subarray(7));if(group.parts.length!==total)return;
   b.parts=null;
   const recover=()=>{b.waitKey=true;if(!b.recoverAt||Date.now()-b.recoverAt>500){b.recoverAt=Date.now();packet(b,4,new Uint8Array(0))}};
   if(!key&&(b.waitKey||id!==b.lastFrame+1||b.dec?.decodeQueueSize>4)){recover();return}
   try{
     if(!b.dec||b.dec.state==='closed'){
       b.dec=new VideoDecoder({output:f=>showDecoded(b,f),error:()=>{if(++b.decodeErrors>=3)packet(b,6,new Uint8Array());else recover()}});
       b.dec.configure({codec:'vp8',optimizeForLatency:true})
     }
     const bytes=new Uint8Array(group.parts.reduce((n,p)=>n+p.length,0));let offset=0;
     for(const p of group.parts){bytes.set(p,offset);offset+=p.length}
     b.dec.decode(new EncodedVideoChunk({type:key?'key':'delta',timestamp:id*33000,data:bytes}));
     b.lastFrame=id;b.waitKey=false
   }catch{packet(b,6,new Uint8Array())}
 }
 function encodeScreen(b,track,raw){
   const now=performance.now(),v=b.video,limit=constraints(),vw=raw?.displayWidth||v.videoWidth,vh=raw?.displayHeight||v.videoHeight;
   if(!b.joined||!vw||!vh)return;
   const busy=b.enc?.encodeQueueSize>0||b.ws.bufferedAmount>48000||b.queued>1;
   const state=b.adapt??={level:1,start:now,count:0,blocked:0,good:0};
   state.count++;
   if(busy)state.blocked++;
   if(now-state.start>=1500){
     const pressure=state.blocked/state.count;
     if(pressure>.18||state.loss){state.level=Math.max(0,state.level-1);state.good=0}
     else if(pressure<.04&&state.count>=8){
       if(++state.good>=3){state.level=Math.min(2,state.level+1);state.good=0}
     }else state.good=0;
     state.start=now;state.count=state.blocked=0;state.loss=false
   }
   const [maxW,maxH,maxF,rate]=[[854,480,15,800000],[1280,720,24,1800000],[1920,1080,30,3600000]][state.level];
   const fps=Math.min(maxF,limit.frameRate.max);
   if(busy||now<(b.nextFrame||0)-2)return;
   const scale=Math.min(1,limit.width.max/vw,limit.height.max/vh,maxW/vw,maxH/vh);
   const width=2*Math.round(vw*scale/2),height=2*Math.round(vh*scale/2),format=[width,height,fps].join('/');
   if(!width||!height)return;
   if(b.format!==format){
     resetEncoder(b);
     const enc=b.enc=new VideoEncoder({error:()=>{if(b.enc===enc)b.vp8=false},output:chunk=>{
       if(bridge!==b||b.enc!==enc||track!==display?.getVideoTracks()[0])return;
       const n=++b.frameId,total=Math.ceil(chunk.byteLength/60000);
       if(total>12){state.loss=true;b.forceKey=true;return}
       const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);b.queued++;
       b.sending=b.sending.then(async()=>{
         for(let i=0;i<total;i++){
           if(bridge!==b||b.enc!==enc||track!==display?.getVideoTracks()[0])return;
           const part=data.subarray(i*60000,(i+1)*60000),out=new Uint8Array(part.length+7);
           new DataView(out.buffer).setUint32(0,n);out[4]=Number(chunk.type==='key');out[5]=i;out[6]=total;out.set(part,7);
           if(!await packet(b,3,out)){state.loss=true;b.forceKey=true;return}
         }
       }).catch(()=>{b.forceKey=true}).finally(()=>b.queued--)
     }});
     enc.configure({codec:'vp8',width,height,framerate:fps,bitrate:Math.min(rate,Math.max(520000,width*height*2|0)),latencyMode:'realtime'});
     b.format=format
   }
   if(!raw&&v.readyState<2)return;
   const frame=new VideoFrame(raw||v,{timestamp:Math.round(now*1000)});
   try{const key=b.forceKey||now-b.keyAt>4000;b.enc.encode(frame,{keyFrame:key});if(key)b.keyAt=now;b.forceKey=false;b.nextFrame=Math.max(now-500/fps,b.nextFrame||now)+1000/fps}finally{frame.close()}
 }
 function sendFrame(b){
   const mic=mix?.track||stream?.getAudioTracks()[0];
   if(mic&&mic!==b.mic){b.input?.disconnect();b.mic=mic;b.input=ac.createMediaStreamSource(new MediaStream([mic]));b.input.connect(b.audio)}
   const track=display?.getVideoTracks()[0]||cam;
   if(track!==b.track){
     b.reader?.cancel().catch(()=>{});b.reader=null;resetEncoder(b);b.track=track;b.video.srcObject=null;b.adapt=null;b.nextFrame=0;
     if(track&&display&&b.vp8&&window.MediaStreamTrackProcessor){
       try{
         const reader=b.reader=new MediaStreamTrackProcessor({track,maxBufferSize:1}).readable.getReader();
         (async()=>{try{
           while(bridge===b&&b.reader===reader&&b.vp8){
             const {done,value}=await reader.read();if(done)break;
             try{if(bridge===b&&b.reader===reader&&display?.getVideoTracks()[0]===track)encodeScreen(b,track,value)}finally{value.close()}
           }
         }catch{b.vp8=false}finally{if(b.reader===reader){b.reader=null;b.track=null;b.vp8=false;reader.cancel().catch(()=>{})}}})();
         return
       }catch{b.reader=null}
     }
     if(track){b.video.srcObject=new MediaStream([track]);b.video.play().catch(()=>{})}return
   }
   if(b.reader||!b.joined)return;
   if(!track||b.encoding||!b.video.videoWidth||b.video.readyState<2)return;
   if(display&&b.vp8){try{encodeScreen(b,track);return}catch(e){if(e.name==='InvalidStateError')return;resetEncoder(b);b.vp8=false}}
   if(performance.now()-(b.jpegAt||0)<(display?120:245))return;b.jpegAt=performance.now();
   const c=b.canvas,scale=Math.min(1,(display?1120*(b.jpegScale||1):384)/Math.max(b.video.videoWidth,b.video.videoHeight));
   c.width=Math.round(b.video.videoWidth*scale);c.height=Math.round(b.video.videoHeight*scale);c.getContext('2d').drawImage(b.video,0,0,c.width,c.height);
   b.encoding=true;c.toBlob(async blob=>{try{if(blob&&track===b.track){if(blob.size>68000){b.jpegScale=Math.max(.35,(b.jpegScale||1)*.75);return}await packet(b,2,new Uint8Array(await blob.arrayBuffer()))}}finally{b.encoding=false}},'image/jpeg',display?.75:.46)
 }
 function setup(){if(pc)return;pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});let instance=pc;prepareBridge();requestBridge(bridge);
 pc.onicecandidate=e=>{if(pc!==instance||!e.candidate)return;localIce.push(e.candidate.toJSON());flushIce()};
 pc.ontrack=e=>{if(pc!==instance)return;if(!remote.getTracks().some(t=>t.id===e.track.id))remote.addTrack(e.track);if(e.track.kind==='audio'&&ac&&!bridge?.live){try{VoiceLab.listen(ac,ac.createMediaStreamSource(new MediaStream([e.track])),()=>connected)}catch{}}if(e.track.kind==='video'){e.track.onunmute=()=>{if(bridge?.live)return;remoteVideo=true;render()};e.track.onmute=()=>{if(bridge?.live)return;remoteVideo=false;render()}}overlay?.querySelector('.pc-remote')?.play?.().catch(()=>{})};
 pc.onconnectionstatechange=()=>{
   if(pc!==instance||bridge?.live||!call)return;
   const s=instance.connectionState;
   if(s==='connected'){
     connected=true;iceRestartDue=Infinity;iceRestartTried=false;clearTimeout(connectionTimeout);
     rpc('live',{p_call:call.id}).catch(()=>{});render();
   }else if(s==='failed'||s==='disconnected'){
     if(s==='failed'&&bridge)requestBridge(bridge);
     if(call.outgoing&&!iceRestartTried)iceRestartDue=Math.min(iceRestartDue,Date.now()+(s==='failed'?0:2500));
     connected=false;
     if(bridge){bridge.stats='';bridge.droppedAt=Date.now()}
     clearTimeout(connectionTimeout);connectionTimeout=setTimeout(()=>{if(pc===instance&&!connected){showNotice('Соединение прервано.');end()}},18000);render();
   }
 };
 connectionTimeout=setTimeout(()=>{if(call&&!connected){showNotice('Соединение не установлено. Возможно, сеть блокирует прямую связь.');end()}},44000)}
 // Only the original caller re-offers, so peers cannot create competing restart offers.
 async function recoverDirectConnection(){
   const instance=pc,id=call?.id;
   if(!instance||!call?.outgoing||bridge?.live)return;
   const sameCall=()=>pc===instance&&call?.id===id&&!bridge?.live;
   if(!pendingRestartOffer){
     if(iceRestartTried||!ready||connected||Date.now()<iceRestartDue||instance.signalingState!=='stable')return;
     iceRestartTried=true;iceRestartDue=Infinity;
     try{
       const offer=await instance.createOffer({iceRestart:true});
       if(!sameCall()||connected)return;
       ready=false;localIce=[];iceGeneration++;
       await instance.setLocalDescription(offer);
       if(!sameCall())return;
       pendingRestartOffer=instance.localDescription.toJSON();
     }catch{if(sameCall())ready=true;return}
   }
   // A failed signaling request may be retried at the normal call tick.
   const offer=pendingRestartOffer;
   try{await send('offer',offer)}catch{return}
   if(!sameCall()||pendingRestartOffer!==offer)return;
   pendingRestartOffer=null;ready=true;
 }
 async function replaceVideo(){let t=display?.getVideoTracks()[0]||cam||null,v=pc?.getTransceivers().find(x=>x.receiver.track.kind==='video');if(v&&!bridge?.live)await v.sender.replaceTrack(t);if(ready)await send('media',{video:!!t,screen:!!display});render()}
 async function localTracks(){for(let tr of pc.getTransceivers()){let kind=tr.receiver.track.kind;await tr.sender.replaceTrack(kind==='audio'?mix?.track||stream?.getAudioTracks()[0]||null:display?.getVideoTracks()[0]||cam||null);tr.direction='sendrecv'}}
 async function handleSignals(x){if(!call||call.state==='ringing'||!stream)return;setup();const callId=call.id,peerConnection=pc;const currentCall=()=>call?.id===callId&&pc===peerConnection;if(call.outgoing&&!offerMade){offerMade=true;pc.addTransceiver('audio',{direction:'sendrecv'});pc.addTransceiver('video',{direction:'sendrecv'});await localTracks();await pc.setLocalDescription(await pc.createOffer());await send('offer',pc.localDescription.toJSON());ready=true;await Promise.all([send('media',{video:!!cam}),flushIce()])}
 for(let s of x.signals||[]){if(!currentCall())return;if(s.id<=last)continue;if(s.kind==='offer'&&!call.outgoing){const instance=pc,id=call.id;const current=()=>pc===instance&&call?.id===id;
 if(answeredOffer?.sdp!==s.data.sdp||!answeredOffer){
   ready=false;localIce=[];iceGeneration++;
   await instance.setRemoteDescription(s.data);if(!current())return;
   if(!bridge?.live)await localTracks();
   if(!current())return;
   await instance.setLocalDescription(await instance.createAnswer());if(!current())return;
   answeredOffer={sdp:s.data.sdp,answer:instance.localDescription.toJSON()};
 }
 await send('answer',answeredOffer.answer);if(!current())return;
 ready=true;await Promise.all([send('media',{video:!!(display||cam),screen:!!display}),flushIce()]);
 }else if(s.kind==='answer'&&call.outgoing){if(pc.signalingState==='have-local-offer'){const instance=pc;await instance.setRemoteDescription(s.data);if(pc!==instance||!call)return;pendingRestartOffer=null;ready=true}}else if(s.kind==='ice'&&Array.isArray(s.data))ice.push(...s.data);else if(s.kind==='media'&&s.data.bridge){bridge.vp8=!!(s.data.vp8&&window.VideoEncoder&&window.VideoFrame);openBridge(bridge,s.data.bridge).catch(()=>{})}else if(s.kind==='media'){remoteScreen=!!s.data.screen;remoteVideo=!!s.data.video;render()}if(!currentCall())return;last=s.id}
 if(!currentCall())return;if(pc.remoteDescription)while(ice.length&&currentCall()){try{await peerConnection.addIceCandidate(ice.shift())}catch{}}if(!currentCall())return;await recoverDirectConnection();if(currentCall())await flushIce()}
 async function toggleCam(){if(!call||working)return;working=true;try{if(cam){cam.stop();cam=null}else{let m=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720}}});cam=m.getVideoTracks()[0]}await replaceVideo()}catch(e){hint(err(e))}finally{working=false;render()}}
 async function flipCam(){if(!cam||working)return;working=true;try{front=!front;cam.stop();cam=null;let m=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:front?'user':'environment'}}});cam=m.getVideoTracks()[0];await replaceVideo()}catch(e){hint(err(e));await replaceVideo().catch(()=>{})}finally{working=false;render()}}
 function constraints(){let h=Number(overlay?.querySelector('.pc-resolution').value||720),fps=Number(overlay?.querySelector('.pc-fps').value||30);return {height:{ideal:h,max:h},width:{ideal:Math.round(h*16/9),max:Math.round(h*16/9)},frameRate:{ideal:fps,max:fps}}}
 async function quality(){if(!display)return;try{await display.getVideoTracks()[0].applyConstraints(constraints());let track=display.getVideoTracks()[0],s=track.getSettings();if(bridge?.live){hint(bridge.vp8?'Резервная связь · авто до 1080p и 30 кадр/с':'Совместимый режим · до 8 кадр/с');return}hint('Экран: '+(s.height||'')+'p · '+Math.round(s.frameRate||0)+' кадр/с')}catch{hint('Выбранное качество недоступно для этого источника.')}}
 let mix=null,picking=false;
 function microphone(natural=false){return {sampleRate:{ideal:48000},channelCount:{ideal:1},echoCancellation:true,noiseSuppression:!natural,autoGainControl:!natural}}
 function clearMix(){if(!mix)return;for(const node of mix.nodes)node.disconnect();mix.track.stop();mix=null}
 async function shareAudio(capture){
   const source=capture.getAudioTracks()[0],mic=stream?.getAudioTracks()[0],sender=pc?.getTransceivers().find(t=>t.receiver.track.kind==='audio')?.sender;
   if(!source||!sender||!mic||!ac||ac.state!=='running')return false;
   const out=ac.createMediaStreamDestination(),limiter=ac.createDynamicsCompressor(),nodes=[limiter];
   limiter.threshold.value=-7;limiter.ratio.value=6;limiter.attack.value=.004;limiter.release.value=.16;limiter.connect(out);
   for(const track of [mic,source]){
     const src=ac.createMediaStreamSource(new MediaStream([track])),gain=ac.createGain();
     gain.gain.value=track===mic?1:.68;src.connect(gain);gain.connect(limiter);nodes.push(src,gain)
   }
   const track=out.stream.getAudioTracks()[0];mix={nodes,track};
   try{if(!bridge?.live)await sender.replaceTrack(track);return true}catch{clearMix();return false}
 }
 async function stopShare(){
   const old=display;if(!old)return;display=null;hint('');
   old.getTracks().forEach(t=>{t.onended=null;t.stop()});
   if(mix){const sender=pc?.getTransceivers().find(t=>t.receiver.track.kind==='audio')?.sender;
     if(!bridge?.live)await sender?.replaceTrack(stream?.getAudioTracks()[0]||null).catch(()=>{});clearMix()}
   await replaceVideo()
 }
 function installShare(box){
   VoiceLab.controls(box);
   const sound=document.createElement('button');
   sound.type='button';sound.className='pc-source-audio';sound.hidden=true;
   sound.onclick=()=>{
     const t=display?.getAudioTracks()[0];
     if(!t||t.readyState==='ended'||!mix){hint('Остановите показ и снова выберите источник со звуком в браузере.');return}
     t.enabled=!t.enabled;paintSound();hint('')
   };
   box.querySelector('.pc-controls').before(sound)
 }
 function paintSound(){
   const button=overlay?.querySelector('.pc-source-audio');if(!button)return;
   button.hidden=!display;
   const t=display?.getAudioTracks()[0],available=!!mix&&t?.readyState==='live';
   const on=available&&t.enabled;
   button.textContent=available?(on?'Звук ПК включён':'Звук ПК выключен'):'Звук ПК недоступен';
   button.setAttribute('aria-pressed',String(!!on));
   button.title=available?(on?'Выключить звук источника':'Включить звук источника'):'Как включить звук источника'
 }
 function toggleScreen(){if(!call||picking)return;if(display){stopShare().catch(e=>hint(err(e)));return}captureSource()}
 async function captureSource(){
   const id=call?.id;if(!id||picking)return;picking=true;unlock();hint('');
   try{
     const capture=await navigator.mediaDevices.getDisplayMedia({video:constraints(),audio:{suppressLocalAudioPlayback:false},systemAudio:'include',selfBrowserSurface:'exclude',surfaceSwitching:'include'});
     if(call?.id!==id){capture.getTracks().forEach(t=>t.stop());return}
     display=capture;const v=capture.getVideoTracks()[0];v.contentHint='detail';
     v.onended=()=>{if(display===capture)stopShare().catch(()=>{})};
     await replaceVideo();await quality();
     if(display===capture){const ok=await shareAudio(capture);if(display!==capture)return;if(ok)capture.getAudioTracks()[0].onended=paintSound;else capture.getAudioTracks().forEach(t=>t.stop());paintSound()}
   }catch(e){if(call?.id===id){if(display)await stopShare().catch(()=>{});if(e.name!=='NotAllowedError')hint(err(e))}}
   finally{picking=false;render()}
 }
 let nextTimer;
 function schedule(ms){clearTimeout(nextTimer);if(!stopped)nextTimer=setTimeout(tick,ms)}
 async function tick(){if(document.body.classList.contains('section-chats-off')){if(call||overlay)cleanup();schedule(4000);return}if(polling||working){schedule(500);return}if(!DB.session){if(call)cleanup();schedule(5000);return}polling=true;let peer=binding?.peer;try{const previous=call?.id;let x=await rpc();if(working||previous!==call?.id)return;if(peer===binding?.peer){status=x;paintStatus()}if(x.call){if(call&&call.id!==x.call.id)cleanup();call=x.call;render();await handleSignals(x)}else if(call){cleanup();showNotice('Вызов завершён.')}else if(!x.me&&overlay)cleanup();const recovered=failures>=3;failures=outageAt=0;if(recovered&&call)render()}catch(e){outageAt||=Date.now();
 if(++failures>=3){
   status={};paintStatus();
   if(call){
     const limit=connected?30000:18000;
     if(Date.now()-outageAt>=limit){cleanup();showNotice('Связь с сайтом потеряна.')}
     else render()
   }
 }}finally{polling=false;schedule(call?(connected?1000:call.state==='ringing'?650:260):document.hidden?5500:binding?1400:5500)}}
 document.addEventListener('visibilitychange',()=>schedule(0));window.addEventListener('online',()=>schedule(0));window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(nextTimer);cleanup()});schedule(1000);
 return {bind,unbind,paint:paintStatus};
})();
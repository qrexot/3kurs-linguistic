'use strict';
window.Together=(()=>{
 const {esc}=App, sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let room=null,root=null,ytReady=null,vkLoader=null;
 const $=s=>root?.querySelector(s);
 const paths={back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',refresh:'M20 6v6h-6M20 12a8 8 0 1 0-2 6',history:'M3 5v6h6M3 11a9 9 0 1 1 3 8M12 7v5l3 2',full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',screen:'M3 4h18v13H3zM8 21h8m-4-4v4M8 12l4-4 4 4m-4-4v6',copy:'M8 8h12v13H8zM4 16V3h12',open:'M13 4h7v7M20 4L9 15M9 5H4v15h15v-5',pair:'M3 4h14v12H3zM9 20h12V8',go:'M4 12h16m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',play:'M7 4v16l13-8z',pause:'M8 4v16m8-16v16',link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'};
 const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
 const btn=(k,title,label='')=>'<button type="button" data-w="'+k+'" title="'+title+'" aria-label="'+title+'">'+(paths[k]?icon(k):'')+label+'</button>';
 const signal=(r,action,sdp=null)=>DB.rpc('transfer_link',{p_action:action,p_room:r.code,p_key:r.key,p_rev:r.rev||null,p_sdp:sdp});
 const send=(r,m)=>{if(room!==r)return;if(r.dc?.readyState==='open')r.dc.send(JSON.stringify(m));else if(r.linked)r.broadcast(m)};
 const valid=r=>r===room;
 function visit(r,raw){
  const page=address(raw);r.allowed.add(page.host);requestNav(r,'go',page.url)
 }
 function embedLink(u){
  const h=u.hostname.replace(/^www\./,''),path=u.pathname;
  const routes=[
   ['rutube.ru',/^\/(?:video|play\/embed|shorts)\/([a-f\d]{32})\/?$/i,'https://rutube.ru/play/embed/$1/'],
   ['streamable.com',/^\/(?:e\/)?([\w-]+)\/?$/,'https://streamable.com/e/$1'],
   ['loom.com',/^\/(?:share|embed)\/([a-f0-9]{32})\/?$/i,'https://www.loom.com/embed/$1'],
   ['coub.com',/^\/(?:view|embed)\/([\w-]+)\/?$/,'https://coub.com/embed/$1'],
   ['twitch.tv',/^\/videos\/(\d+)\/?$/,'https://player.twitch.tv/?video=v$1&parent='+location.hostname+'&autoplay=false'],
   ['clips.twitch.tv',/^\/([\w-]+)$/,'https://clips.twitch.tv/embed?clip=$1&parent='+location.hostname+'&autoplay=false'],
   ['twitch.tv',/^\/[\w-]+\/clip\/([\w-]+)$/,'https://clips.twitch.tv/embed?clip=$1&parent='+location.hostname+'&autoplay=false'],
   ['player.vimeo.com',/^\/video\/(\d+)\/?$/,'https://player.vimeo.com/video/$1'],
   ['dailymotion.com',/^\/embed\/video\/(\w+)$/,'https://www.dailymotion.com/embed/video/$1'],
   ['kick.com',/^\/([\w-]+)\/?$/,'https://player.kick.com/$1'],
   ['medal.tv',/^\/games\/[\w-]+\/clips\/([\w-]+)\/?$/,'https://medal.tv/clip/$1/embed'],
   ['dailymotion.com',/^\/video\/(\w+)(?:_.*)?$/,'https://www.dailymotion.com/embed/video/$1'],
   ['dai.ly',/^\/(\w+)$/,'https://www.dailymotion.com/embed/video/$1'],
   ['ok.ru',/^\/(?:video|videoembed)\/(\d+)$/,'https://ok.ru/videoembed/$1'],
   ['twitch.tv',/^\/([a-zA-Z0-9_]+)\/?$/,'https://player.twitch.tv/?channel=$1&parent='+location.hostname+'&autoplay=false'],
   ['drive.google.com',/^\/file\/d\/([\w-]+)(?:\/view|\/preview)?$/,'https://drive.google.com/file/d/$1/preview'],
   ['archive.org',/^\/details\/([\w.-]+)$/,'https://archive.org/embed/$1']
  ];
  if(['vimeo.com','player.vimeo.com'].includes(h)){
   const m=path.match(/^\/(?:video\/|channels\/[\w-]+\/)?(\d+)(?:\/([\da-f]+))?\/?$/i);
   if(m){const hash=m[2]||u.searchParams.get('h')||'';return 'https://player.vimeo.com/video/'+m[1]+(/^[a-z0-9]+$/i.test(hash)?'?h='+hash:'')}
  }
  if(/^(?:[\w-]+\.)?wistia\.(?:com|net)$/.test(h)){
   const m=path.match(/^\/(?:medias|embed\/iframe)\/(\w+)\/?$/);if(m)return 'https://fast.wistia.net/embed/iframe/'+m[1]
  }
  if(h==='rutube.ru'){
   const m=path.match(/^\/video\/private\/([a-f\d]{32})\/?$/i);
   if(m&&u.searchParams.has('p'))return 'https://rutube.ru/play/embed/'+m[1]+'/?p='+encodeURIComponent(u.searchParams.get('p'))
  }
  for(const [domain,re,url] of routes)if(h===domain&&re.test(path))return path.replace(re,url);
 }
 function address(raw){
  if(typeof raw!=='string'||!raw.trim()||raw.length>2048)throw Error();
  const pasted=raw.trim().match(/^<iframe\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  const s=pasted?pasted[1].replaceAll('&amp;','&').replace(/^\/\//,'https://'):raw.trim(),u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s);
  if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname===location.hostname||/^(?:\d+\.){3}\d+$|\.(local|internal|localhost)\.?$/i.test(u.hostname))throw Error();
  if(/^(?:(?:www|m)\.)?(?:vkvideo\.ru|vk\.ru|vk\.com)$/.test(u.hostname)){
   const q=u.searchParams,match=(q.get('z')||u.pathname).match(/^\/?(?:video|clip)(-?\d+)_(\d+)(?:$|[/?])/);
   const ext=u.pathname==='/video_ext.php',owner=ext?q.get('oid'):match?.[1],video=ext?q.get('id'):match?.[2];
   if(/^-?\d{1,16}$/.test(owner)&&/^\d{1,16}$/.test(video)){
    const params=new URLSearchParams({oid:owner,id:video,hd:'3',js_api:'1'});
    if(/^[\w-]{5,160}$/.test(q.get('hash')||''))params.set('hash',q.get('hash'));
    return {kind:'vk',host:'VK Видео',url:u.href,embed:'https://vk.com/video_ext.php?'+params}
   }
  }
  let id;
  if(u.hostname==='youtu.be')id=u.pathname.slice(1);
  if(/^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/.test(u.hostname))id=u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  if(id&&/^[\w-]{11}$/.test(id))return {url:'https://www.youtube.com/watch?v='+id,kind:'youtube',id,host:'YouTube'};
  const list=u.searchParams.get('list');
  if(/^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/.test(u.hostname)&&/^[\w-]{10,100}$/.test(list||''))return {kind:'youtube',list,url:'https://www.youtube.com/playlist?list='+list,host:'YouTube'};
  const embed=embedLink(u);
  if(embed){
   const h=new URL(embed).hostname;
   const kind=h==='player.vimeo.com'?'vimeo':h==='rutube.ru'?'rutube':'embed';
   return {kind,url:u.href,host:u.hostname,embed}
  }
  if(!/\.(?:mp4|webm|m4v|ogv|mov|m3u8|ogg)$/i.test(u.pathname)&&!/^video\//i.test(u.searchParams.get('mime')||'')&&!/^(mp4|webm)$/i.test(u.searchParams.get('format')||'')&&!/^\/[^/]+\/.+/.test(u.pathname))throw Error();
  return {url:u.href,host:u.hostname,kind:'video'};
 }
 function report(t){const el=$('.wg-note');if(el){el.textContent=t;el.hidden=!t}}
 function lobby(message=''){
  if(!root)return;
  root.innerHTML=`<section class="wg wg-lobby">
   <header><h1>Вместе</h1><p>Смотрите видео вдвоём и управляйте воспроизведением с любого устройства.</p></header>
   <div class="wg-ticket">
    <section class="wg-new" aria-labelledby="wg-new-title">
     <svg class="wg-art" viewBox="0 0 336 102" fill="none" aria-hidden="true">
      <g stroke="#da926f" stroke-width="1.2">
       <path opacity=".25" d="M0 52h98m140 0h98M30 60h55m166 0h55"/>
       <circle cx="66" cy="52" r="2" fill="#de916e"/><circle cx="270" cy="52" r="2" fill="#de916e"/>
       <g transform="rotate(8 194 48)"><rect x="151" y="19" width="89" height="59" rx="9" fill="#342922" stroke-opacity=".65"/><path d="M223 32h5m-5 5h5" opacity=".65"/></g>
       <g transform="rotate(-6 152 52)"><rect x="98" y="18" width="108" height="69" rx="10" fill="#221e1c"/><path d="M110 74h83" stroke-opacity=".35"/><path d="M110 74h34" stroke-width="2"/><circle cx="144" cy="74" r="2.6" fill="#eca482"/><path d="M146 37q0-3 3-1l14 9q2 1 0 3l-14 9q-3 2-3-1z" fill="#e29470"/></g>
      </g>
     </svg>
     <h2 id="wg-new-title">Новая комната</h2>
     <p>Создайте комнату и отправьте код второму зрителю.</p>
     <button type="button" data-w="create" class="wg-create"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Создать комнату</button>
    </section>
    <form data-f="join" aria-labelledby="wg-join-title">
     <h2 id="wg-join-title">Войти по коду</h2>
     <p>Введите код, который вам прислали.</p>
     <label for="wg-code">Код комнаты</label>
     <div class="wg-code-field">${icon('link')}<input id="wg-code" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="18" placeholder="XXXX XXXX XXXX"></div>
     <button type="submit">Присоединиться ${icon('go')}</button>
    </form>
   </div>
   <p class="wg-note" role="status" hidden></p>
   <div class="wg-info"><span>${icon('history')} История доступна только во время сеанса</span>
   <details><summary>Как это работает</summary><p>Код действует 15 минут. Когда вы оба подключитесь, вставьте ссылку на видео. Для некоторых сервисов каждый управляет своим плеером.</p><p>Делитесь кодом только со знакомыми. При прямом соединении участники могут видеть IP-адреса друг друга. При выходе или обновлении страницы история комнаты очищается.</p></details></div>
  </section>`;
  const field=$('#wg-code');
  field.oninput=()=>{
   if(field.validity.customError)field.setCustomValidity('');
   const n=field.selectionStart,clean=v=>v.toUpperCase().replace(/[\s-]/g,'');
   const pos=clean(field.value.slice(0,n)).length;
   const raw=clean(field.value).slice(0,12);
   field.value=raw.match(/.{1,4}/g)?.join(' ')||'';
   const caret=pos+Math.floor(Math.max(0,pos-1)/4);
   field.setSelectionRange(caret,caret);
   if($('.wg-lobby .wg-note'))report('')
  };
  if(message==='Сеанс завершён. История очищена.'||message.startsWith('Второй участник вышел'))$('.wg-note').classList.add('wg-finished');
  report(message)
 }
 function dispose(r){
  const old=r.player;r.player=null;try{old?.destroy?.()}catch{}
  const stage=$('.wg-stage');if(stage){stage.querySelectorAll('video').forEach(v=>{v.pause();v.srcObject=null;v.removeAttribute('src');v.load()});stage.replaceChildren()}
 }
 function close(reason=''){
  const r=room;
  if(r){
   try{send(r,{op:'bye'})}catch{}room=null;
   clearInterval(r.hello);clearInterval(r.heartbeat);r.ws?.close();clearInterval(r.tick);clearTimeout(r.dead);clearTimeout(r.drop);
   r.stream?.getTracks().forEach(t=>t.stop());r.pc?.close();dispose(r);
   if(r.rev)signal(r,'close').catch(()=>{});
   r.entries=[];r.allowed.clear();r.current=null;
  }
  if(document.fullscreenElement&&root?.contains(document.fullscreenElement))document.exitFullscreen().catch(()=>{});
  if(root&&r?.mount){if(r.mount.isConnected)r.mount.append(root);else root.remove()}
  lobby(reason)
 }
 function leave(){close();if(root)root.replaceChildren();root=null}
 function open(main){
  if(room)leave();
  root=document.createElement('div');root.className='wg-root';main.replaceChildren(root);
  root.onclick=action;
  root.onsubmit=e=>{
   e.preventDefault();const input=e.target.querySelector('input');
   if(e.target.dataset.f==='join'){
    const code=input.value.toUpperCase().replace(/[\s-]/g,'');
    if(!/^WB[A-Z2-9]{10}$/.test(code)){input.setCustomValidity('Проверьте код из 12 символов. Он начинается с WB.');input.reportValidity();return}
    start(code)
   }else if(room?.ready){
    try{
     const value=input.value.trim();
     if(room.stream||room.viewing)return report('Сначала завершите показ вкладки.');
     visit(room,value)
    }catch{report('Нужна ссылка на конкретный ролик, плейлист или видеофайл.')}
   }
  };
  lobby()
 }
 async function prepare(r,desc){
  await r.pc.setLocalDescription(desc);
  for(let i=0;i<48&&valid(r)&&r.pc.iceGatheringState!=='complete';i++)await sleep(100);
  if(!valid(r))throw Error();
  return r.pc.localDescription.sdp
 }
 async function start(code){
  if(room)return;
  const r=room={host:!code,code:code||'WB'+Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join(''),key:crypto.randomUUID(),entries:[],pos:-1,seq:0,allowed:new Set(),rtt:0};
  root.innerHTML='<section class="wg wg-wait"><article><i>'+icon('pair')+'</i><h2>'+(r.host?'Создаём комнату':'Подключаемся')+'</h2><div class="wg-pin"></div><p role="status">Устанавливаем прямое соединение…</p>'+btn('end','Отменить','Отменить')+'</article></section>';
  try{
   const pc=r.pc=new RTCPeerConnection({iceServers:window.CONFIG?.togetherIceServers||[]});
   r.remote=new MediaStream();
   pc.ontrack=e=>{if(valid(r)){r.remote.addTrack(e.track);if(r.viewing)showStream(r)}};
   pc.onconnectionstatechange=()=>{
    if(!valid(r))return;
    if(pc.connectionState==='failed'&&r.ready&&!r.linked)return close('Связь прервалась. История очищена.');
    clearTimeout(r.drop);
    if(!r.linked&&pc.connectionState==='disconnected')r.drop=setTimeout(()=>{if(valid(r))close('Связь прервалась. История очищена.')},12000)
   };
   const attach=dc=>{
    if(!valid(r)||r.dc||dc.label!=='together-v1'){dc.close();return}
    r.dc=dc;
    dc.onmessage=e=>{if(!valid(r)||typeof e.data!=='string'||e.data.length>18000)return;try{receive(r,JSON.parse(e.data))}catch{}};
    dc.onclose=()=>{if(valid(r)&&!r.linked&&r.ready)close('Сеанс завершён. История очищена.')};
    dc.onopen=()=>begin(r);
    if(dc.readyState==='open')dc.onopen()
   };
   if(r.host){
    r.rev=crypto.randomUUID();
    pc.addTransceiver('video',{direction:'sendrecv'});pc.addTransceiver('audio',{direction:'sendrecv'});
    attach(pc.createDataChannel('together-v1'));
    const sdp=await prepare(r,await pc.createOffer());await signal(r,'offer',sdp);
    if(!valid(r)){signal(r,'close').catch(()=>{});return}
    $('.wg-wait h2').textContent='Пригласите второго зрителя';
    $('.wg-pin').innerHTML=btn('copy','Скопировать код',r.code.match(/.{4}/g).join(' ')+icon('copy'));
    $('.wg-wait p').textContent='Нажмите на код, чтобы скопировать. Он действует 15 минут.';
    while(valid(r)&&!r.ready){
     await sleep(1500);if(!valid(r))return;
     const ans=await signal(r,'poll');if(!valid(r))return;
     if(ans.sdp){const answer=JSON.parse(ans.sdp);relay(r,answer.id);await pc.setRemoteDescription({type:'answer',sdp:answer.sdp});break}
     if(ans.state)return close('Код истёк. Создайте комнату заново.')
    }
   }else{
    pc.ondatachannel=e=>attach(e.channel);
    const offer=await signal(r,'join');if(!valid(r))return;
    if(!offer.sdp)return close(offer.state==='busy'?'В комнате уже двое.':'Комната не найдена или код истёк.');
    r.rev=offer.rev;await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});
    for(const t of pc.getTransceivers())t.direction='sendrecv';
    const sdp=await prepare(r,await pc.createAnswer());const id=crypto.randomUUID();const ok=await signal(r,'answer',JSON.stringify({id,sdp}));if(ok.ok)relay(r,id);
    if(!ok.ok&&valid(r))return close('Комната уже закрыта.')
   }
   if(valid(r)&&!r.ready)r.dead=setTimeout(()=>{if(valid(r)&&!r.ready)close('Не удалось соединить устройства напрямую. Попробуйте одну сеть Wi-Fi.')},25000)
  }catch{if(valid(r))close('Не удалось подключиться. Проверьте соединение и поддержку WebRTC.')}
 }
 function workspace(r){
  r.mount=root.parentNode;document.body.append(root);
  root.innerHTML=`<section class="wg wg-room"><div class="wg-top"><b>${icon('pair')} Вместе</b><span class="wg-online">В сети · 2</span><div class="wg-tools">${btn('screen','Показать вкладку','Показать вкладку')}${btn('history','История сеанса')}${btn('full','На весь экран')}${btn('end','Завершить сеанс','Выйти')}</div></div>
  <form class="wg-bar" data-f="url" autocomplete="off">${btn('back','Предыдущее видео')}${btn('next','Следующее видео')}<div>${icon('link')}<input aria-label="Ссылка на видео" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" placeholder="Ссылка на видео"><button aria-label="Смотреть вместе">${icon('play')}<span>Смотреть</span></button></div>${btn('open','Открыть отдельно')}</form>
  <p class="wg-note" role="status" hidden></p><div class="wg-space"><div class="wg-stage"></div><aside class="wg-history" hidden></aside></div>
  <div class="wg-foot"><span class="wg-mode"></span>${btn('refresh','Повторить загрузку','Обновить')}${btn("help","Варианты открытия","Не открывается?")}</div></section>`;
  update(r);home(r)
 }
 function home(r){
  dispose(r);
  $('.wg-stage').innerHTML=`<div class="wg-start"><div class="wg-reel">${icon('play')}</div><small>СОВМЕСТНЫЙ ПРОСМОТР</small><h2>Что посмотрим?</h2><p>Отправьте ссылку, и видео откроется у вас обоих.</p>
  <form data-f="movie" class="wg-movie">${icon('link')}<input required maxlength="2048" autocomplete="off" inputmode="url" autocapitalize="none" spellcheck="false" aria-label="Ссылка на видео" placeholder="Вставьте ссылку на видео"><button>${icon('play')} Смотреть</button></form>
  <details><summary>Поддерживаемые ссылки</summary><p>Общее управление — YouTube, VK Видео, Rutube, Vimeo и прямые видеофайлы MP4, WebM и другие форматы браузера.</p><p>Отдельное управление — ОК, Twitch, Dailymotion, Streamable, Loom, Wistia, Kick, Coub, Medal, Google Drive и Internet Archive.</p></details></div>`;
  if(matchMedia('(pointer:fine)').matches)$('.wg-movie input')?.focus()
 }
 function options(r){
  const p=r.current;if(!p||r.stream||r.viewing)return;
  dispose(r);report('');
  $('.wg-stage').innerHTML='<div class="wg-empty"><i>'+icon('open')+'</i><h2>'+esc(p.host)+'</h2><p>Проверьте доступ к ролику. Если автор запретил встраивание, откройте видео отдельно и покажите вкладку.</p><div class="wg-choice">'+btn('open','Открыть отдельно','Открыть отдельно')+btn('screen','Показать вкладку','Показать вкладку')+'</div>'+btn('refresh','Попробовать снова','Попробовать снова')+'</div>'
 }
 function update(r){
  const item=r.entries[r.pos],panel=$('.wg-history');
  $('.wg-bar input').value=item?.url||'';
  $('[data-w=back]').disabled=r.pos<=0;
  $('[data-w=next]').disabled=r.pos>=r.entries.length-1;
  for(const k of ['refresh','open'])$('[data-w='+k+']').disabled=!item;
  $('.wg-room').classList.toggle('wg-idle',!item);
  $('.wg-mode').textContent=item?item.host+'   ·   '+(item.kind==='embed'?'Управление у каждого своё':'Общее управление'):'История доступна до конца сеанса';
  $('[data-w=refresh]').hidden=!item;
  $('[data-w=help]').hidden=!item?.url;
  $('[data-w=open]').disabled=!item?.url;
  panel.innerHTML='<div><b>История сеанса</b>'+btn('hide','Закрыть историю',icon('close'))+'</div>'+
   (r.entries.map((p,i)=>'<button type="button" data-w="jump" data-index="'+i+'" aria-pressed="'+(i===r.pos)+'"><b>'+esc(p.host)+'</b><small>'+esc(p.url)+'</small></button>').reverse().join('')||'<p>Пока пусто</p>')+(item?btn('clear','Очистить у обоих','Очистить историю у обоих'):'');
 }
 function requestNav(r,cmd,arg){
  const m={op:'nav',cmd,arg};if(r.host)commit(r,m);else send(r,m)
 }
 function commit(r,m){
  if(!r.host)return;
  const next=Object.assign({},m,{op:'change',seq:r.seq+1});
  if(apply(r,next))send(r,next);
 }
 function apply(r,m){
  if(!Number.isSafeInteger(m.seq)||m.seq!==r.seq+1)return false;
  if(m.cmd==='go'){
   const item=address(m.arg);r.entries.splice(r.pos+1);r.entries.push(item);
   if(r.entries.length>80)r.entries.shift();r.pos=r.entries.length-1
  }else if(m.cmd==='clear'){r.entries=[];r.pos=-1}
  else if(m.cmd==='jump'&&Number.isInteger(m.arg)&&r.entries[m.arg])r.pos=m.arg;
  else if(m.cmd!=='refresh')return false;
  r.seq=m.seq;r.current=r.entries[r.pos];update(r);
  if(!r.stream&&!r.viewing)show(r);return true
 }
 function show(r,inline=false){
  dispose(r);report('');
  const share=$('[data-w=screen]');share.disabled=false;share.innerHTML=icon('screen')+'Показать вкладку';
  const p=r.current,stage=$('.wg-stage');if(!p)return home(r);
  if(p.kind==='video'&&!r.allowed.has(p.host)){
   stage.innerHTML='<div class="wg-empty"><i>'+icon('link')+'</i><h2>'+esc(p.host)+'</h2><p dir="auto">'+esc(p.url)+'</p><p>Разрешить видео с этого сайта до конца сеанса?</p>'+btn('allow','Смотреть','Смотреть')+'</div>';return
  }
  player(r,p)
 }
 function youtube(){
  if(window.YT?.Player)return Promise.resolve();
  return ytReady||=new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';
   window.onYouTubeIframeAPIReady=resolve;s.onerror=reject;document.head.append(s);
   setTimeout(()=>{if(!window.YT?.Player){ytReady=null;reject()}},15000)
  })
 }
 function sync(r){
  const p=r.player;if(!p?.ready||!Number.isFinite(p.time()))return;
  send(r,{op:'media',seq:r.seq,index:p.index?.(),at:p.time(),play:p.playing(),beat:true})
 }
 function localChange(r,p){
  if(r.player!==p||!p.ready||performance.now()<p.quiet)return;
  send(r,{op:'media',seq:r.seq,index:p.index?.(),at:p.time(),play:p.playing()})
 }
 function align(r,m){
  if(m.seq!==r.seq||!Number.isFinite(m.at)||m.at<0||typeof m.play!=='boolean')return;
  const p=r.player;if(!p?.ready){r.pending=m;return}
  if(p.index&&Number.isInteger(m.index)&&m.index>=0&&m.index<10000&&p.index()!==m.index){p.quiet=performance.now()+900;p.select(m.index);return}
  const at=m.at+(m.play?Math.min(.6,r.rtt/2000):0);
  if(Math.abs(p.time()-at)<.45&&p.playing()===m.play)return;
  p.quiet=performance.now()+550;
  if(Math.abs(p.time()-at)>(m.beat?.48:.12))p.seek(at);
  if(p.playing()!==m.play){if(m.play)p.play();else p.pause()}
 }
 async function player(r,item){
  const stage=$('.wg-stage'),p=r.player={quiet:0,ready:false};
  const ready=()=>{
   if(r.player!==p)return;
   p.ready=true;
   if(r.pending?.seq===r.seq)align(r,r.pending);
   else if(r.host&&p.play&&!p.playing())try{p.play()}catch{}
   r.pending=null;send(r,{op:'request',seq:r.seq})
  };
  const blocked=()=>{if(r.player===p)report('Браузер приостановил автозапуск. Нажмите воспроизведение в плеере.')};
  const fail=()=>{if(r.player===p)report('Видео нельзя воспроизвести здесь. Откройте его отдельно и включите показ вкладки.')};
  if(item.kind==='embed'||item.kind==='vimeo'||item.kind==='rutube'){
   const f=document.createElement('iframe');f.title=item.host;f.allowFullscreen=true;
   f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';f.src=item.embed;
   if(item.kind==='embed'){stage.append(f);return}
   const ru=item.kind==='rutube',origin=new URL(item.embed).origin;
   let at=0,active=false;
   const post=(method,value)=>f.contentWindow?.postMessage(JSON.stringify(ru?{type:'player:'+method,data:value||{}}:{method,value}),origin);
   const init=()=>{if(!p.ready){
    if(!ru)for(const k of ['play','pause','ended','timeupdate','seeked'])post('addEventListener',k);
    ready();$('.wg-mode').textContent=item.host+'   ·   Общее управление'
   }};
   const onMessage=e=>{
    if(e.origin!==origin||e.source!==f.contentWindow||r.player!==p)return;
    let m=e.data;if(typeof m==='string')try{m=JSON.parse(m)}catch{return}
    if(!m)return;
    if(ru?m.type==='player:ready':m.event==='ready'||m.method==='ping')return init();
    const d=m.data||{},state=ru?d.state:m.event;
    if(ru?m.type==='player:currentTime':m.event==='timeupdate'||m.event==='seeked'){
     const n=Number(ru?d.time??d.currentTime:d.seconds);
     if(Number.isFinite(n)){const delta=Math.abs(n-at);at=n;if(delta>1.5||m.event==='seeked')localChange(r,p)}
    }
    if(ru&&m.type!=='player:changeState')return;
    if(['play','playing','pause','paused','ended','stopped'].includes(state)){
     active=state==='play'||state==='playing';init();localChange(r,p)
    }
   };
   const timer=setTimeout(()=>{if(!p.ready&&r.player===p)$('.wg-mode').textContent=item.host+'   ·   Управление у каждого своё'},8500);
   Object.assign(p,{time:()=>at,playing:()=>active,play:()=>post('play'),pause:()=>post('pause'),seek:t=>post('setCurrentTime',ru?{time:t}:t),destroy:()=>{clearTimeout(timer);window.removeEventListener('message',onMessage)}});
   window.addEventListener('message',onMessage);if(!ru)f.onload=()=>post('ping');stage.append(f);return
  }
  if(item.kind==='vk'){
   const f=document.createElement('iframe');
   f.title='VK Видео';f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';f.allowFullscreen=true;
   f.src=item.embed;stage.append(f);
   const hint=()=>{if(r.player===p&&!p.ready)report('Если VK не запустился, нажмите «Не открывается?» внизу комнаты.')};
   const timer=setTimeout(hint,10000);p.destroy=()=>clearTimeout(timer);
   try{
    if(!window.VK?.VideoPlayer)await (vkLoader??=new Promise((ok,no)=>{
     const script=document.createElement('script');script.src='https://vk.com/js/api/videoplayer.js';script.onload=ok;script.onerror=no;document.head.append(script)
    }));
    if(r.player!==p)return;
    const api=window.VK.VideoPlayer(f);let active=false,last=0;
    Object.assign(p,{time:()=>Number(api.getCurrentTime())||0,playing:()=>active,seek:t=>api.seek(t),play:()=>api.play(),pause:()=>api.pause(),destroy:()=>{clearTimeout(timer);api.destroy?.()}});
    const init=()=>{if(r.player===p&&!p.ready){report('');ready()}};
    api.on('inited',init);
    for(const name of ['started','resumed','paused','ended'])api.on(name,()=>{active=name==='started'||name==='resumed';init();localChange(r,p)});
    api.on('timeupdate',()=>{const t=p.time();if(Math.abs(t-last)>1.6)localChange(r,p);last=t});
   }catch{vkLoader=null;hint()}
   return
  }
  if(item.kind==='video'){
   const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';
   Object.assign(p,{time:()=>v.currentTime,playing:()=>!v.paused&&!v.ended,seek:t=>v.currentTime=t,play:()=>v.play().catch(()=>{if(r.player!==p)return;v.muted=true;v.play().then(()=>{if(r.player===p)report('Видео запущено без звука. Включите звук в плеере.')}).catch(blocked)}),pause:()=>v.pause()});
   v.onvolumechange=()=>{if(!v.muted&&p===r.player)report('')};v.onloadedmetadata=ready;v.onerror=fail;
   v.onplay=v.onpause=v.onseeked=()=>localChange(r,p);stage.append(v);v.src=item.url;return
  }
  stage.textContent='Загружаем YouTube…';
  try{
   await youtube();if(!valid(r)||r.player!==p)return;
   const box=document.createElement('div');stage.replaceChildren(box);
   const y=new YT.Player(box,{...(item.id?{videoId:item.id}:{}),width:'100%',height:'100%',playerVars:{...(item.list?{listType:'playlist',list:item.list}:{}),playsinline:1,origin:location.origin,rel:0},events:{
    onReady:ready,onError:fail,onAutoplayBlocked:blocked,onStateChange:e=>{
     if([0,1,2].includes(e.data))localChange(r,p)
    }
   }});
   let last=0,stamp=performance.now();
   const watch=setInterval(()=>{
    if(!p.ready||p!==r.player)return;
    const pos=p.time(),now=performance.now();
    if(!r.host&&Math.abs(pos-last-(p.playing()?(now-stamp)/1000:0))>1.1)localChange(r,p);
    last=pos;stamp=now
   },350);
   Object.assign(p,{index:()=>item.list?y.getPlaylistIndex():undefined,select:i=>y.playVideoAt(i),time:()=>y.getCurrentTime(),playing:()=>[1,3].includes(y.getPlayerState()),seek:t=>y.seekTo(t,true),play:()=>y.playVideo(),pause:()=>y.pauseVideo(),destroy:()=>{clearInterval(watch);y.destroy()}})
  }catch{fail()}
 }
 function receive(r,m){
  if(!m||typeof m.op!=='string')return;
  if(m.op==='bye')return close('Второй участник вышел. История очищена.');
  if(m.op==='ping')send(r,{op:'pong',stamp:m.stamp});
  if(m.op==='pong'&&Number.isFinite(m.stamp))r.rtt=Math.max(0,performance.now()-m.stamp);
  if(m.op==='nav'&&r.host&&['go','refresh','jump','clear'].includes(m.cmd))commit(r,{cmd:m.cmd,arg:m.arg});
  if(m.op==='change'&&!r.host)apply(r,m);
  if(m.op==='request'&&m.seq===r.seq&&r.host)sync(r);
  if(m.op==='media'&&(!m.beat||!r.host))align(r,m);
  if(m.op==='screen'&&r.dc?.readyState==='open'){
   if(r.stream){if(!m.on)return;if(r.host){send(r,{op:'screen',on:true});return}stopScreen(r,false)}
   r.viewing=!!m.on;if(r.viewing)showStream(r);else show(r)
  }
 }
 function showStream(r){
  dispose(r);const v=document.createElement('video');v.autoplay=true;v.playsInline=true;v.controls=true;v.muted=!!r.stream;
  $('.wg-stage').append(v);v.srcObject=r.stream||r.remote;
  v.play().catch(()=>{if(valid(r)&&v.isConnected)report('Нажмите воспроизведение, чтобы включить трансляцию.')});
  $('[data-w=screen]').textContent=r.stream?'Остановить показ':'Идёт показ';
  $('[data-w=screen]').disabled=!!r.viewing;
  report(r.stream?'Вы показываете вкладку. Управление самой вкладкой остаётся у вас.':'Вкладку показывает второй участник.')
 }
 function stopScreen(r,notify=true){
  const stream=r.stream;r.stream=null;
  stream?.getTracks().forEach(t=>t.stop());
  for(const t of r.pc.getTransceivers())t.sender.replaceTrack(null).catch(()=>{});
  if(notify)send(r,{op:'screen',on:false});
  if(valid(r))show(r)
 }
 async function screen(r){
  if(r.stream)return stopScreen(r);
  if(r.viewing)return;
  if(r.dc?.readyState!=='open')return report('Синхронизация активна, но для показа вкладки нужна прямая связь. Попробуйте подключиться к общей сети Wi-Fi.');
  if(!navigator.mediaDevices?.getDisplayMedia)return report('Этот браузер не поддерживает показ вкладки. Попробуйте Chrome на компьютере.');
  try{
   const stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser',frameRate:{ideal:30}},audio:true,selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude'});
   if(!valid(r)||r.viewing){stream.getTracks().forEach(t=>t.stop());return}
   r.stream=stream;
   for(const tr of r.pc.getTransceivers()){
    const track=stream.getTracks().find(t=>t.kind===tr.receiver.track.kind);
    if(track)await tr.sender.replaceTrack(track)
   }
   if(!valid(r))return;
   stream.getVideoTracks()[0].onended=()=>{if(valid(r)&&r.stream===stream)stopScreen(r)};
   send(r,{op:'screen',on:true});showStream(r)
  }catch(e){if(valid(r)){if(r.stream)stopScreen(r);if(e.name!=='NotAllowedError')report('Не удалось начать показ вкладки.')}}
 }
 async function action(e){
  const b=e.target.closest('[data-w]');if(!b)return;
  const k=b.dataset.w,r=room;
  if(k==='create')return start();
  if(!r)return;
  if(k==='end')return close('Сеанс завершён. История очищена.');
  if(k==='copy'){
   try{await navigator.clipboard.writeText(r.code);App.toast('Код скопирован')}catch{App.toast('Передайте код с экрана')}return
  }
  if(!r.ready)return;
  if(k==='help')return options(r);

  if(k==='full'){
   try{if(document.fullscreenElement)await document.exitFullscreen();else if($('.wg-room').requestFullscreen)await $('.wg-room').requestFullscreen();else $('.wg-room').classList.toggle('wg-expanded')}
   catch{$('.wg-room')?.classList.toggle('wg-expanded')}
  }
  if(k==='screen')return screen(r);
  if(k==='open'&&r.current?.url)window.open(r.current.url,'_blank','noopener,noreferrer');
  if(k==='allow'&&r.current){r.allowed.add(r.current.host);show(r,true)}
  if(k==='history'||k==='hide')$('.wg-history').hidden=!$('.wg-history').hidden;
  if(k==='clear'){$('.wg-history').hidden=true;requestNav(r,'clear')}
  if(k==='refresh')requestNav(r,'refresh');
  if(k==='next'||k==='back'||k==='jump'){
   const idx=k==='jump'?Number(b.dataset.index):r.pos+(k==='next'?1:-1);
   requestNav(r,'jump',idx);$('.wg-history').hidden=true
  }
 }
 function begin(r){
  if(!valid(r)||r.ready)return;
  clearTimeout(r.dead);r.ready=true;
  signal(r,'close').catch(()=>{});workspace(r);
  r.tick=setInterval(()=>{
   send(r,{op:'ping',stamp:performance.now()});
   if(r.host&&r.player?.ready&&r.player.playing())sync(r);
   if(r.dc?.readyState!=='open'&&r.linked&&Date.now()-r.last>75000)close('Сеанс завершён. История очищена.')
  },2500)
 }
 function relay(r,id){
  if(!valid(r)||!/^[-a-f0-9]{36}$/.test(id)||r.ws)return;
  const ws=r.ws=new WebSocket(CONFIG.url.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(CONFIG.key)+'&vsn=1.0.0');
  const topic='realtime:wg-'+id;
  let ref=0;
  const frame=(event,payload,dest=topic)=>{if(ws.readyState===1)ws.send(JSON.stringify({topic:dest,event,payload,ref:String(++ref)}))};
  r.broadcast=m=>frame('broadcast',{type:'broadcast',event:'room',payload:m});
  ws.onopen=()=>frame('phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}});
  ws.onmessage=e=>{
   if(!valid(r))return;
   try{
    const x=JSON.parse(e.data);
    if(x.topic!==topic)return;
    if(x.event==='phx_reply'&&x.payload.status==='ok'&&!r.joined){
     r.joined=true;r.broadcast({op:'hello'});
     r.heartbeat=setInterval(()=>frame('heartbeat',{},'phoenix'),22000);
     r.hello=setInterval(()=>r.broadcast({op:'hello'}),1600)
    }
    if(x.event!=='broadcast'||x.payload.event!=='room')return;
    const m=x.payload.payload;r.last=Date.now();
    if(m.op==='hello'||m.op==='here'){
     if(m.op==='hello')r.broadcast({op:'here'});
     clearInterval(r.hello);
     r.linked=true;begin(r)
     return
    }
    if(r.linked&&r.ready)receive(r,m)
   }catch{}
  };
  ws.onclose=()=>{r.linked=false;if(valid(r)&&r.ready&&r.dc?.readyState!=='open')close('Связь прервалась. История очищена.')}
 }
 window.addEventListener('pagehide',leave);
 window.addEventListener('session-lost',leave);
 window.addEventListener('pageshow',e=>{if(e.persisted&&document.body.dataset.page==='together')location.reload()});
 return {open,leave}
})();

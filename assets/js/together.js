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
 const engines={
  google:['Google','https://www.google.com/search?q=','https://www.google.com/'],
  yandex:['Яндекс','https://yandex.ru/search/?text=','https://yandex.ru/'],
  youtube:['YouTube','https://www.youtube.com/results?search_query=','https://www.youtube.com/'],
  wiki:['Википедия','https://ru.wikipedia.org/wiki/Special:Search?search=','https://ru.wikipedia.org/']
 };
 const feeds=[['BBC Learning English','UUHaHD477h-FeBbVh9Sh7syA'],['TED-Ed','UUsooa4yRKGN_zEE8iknghZA'],['NASA','UULA_DiR1FfKNvjuUpBHmylQ']];
 function visit(r,raw){
  const page=address(raw);r.allowed.add(page.host);requestNav(r,'go',page.url)
 }
 function search(r,q,key){
  const e=engines[key];if(!e)return;
  visit(r,q?e[1]+encodeURIComponent(q.slice(0,300)):e[2])
 }
 function provider(u){
  const h=u.hostname.replace(/^(www|m|music)\./,'');
  if(['youtube.com','youtube-nocookie.com'].includes(h))return 'youtube';
  if(['google.com','google.ru'].includes(h))return 'google';
  if(['ya.ru','yandex.ru','yandex.com'].includes(h))return 'yandex';
  if(/^(ru|en|de)\.wikipedia\.org$/.test(h))return 'wiki';
 }
 function embedLink(u){
  const h=u.hostname.replace(/^www\./,''),path=u.pathname;
  const routes=[
   ['rutube.ru',/^\/(?:video|play\/embed|shorts)\/([a-f\d]{32})\/?$/i,'https://rutube.ru/play/embed/$1/'],
   ['vimeo.com',/^\/(\d+)\/?$/,'https://player.vimeo.com/video/$1'],
   ['dailymotion.com',/^\/video\/(\w+)(?:_.*)?$/,'https://www.dailymotion.com/embed/video/$1'],
   ['dai.ly',/^\/(\w+)$/,'https://www.dailymotion.com/embed/video/$1'],
   ['ok.ru',/^\/(?:video|videoembed)\/(\d+)$/,'https://ok.ru/videoembed/$1'],
   ['twitch.tv',/^\/([a-zA-Z0-9_]+)\/?$/,'https://player.twitch.tv/?channel=$1&parent='+location.hostname+'&autoplay=false'],
   ['drive.google.com',/^\/file\/d\/([\w-]+)(?:\/view|\/preview)?$/,'https://drive.google.com/file/d/$1/preview'],
   ['docs.google.com',/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)(?:\/edit|\/view|\/preview)?$/,'https://docs.google.com/$1/d/$2/preview'],
   ['archive.org',/^\/details\/([\w.-]+)$/,'https://archive.org/embed/$1']
  ];
  for(const [domain,re,url] of routes)if(h===domain&&re.test(path))return path.replace(re,url);
  if(h==='soundcloud.com'&&/^\/[\w-]+\/[\w-]+/.test(path))return 'https://w.soundcloud.com/player/?url='+encodeURIComponent(u.href);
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
  const key=provider(u),list=u.searchParams.get('list');
  if(key==='youtube'&&/^[\w-]{10,100}$/.test(list||''))return {kind:'youtube',list,url:'https://www.youtube.com/playlist?list='+list,host:'YouTube'};
  if(key==='wiki')return {kind:'wiki',url:u.href,host:u.hostname};
  if(key)return {kind:'search',url:u.href,key,host:u.hostname};
  const embed=embedLink(u);if(embed)return {kind:'embed',url:u.href,host:u.hostname,embed};
  return {url:u.href,host:u.hostname,kind:/\.(mp4|webm|m4v|ogv)$/i.test(u.pathname)?'video':'web'};
 }
 function report(t){const el=$('.wg-note');if(el){el.textContent=t;el.hidden=!t}}
 function lobby(message=''){
  if(!root)return;
  root.innerHTML='<section class="wg"><header><h1>Вместе</h1><p>Одна комната на двоих. Открывайте ссылки и смотрите видео синхронно.</p></header><div class="wg-cards"><article><i>'+icon('pair')+'</i><h2>Создать комнату</h2><p>Передайте код другому участнику. Вы оба сможете менять адрес и управлять плеером.</p><button type="button" class="wg-primary" data-w="create">Создать комнату '+icon('go')+'</button></article><article><i>'+icon('link')+'</i><h2>Присоединиться</h2><form data-f="join"><input required autocomplete="off" aria-label="Код комнаты" autocapitalize="characters" maxlength="18" placeholder="Код комнаты"><button class="wg-primary">Войти '+icon('go')+'</button></form></article></div><p class="wg-note" role="status" hidden></p><footer>'+icon('history')+'<span>История комнаты исчезнет при выходе, обновлении или разрыве связи. Подключайтесь только к знакомым людям. При прямом соединении участники могут видеть IP друг друга.</span></footer></section>';
  report(message)
 }
 function dispose(r){
  r.scrollTo=null;const old=r.player;r.player=null;try{old?.destroy?.()}catch{}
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
    if(!/^WB[A-Z2-9]{10}$/.test(code))return report('Проверьте код комнаты из 12 символов.');
    start(code)
   }else if(room?.ready){
    try{
     const value=input.value.trim();
     if(e.target.dataset.f==='search')search(room,value,e.target.querySelector('select').value);
     else if(value&&!/^(?:https?:\/\/|<iframe|[^\s/]+\.[^\s/]+)/i.test(value))search(room,value,room.engine||'google');
     else visit(room,value)
    }catch{report('Введите полный HTTPS-адрес сайта или видео.')}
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
    $('.wg-wait h2').textContent='Код комнаты';
    $('.wg-pin').innerHTML=btn('copy','Скопировать код',r.code.match(/.{4}/g).join(' '));
    $('.wg-wait p').textContent='Код действует 15 минут. Ждём второго участника…';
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
  root.innerHTML=`<section class="wg wg-room"><div class="wg-top"><b>${icon("pair")} Вместе</b><span class="wg-online">В сети · 2</span><div class="wg-tools">${btn('screen','Показать вкладку','Показать вкладку')}${btn('history','История сеанса')}${btn('full','На весь экран')}${btn('end','Завершить сеанс','Выйти')}</div></div>
  <form class="wg-bar" data-f="url" autocomplete="off">${btn('home','Стартовая страница',icon('pair'))}${btn('back','Назад')}${btn('next','Вперёд')}${btn('refresh','Перезагрузить у обоих')}<div><input aria-label="Общий адрес" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" placeholder="Поиск или адрес сайта"><button aria-label="Открыть у обоих">${icon('go')}</button></div>${btn('open','Открыть отдельно')}</form>
  <p class="wg-note" role="status" hidden></p><div class="wg-space"><div class="wg-stage"></div><aside class="wg-history" hidden></aside></div>
  <div class="wg-foot"><span class="wg-mode"></span>${btn("read","Общая прокрутка","Общая прокрутка")}${btn("help","Варианты открытия","Не открывается?")}</div></section>`;
  update(r);home(r);if(matchMedia("(pointer:fine)").matches)$(".wg-bar input").focus()
 }
 function home(r){dispose(r);desk(r,null)}
 function desk(r,item){
  const key=item?.key||r.engine||'google',stage=$('.wg-stage'),u=item&&new URL(item.url);
  r.engine=key;
  const query=u?.searchParams.get(({youtube:'search_query',google:'q',yandex:'text'})[key])||'';
  stage.innerHTML=`<div class="wg-desk"><small>ВМЕСТЕ &nbsp; / &nbsp; ${item?'ПОИСК':'СТАРТ'}</small><h2>${item?engines[key][0]:'Что откроем?'}</h2>
   <form data-f="search" class="wg-search"><select aria-label="Где искать">${Object.entries(engines).map(([k,e])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+e[0]+'</option>').join('')}</select><input maxlength="300" aria-label="Запрос" placeholder="Введите запрос" autocomplete="off"><button aria-label="Искать у обоих">${icon('go')}</button></form>
   ${item?'<div class="wg-launch"><div>'+btn('open','Открыть отдельно',query?'Открыть результаты':('Открыть '+engines[key][0]))+btn('screen','Показать вкладку','Показать вкладку')+'</div><p>Запрос общий. Выдача открывается отдельно. Для совместного просмотра покажите вкладку или вставьте ссылку из неё в верхнюю строку.</p></div>':''}
   <div class="wg-sites">${Object.entries(engines).map(([k,e])=>'<button type="button" data-w="site" data-key="'+k+'"><strong>'+e[0][0]+'</strong>'+e[0]+'</button>').join('')}</div>
   <h3>YouTube · смотреть в комнате</h3><div class="wg-feeds">${feeds.map(([name],i)=>'<button type="button" data-w="feed" data-i="'+i+'">'+icon('play')+name+'</button>').join('')}</div>
   <p>Открывайте ролики, Shorts, трансляции и плейлисты по ссылке. Для статей с общей прокруткой выберите Википедию.</p></div>`;
  stage.querySelector('input').value=query;stage.scrollTop=0;
  stage.querySelector('select').onchange=e=>{r.engine=e.target.value}
 }
 function sharedScroll(r,box){
  const seq=r.seq;let timer,ignore=-1;
  r.scrollTo=ratio=>{box.scrollTop=Math.round(ratio*Math.max(0,box.scrollHeight-box.clientHeight));ignore=box.scrollTop};
  box.onscroll=()=>{
   if(Math.abs(box.scrollTop-ignore)<1||timer)return;ignore=-2;
   timer=setTimeout(()=>{timer=null;if(!valid(r)||seq!==r.seq||Math.abs(box.scrollTop-ignore)<1||!box.isConnected)return;
    const max=box.scrollHeight-box.clientHeight;if(max>0)send(r,{op:'scroll',seq,y:Math.max(0,Math.min(1,box.scrollTop/max))})
   },55)
  };
  if(r.scrollPending?.seq===seq)r.scrollTo(r.scrollPending.y)
 }
 async function wiki(r,item){
  const stage=$('.wg-stage'),u=new URL(item.url),q=u.searchParams.get('search');let title='';try{title=decodeURIComponent(u.pathname.slice(6)).replaceAll('_',' ')}catch{}
  const box=document.createElement('article');box.className='wg-reader';stage.append(box);
  box.innerHTML='<div><small>ВИКИПЕДИЯ · ОБЩАЯ ПРОКРУТКА</small><h2></h2><section>Загрузка…</section></div>';
  const section=box.querySelector('section'),heading=box.querySelector('h2');
  const params=new URLSearchParams({action:'query',format:'json',origin:'*',formatversion:'2',...(q?{list:'search',srsearch:q,srlimit:'20'}:title?{prop:'extracts',explaintext:'1',redirects:'1',titles:title}:{list:'mostviewed',pvimlimit:'15'})});
  try{
   const d=await (await fetch(u.origin+'/w/api.php?'+params,{credentials:'omit',signal:AbortSignal.timeout(12000)})).json();
   if(!box.isConnected)return;
   if(q||!title){
    heading.textContent=q||'Популярные статьи';
    const rows=d.query.search||d.query.mostviewed||[];
    section.innerHTML=rows.map(row=>'<button data-w="article" data-title="'+esc(encodeURIComponent(row.title))+'">'+esc(row.title)+icon('go')+'</button>').join('')||'Ничего не найдено. Измените запрос.'
   }else{
    const page=d.query.pages[0];if(!page.extract)throw Error();
    heading.textContent=page.title;section.textContent=page.extract;
    section.append(document.createElement('hr'));const credit=document.createElement('a');credit.href=u.href;credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent='Авторы Википедии · оригинал и история правок ↗';section.append(credit);
    section.insertAdjacentHTML('beforeend',' · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>')
   }
   sharedScroll(r,box)
  }catch{section.innerHTML='Не удалось загрузить статью. '+btn('open','Открыть отдельно','Открыть Википедию')}
 }
 function options(r){
  const p=r.current;if(!p||r.stream||r.viewing)return;
  dispose(r);report('');
  $('.wg-stage').innerHTML='<div class="wg-empty"><i>'+icon('open')+'</i><h2>'+esc(p.host)+'</h2><p>'+(p.kind==='vk'?'Если ролик недоступен, вставьте в строку код встраивания из меню «Поделиться» VK. ':'')+'Откройте страницу в новой вкладке. Вернитесь сюда и нажмите «Показать вкладку», чтобы смотреть вместе.</p><div class="wg-choice">'+btn('open','Открыть отдельно','Открыть отдельно')+btn('screen','Показать вкладку','Показать вкладку')+'</div>'+btn('inline','Открыть внутри комнаты',p.kind==='web'?'Попробовать встроить сайт':'Вернуться к плееру')+'</div>'
 }
 function update(r){
  const item=r.entries[r.pos],panel=$('.wg-history');
  $('.wg-bar input').value=item?.url||'';
  $('[data-w=back]').disabled=r.pos<=0;
  $('[data-w=next]').disabled=r.pos>=r.entries.length-1;
  for(const k of ['refresh','open'])$('[data-w='+k+']').disabled=!item;
  $('.wg-mode').textContent=item?item.host+'   ·   '+(({wiki:'Общая прокрутка',search:'Общий поиск',web:'Общая ссылка',embed:'Локальное управление'})[item.kind]||'Видеоплеер'):'История хранится только до выхода';
  $('[data-w=read]').hidden=item?.kind!=='web';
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
  }else if(m.cmd==='home'){r.entries.splice(r.pos+1);r.entries.push({kind:'home',host:'Старт',url:''});if(r.entries.length>80)r.entries.shift();r.pos=r.entries.length-1}else if(m.cmd==='clear'){r.entries=[];r.pos=-1}
  else if(m.cmd==='jump'&&Number.isInteger(m.arg)&&r.entries[m.arg])r.pos=m.arg;
  else if(m.cmd!=='refresh')return false;
  r.read=false;r.scrollPending=null;r.seq=m.seq;r.current=r.entries[r.pos];update(r);
  if(!r.stream&&!r.viewing)show(r);return true
 }
 function show(r,inline=false){
  dispose(r);report('');
  const share=$('[data-w=screen]');share.disabled=false;share.innerHTML=icon('screen')+'Показать вкладку';
  const p=r.current,stage=$('.wg-stage');if(!p||p.kind==='home')return home(r);
  if(p.kind==='search')return desk(r,p);
  if(p.kind==='web'){
   const read=$('[data-w=read]');read.textContent=r.read?'Обычный вид':'Общая прокрутка';
   if(!inline&&!r.read)return options(r)
  }
  if(!r.allowed.has(p.host)){
   stage.innerHTML='<div class="wg-empty"><i>'+icon('link')+'</i><h2>'+esc(p.host)+'</h2><p dir="auto">'+esc(p.url)+'</p><p>Участник предложил открыть этот источник. Разрешить его до конца сеанса?</p>'+btn('allow','Открыть в комнате','Открыть в комнате')+'</div>';return
  }
  if(p.kind==='wiki')return wiki(r,p);
  if(p.kind==='web'||p.kind==='embed'){
   const frame=document.createElement('iframe');
   frame.setAttribute('sandbox','allow-scripts allow-forms allow-same-origin allow-presentation');
   frame.referrerPolicy='no-referrer';frame.allowFullscreen=true;frame.title=p.host;frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.src=p.embed||p.url;
   if(p.kind==='web'&&r.read){
    const box=document.createElement('div');frame.tabIndex=-1;box.className='wg-paper';box.append(frame);stage.append(box);
    $('.wg-mode').textContent='Общая прокрутка · 5 экранов · для кликов включите обычный вид';
    sharedScroll(r,box);return
   }
   stage.append(frame);$('.wg-mode').textContent='Клики внутри страницы видны только вам';return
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
   r.pending=null;send(r,{op:'request',seq:r.seq})
  };
  const blocked=()=>{if(r.player===p)report('Браузер приостановил автозапуск. Нажмите воспроизведение в плеере.')};
  const fail=()=>{if(r.player===p)report('Видео нельзя воспроизвести здесь. Откройте его отдельно и включите показ вкладки.')};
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
   Object.assign(p,{time:()=>v.currentTime,playing:()=>!v.paused&&!v.ended,seek:t=>v.currentTime=t,play:()=>v.play().catch(blocked),pause:()=>v.pause()});
   v.onloadedmetadata=ready;v.onerror=fail;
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
  if(m.op==='read'&&m.seq===r.seq&&typeof m.on==='boolean'&&r.current?.kind==='web'&&!r.stream&&!r.viewing){r.read=m.on;r.scrollPending=null;show(r,true)}
  if(m.op==='scroll'&&(r.current?.kind==='wiki'||r.read)&&m.seq===r.seq&&Number.isFinite(m.y)&&m.y>=0&&m.y<=1){r.scrollPending=m;r.scrollTo?.(m.y)}
  if(m.op==='bye')return close('Второй участник вышел. История очищена.');
  if(m.op==='ping')send(r,{op:'pong',stamp:m.stamp});
  if(m.op==='pong'&&Number.isFinite(m.stamp))r.rtt=Math.max(0,performance.now()-m.stamp);
  if(m.op==='nav'&&r.host&&['go','refresh','jump','clear','home'].includes(m.cmd))commit(r,{cmd:m.cmd,arg:m.arg});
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
  if(k==='read'&&r.current?.kind==='web'&&!r.viewing&&!r.stream){
   r.read=!r.read;r.scrollPending=null;send(r,{op:'read',seq:r.seq,on:r.read});show(r,true);return
  }
  if(k==='home'){if(r.stream||r.viewing)return report('Сначала завершите показ вкладки.');requestNav(r,'home');return}
  if(k==='site')return search(r,'',b.dataset.key);
  if(k==='feed')return visit(r,'https://www.youtube.com/playlist?list='+feeds[+b.dataset.i][1]);
  if(k==='article'&&r.current?.kind==='wiki')return visit(r,new URL(r.current.url).origin+'/wiki/'+b.dataset.title);
  if(k==='focus')return $('.wg-bar input').focus();
  if(k==='help')return options(r);
  if(k==='inline'&&r.current){r.allowed.add(r.current.host);return show(r,true)}
  if(k==='full'){
   try{if(document.fullscreenElement)await document.exitFullscreen();else if($('.wg-room').requestFullscreen)await $('.wg-room').requestFullscreen();else $('.wg-room').classList.toggle('wg-expanded')}
   catch{$('.wg-room')?.classList.toggle('wg-expanded')}
  }
  if(k==='screen')return screen(r);
  if(k==='open'&&r.current?.url)window.open(r.current.url,'_blank','noopener,noreferrer');
  if(k==='allow'&&r.current){r.allowed.add(r.current.host);show(r,true)}
  if(k==='history'||k==='hide')$('.wg-history').hidden=!$('.wg-history').hidden;
  if(k==='clear')requestNav(r,'clear');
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

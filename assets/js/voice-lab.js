'use strict';
window.VoiceLab=(()=>{
 let settings={clean:true,gate:false,level:100};
 try{const x=JSON.parse(localStorage.getItem('agu-mic-v1'));if(x&&typeof x.clean==='boolean'&&typeof x.gate==='boolean'&&x.level>=20&&x.level<=200)settings=x}catch{}
 const modules=new WeakMap();
 function preload(ctx){
  if(!ctx?.audioWorklet||ctx.sampleRate!==48000)return Promise.resolve(false);
  if(!modules.has(ctx))modules.set(ctx,ctx.audioWorklet.addModule('assets/js/voice-worklet.js?v=1').then(()=>true).catch(()=>false));
  return modules.get(ctx)
 }
 let live,peer,stats,dialog,refresh=()=>{},testStop=()=>{};
 function pipeline(ctx,source,track,remote=false,preview=false){
  const out=ctx.createMediaStreamDestination(),dry=ctx.createGain(),wet=ctx.createGain();
  let node,dead=false,seconds=0,active=false,enabled=true;
  const analyser=ctx.createAnalyser(),samples=new Float32Array(2048);
  source.connect(analyser);source.connect(dry);dry.connect(out);wet.gain.value=0;wet.connect(out);
  
  function report({talk,peak}){
   if(dead)return;
   active=enabled&&talk;
   if(active&&p.count?.())seconds+=.05;
   p.event?.(active,enabled?peak:0);
   if(stats){
    const tag=stats.querySelector(remote?'.vl-peer':'.vl-me');
    tag.classList.toggle('speaking',active);
    tag.querySelector('time').textContent=clock(seconds);
    if(remote)stats.closest('.pc-window')?.querySelector('.pc-letter')?.classList.toggle('vl-on',active)
   }
  }
  const fallback=setInterval(()=>{
   if(node)return;
   analyser.getFloatTimeDomainData(samples);let peak=0;
   for(let v of samples)peak=Math.max(peak,Math.abs(v));
   if(settings.gate&&!remote)dry.gain.setTargetAtTime(peak>.018?settings.level/100:0,ctx.currentTime,.025);
   report({talk:peak>.035,peak})
  },50);
  function update(){
   dry.gain.setTargetAtTime(node?0:remote?1:settings.level/100,ctx.currentTime,.009);
   node?.port.postMessage(remote?{gate:false,clean:false,level:100}:settings);
   if(track&&!remote&&!preview)track.applyConstraints?.({noiseSuppression:!node&&settings.clean,autoGainControl:false,echoCancellation:true}).catch(()=>{})
  }
  const p={add(v){seconds+=v},out:out.stream,get ready(){return !!node},update,get seconds(){return seconds},
   mute(v){enabled=!v;track.enabled=!v;out.stream.getAudioTracks()[0].enabled=!v},
   close(){dead=true;clearInterval(fallback);node?.port.postMessage({stop:true});node?.disconnect();try{source.disconnect(dry);source.disconnect(analyser)}catch{}if(node)try{source.disconnect(node)}catch{}dry.disconnect();wet.disconnect();out.stream.getTracks().forEach(t=>t.stop());track?.stop()}
  };
  update();
  preload(ctx).then(ok=>{
   if(dead||!ok)return;
   try{
    node=new AudioWorkletNode(ctx,'agu-voice',{outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'});
    node.port.onmessage=e=>report(e.data);
    node.onprocessorerror=()=>{if(dead)return;node.disconnect();node=null;wet.gain.value=0;update();refresh()};
    source.connect(node);node.connect(wet);wet.gain.setTargetAtTime(1,ctx.currentTime,.009);update();refresh()
   }catch{node=null;update()}
  });
  return p
 }
 function clock(n){return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
 function attach(ctx,m,count){
  if(dialog?.open)testStop();if(!ctx||ctx.state!=='running')return;
  const t=m.getAudioTracks()[0];
  live=pipeline(ctx,ctx.createMediaStreamSource(new MediaStream([t])),t);live.count=count;
  m.removeTrack(t);m.addTrack(live.out.getAudioTracks()[0]);refresh()
 }
 function listen(ctx,source,count){
  const total=peer?.seconds||0;peer?.close();peer=pipeline(ctx,source,null,true);peer.count=count;peer.add(total)
 }
 function controls(box){
  stats=document.createElement('div');stats.className='vl-stats';
  stats.innerHTML='<span class="vl-me">Вы <time>0:00</time></span><button type="button">Настройки звука</button><span class="vl-peer">Собеседник <time>0:00</time></span>';
  stats.querySelector('button').onclick=open;box.querySelector('.pc-controls').before(stats);if(dialog?.open)refresh()
 }
 function close(){
  if(stats&&dialog?.open)dialog.close();
  live?.close();peer?.close();live=peer=stats=null
 }
 function open(){
  if(dialog?.open)return;
  const d=dialog=document.createElement('dialog');d.className='vl-dialog';d.setAttribute('aria-labelledby','vl-title');
  d.innerHTML=`<div class="vl-top"><div class="vl-symbol"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11v1a6.5 6.5 0 0 0 13 0v-1M12 19v2"/></svg></div><div><h2 id="vl-title">Микрофон</h2><p class="vl-status"></p></div><button type="button" aria-label="Закрыть"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <div class="vl-meter"><i></i></div>
  <label for="vl-level">Чувствительность <output for="vl-level"></output></label>
  <input id="vl-level" type="range" min="20" max="200" step="5" aria-label="Усиление микрофона">
  <div class="vl-options"><label><span>Подавление шума<small>Клавиатура и фоновый шум</small></span><input type="checkbox" role="switch" id="vl-clean"></label>
  <label><span>Автоприглушение<small>В паузах между фразами</small></span><input type="checkbox" role="switch" id="vl-gate"></label></div>
  <section><div class="vl-modes"><button>Проверка</button><button>Голосовое</button><button>Лекция</button></div>
  <p class="vl-help"></p><button class="vl-record">Начать запись</button><p class="vl-note" role="status"></p><div class="vl-results"></div></section>
  <footer>Настройки сохраняются на этом устройстве</footer>`;
  document.body.append(d);d.showModal();
  const $=s=>d.querySelector(s), range=$('[type=range]'),clean=$('#vl-clean'),gate=$('#vl-gate'),meter=$('.vl-meter i'),rec=$('.vl-record'),note=$('.vl-note'),results=$('.vl-results');
  let ctx,raw,test,mode=0,recording=false,disposed=false,urls=[],timer,auto,started,pauseAt=0,recorders=[],generation=0;
  function level(t,p){meter.style.width=Math.min(100,Math.sqrt(p)*115)+'%';meter.style.background=p>.97?'#ff886f':t?'#9ac8ae':'#d49573'}
  range.value=settings.level;clean.checked=settings.clean;gate.checked=settings.gate;
  refresh=()=>{
   $('output').textContent=range.value+'%';
   range.style.setProperty('--fill',((range.value-range.min)/(range.max-range.min)*100)+'%');
   range.setAttribute('aria-valuetext',range.value+'%');
   const pipe=test||live;
   $('.vl-status').textContent=pipe?(pipe.ready?'RNNoise · обработка на устройстве':'Базовая обработка браузера'):'Микрофон выключен';
   $('section').hidden=!!stats
  };
  if(live)live.event=level;
  for(const input of [range,clean,gate])input.oninput=()=>{
   settings={level:+range.value,clean:clean.checked,gate:gate.checked};
   try{localStorage.setItem('agu-mic-v1',JSON.stringify(settings))}catch{}
   test?.update();live?.update();refresh()
  };
  function clear(){results.replaceChildren();urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}
  const tabs=[...d.querySelectorAll('.vl-modes button')];
  function select(i){
   mode=i;clear();note.textContent='';tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   $('.vl-help').textContent=['Скажите пару фраз за 8 секунд. Сравните один дубль до и после обработки.','Паузы длиннее секунды сокращаются. Можно сохранить файл или передать по коду.','Автопауза после 2 секунд тишины. Запись хранится в памяти до скачивания. Оставьте вкладку открытой.'][i]
  }
  tabs.forEach((b,i)=>b.onclick=()=>select(i));select(0);
  function release(){
   clearInterval(timer);clearTimeout(auto);test?.close();test=null;raw?.getTracks().forEach(t=>t.stop());raw=null;ctx?.close().catch(()=>{});ctx=null;level(false,0);refresh()
  }
  function stop(){
   if(!recording)return;
   if(raw)note.textContent='Запись завершена. Скачайте её до закрытия окна.';
   recording=false;generation++;clearInterval(timer);clearTimeout(auto);
   for(const r of recorders)if(r.state!=='inactive')r.stop();
   recorders=[];release();rec.textContent='Записать ещё';tabs.forEach(b=>b.disabled=false)
  }
  function capture(m,title,gen){
   let parts=[];const r=new MediaRecorder(m,{audioBitsPerSecond:64000});recorders.push(r);
   r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   r.onerror=()=>{stop();note.textContent='Запись прервана устройством.'};
   r.onstop=()=>{
    if(disposed||!parts.length||gen+1!==generation)return;
    const type=r.mimeType||parts[0].type,file=new File(parts,['Голос','Сообщение','Лекция'][mode]+(type.includes('mp4')?'.m4a':type.includes('ogg')?'.ogg':'.webm'),{type});
    const link=URL.createObjectURL(file);urls.push(link);
    const row=document.createElement('div');row.innerHTML='<strong>'+title+'</strong><audio controls></audio><a download>Скачать</a>';
    const audio=row.querySelector('audio');audio.src=link;audio.onplay=()=>results.querySelectorAll('audio').forEach(a=>{if(a!==audio)a.pause()});
    row.querySelector('a').href=link;row.querySelector('a').download=file.name;
    if(mode&&(window.ensureTransferPage||window.TransferPage?.voice)&&!document.querySelector('[data-section-url*="transfer"]')){
     const send=document.createElement('button');send.textContent='Передать по коду';row.append(send);
     send.onclick=async()=>{send.disabled=true;try{const sender=window.ensureTransferPage?await window.ensureTransferPage():window.TransferPage;const code=await sender.voice(file);note.textContent='Код передачи · '+code+' · Оставьте сайт открытым. Получатель вводит код в «Передаче».'}catch{send.disabled=false;note.textContent='Передача занята или недоступна. Скачайте запись.'}}
    }
    results.append(row)
   };
   r.start(1000);return r
  }
  rec.onclick=async()=>{
   if(recording){stop();return}
   const gen=++generation;clear();recording=true;rec.textContent='Остановить';tabs.forEach(b=>b.disabled=true);note.textContent='Запрашиваем доступ…';
   try{
    if(!window.MediaRecorder)throw Error('codec');
    ctx=new AudioContext({sampleRate:48000});await ctx.resume();if(gen!==generation)return;
    preload(ctx);
    const m=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,autoGainControl:false,noiseSuppression:false}});
    if(gen!==generation||disposed){m.getTracks().forEach(t=>t.stop());return}
    raw=m;test=pipeline(ctx,ctx.createMediaStreamSource(m),m.getAudioTracks()[0],false,true);
    if(!mode)capture(m,'Исходный звук',gen);
    const delay=ctx.createDelay();delay.delayTime.value=mode ? .24 : 0;
    const dest=ctx.createMediaStreamDestination();ctx.createMediaStreamSource(test.out).connect(delay).connect(dest);
    const r=capture(dest.stream,mode?'Запись':'После обработки',gen);
    started=pauseAt=Date.now();let max=0;
    test.event=(talk,p)=>{
     level(talk,p);max=Math.max(max,p);
     if(!mode||!recording)return;
     if(talk){pauseAt=Date.now();if(r.state==='paused')r.resume()}
     else if(Date.now()-pauseAt>(mode===1?1000:2000)&&r.state==='recording')r.pause()
    };
    const show=()=>{note.textContent=clock((Date.now()-started)/1000)+' · '+(r.state==='paused'?'Автопауза':max>.98?'Перегрузка, уменьшите усиление':max<.035?'Тихо, говорите ближе':'Уровень в норме')};
    timer=setInterval(show,250);show();refresh();auto=setTimeout(stop,[8000,300000,7200000][mode]);
    m.getAudioTracks()[0].onended=stop
   }catch(e){if(gen!==generation)return;stop();note.textContent=e.message==='codec'?'Запись недоступна в этом браузере.':'Не удалось начать запись. Проверьте доступ к микрофону.'}
  };
  $('.vl-top button').onclick=()=>d.close();
  testStop=()=>{if(d.open)d.close();stop()};
  d.onclose=()=>{disposed=true;stop();clear();if(live)live.event=null;d.remove();refresh=()=>{};testStop=()=>{}};
  refresh()
 }
 window.addEventListener('pagehide',()=>{testStop();close()});
 return {preload,open,attach,listen,controls,close,mute:v=>live?.mute(v),active:v=>{if(stats)stats.hidden=!v}}
})();
'use strict';
window.Chats = (() => {
  const {esc, icon} = App;
  const errors = {
    chat_banned:'Доступ к чатам заблокирован.',
    chat_muted:'Администратор временно ограничил отправку сообщений.',
    room_banned:'Доступ к этому чату ограничен. Подробности — в уведомлениях.',
    room_muted:'Отправка сообщений в этом чате ограничена. Подробности — в уведомлениях.',
    group_muted:'Вам временно запрещено писать в этой группе.',
    group_unavailable:'Группа больше недоступна.',
    group_forbidden:'Для этого действия нужны другие права.',
    member_banned:'Сначала снимите бан участника.',
    unknown_member:'Участник уже покинул группу.',
    invalid_title:'Введите название группы длиной до 64 символов.',
    handle_taken: 'Этот юзернейм уже занят. Попробуйте другой.',
    handle_fixed: 'За аккаунтом уже закреплён юзернейм. Откройте чаты заново.',
    invalid_code: 'Проверьте юзернейм и код восстановления.',
    invalid_handle: 'Начните с латинской буквы. Можно использовать цифры и нижнее подчёркивание.',
    unknown_peer: 'Профиль с таким юзернеймом не найден.',
    self_chat: 'Введите юзернейм собеседника.',
    invalid_reply: 'Исходное сообщение больше недоступно. Уберите цитату и отправьте заново.',
    invalid_message: 'Введите от 1 до 2000 символов.',
    slow_down: 'Отправлено много сообщений подряд. Подождите полминуты.'
  };
  const replyIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6-5 5 5 5m-5-5h9a6 6 0 0 1 6 6v1"/></svg>';
  const quote = (sender, body, me) => `<strong>${sender===me?'Вы':'@'+esc(sender)}</strong><span>${esc(body)}</span>`;
  const explain = error => errors[error.message] || App.errorText(error);
  const clock = new Intl.DateTimeFormat('ru', {hour:'2-digit', minute:'2-digit'});
  const calendar = new Intl.DateTimeFormat('ru', {day:'numeric', month:'long', year:'numeric'});
  const restrictionDate = new Intl.DateTimeFormat('ru', {dateStyle:'long',timeStyle:'short',timeZone:'Europe/Moscow'});
  function restrictionCard({mode, scope, until}) {
    const banned = mode === 'ban';
    const all = scope === 'all';
    const title = banned ? (all ? 'Доступ к чатам ограничен' : 'Доступ к чату ограничен') : 'Отправка сообщений ограничена';
    const detail = banned ? 'История сообщений и отправка недоступны.' : 'Сообщения можно читать. Поле ввода появится после снятия ограничения.';
    const end = until ? `<span class="chat-restriction-term">${icon('clock')} До <time datetime="${esc(until)}">${restrictionDate.format(new Date(until))}</time> по времени Сухума</span>` : '';
    return `<span class="chat-restriction-icon" aria-hidden="true">${icon('lock')}</span><div><strong>${title}</strong><p>${detail} Подробности — в уведомлениях.</p>${end}</div>`;
  }
  let dispose;

  function callCard(p,mine) {
    const c=p.call_event, live=!!c.start;
    const label=c.video?'Видеозвонок':'Голосовой звонок';
    const direction=mine?'Исходящий':'Входящий';
    const status=live?direction:c.reason==='declined'?'Отклонён':mine?'Без ответа':'Пропущен';
    const seconds=Math.max(0,Math.round((Date.parse(c.end)-Date.parse(c.start))/1000));
    const length=[seconds>=3600?Math.floor(seconds/3600)+' ч':'',seconds>=60?Math.floor(seconds/60)%60+' мин':'',seconds%60+' сек'].filter(Boolean).join(' ');
    const stamp=x=>new Date(x).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const path=c.video?'M15 10l6-4v12l-6-4M3 6h12v12H3z':'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.68 2.81a2 2 0 0 1-.45 2.11L8.07 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.32 1.85.55 2.81.68A2 2 0 0 1 22 16.92Z';
    return `<details class="call-event ${!live?'unanswered':''}" data-event="${esc(p.id)}">
      <summary><span class="ce-icon"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></span>
      <span class="ce-copy"><strong>${label}</strong><span><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-label="${direction}"><path d="${mine?'M3 13L13 3M4 3h9v9':'M13 3L3 13M3 4v9h9'}"/></svg>${status}${live?' · '+length:''}</span></span>
      <time>${clock.format(new Date(c.dial))}</time><i></i></summary>
      <dl><dt>${direction} вызов</dt><dd>${stamp(c.dial)}</dd>${live?'<dt>Начало разговора</dt><dd>'+stamp(c.start)+'</dd>':''}<dt>Завершение</dt><dd>${stamp(c.end)}</dd></dl></details>`;
  }
  function close() {
    dispose?.();
    dispose = null;
  }

  const phoneQuery = '(max-width:720px), (max-width:960px) and (max-height:540px) and (pointer:coarse)';

  async function prepare(rememberedPeer) {
    try {
      const handle=await DB.rpc('chat_handle');
      if(!handle)return {signedIn:await DB.rpc('site_account_signed_in')};
      const peer=matchMedia(phoneQuery).matches?rememberedPeer||null:null;
      try {
        const [posts,threads,groups]=await Promise.all([
          DB.rpc('chat_timeline_v2',{p_peer:peer,p_after:null}),
          DB.rpc('chat_threads'),DB.rpc('chat_groups_list')
        ]);
        return {handle,initial:{peer,posts,threads,groups}};
      } catch {
        return {handle};
      }
    } catch(error) {
      return {error};
    }
  }

  async function open(main, prepared) {
    close();
    document.title = 'Чаты · Материалы занятий';
    const root = document.createElement('section');
    root.className = 'chats';
    if(!prepared)root.innerHTML = '<h1>Чаты</h1><p role="status">Открываем переписки…</p>';
    main.replaceChildren(root);
    const $ = selector => root.querySelector(selector);
    let active = true, timer, me, room, threads = [], lastList = '';
    const avatars = new Map(), avatarFetchedAt = new Map();
    let groups = [], controls;
    let threadsCheckedAt = -Infinity, groupsCheckedAt = -Infinity;
    const isGroup = key => typeof key === 'string' && key.startsWith('~');
    const groupFor = key => groups.find(g => g.key === key);
    function avatar(handle) {
      if (!handle) return '<span class="chat-avatar channel" aria-hidden="true">#</span>';
      if (isGroup(handle)) return '<span class="chat-avatar channel" aria-hidden="true">'+icon('users')+'</span>';
      const id=avatars.get(handle);
      const picture=id ? `<img src="assets/avatars/${id}.webp" alt="">` : esc(handle.slice(0,2).toUpperCase());
      const tones = ['sand','sage','iris','blue'];
      const tone = tones[Array.from(handle).reduce((sum,c) => sum + c.charCodeAt(0),0) % tones.length];
      return `<span class="chat-avatar ${tone}" data-handle="${esc(handle)}" data-picture="${id||0}" aria-hidden="true">${picture}</span>`;
    }
    function repaintAvatars() {
      for (const el of root.querySelectorAll('.chat-avatar[data-handle]')) {
        if (Number(el.dataset.picture)!==(avatars.get(el.dataset.handle)||0)) el.outerHTML=avatar(el.dataset.handle);
      }
    }
    async function fetchAvatars(state) {
      const now=Date.now();
      if(now<state.nextAvatarCheck)return;
      let next=now+60000;
      const names=[...new Set([...root.querySelectorAll('.chat-avatar[data-handle]')].map(el=>el.dataset.handle))]
        .filter(name=>{
          const until=(avatarFetchedAt.get(name)||0)+60000;
          if(until<=now)return true;
          next=Math.min(next,until);return false;
        });
      state.nextAvatarCheck=next;
      if(!names.length)return;
      for(let i=0;i<names.length;i+=500) {
        const revision=avatarRevision;
        const handles=names.slice(i,i+500);
        const result=await DB.rpc('chat_avatars',{p_handles:handles});
        if (!active || state!==room || revision!==avatarRevision) return;
        const ids=result||{};
        handles.forEach(name=>{avatarFetchedAt.set(name,now);avatars.set(name,Object.hasOwn(ids,name)?ids[name]:0);});
      }
      repaintAvatars();
    }
    let avatarRevision=0;
    const drafts = new Map();
    const cacheKey=()=> 'agu.chat.drafts.v1:'+me;
    let loadedDrafts=false;
    function restoreDrafts(){
      if(loadedDrafts)return;
      loadedDrafts=true;
      try{
        for(const [peer,d] of JSON.parse(sessionStorage.getItem(cacheKey())||'[]')){
          if((peer===null||typeof peer==='string')&&typeof d.text==='string'&&d.text.length<=2000&&Date.now()-d.saved<86400000)
            drafts.set(peer,{...d,nonce:crypto.randomUUID()})
        }
      }catch{}
    }
    function persistDrafts(){
      try{
        if(drafts.size)sessionStorage.setItem(cacheKey(),JSON.stringify([...drafts]));
        else sessionStorage.removeItem(cacheKey())
      }catch{}
    }
    function forward(s,post){
      if(!post||post.call_event||!post.body||!s.loaded||s.restriction?.mode==='ban')return;
      const box=$('.cx-forward'),rows=box.querySelector('.cx-dests'),query=box.querySelector('input');
      const peers=[[null,'Глобальный чат'],...groups.filter(g=>!g.restricted).map(g=>[g.key,g.title]),...threads.map(t=>[t.peer,'@'+t.peer])].filter(([p])=>p!==s.peer);
      const body=post.body;
      box.querySelector('blockquote').textContent=body;
      query.value='';
      const drawPeers=()=>{
        const q=fold(query.value.trim().replace(/^@/,''));
        const match=SiteSearch.compile(q);
        rows.innerHTML=peers.map(([p,n],i)=>match(n)?'<button type="button" data-dest="'+i+'">'+esc(n)+(drafts.has(p)?' · черновик':'')+'</button>':'').join('')||'<p>Нет подходящих переписок</p>'
      };
      rows.onclick=e=>{
        const b=e.target.closest('[data-dest]');if(!b||room!==s||!s.loaded)return;
        const [peer]=peers[Number(b.dataset.dest)],old=drafts.get(peer);
        const merged=(old?.text?old.text+'\n\n':'')+body;
        if(merged.length>2000){App.toast('Не хватает места. Сохраните или отправьте черновик в этом чате.');return}
        if(old&&!confirm('Добавить текст в конец существующего черновика?'))return;
        drafts.set(peer,{text:merged,reply:old?.reply||null,saved:Date.now(),nonce:crypto.randomUUID()});
        persistDrafts();box.close();select(peer,null);
        App.toast('Проверьте текст и нажмите «Отправить»')
      };
      query.oninput=drawPeers;drawPeers();box.querySelector('[data-close-forward]').onclick=()=>box.close();
      box.onclose=()=>{rows.onclick=null;rows.replaceChildren();box.querySelector('blockquote').textContent='';query.value=''};
      box.showModal();query.focus()
    }
    const phone = matchMedia(phoneQuery);
    const viewport = window.visualViewport;
    const host = main.closest('#app');
    const chatRoute = location.pathname + location.search;
    let viewportFrame=0;
    function scheduleViewport(){
      if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;fitViewport()});
    }
    function fitViewport() {
      if (phone.matches && viewport && viewport.scale === 1) {
        host.style.setProperty('--chat-visible-height', viewport.height + 'px');
        host.style.setProperty('--chat-visible-top', viewport.offsetTop + 'px');
      } else {
        host.style.removeProperty('--chat-visible-height');
        host.style.removeProperty('--chat-visible-top');
      }
    }
    function showList() {
      root.dataset.pane = 'list';
      if (room) void sync(room,true);
      $('.chat-row[aria-current=true]')?.focus({preventScroll:true});
    }
    function restorePane() {
      if (!room || !phone.matches || location.pathname + location.search !== chatRoute) return;
      const peer = history.state?.chatPeer;
      if (typeof peer === 'string') select(peer || null, null, false);
      else showList();
    }
    function backToList() {
      if (typeof history.state?.chatPeer === 'string') history.back();
      else showList();
    }
    const visible = () => { if (!document.hidden && room) sync(room,true); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('online', visible);
    dispose = () => {
      room?.tools?.stop();active = false;
      window.PrivateCalls?.unbind();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('online', visible);
      window.removeEventListener('popstate', restorePane);
      cancelAnimationFrame(viewportFrame);
      viewport?.removeEventListener('resize', scheduleViewport);
      viewport?.removeEventListener('scroll', scheduleViewport);
      phone.removeEventListener('change', fitViewport);
      host.style.removeProperty('--chat-visible-height');
      host.style.removeProperty('--chat-visible-top');
      root.remove();
    };

    function accountForm(step) {
      const login = step === 'login', restore = step === 'restore';
      root.dataset.screen = 'account';
      const heading = login ? 'Войти в аккаунт сайта' : restore ? 'Привязать прежний ник' : 'Выбрать ник';
      root.innerHTML = `<div class="chat-welcome"><header class="chat-intro"><h1>${heading}</h1><p>${login ? 'Используйте логин и пароль, выданные администратором сайта.' : 'Этот ник будет доступен на всех устройствах вашего аккаунта.'}</p></header>
        <form class="chat-signup"><label>${login ? 'Логин сайта' : 'Ник в чатах'}<div class="chat-control"><input name="identity" required maxlength="${login?16:20}" autocomplete="username" autocapitalize="none" spellcheck="false"></div></label>
        ${login || restore ? `<label>${login?'Пароль':'Прежний код восстановления'}<div class="chat-control"><input name="secret" type="password" required autocomplete="${login?'current-password':'off'}"></div></label>` : ''}
        <p class="chat-error" role="alert"></p><button class="chat-primary">${login?'Войти':'Сохранить ник'}</button>
        ${login?'':`<button type="button" data-switch class="chat-link">${restore?'Выбрать новый ник':'У меня уже есть ник'}</button>`}</form></div>`;
      const form=$('form');
      if (!login) $('[data-switch]').onclick=()=>accountForm(restore?'handle':'restore');
      form.onsubmit=async e=>{
        e.preventDefault(); const btn=form.querySelector('.chat-primary');btn.disabled=true;
        try {
          const name=form.elements.identity.value.trim(), secret=form.elements.secret?.value || '';
          if(login){
            const result=await DB.rpc('reader_login',{p_login:name,p_password:secret});
            if(!result?.ok)throw new Error(({capacity:'Достигнут лимит устройств.',rate_limit:'Слишком много попыток. Попробуйте позже.',browser_in_use:'Этот браузер уже привязан к другому аккаунту.'})[result?.code] || 'Не удалось войти. Проверьте логин, пароль и доступ аккаунта.');
            if(active)await open(main);
          } else {
            me=await DB.rpc('chat_join',{p_handle:name,p_code:secret.trim().toLowerCase(),p_restore:restore});
            if(active)workspace();
          }
        }catch(err){form.querySelector('[role=alert]').textContent=explain(err);}finally{btn.disabled=false;}
      };
    }

    function workspace(initial) {
      restoreDrafts();
      root.dataset.screen = 'inbox';
      root.innerHTML = `<div class="chat-work"><aside class="chat-side" aria-label="Список чатов">
        <div class="chat-sidehead"><h1>Чаты</h1><form class="chat-search" novalidate>${icon('search')}
        <label class="sr-only" for="chat-peer">Юзернейм собеседника</label><input id="chat-peer" aria-describedby="cx-peer-error" enterkeyhint="go" required maxlength="21" placeholder="Найти по юзернейму" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="submit" title="Открыть личную переписку" aria-label="Открыть личную переписку">${icon('arrow')}</button></form>
        <p id="cx-peer-error" class="chat-error chat-search-error" role="alert"></p></div>
        <div class="chat-rooms"></div>
        <button type="button" class="chat-identity" title="Выбрать аватар" aria-label="Выбрать аватар профиля">${avatar(me)}<span><small>Мой профиль</small><strong>@${esc(me)}</strong></span></button>
        </aside><section class="chat-thread" aria-label="Переписка"></section></div>`;
      controls=ChatControls.create({root,me,avatar,avatars,explain,
        onAvatar:id=>{avatarRevision++;avatars.set(me,id);repaintAvatars();},
        onGroup:g=>{if(!active)return;groups=[g,...groups];select(g.key);controls.people(g);},
        onChange:(key,exited)=>{if(!active)return;if(exited)removeGroup(key);else if(room)sync(room,true);}
      });
      $('.chat-identity').onclick=controls.pickAvatar;
      const peerField=$('#chat-peer'),peerNote=$('.chat-search-error');
      let searchVersion=0;
      function peerError(message=''){
        peerNote.textContent=message;
        peerField.setAttribute('aria-invalid',String(Boolean(message)));
      }
      peerField.addEventListener('input',()=>{searchVersion++;peerError()});
      $('.chat-search').onsubmit = async event => {
        event.preventDefault();
        const input = $('#chat-peer'), peer = input.value.trim().replace(/^@/,'').toLowerCase();
        const version=++searchVersion;
        const hint=!peer?'Введите ник собеседника.':
          !/^[a-z]/.test(peer)?'Начните ник с латинской буквы.':
          /[^a-z0-9_]/.test(peer)?'Допустимы только A–Z, цифры и знак «_».':
          peer.length<3||peer.length>20?'Ник должен содержать от 3 до 20 символов.':'';
        if(hint){peerError(hint);input.focus();return}
        const searchButton = event.currentTarget.querySelector('button');
        searchButton.disabled = true;
        peerError();
        try {
          const rows = await DB.rpc('chat_timeline_v2', {p_peer:peer});
          if (active && version===searchVersion) { input.value = ''; input.blur(); select(peer, rows); }
        } catch (e) { if (active && version===searchVersion) peerError(e.message==='unknown_peer'?'Пользователь не найден.':explain(e)); }
        finally { searchButton.disabled = false; }
      };
      $('.chat-rooms').onclick = event => {
        if (event.target.closest('[data-new-group]')) {controls.newGroup();return;}
        const button = event.target.closest('[data-room]');
        if (button) select(button.dataset.room || null);
      };
      fitViewport();
      viewport?.addEventListener('resize', scheduleViewport);
      viewport?.addEventListener('scroll', scheduleViewport,{passive:true});
      phone.addEventListener('change', fitViewport);
      window.addEventListener('popstate', restorePane);
      const initialPeer = phone.matches ? history.state?.chatPeer : null;
      const peer=initialPeer||null;
      const ready=initial?.peer===peer;
      if(ready){
        threads=initial.threads;groups=initial.groups;
        threadsCheckedAt=groupsCheckedAt=Date.now();
      }
      select(peer,ready?initial.posts:null,false);
      if (phone.matches && typeof initialPeer !== 'string') root.dataset.pane = 'list';
      timer = setInterval(() => { if (!document.hidden && room) sync(room); }, 4000);
    }

    function rolesLabel(role) {
      return ({owner:'Ваша группа',admin:'Вы администратор',member:'Групповой чат'})[role];
    }
    function removeGroup(key) {
      drafts.delete(key);persistDrafts();groups=groups.filter(g=>g.key!==key);
      root.querySelector('.chat-sheet')?.remove();
      if(room.peer===key){
        select(null,null,false);
        if(phone.matches){
          if(typeof history.state?.chatPeer==='string') history.back();
          showList();
        }
      }
      list();
    }
    function list() {
      const item = (peer, preview, sentAt) => {
        const title = isGroup(peer) ? groupFor(peer)?.title || 'Группа' : peer ? '@' + peer : 'Глобальный чат';
        return `<button type="button" data-room="${esc(peer || '')}" class="chat-row" aria-current="${room.peer === peer}">
          ${avatar(peer)}<span class="chat-row-text"><b>${esc(title)}${drafts.has(peer)?'<em class="cx-draft">Черновик</em>':''}</b>${preview ? `<small>${esc(preview.split('\nВызов: ')[0])}</small>` : ''}</span>${sentAt ? `<time datetime="${esc(sentAt)}">${new Date(sentAt).toDateString() === new Date().toDateString() ? clock.format(new Date(sentAt)) : App.date(sentAt)}</time>` : ''}</button>`;
      };
      let rows = threads;
      if (room.peer && !isGroup(room.peer) && !rows.some(t => t.peer === room.peer)) rows = [{peer:room.peer,preview:'Новая переписка'}, ...rows];
      const html = item(null) + `<div class="chat-group-label"><h3>Группы</h3><button type="button" data-new-group aria-label="Создать группу" title="Создать группу">${icon('plus')} Создать</button></div>` + groups.map(g=>item(g.key,g.restricted ? 'Доступ ограничен' : g.preview||rolesLabel(g.role))).join('') + '<h3>Личные сообщения</h3>' + (rows.length ? rows.map(t => item(t.peer,t.preview,t.sent_at)).join('') : `<div class="chat-note"><span class="chat-note-icon" aria-hidden="true">${icon('chat')}</span><p>Введите @юзернейм в поиске, чтобы начать переписку.</p></div>`);
      if (lastList !== html) {
        room.nextAvatarCheck=0;
        $('.chat-rooms').innerHTML = html;
        lastList = html;
      }
    }

    const starSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z"/></svg>';
    const lookupSvg='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>';
    const fold=v=>String(v||'').toLowerCase().replaceAll('ё','е');
    const urls=body=>{
      const result=new Set();
      for(const found of String(body||'').match(/(?:https?:\/\/|www\.)[^\s<>"'«»]+/gi)||[]){
        let raw=found.replace(/[.,!?;:…\]}]+$/u,'');
        while(raw.endsWith(')')&&raw.split(')').length>raw.split('(').length)raw=raw.slice(0,-1);
        try{const u=new URL(/^www\./i.test(raw)?'https://'+raw:raw);
          if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password)result.add(u.href)
        }catch{}
      }
      return [...result]
    };
    function toolsFor(s){
      const key='agu.chat.saved.v1:'+JSON.stringify([me,s.peer||'']);
      const read=()=>{try{return new Set(JSON.parse(localStorage.getItem(key)||'[]').map(String))}catch{return new Set()}};
      let ids=read(),mode='all',limit=40,token=0,target=null;
      const dialog=$('.cx-dialog'),input=dialog.querySelector('input'),results=dialog.querySelector('.cx-results'),status=dialog.querySelector('.cx-count'),more=dialog.querySelector('.cx-more');
      const current=()=>active&&room===s&&s.loaded&&s.restriction?.mode!=='ban';
      const tabs=dialog.querySelectorAll('[data-cx-tab]');
      function toggle(id){
        if(!current())return;
        const next=read();if(next.has(id))next.delete(id);else next.add(id);
        try{localStorage.setItem(key,JSON.stringify([...next]));ids=next}
        catch{App.toast('Браузер не разрешил сохранить закладку');return}
        const el=[...root.querySelectorAll('.cx-star')].find(b=>b.dataset.save===id);
        if(el){el.setAttribute('aria-pressed',String(ids.has(id)));el.title=ids.has(id)?'Убрать закладку':'В закладки';el.setAttribute('aria-label',el.title)}
        if(el){
          const foot=el.closest('.chat-post-foot');
          foot.querySelector('.cx-saved-mark')?.remove();
          if(ids.has(id))foot.querySelector('time').insertAdjacentHTML('beforebegin','<span class="cx-saved-mark" aria-hidden="true">'+starSvg+'</span>');
        }
        App.toast(ids.has(id)?'Добавлено в закладки':'Закладка удалена');
        if(dialog.open)paint()
      }
      const missing=()=>{const loaded=new Set(s.posts.map(p=>String(p.id)));return [...ids].some(id=>!loaded.has(id))};
      function paint(){
        if(!dialog.open||!current())return;
        tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cxTab===mode)));
        const q=fold(input.value.trim()),terms=q.split(/\s+/),items=[];
        const authors=terms.filter(t=>t.startsWith('@')),plain=terms.filter(t=>!t.startsWith('@')).join(' '),matches=SiteSearch.compile(plain);
        for(let i=s.posts.length-1;i>=0;i--){
          const p=s.posts[i],id=String(p.id);
          if(p.call_event||mode==='saved'&&!ids.has(id))continue;
          const author=fold('@'+p.sender),text=fold(p.body);
          if(!authors.every(t=>author.includes(t))||!matches(text+' '+author))continue;
          if(mode==='links'){for(const url of urls(p.body))items.push({p,id,url})}
          else items.push({p,id})
        }
        const rows=items.slice(0,limit).map(({p,id,url})=>{
          const body=String(p.body||''),at=plain.split(/[^\p{L}\p{N}]+/u).sort((a,b)=>b.length-a.length).map(t=>fold(body).indexOf(t)).find(i=>i>=0)??-1,start=Math.max(0,at-45);
          const excerpt=SiteSearch.highlight(body.slice(start,start+170),plain.slice(0,160),esc);
          const label=esc('@'+p.sender)+' · '+esc(calendar.format(new Date(p.sent_at)))+' · '+esc(clock.format(new Date(p.sent_at)));
          return '<div class="cx-row">'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer nofollow"><b>'+esc(new URL(url).hostname)+' ↗</b><span>'+esc(url)+'</span></a>':'')+'<button type="button" data-cx-go="'+esc(id)+'"><small>'+label+'</small>'+(url?'К сообщению →':(start?'…':'')+excerpt+(body.length>(start+170)?'…':''))+'</button>'+(mode==='saved'?'<button type="button" data-cx-remove="'+esc(id)+'" aria-label="Убрать закладку">'+starSvg+'</button>':'')+'</div>'
        });
        results.innerHTML=rows.join('')||'<p>'+(mode==='saved'&&!ids.size?'Нажмите значок закладки под сообщением.':s.older?'В загруженной части переписки совпадений нет.':'Ничего не найдено.')+'</p>';
        status.textContent='Найдено '+items.length+' · '+(s.older?'история загружена частично':'вся история')+(mode==='saved'?' · закладки в этом браузере':'');
        more.hidden=items.length<=limit&&(!s.older||mode==='saved'&&!missing());
        more.dataset.pages=String(items.length<=limit);
        more.textContent=items.length>limit?'Показать ещё':'Загрузить более ранние сообщения';
      }
      function open(tab='all'){
        if(!current()){App.toast('Дождитесь загрузки переписки');return}
        ids=read();mode=tab;input.value='';limit=40;target=null;
        if(!dialog.open)dialog.showModal();
        paint();results.scrollTop=0;input.focus()
      }
      function go(id){
        if(!current())return;
        const node=[...root.querySelectorAll('.chat-post[data-post-id]')].find(n=>n.dataset.postId===id);
        if(!node)return false;
        if(dialog.open)dialog.close();
        const log=$('.chat-log');log.scrollTop+=node.getBoundingClientRect().top-log.getBoundingClientRect().top-Math.max(12,(log.clientHeight-node.offsetHeight)/2);
        node.animate?.([{boxShadow:'inset 0 0 0 2px #f0a680'},{boxShadow:'inset 0 0 0 2px transparent'}],{duration:1700});
        return true
      }
      async function load(id){
        if(!current()||more.disabled)return;
        const run=++token,rev=s.revision;
        more.disabled=true;target=id;
        try{
          let stalled=false;
          for(let i=0;i<(id?12:4)&&current()&&s.older&&run===token&&rev===s.revision;i++){
            status.textContent='Загружаем историю…';more.textContent='Загрузка…';
            const first=s.posts[0]?.id;
            await older(s);
            if(!current()||run!==token||rev!==s.revision)return;
            if(id&&go(id))return;
            if(first===s.posts[0]?.id&&s.older){stalled=true;break}
            if(!id&&mode==='saved'&&!missing())break
          }
          if(!current()||run!==token)return;
          paint();
          if(stalled){status.textContent='Не удалось загрузить историю.';more.hidden=false;more.textContent='Повторить';return}
          if(id){status.textContent=s.older?'Оригинал ещё не найден. Можно продолжить поиск.':'Сообщение удалено или недоступно.';more.hidden=!s.older;more.textContent='Продолжить поиск оригинала'}
        }finally{if(run===token)more.disabled=false}
      }
      function reset(){token++;target=null;more.disabled=false;limit=40;paint();results.scrollTop=0}
      input.oninput=reset;
      more.onclick=()=>{if(target||more.dataset.pages==='true')load(target);else{limit+=40;paint()}};
      dialog.onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b.hasAttribute('data-cx-close'))dialog.close();
        if(b.dataset.cxTab){mode=b.dataset.cxTab;reset();if(mode==='saved'&&s.older&&missing())load(null)}
        if(b.dataset.cxGo)go(b.dataset.cxGo);
        if(b.dataset.cxRemove)toggle(b.dataset.cxRemove)
      };
      dialog.onclose=()=>{if(dialog.open)return;token++;more.disabled=false;results.replaceChildren();input.value=''};
      $('.cx-open').onclick=()=>open();
      return {has:id=>ids.has(String(id)),toggle,jump(id){if(!go(id)){open();load(id)}},
        refresh(){if(dialog.open&&!more.disabled)paint()},
        stop(){token++;more.disabled=false;if(dialog.open)dialog.close();results.replaceChildren()}};
    }
    function select(peer, initial, remember = true) {
      if (phone.matches && remember) {
        const next = {...history.state, chatPeer:peer || ''};
        if (typeof history.state?.chatPeer === 'string') history.replaceState(next, '');
        else history.pushState(next, '');
      }
      const state = {peer, posts:[], revision:'0', loaded:false, older:false, pending:false, syncing:false, checking:true};
      room?.tools?.stop();room = state;
      const group=isGroup(peer);
      const name = group ? groupFor(peer)?.title || 'Группа' : peer ? '@' + peer : 'Глобальный чат';
      root.dataset.pane = 'thread';
      $('.chat-thread').innerHTML = `<header class="chat-threadhead"><button class="chat-back" type="button" aria-label="К списку переписок">${icon('back')}</button>
        ${avatar(peer)}<div><h2>${esc(name)}</h2>${peer ? `<small>${group ? 'Групповой чат' : 'Личная переписка'}</small>` : ''}</div>${group?`<button class="group-info" type="button" aria-label="Участники и настройки группы">${icon('users')}<span>Участники</span></button>`:'' }<button class="cx-open" type="button" aria-label="Поиск, закладки и ссылки" title="Поиск, закладки и ссылки">${lookupSvg}</button></header>
        <dialog class="cx-dialog" aria-label="Поиск по переписке"><div class="cx-head"><strong>В переписке</strong><button type="button" data-cx-close aria-label="Закрыть">${icon('close')}</button></div><div class="cx-query">${lookupSvg}<input type="search" aria-label="Текст или автор" placeholder="Текст или @ник" autocomplete="off" maxlength="160"></div><div class="cx-tabs"><button type="button" data-cx-tab="all">Сообщения</button><button type="button" data-cx-tab="saved">Закладки</button><button type="button" data-cx-tab="links">Ссылки</button></div><div class="cx-count" role="status"></div><div class="cx-results"></div><button class="cx-more" type="button" hidden></button></dialog>
        <dialog class="cx-dialog cx-forward" aria-label="Переслать текст"><div class="cx-head"><strong>Переслать текст</strong><button type="button" data-close-forward aria-label="Закрыть">${icon('close')}</button></div><blockquote></blockquote><small>Выберите чат. Перед отправкой текст можно изменить.</small><div class="cx-query">${lookupSvg}<input type="search" autocomplete="off" placeholder="Найти переписку" aria-label="Найти переписку"></div><div class="cx-dests"></div></dialog>
        <div class="chat-log" tabindex="0" aria-label="История сообщений"><button type="button" class="chat-older chat-link" hidden>Предыдущие сообщения</button><div class="chat-posts"></div></div>
        <form class="chat-compose"><button type="button" hidden class="cx-bottom" aria-label="К последним сообщениям"><span></span>↓</button><p class="chat-feedback" role="status"></p><div class="chat-restriction" role="status" hidden></div><div class="chat-reply-draft" hidden><div class="chat-quote"></div><button type="button" aria-label="Убрать цитату" title="Убрать цитату">${icon('close')}</button></div><div class="chat-inputrow" hidden><textarea disabled rows="1" maxlength="2000" aria-label="Сообщение" placeholder="${group ? 'Сообщение в группу' : peer ? 'Сообщение для @' + esc(peer) : 'Сообщение в глобальный чат'}"></textarea><button type="submit" aria-label="Отправить сообщение" title="Отправить сообщение">${icon('arrow')}</button></div></form>`;
      const log=$('.chat-log'),down=$('.cx-bottom');
      state.unseen=0;
      const count=down.querySelector('span');
      let lastUnseen;
      state.position=()=>{
        const near=log.scrollHeight-log.scrollTop-log.clientHeight<75;
        if(near)state.unseen=0;
        const hidden=near||!state.loaded;
        if(down.hidden!==hidden)down.hidden=hidden;
        if(lastUnseen===state.unseen)return;
        lastUnseen=state.unseen;
        count.textContent=state.unseen?String(state.unseen):'';
        down.setAttribute('aria-label',state.unseen?'Новых сообщений — '+state.unseen:'К последним сообщениям')
      };
      log.addEventListener('scroll',state.position,{passive:true});
      down.onclick=()=>{log.scrollTop=log.scrollHeight;state.position()};
      state.tools=toolsFor(state);
      window.PrivateCalls?.bind(peer,state,root);
      if(group)$('.group-info').onclick=()=>{const g=groupFor(peer);if(g)controls.people(g);};
      const form = $('.chat-compose'), field = $('textarea');
      form.addEventListener('pointerdown', e => {
        if (e.target.closest('button') && document.activeElement === field) e.preventDefault();
      });
      field.value = drafts.get(peer)?.text || '';
      const button = form.querySelector('[type=submit]');
      const preview = $('.chat-reply-draft');
      const renderReply = () => {
        const reply = drafts.get(peer)?.reply;
        preview.hidden = !reply || state.checking || !!state.restriction;
        preview.querySelector('.chat-quote').innerHTML = reply ? quote(reply.sender,reply.body,me) : '';
      };
      state.renderReply = renderReply;
      function saveDraft(reply) {
        const had=drafts.has(peer);
        if (field.value || reply) drafts.set(peer,{text:field.value,reply,saved:Date.now(),nonce:crypto.randomUUID()});
        else drafts.delete(peer);
        persistDrafts();if(had!==drafts.has(peer))list();
      }
      preview.querySelector('button').onclick = () => { saveDraft(null); renderReply(); field.focus(); };
      const chooseReply = post => {
        if (!post || state.checking || state.restriction) return;
        saveDraft({id:post.id,sender:post.sender,body:post.body.slice(0,180)});
        renderReply();
        field.focus({preventScroll:true});
      };
      renderReply();
      const update = () => {
        button.disabled = !field.value.trim() || state.pending || state.checking || !!state.restriction;
        field.style.height = 'auto';
        if (field.value) field.style.height = Math.min(field.scrollHeight, 120) + 'px';
      };
      field.oninput = () => { saveDraft(drafts.get(peer)?.reply); update(); };
      update();
      field.onkeydown = e => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); if (!button.disabled) form.requestSubmit(); }
      };
      form.onsubmit = async e => {
        e.preventDefault();
        const draft = drafts.get(peer);
        if (!draft?.text.trim() || state.pending || state.checking || state.restriction) return;
        state.pending = true; update();
        try {
          await DB.rpc('chat_send_with_reply', {p_peer:peer,p_body:draft.text,p_nonce:draft.nonce,p_reply_to:draft.reply?.id ?? null});
          if (drafts.get(peer) === draft) {
            drafts.delete(peer);persistDrafts();if(active)list();
            if (active && room.peer === peer) { $('textarea').value = ''; room.renderReply(); if (room !== state) $('.chat-compose [type=submit]').disabled = true; }
          }
          if (active && room === state) { state.scrollEnd = true; await sync(state,true); }
        } catch (err) {
          if (active && room === state) {
            if (/^(room_banned|chat_banned|room_muted|chat_muted|group_muted)$/.test(err.message)) {
              applyRestriction(state,{mode:err.message.endsWith('banned')?'ban':'mute',scope:err.message.startsWith('chat_')?'all':'room'});
              await sync(state);
            } else $('.chat-feedback').textContent = explain(err);
          }
        }
        finally { state.pending = false; update(); }
      };
      $('.chat-back').onclick = backToList;
      $('.chat-older').onclick = () => older(state);
      wireReplies(state,chooseReply);
      $('.chat-posts').onclick = e => {
        const share=e.target.closest('[data-forward]');
        if(share){forward(state,state.posts.find(p=>String(p.id)===share.dataset.forward));return}
        const save=e.target.closest('[data-save]');
        if(save){state.tools.toggle(save.dataset.save);return}
        const author = e.target.closest('[data-author]');
        if (author) { select(author.dataset.author); return; }
        const reply = e.target.closest('[data-reply-action]');
        if (reply) { chooseReply(state.posts.find(p=>String(p.id)===reply.closest('[data-post-id]').dataset.postId)); return; }
        const jump = e.target.closest('[data-quote-id]');
        if (!jump) return;
        state.tools.jump(jump.dataset.quoteId);
      };
      list();
      if (initial) receive(state,initial,true);
      // Always check permissions and deltas, but reuse the just-loaded room summaries.
      sync(state,!initial);
    }

    function wireReplies(state, chooseReply) {
      const log = $('.chat-log'), posts = $('.chat-posts');
      const menu = document.createElement('div');
      menu.className = 'chat-reply-menu';
      menu.setAttribute('popover','auto');
      menu.innerHTML = `<button type="button">${replyIcon} Ответить</button>`;
      const canPopover=typeof menu.showPopover==='function'&&typeof menu.hidePopover==='function';
      if(canPopover)log.after(menu);
      let swipe, suppressClickUntil = 0;
      posts.addEventListener('click',event=>{
        if (event.detail && performance.now()<suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
      },true);
      const postFor = bubble => state.posts.find(p=>String(p.id)===bubble.dataset.postId);
      posts.oncontextmenu = event => {
        const bubble = event.target.closest('[data-post-id]');
        if (!bubble || state.restriction || state.checking) return;
        event.preventDefault();
        if(!canPopover){chooseReply(postFor(bubble));return;}
        const bounds = bubble.getBoundingClientRect();
        const x = event.clientX || bounds.left, y = event.clientY || bounds.bottom;
        menu.style.left = Math.max(8,Math.min(x,innerWidth-150))+'px';
        menu.style.top = Math.max(8,Math.min(y,innerHeight-58))+'px';
        menu.querySelector('button').onclick = () => { menu.hidePopover(); chooseReply(postFor(bubble)); };
        menu.showPopover();
        menu.querySelector('button').focus();
      };
      posts.onpointerdown = event => {
        const bubble = event.target.closest('[data-post-id]');
        if (event.pointerType!=='touch' || !event.isPrimary || !bubble || state.checking || state.restriction) return;
        swipe = {id:event.pointerId,x:event.clientX,y:event.clientY,bubble,dx:0};
       };
      const finish = (event, commit) => {
        if (event.pointerId!==swipe?.id) return;
        const {bubble,dx} = swipe;
        swipe = undefined;
        bubble.style.removeProperty('--reply-swipe');
        bubble.classList.remove('reply-swiping','reply-armed');
        if (commit && dx>=56) { suppressClickUntil=performance.now()+300; chooseReply(postFor(bubble)); }
      };
      posts.onpointermove = event => {
        if (event.pointerId!==swipe?.id) return;
        const dx = event.clientX-swipe.x, dy = event.clientY-swipe.y;
        if (!swipe.dx && (Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx) || dx < -12)) { finish(event,false); return; }
        if (!swipe.dx && (dx<10 || dx<Math.abs(dy)*1.3)) return;
        swipe.dx = Math.max(0,dx);
        swipe.bubble.style.setProperty('--reply-swipe',Math.min(swipe.dx,72)+'px');
        swipe.bubble.classList.add('reply-swiping');
        swipe.bubble.classList.toggle('reply-armed',swipe.dx>=56);
      };
      posts.onpointerup = event => finish(event,true);
      posts.onpointercancel = event => finish(event,false);
    }

    function draw(state, start = 0) {
      state.nextAvatarCheck=0;
      state.drawRevision=(state.drawRevision||0)+1;
      const posts = $('.chat-posts');
      let day = start ? calendar.format(new Date(state.posts[start-1].sent_at)) : '';
      const html = state.posts.slice(start).map((p,index) => {
        const i = start + index;
        const time = new Date(p.sent_at), date = calendar.format(time);
        const divider = day !== date ? `<div class="chat-day">${esc(date)}</div>` : '';
        day = date;
        const mine = p.sender === me;
        const prev=state.posts[i-1],joined=prev&&!divider&&!prev.call_event&&prev.sender===p.sender&&time-new Date(prev.sent_at)<180000;
        const direct=state.peer&&!isGroup(state.peer);
        if(p.call_event)return divider+callCard(p,mine);
        const author = (!state.peer || isGroup(state.peer)) && !mine ? `<button type="button" data-author="${esc(p.sender)}">@${esc(p.sender)}</button>` : '';
        return `${divider}<article class="chat-post ${mine ? 'mine' : ''} ${joined?'cx-joined':''} ${direct?'cx-direct':''}" data-post-id="${esc(p.id)}"><span class="chat-swipe-reply" aria-hidden="true">${replyIcon}</span><div class="post-sender">${avatar(p.sender)}${author || `<small>${mine?'Вы':'@'+esc(p.sender)}</small>`}</div>${p.reply_id ? `<button type="button" class="chat-quote" data-quote-id="${esc(p.reply_id)}">${quote(p.reply_sender,p.reply_body,me)}</button>` : ''}<p>${esc(p.body)}</p><div class="chat-post-foot"><div class="cx-actions" role="group" aria-label="Действия с сообщением"><button type="button" class="cx-star" data-forward="${esc(p.id)}" title="Переслать текст" aria-label="Переслать текст"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M14 4l8 7-8 7v-4c-5 0-9 1-12 6 0-8 4-12 12-12z"/></svg></button><button class="cx-star" type="button" data-save="${esc(p.id)}" aria-pressed="${state.tools.has(p.id)}" title="${state.tools.has(p.id)?'Убрать закладку':'В закладки'}" aria-label="${state.tools.has(p.id)?'Убрать закладку':'В закладки'}">${starSvg}</button><button type="button" data-reply-action aria-label="Ответить на сообщение" title="Ответить">${replyIcon}</button></div>${state.tools.has(p.id)?`<span class="cx-saved-mark" aria-hidden="true">${starSvg}</span>`:''}<time datetime="${esc(p.sent_at)}">${clock.format(time)}</time></div></article>`;
      }).join('');
      if (start) {
        // Preserve existing messages, selections and expanded call cards.
        posts.insertAdjacentHTML('beforeend',html);
      } else {
        const expanded = new Set(Array.from(posts.querySelectorAll(".call-event[open]"),n=>n.dataset.event));
        posts.innerHTML = html || `<div class="chat-empty"><div class="chat-art" aria-hidden="true"><span class="chat-art-back"></span><span class="chat-art-front"><i></i><i></i><i></i></span></div><h3>${state.peer ? 'Начните переписку' : 'Начните обсуждение'}</h3><p>${isGroup(state.peer) ? 'Отправьте первое сообщение участникам группы.' : state.peer ? 'Отправьте первое сообщение @' + esc(state.peer) + '.' : 'Задайте вопрос или поделитесь новостью с курсом.'}</p></div>`;
        posts.querySelectorAll('.call-event').forEach(n=>{if(expanded.has(n.dataset.event))n.open=true});
      }
      $('.chat-older').hidden = !state.older;state.tools.refresh();
      window.PrivateCalls?.paint();
    }

    function receive(state, rows, first) {
      if(!first&&!rows.length&&!state.scrollEnd)return;
      const log = $('.chat-log');
      const stick = first || state.scrollEnd || log.scrollHeight - log.scrollTop - log.clientHeight < 75;
      if (first) { state.posts = [...rows].reverse(); state.older = rows.length === 50; }
      else state.posts.push(...rows);
      state.loaded = true;
      if (first || rows.length) draw(state, first ? 0 : state.posts.length - rows.length);
      if (stick) log.scrollTop = log.scrollHeight;
      else state.unseen+=rows.filter(p=>p.sender!==me).length;
      state.position();
      state.scrollEnd = false;
    }

    async function older(state) {
      const log = $('.chat-log'), button = $('.chat-older'), revision = state.revision;
      if(button.disabled||!state.older||!state.posts.length)return;
      button.disabled = true;
      try {
        const rows = await DB.rpc('chat_timeline_v2',{p_peer:state.peer,p_before:state.posts[0].id});
        if (!active || state !== room || !state.loaded || revision !== state.revision) return;
        const height = log.scrollHeight, top = log.scrollTop;
        state.posts.unshift(...rows.reverse());
        state.older = rows.length === 50;
        draw(state);
        log.scrollTop = top + log.scrollHeight - height;
      } catch (e) { if (active && state === room) $('.chat-feedback').textContent = explain(e); }
      finally { button.disabled = false; }
    }

    function applyRestriction(state, status) {
      const g = groupFor(state.peer);
      const heading = $('.chat-threadhead h2');
      if (g && heading.textContent !== g.title) heading.textContent = g.title;
      const activeRestriction = status.mode ? status : null;
      const card = $('.chat-restriction'), entry = $('.chat-inputrow'), field = $('textarea');
      const changed = JSON.stringify(activeRestriction) !== JSON.stringify(state.restriction);
      if(!changed&&!state.checking&&status.mode!=='ban')return;
      state.checking = false;
      state.restriction = activeRestriction;
      entry.hidden = field.disabled = Boolean(activeRestriction);
      state.renderReply();
      entry.querySelector('button').disabled = Boolean(activeRestriction) || state.pending || !field.value.trim();
      if ($('.group-info')) $('.group-info').hidden = status.mode === 'ban';
      card.hidden = !activeRestriction;
      if (changed) {
        card.innerHTML = activeRestriction ? restrictionCard(activeRestriction) : '';
        $('.chat-feedback').textContent = '';
      }
      window.PrivateCalls?.paint();
      if (status.mode === 'ban') {
        $('.cx-forward')?.close();$('.cx-bottom').hidden=true;
        state.tools.stop();state.loaded = false;
        state.posts = [];
        $('.chat-posts').replaceChildren();
        $('.chat-older').hidden = true;
      }
    }

    async function sync(state, refreshList=false) {
      if (!active || room !== state) return;
      if (state.syncing) { if (refreshList) state.syncAgain=true; return; }
      state.syncing = true;
      try {
        // Keep message and moderation checks prompt; list summaries change less often.
        const now=Date.now(), interval=root.dataset.pane==='list'?8000:20000;
        const getThreads=refreshList||now-threadsCheckedAt>=interval;
        const getGroups=refreshList||now-groupsCheckedAt>=interval;
        const [feed, nextThreads, nextGroups, access] = await Promise.allSettled([
          DB.rpc('chat_timeline_v2',{p_peer:state.peer,p_after:state.loaded ? state.posts.at(-1)?.id || 0 : null}),
          getThreads ? DB.rpc('chat_threads') : null,
          getGroups ? DB.rpc('chat_groups_list') : null,
          DB.rpc('chat_display_status',{p_peer:state.peer})
        ]);
        if (!active || room !== state) return;
        if (access.status === 'rejected') throw access.reason;
        const status = access.value;
        if (getThreads && nextThreads.status === 'fulfilled') {threads=nextThreads.value;threadsCheckedAt=now;}
        if (getGroups && nextGroups.status === 'fulfilled') {groups=nextGroups.value;groupsCheckedAt=now;}
        if(getThreads||getGroups)list();
        applyRestriction(state,status);
        if (status.mode === 'ban') return;
        if (feed.status === 'rejected') throw feed.reason;
        const revision=String(status.revision ?? '0');
        const replaced = state.loaded && revision !== (state.revision ?? '0');
        const rows = replaced ? await DB.rpc('chat_timeline_v2',{p_peer:state.peer,p_after:null}) : feed.value;
        if (!active || room !== state) return;
        if(replaced){state.tools.stop();$('.cx-forward')?.close()}state.revision = revision;
        receive(state,rows,replaced || !state.loaded);
        if(state.syncError && $('.chat-feedback').textContent===state.syncError) $('.chat-feedback').textContent='';
        state.syncError=null;
        try{await fetchAvatars(state)}catch(error){state.nextAvatarCheck=0;throw error}
      } catch (e) {
        if (!active || state !== room) return;
        if (e.message === 'group_unavailable') { removeGroup(state.peer); return; }
        if (e.message === 'access_denied') { open(main); return; }
        if (/^(room_banned|chat_banned)$/.test(e.message)) {
          applyRestriction(state,{mode:'ban',scope:e.message==='chat_banned'?'all':'room'});
          return;
        }
        state.syncError=explain(e);
        $('.chat-feedback').textContent = state.syncError;
      } finally {
        state.syncing=false;
        if (state.syncAgain) {state.syncAgain=false;void sync(state,true);}
      }
    }

    try {
      const startup=prepared||await prepare(history.state?.chatPeer);
      if(!active)return;
      if(startup.error)throw startup.error;
      me=startup.handle;
      if(me)workspace(startup.initial);
      else accountForm(startup.signedIn?'handle':'login');
    } catch (e) {
      if (!active) return;
      if (e.message === 'chat_banned') {
        root.innerHTML = `<div class="chat-restriction-page"><h1>Чаты</h1><div class="chat-restriction" role="status">${restrictionCard({mode:'ban',scope:'all'})}</div><button class="btn" type="button">Проверить доступ</button></div>`;
        $('button').onclick = () => open(main);
        return;
      }
      root.innerHTML = `<h1>Чаты</h1><p role="alert">${esc(explain(e))}</p><button class="btn">Попробовать снова</button>`;
      $('button').onclick = () => open(main);
    }
  }
  window.addEventListener('pagehide', close);
  return {open, close, prepare};
})();

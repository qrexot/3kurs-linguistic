'use strict';
window.AdminModeration = {
  async open() {
    const main = document.querySelector('#main');
    const rooms = await DB.rpc('admin_moderation_rooms');
    const e = App.esc;
    const date = new Intl.DateTimeFormat('ru', {dateStyle:'medium', timeStyle:'short'});
    main.innerHTML = `<section class="mod">
      <header class="mod-heading"><h1>Модерация чатов</h1><p>Глобальный чат и групповые обсуждения</p></header>
      <div class="mod-toolbar">
        <label>Чат<select id="mod-room"><option value="">Глобальный чат</option>${rooms.map(room => `<option value="${e(room.id)}">${e(room.title)}</option>`).join('')}</select></label>
        <button class="btn" type="button" id="mod-refresh">Обновить</button>
        <button class="btn mod-danger" type="button" id="mod-clear">Очистить чат</button>
      </div>
      <p id="mod-status" class="mod-status" role="status"></p>
      <div class="mod-layout">
        <section class="mod-panel" aria-labelledby="mod-history"><h2 id="mod-history">Сообщения</h2>
          <div id="mod-posts"></div><button class="btn" type="button" id="mod-older" hidden>Более ранние сообщения</button>
        </section>
        <aside class="mod-panel">
          <form id="mod-form">
            <h2>Действия с участником</h2>
            <label>Юзернейм<input name="target" placeholder="@username" maxlength="21" required autocomplete="off"></label>
            <div id="mod-members" class="mod-members"></div>
            <label>Действие<select name="action">
              <option value="warn">Выдать предупреждение</option><option value="mute">Запретить отправку</option>
              <option value="ban">Заблокировать доступ</option><option value="unmute">Разрешить отправку</option>
              <option value="unban">Разблокировать доступ</option>
            </select></label>
            <label id="mod-duration" hidden>Срок<select name="minutes">
              <option value="15">15 минут</option><option value="60">1 час</option><option value="1440">1 день</option>
              <option value="10080">7 дней</option><option value="43200">30 дней</option><option value="">Бессрочно</option>
            </select></label>
            <label>Причина<textarea name="reason" rows="3" maxlength="500" required></textarea></label>
            <button class="btn primary" type="submit">Применить</button>
          </form>
        </aside>
      </div>
      <dialog id="mod-confirm" aria-labelledby="mod-confirm-title"><form method="dialog">
        <h2 id="mod-confirm-title"></h2><p>Сообщения будут удалены без возможности восстановления.</p>
        <div><button class="btn" value="cancel" autofocus>Отмена</button><button class="btn mod-danger" value="delete">Удалить</button></div>
      </form></dialog>
    </section>`;
    const $ = selector => main.querySelector(selector);
    const room = $('#mod-room'), posts = $('#mod-posts'), older = $('#mod-older'), clear = $('#mod-clear');
    const form = $('#mod-form'), fields = form.elements, members = $('#mod-members'), status = $('#mod-status');
    const dialog = $('#mod-confirm');
    let cursor, reading = 0, memberQuery = 0, pending = false, searchTimer;
    const messages = {
      access_denied:'Доступ к модерации закрыт.', unknown_room:'Чат больше не существует.',
      unknown_post:'Сообщение уже удалено.', unknown_member:'Участник не найден в этом чате.',
      warning_reason_required:'Укажите причину предупреждения.', invalid_duration:'Выберите допустимый срок.'
    };
    function error(err) { status.textContent = messages[err.message] || App.errorText(err); }
    function params() { return {p_room:room.value || null, p_handle:fields.target.value.trim().replace(/^@/,'')}; }
    function renderMembers(rows) {
      members.innerHTML = rows.slice(0,8).map(member => {
        const state = [member.banned && 'Доступ закрыт', member.muted && 'Отправка запрещена'].filter(Boolean).join(' · ');
        return `<button class="btn" type="button" data-target="${e(member.handle)}">@${e(member.handle)}${state ? `<small>${state}</small>` : ''}</button>`;
      }).join('');
    }
    async function searchMembers() {
      const request = ++memberQuery;
      try {
        const result = await DB.rpc('admin_moderation_read',params());
        if (request === memberQuery) renderMembers(result.members);
      } catch (err) { if (request === memberQuery) error(err); }
    }
    async function load(append = false) {
      const request = ++reading, memberRequest = ++memberQuery;
      older.disabled = true;
      clear.disabled = true;
      if (!append) {
        posts.textContent = 'Загружаем сообщения…';
        older.hidden = true;
      }
      try {
        const result = await DB.rpc('admin_moderation_read',{...params(),p_before:append ? cursor : null});
        if (request !== reading) return;
        const list = result.posts.slice(0,50);
        const markup = list.map(post => `<article class="mod-post">
          <div class="mod-post-meta"><button type="button" data-target="${e(post.sender)}" title="Выбрать участника">@${e(post.sender)}</button>
          <time datetime="${e(post.sent_at)}">${date.format(new Date(post.sent_at))}</time></div>
          <p>${e(post.body)}</p><button class="btn mod-danger" type="button" data-delete="${e(post.id)}">Удалить</button>
        </article>`).join('');
        if (append) posts.insertAdjacentHTML('beforeend',markup);
        else posts.innerHTML = markup || '<p class="mod-empty">В чате нет сообщений.</p>';
        cursor = list.at(-1)?.id;
        older.hidden = result.posts.length <= 50;
        clear.disabled = !posts.querySelector('article');
        if (memberRequest === memberQuery) renderMembers(result.members);
      } catch (err) {
        if (request !== reading) return;
        if (!append) posts.textContent = 'Не удалось загрузить сообщения.';
        error(err);
      } finally { if (request === reading) older.disabled = false; }
    }
    async function act(action, parameters) {
      if (pending) return;
      pending = true;
      room.disabled = true;
      form.querySelector('button[type="submit"]').disabled = true;
      status.textContent = 'Применяем действие…';
      try {
        const count = await DB.rpc('admin_moderation_action',{p_room:room.value || null,p_action:action,...parameters});
        status.textContent = ['clear','delete'].includes(action) ? `Удалено сообщений: ${count}` : 'Действие применено.';
        await load();
      } catch (err) { error(err); }
      finally {
        pending = false;
        room.disabled = false;
        form.querySelector('button[type="submit"]').disabled = false;
      }
    }
    function confirmRemoval(post) {
      if (pending || dialog.open) return;
      dialog.returnValue = '';
      $('#mod-confirm-title').textContent = post ? 'Удалить сообщение?' : `Очистить чат «${room.selectedOptions[0].textContent}»?`;
      const selectedRoom = room.value;
      dialog.addEventListener('close',() => {
        if (dialog.returnValue === 'delete' && room.value === selectedRoom) {
          act(post ? 'delete' : 'clear',post ? {p_post:post} : {});
        }
      },{once:true});
      dialog.showModal();
    }
    function choose(handle) {
      fields.target.value = handle;
      fields.action.focus();
      searchMembers();
    }
    fields.action.onchange = () => {
      const action = fields.action.value;
      $('#mod-duration').hidden = action !== 'ban' && action !== 'mute';
      fields.minutes.lastElementChild.hidden = action !== 'ban';
      if (action !== 'ban' && fields.minutes.value === '') fields.minutes.value = '1440';
      fields.reason.required = action === 'warn';
    };
    fields.action.onchange();
    fields.target.oninput = () => {
      ++memberQuery;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(searchMembers,220);
    };
    members.onclick = event => { const button = event.target.closest('[data-target]'); if (button) choose(button.dataset.target); };
    posts.onclick = event => {
      const button = event.target.closest('button');
      if (button?.dataset.target) choose(button.dataset.target);
      if (button?.dataset.delete) confirmRemoval(button.dataset.delete);
    };
    form.onsubmit = event => {
      event.preventDefault();
      const action = fields.action.value, {p_handle} = params();
      act(action,{
        p_target:p_handle.toLowerCase(),
        p_minutes:!$('#mod-duration').hidden && fields.minutes.value ? Number(fields.minutes.value) : null,
        p_reason:fields.reason.value.trim()
      });
    };
    room.onchange = () => { fields.target.value = ''; fields.reason.value = ''; members.replaceChildren(); status.textContent = ''; load(); };
    clear.onclick = () => confirmRemoval();
    $('#mod-refresh').onclick = () => load();
    older.onclick = () => load(true);
    await load();
  }
};

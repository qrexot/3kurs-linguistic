'use strict';
(async()=>{
 const {$,esc,icon,date,toast,busy,errorText,empty}=App;
 const page=document.body.dataset.page,params=new URLSearchParams(location.search);
 let subjects=[],weeks=[],lectures=[],profile=null,dirty=false;
 const subject=id=>subjects.find(x=>x.id===id)?.name||'—';const week=id=>weeks.find(x=>x.id===id)?.title||'—';
 const time=v=>v?new Date(v).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
 const timeShort=v=>v?new Date(v).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',year:'numeric'}):'—';
 const guard=fn=>async function(e){try{return await fn.call(this,e)}catch(err){toast(window.AdminDesk?AdminDesk.message(err):errorText(err));console.error(err)}};
 function download(name,text,type='text/plain'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
 function confirmAction(title,description){return new Promise(resolve=>{const d=document.createElement('dialog');d.className='confirm-dialog';d.innerHTML=`<h2>${esc(title)}</h2><p>${esc(description)}</p><div class="row"><button class="btn" data-answer="no">Отмена</button><button class="btn primary" data-answer="yes">Подтвердить</button></div>`;document.body.append(d);const close=v=>{d.close();d.remove();resolve(v)};d.addEventListener('cancel',e=>{e.preventDefault();close(false)});d.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>close(b.dataset.answer==='yes'));d.showModal()})}

 function shell(){AdminStudio.shell()}

 async function base(){
  const columns=['structure','schedule','editor'].includes(page)
    ? 'id,title,subject_id,week_id,lecture_date,starts_at,pair_number,published,deleted_at'
    : 'id,title,summary,subject_id,week_id,lecture_date,starts_at,pair_number,lecture_text,full_text,assignment_text,extra_text,extra_images,presentation_mode,published,created_at,updated_at,deleted_at';
  async function readLectures(){
    const result=[];
    for(let offset=0;;offset+=1000){
      const rows=await DB.select('lectures','select='+columns+'&order=lecture_date.desc,id.asc&limit=1000&offset='+offset);
      result.push(...rows);
      if(rows.length<1000)return result;
    }
  }
  [lectures,subjects,weeks]=await Promise.all([
    readLectures(),DB.select('subjects','select=*&order=sort_order.asc,name.asc'),
    page==='structure'?[]:DB.select('weeks','select=*&order=sort_order.desc,starts_on.desc')
  ]);
  if(lectures.length&&!Object.hasOwn(lectures[0],'deleted_at'))throw new Error('Установите обновление 05_admin_workspace.sql из ADMIN_UPDATE.html. Данные сохранятся.');
 }
 async function materials(){await AdminDesk.materials({lectures,subjects,weeks,trash:page==='trash',reload:async()=>{await base();return lectures}})}
 async function structure(){
  const plural=(n,o,f,m)=>{const mod10=n%10,mod100=n%100;if(mod10===1&&mod100!==11)return o;if(mod10>=2&&mod10<=4&&(mod100<10||mod100>=20))return f;return m};
  $('#main').innerHTML=`<div class="page-head spread">
    <div>
      <h1>Предметы</h1>
      <p class="muted">Закрытые предметы остаются доступными для чтения.</p>
    </div>
  </div>
  <div class="structure-grid structure-subjects-only">
    <section class="panel structure-panel">
      <form class="structure-form" id="subject-form">
        <input type="hidden" name="id">
        <label class="form-field">
          <span>Название предмета</span>
          <input name="name" maxlength="100" required placeholder="Например, Лексикология" autocomplete="off">
        </label>
        <div class="structure-form-actions">
          <button class="btn primary" type="submit" id="subject-btn-save">${icon('plus')} <span>Добавить предмет</span></button>
          <button class="btn ghost" type="button" id="subject-reset" hidden>Отмена</button>
        </div>
      </form>
      <div class="subject-find">
        <label>${icon('search')}<input type="search" id="find-subject" placeholder="Найти предмет" aria-label="Найти предмет"></label>
        <span id="subjects-badge" role="status"></span>
      </div>
      <div class="term-tools"><select id="term-scope" aria-label="Список предметов"><option value="active">Текущие</option><option value="past">Архив</option></select><label><input id="term-all" type="checkbox">Выбрать все</label><button class="btn primary" id="term-go" disabled>В архив</button></div>
      <p hidden id="no-subject-match">Нет предметов в этой выборке.</p>
      <div id="subjects-list" class="structure-items-list"></div>
    </section>


  </div>`;

  const scope=$('#term-scope'),all=$('#term-all'),action=$('#term-go');
  // Keep the initial view useful when the semester has been closed.
  if(subjects.length&&!subjects.some(s=>!s.archived_at))scope.value='past';
  const boxes=()=>Array.from(document.querySelectorAll('#subjects-list [data-pick]'));
  const visibleBoxes=()=>boxes().filter(b=>!b.closest('.structure-item').hidden);
  const picked=()=>visibleBoxes().filter(b=>b.checked).map(b=>subjects.find(s=>s.id===b.dataset.pick));
  function syncPicks(){
   const n=picked().length,m=visibleBoxes().length;
   all.checked=!!m&&n===m;all.indeterminate=n>0&&n<m;all.disabled=!m;
   action.disabled=!n;action.textContent=(scope.value==='past'?'Назначить семестр':'В архив')+(n?' · '+n:'');
  }
  all.onchange=()=>{visibleBoxes().forEach(b=>b.checked=all.checked);syncPicks()};
  scope.onchange=()=>{boxes().forEach(b=>b.checked=false);filterSubjects()};
  function assign(rows){
   if(!rows.length)return;
   const now=new Date(),one=rows[0],currentYear=now.getFullYear()-(now.getMonth()<8?1:0);
   let year=one.academic_year||currentYear;
   const dlg=document.createElement('dialog');dlg.className='term-modal';dlg.setAttribute('aria-labelledby','term-title');
   const ids=new Set(rows.map(s=>s.id)),n=lectures.filter(l=>!l.deleted_at&&ids.has(l.subject_id)).length;
   const arrow='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
   dlg.innerHTML=`<form>
    <div class="term-head"><span class="term-mark">${icon('archive')}</span><h2 id="term-title">${one.archived_at?'Изменить семестр':'Перенос в архив'}</h2><button type="button" aria-label="Закрыть"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <details class="term-selection"><summary>${rows.length} ${plural(rows.length,'предмет','предмета','предметов')} · ${n} ${plural(n,'материал','материала','материалов')}${arrow}</summary>
    <div class="term-review">${rows.map(s=>'<div>'+esc(s.name)+'</div>').join('')}</div></details>
    <div class="term-year-label">Учебный год <button type="button" id="term-current">Текущий год</button></div>
    <div class="term-step"><button type="button" aria-label="Предыдущий учебный год">${arrow}</button><output aria-live="polite" id="term-year"></output><button type="button" aria-label="Следующий учебный год">${arrow}</button></div>
    <fieldset><legend>Семестр</legend>${[1,2].map(t=>'<label><input type="radio" name="term" value="'+t+'" '+(t===(one.semester||((now.getMonth()<8)?2:1))?'checked':'')+'><span>'+t+'-й семестр</span><small></small><i aria-hidden="true"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m4 10 4 4 8-8"/></svg></i></label>').join('')}</fieldset>
    <p class="term-caption">${one.archived_at?'Все выбранные предметы будут перенесены в один семестр.':'Предметы перейдут в архив. Лекции останутся доступны для чтения.'}</p>
    <div role="alert"></div><button class="btn primary" type="submit"></button></form>`;
   document.body.append(dlg);const f=dlg.querySelector('form'),submit=f.querySelector('[type=submit]'),cancel=f.querySelector('button'),error=f.querySelector('[role=alert]');
   const [prev,next]=f.querySelectorAll('.term-step button'),reset=f.querySelector('#term-current');
   function paintYear(value){
    year=Math.max(1900,Math.min(2199,value));
    f.querySelector('#term-year').textContent=year+'–'+(year+1);
    prev.disabled=year===1900;next.disabled=year===2199;reset.disabled=year===currentYear;
    reset.textContent=reset.disabled?'Текущий':'Вернуть текущий';
    const seasons=['Сентябрь — декабрь '+year,'Январь — май '+(year+1)];
    f.querySelectorAll('fieldset small').forEach((el,i)=>el.textContent=seasons[i]);
    submit.textContent=one.archived_at?'Сохранить изменения':'Перенести в архив';
    error.textContent=''
   }
   prev.onclick=()=>paintYear(year-1);next.onclick=()=>paintYear(year+1);reset.onclick=()=>paintYear(currentYear);
   f.onchange=()=>paintYear(year);paintYear(year);
   dlg.onclose=()=>dlg.remove();cancel.onclick=()=>dlg.close();dlg.oncancel=e=>{if(submit.disabled)e.preventDefault()};
   f.onsubmit=async e=>{
    e.preventDefault();if(submit.disabled)return;
    submit.disabled=cancel.disabled=true;f.inert=true;error.textContent='';
    try{
     await DB.rpc('admin_archive_term',{p_year:year,p_term:Number(f.elements.term.value),p_rows:rows.map(({id,archived_at,academic_year,semester})=>({id,archived_at,academic_year,semester}))});
    }catch(ex){
     error.textContent=/23505|duplicate|unique/i.test(ex.message)?'В этом семестре уже есть предмет с таким названием.':/conflict/.test(ex.message)?'Список изменился. Обновите страницу.':'Не удалось сохранить. Проверьте соединение и повторите.';
     f.inert=false;submit.disabled=cancel.disabled=false;return
    }
    dlg.close();scope.value='past';$('#find-subject').value='';
    try{await base();draw();toast('Архив обновлён')}catch{location.reload()}
   };
   dlg.showModal()
  }
  action.onclick=()=>assign(picked());
  const filterSubjects=()=>{
    const match=$('#find-subject').value.trim().toLowerCase().replaceAll('ё','е'),matches=SiteSearch.compile(match);
    const activeCount=subjects.filter(s=>!s.archived_at).length,archivedCount=subjects.length-activeCount;
    scope.options[0].textContent='Текущие · '+activeCount;scope.options[1].textContent='Архив · '+archivedCount;
    if(scope.dataset.enhanced){scope.parentElement.querySelectorAll('.filter-option').forEach((item,i)=>{if(scope.options[i])item.textContent=scope.options[i].textContent});SearchUI.sync();}
    let visible=0;
    for(const row of document.querySelectorAll('#subjects-list .structure-item')){
      row.hidden=row.classList.contains('subject-archived')!==(scope.value==='past')||!matches(row.querySelector('.structure-item-title').textContent);
      if(!row.hidden)visible++;else row.querySelector('[data-pick]').checked=false;
    }
    $('#subjects-badge').textContent='Показано · '+visible;syncPicks();
    const empty=$('#no-subject-match');empty.hidden=visible>0||!subjects.length;
    empty.textContent=match?'По вашему запросу нет предметов.':scope.value==='past'?'Архив пуст. Выберите «Текущие», чтобы увидеть активные предметы.':'Нет текущих предметов. Выберите «Архив», чтобы увидеть закрытые.';
    $('#subjects-list').hidden=!visible&&subjects.length>0;
  };
  $('#find-subject').oninput=filterSubjects;
  const draw=()=>{

    $('#subjects-list').innerHTML=subjects.map(s=>{
      const cnt=lectures.filter(l=>!l.deleted_at&&l.subject_id===s.id).length;
      return `<div class="structure-item ${s.archived_at?'subject-archived':''}" id="sub-item-${s.id}">
        <div class="term-info"><input type="checkbox" data-pick="${s.id}" aria-label="Выбрать ${esc(s.name)}"><div class="structure-item-info">
          <strong class="structure-item-title">${esc(s.name)}</strong>
          <span class="structure-item-count">${cnt} ${plural(cnt,'материал','материала','материалов')}</span>
          ${s.archived_at?'<span class="structure-item-count">'+(s.academic_year?s.semester+'-й семестр · '+(s.semester===1?'сентябрь — декабрь '+s.academic_year:'январь — май '+(s.academic_year+1)):'Семестр не указан')+'</span>':''}
        </div>
        </div><div class="structure-item-actions">
          <button class="btn ghost btn-sm" data-archive-sub="${s.id}" type="button">${icon(s.archived_at?'out':'lock')} <span>${s.archived_at?'Возобновить':'В архив'}</span></button>
          <button class="btn ghost btn-sm" data-edit-sub="${s.id}" type="button" aria-label="Изменить ${esc(s.name)}"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg><span>Изменить</span></button>
          <button class="btn ghost btn-sm btn-icon-only text-danger" data-del-sub="${s.id}" type="button" aria-label="Удалить ${esc(s.name)}" title="Удалить предмет"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18 M9 6V3h6v3 M5 6l1 14h12l1-14 M10 10v6 M14 10v6"/></svg></button>
        </div>
      </div>`;
    }).join('')||'<p class="muted small">Добавьте первый предмет выше.</p>';

    boxes().forEach(b=>b.onchange=syncPicks);
    filterSubjects();
    document.querySelectorAll('[data-archive-sub]').forEach(button=>button.onclick=guard(async()=>{
      const subject=subjects.find(s=>s.id===button.dataset.archiveSub);
      const close=!subject.archived_at;if(close)return assign([subject]);
      if(!await confirmAction(close?'Закрыть предмет?':'Возобновить предмет?',close?'«'+subject.name+'» будет доступен только для чтения.':'В «'+subject.name+'» снова можно будет добавлять и редактировать лекции.'))return;
      busy(button,true);
      try{
        await DB.rpc('admin_set_subject_archive',{p_subject:subject.id,p_archived:close,p_expected_at:subject.archived_at??null});
        await base();draw();toast(close?'Предмет закрыт':'Предмет возобновлён');
      }catch(error){
        if(/23505|unique|duplicate/i.test(error.message)){toast('Уже есть текущий предмет с таким названием.');return}if(error.message==='subject_archive_conflict'){await base();draw();toast('Статус уже изменился. Проверьте список.');return}
        throw error;
      }finally{busy(button,false)}
    }));

    document.querySelectorAll('[data-edit-sub]').forEach(b=>b.onclick=()=>{
      const s=subjects.find(x=>x.id===b.dataset.editSub),f=$('#subject-form');
      f.elements.id.value=s.id;
      f.elements.name.value=s.name;
      $('#subject-reset').hidden=false;
      $('#subject-btn-save').innerHTML=icon('check')+' <span>Сохранить</span>';
      document.querySelectorAll('.structure-item.is-editing').forEach(el=>el.classList.remove('is-editing'));
      $('#sub-item-'+s.id)?.classList.add('is-editing');
      f.elements.name.focus();
    });

    for(const kind of ['sub'])document.querySelectorAll(`[data-del-${kind}]`).forEach(b=>b.onclick=guard(async()=>{
      const id=b.getAttribute('data-del-'+kind);
      if(!await confirmAction('Удалить '+'предмет?','Удалить можно только пустой раздел. Если в нём есть занятия, сначала перенесите их.'))return;
      try{
        await DB.remove('subjects',id);
        await base();
        draw();
        toast('Удалено');
      }catch(e){
        if(e.code==='23503')throw new Error('В этом разделе есть лекции. Перенесите или удалите их перед удалением раздела.');
        throw e;
      }
    }));
  };

  for(const kind of ['subject']){
    $('#'+kind+'-reset').onclick=()=>{
      const f=$('#'+kind+'-form');
      f.reset();
      f.elements.id.value='';
      $('#'+kind+'-reset').hidden=true;
      $('#'+kind+'-btn-save').innerHTML=icon('plus')+' <span>Добавить '+'предмет'+'</span>';
      document.querySelectorAll('.structure-item.is-editing').forEach(el=>el.classList.remove('is-editing'));
    };
    $('#'+kind+'-form').onsubmit=guard(async e=>{
      e.preventDefault();
      const f=e.target,table='subjects',id=f.elements.id.value;
      const payload={name:f.elements.name.value.trim()};
      if(!(payload.name||payload.title))throw new Error('Введите название.');
      const b=f.querySelector('[type=submit]');
      busy(b,true);
      try{
        if(id)await DB.update(table,id,payload);
        else await DB.insert(table,payload);
        f.reset();
        f.elements.id.value='';
        $('#'+kind+'-reset').hidden=true;
        $('#'+kind+'-btn-save').innerHTML=icon('plus')+' <span>Добавить '+'предмет'+'</span>';
        document.querySelectorAll('.structure-item.is-editing').forEach(el=>el.classList.remove('is-editing'));
        await base();
        if(!id){scope.value='active';$('#find-subject').value='';}
        draw();
        toast('Сохранено');
      }catch(e){
        if(e.code==='23505')throw new Error('Раздел с таким названием уже существует.');
        throw e;
      }finally{
        busy(b,false);
      }
    });
  }
  draw();
 }
 
async function editor(){
  let id=params.get('id'),item=id?(await DB.select('lectures','select=*&id=eq.'+encodeURIComponent(id)))[0]:null;
  if(item?.deleted_at){$('#main').innerHTML=empty('Материал в корзине','Сначала восстановите его как черновик.','<a class="btn primary" href="trash.html">Открыть корзину</a>');return}
  if(id&&!item){$('#main').innerHTML=empty('Лекция не найдена');return}
  if(!subjects.length){$('#main').innerHTML=empty('Добавьте структуру','Для занятия нужен хотя бы один предмет.','<a href="structure.html" class="btn primary">Добавить предмет</a>');return}

  const findWeekForDate=d=>weeks.find(w=>d>=w.starts_on&&d<=w.ends_on)?.id||'';
  const firstOpen=subjects.find(s=>!s.archived_at);
  if(!item&&!firstOpen){$('#main').innerHTML=empty('Все предметы закрыты','Возобновите предмет, чтобы добавить лекцию.','<a class="btn primary" href="structure.html">Открыть предметы</a>');return}
  const l=item||{title:'',subject_id:firstOpen.id,week_id:findWeekForDate(AdminSchedule.today()),lecture_date:AdminSchedule.today(),summary:'',lecture_text:'',full_text:'',assignment_text:'',extra_text:'',extra_images:[],published:false};
  if(!item){
    const dateParam=params.get('date');
    if(/^\d{4}-\d{2}-\d{2}$/.test(dateParam||'')&&Number.isFinite(Date.parse(dateParam+'T00:00:00Z'))&&new Date(dateParam+'T00:00:00Z').toISOString().slice(0,10)===dateParam){
      l.lecture_date=dateParam;
      l.week_id=findWeekForDate(dateParam);
    }
    const subjectId=params.get('subject');
    if(subjects.some(x=>x.id===subjectId&&!x.archived_at))l.subject_id=subjectId;
  }

  let textMode='lecture_text';
  const texts={lecture_text:l.lecture_text||'',full_text:l.full_text||'',assignment_text:l.assignment_text||'',extra_text:l.extra_text||''};
  let timer=null,photos=null,draftTimer=null,submitting=false,editorVersion=0;
  let expectedUpdatedAt=item?.updated_at||null;
  let draftKey='lecture-draft:'+CONFIG.url+':'+DB.session.user.id+':'+(id||'new');

  $('#main').innerHTML=`<div class="editor-header-nav spread">
    <a class="back-link" href="index.html">${icon('back')} К материалам</a>
    <div class="row editor-header-badges">
      <span class="lecture-status-badge ${l.published?'published':'draft'}" id="status-badge">${l.published?'● Опубликовано':'○ Черновик'}</span>
      <a class="btn ghost btn-sm" href="help.html" target="_blank" rel="noopener" aria-label="Правила оформления" title="Правила оформления">Правила оформления →</a>
    </div>
  </div>
  <form id="editor-form" class="clean-editor-canvas" autocomplete="off">
    <label class="sr-only" for="lecture-title-input">Тема занятия</label><textarea name="title" id="lecture-title-input" class="doc-title-input" rows="1" maxlength="180" required placeholder="Тема занятия…" autocomplete="off">${esc(l.title)}</textarea>
    <button type="button" class="editor-properties" title="Показать или скрыть параметры занятия" id="properties-switch" aria-expanded="true" aria-controls="lesson-properties"><span>Параметры занятия</span>${icon('chevron')}</button>
    <div id="lesson-properties">
    <div class="property-strip">
      <label class="prop-item">
        <span class="prop-label">Предмет</span>
        <div class="custom-select-wrap">
          <select name="subject_id" id="lecture-subject">
            ${subjects.map(s=>`<option value="${s.id}" ${s.id===l.subject_id?'selected':''} ${s.archived_at&&s.id!==l.subject_id?'disabled':''}>${esc(s.name)}${s.archived_at?' · закрыт':''}</option>`).join('')}
          </select>
          ${icon('chevron')}
        </div>
      </label>
      <label class="prop-item">
        <span class="prop-label">Дата</span>
        <input name="lecture_date" type="date" value="${esc(l.lecture_date)}" required id="lecture-date">
      </label>
      <label class="prop-item">
        <span class="prop-label">Формат</span>
        <select name="presentation_mode">
          <option value="standard">С транскрипцией</option>
          <option value="single" ${l.presentation_mode==='single'?'selected':''}>Только лекция</option>
        </select>
      </label>
      <input type="hidden" name="week_id" id="lecture-week-id" value="${l.week_id}">
      <div class="prop-spacer"></div>
      <button type="button" class="btn ghost btn-extra-toggle" id="btn-toggle-extra" aria-expanded="false">
        <span>Детали ▾</span>
      </button>
    </div>
    <div class="property-drawer" id="property-drawer" hidden>
      <div class="form-grid">
        <label class="form-field">
          <span>Начало пары</span>
          <input name="starts_at" type="time" value="${esc(l.starts_at?.slice(0,5)||'')}">
        </label>
        <label class="form-field">
          <span>Номер пары</span>
          <input name="pair_number" type="number" min="1" max="12" value="${l.pair_number||''}" placeholder="1">
        </label>
        <label class="form-field wide">
          <span>Краткое описание (необязательно)</span>
          <textarea name="summary" maxlength="500" rows="2" placeholder="О чём это занятие…">${esc(l.summary)}</textarea>
        </label>
      </div>
    </div>
    </div>
    <div class="editor-grid" id="editor-layout">
      <section class="editor-pane">
        <div class="editor-topline">
          <div class="tabs modern-editor-tabs" aria-label="Версия текста">
            <button type="button" class="active" data-edit-mode="lecture_text">
              <span class="tab-indicator" id="dot-lecture"></span>
              <span>Лекция</span>
            </button>
            <button type="button" data-edit-mode="assignment_text">
              <span class="tab-indicator" id="dot-assignment"></span>
              <span>Задание</span>
            </button>
            <button type="button" data-edit-mode="full_text">
              <span class="tab-indicator" id="dot-full"></span>
              <span>Транскрипция</span>
            </button>
            <button type="button" data-edit-mode="extra_text">
              <span class="tab-indicator" id="dot-extra"></span>
              <span id="tab-label-extra">Фото</span>
            </button>
          </div>
          <div class="editor-topline-right">
            <label class="upload-label" title="Загрузить текстовый файл">Загрузить .txt / .md<input type="file" id="import-text" accept=".txt,.md,text/plain,text/markdown"></label>
          </div>
        </div>
        <div class="assignment-help" id="assignment-help" hidden>
          <div class="spread">
            <p>Задание к следующей паре. Студенты увидят его на сайте в отдельной вкладке.</p>
            <button type="button" class="btn ghost btn-sm" id="btn-copy-task-prompt">Скопировать промпт задания</button>
          </div>
        </div>
        <section id="extra-editor" class="extra-editor" aria-label="Фотографии к лекции" hidden></section>
        ${FormatTools.toolbar()}
        <textarea id="source-text" maxlength="500000" aria-label="Текст выбранной версии" spellcheck="true" placeholder="Вставьте текст лекции в Markdown…"></textarea>
        <div class="spread small muted editor-meta-bar">
          <span id="text-count">0 символов</span>
          <span id="draft-status" class="muted">Локальный черновик включён</span>
        </div>
      </section>
      <section class="editor-pane preview-pane" id="preview-pane">
        <div class="editor-topline">
          <span>Предпросмотр</span>
          ${icon('book')}
        </div>
        <div class="editor-preview prose" id="preview-text"></div>
      </section>
    </div>
    <div class="editor-bottom clean-footer">
      <div class="footer-left">
        <span class="save-status-pill" id="save-status">
          <span class="status-dot"></span>
          <span id="status-text">${id?'Сохранено':'Новое занятие'}</span>
        </span>
      </div>
      <div class="footer-right">
        <button type="button" class="btn ghost btn-preview-toggle" id="btn-toggle-preview" title="Показать или скрыть предпросмотр">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          <span id="preview-toggle-text">Скрыть просмотр</span>
        </button>
        <button type="button" class="btn btn-save-draft" id="btn-save-draft">Сохранить</button>
        <button type="button" class="btn primary btn-publish" id="btn-publish-lecture">${icon('check')} Опубликовать</button>
        <details class="more-menu">
          <summary class="btn ghost icon-btn" title="Дополнительно">···</summary>
          <div class="more-menu-popup">
            <button type="button" class="menu-item" id="editor-history" ${!id?'disabled':''}>История версий</button>
            ${id?'<button type="button" class="menu-item danger" id="delete-lecture">В корзину</button>':''}
          </div>
        </details>
      </div>
    </div>
  </form>`;

  const f=$('#editor-form'),source=$('#source-text');
  const toolIcons={
    bold:'M7 4h6a4 4 0 0 1 0 8H7z M7 12h7a4 4 0 0 1 0 8H7z',
    italic:'M10 4h9 M5 20h9 M15 4 9 20',
    highlight:'m5 13 10-10 6 6-10 10z M6 14l-3 4 3 3 4-3 M13 21h8',
    heading2:'M3 5v14 M12 5v14 M3 12h9 M16 13c1-3 6-2 5 1l-5 5h5',
    list:'M4 6h.5 M4 12h.5 M4 18h.5 M9 6h12 M9 12h12 M9 18h12',
    important:'M12 7v6 M12 17v.2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'
  };
  f.querySelectorAll('.format-toolbar [data-format]').forEach(b=>{
    const d=toolIcons[b.dataset.format];
    if(!d)return;
    b.setAttribute('aria-label',b.textContent);
    b.insertAdjacentHTML('afterbegin','<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>');
  });
  const properties=$('#lesson-properties'),toggleProperties=$('#properties-switch');
  function showProperties(open){
    properties.hidden=!open;
    toggleProperties.setAttribute('aria-expanded',String(open));
    toggleProperties.querySelector('span').textContent=open?'Параметры занятия':$('#lecture-subject').selectedOptions[0]?.textContent||'Параметры занятия';
  }
  toggleProperties.onclick=()=>showProperties(properties.hidden);
  properties.addEventListener('invalid',()=>showProperties(true),true);
  const single=()=>f.elements.presentation_mode.value==='single';
  function updateFormat(){
    for(const button of f.querySelectorAll('[data-edit-mode]'))button.hidden=single()&&button.dataset.editMode!=='lecture_text';
    if(single()&&textMode!=='lecture_text')f.querySelector('[data-edit-mode="lecture_text"]').click();
    else preview();
  }
  f.elements.presentation_mode.addEventListener('change',()=>{updateFormat();changed()});
  function updateTabDots(){
    texts[textMode]=source.value;
    $('#dot-lecture')?.classList.toggle('active-dot',!!texts.lecture_text?.trim());
    $('#dot-assignment')?.classList.toggle('active-dot',!!texts.assignment_text?.trim());
    $('#dot-full')?.classList.toggle('active-dot',!!texts.full_text?.trim());
    const count=photos?.get()?.length||0;
    $('#dot-extra')?.classList.toggle('active-dot',!!(texts.extra_text?.trim()||count));
    const label=$('#tab-label-extra');
    if(label)label.textContent=count?`Фото (${count})`:'Фото';
  }
  function preview(){
    texts[textMode]=source.value;
    $('#assignment-help').hidden=textMode!=='assignment_text';
    $('#extra-editor').hidden=!single()&&textMode!=='extra_text';
    source.setAttribute('aria-label',textMode==='assignment_text'?'Задание к следующей паре':'Текст выбранной версии');
    clearTimeout(timer);
    $('#preview-text').innerHTML=Markdown.render(source.value);
    if((single()||textMode==='extra_text')&&photos){
      const gallery=document.createElement('div');
      $('#preview-text').append(gallery);
      Extras.gallery(gallery,photos.get());
    }
    $('#text-count').textContent=source.value.length.toLocaleString('ru-RU')+' символов';
    updateTabDots();
  }
  function changed(){
    editorVersion++;
    dirty=true;
    $('#status-text').textContent='Есть несохранённые изменения';
    $('#save-status').classList.remove('saved-ok');
    clearTimeout(draftTimer);
    draftTimer=setTimeout(persistDraft,600);
  }
  source.value=texts[textMode]||'';
  preview();

  const draftFields=['title','subject_id','week_id','lecture_date','starts_at','pair_number','summary','presentation_mode'];
  function draftValue(){
    texts[textMode]=source.value;
    return {
      fields:Object.fromEntries(draftFields.map(k=>[k,f.elements[k].value])),
      texts:{...texts},
      extra_images:photos?.get()||[],
      published:l.published,
      base:expectedUpdatedAt,
      savedAt:new Date().toISOString()
    };
  }
  function persistDraft(){
    if(!dirty)return;
    try{
      localStorage.setItem(draftKey,JSON.stringify(draftValue()));
      $('#draft-status').textContent='Локальная копия · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    }catch{
      $('#draft-status').textContent='Локальная копия не сохранена';
    }
  }

  function syncWeekFromDate(){
    const curDate=f.elements.lecture_date.value;
    const matched=weeks.find(w=>curDate>=w.starts_on&&curDate<=w.ends_on);
    if(matched)f.elements.week_id.value=matched.id;
  }
  f.elements.lecture_date.addEventListener('change',()=>{syncWeekFromDate();changed();});
  f.elements.subject_id.addEventListener('change',changed);
  f.elements.title.addEventListener('input',changed);

  if((l.starts_at||l.pair_number||l.summary)&&!matchMedia('(max-width: 760px)').matches){
    $('#property-drawer').hidden=false;
    showProperties(true);
    $('#btn-toggle-extra').setAttribute('aria-expanded','true');
    $('#btn-toggle-extra span').textContent='Детали ▴';
  }
  $('#btn-toggle-extra').onclick=()=>{
    const drawer=$('#property-drawer'),open=drawer.hidden;
    drawer.hidden=!open;
    $('#btn-toggle-extra').setAttribute('aria-expanded',String(open));
    $('#btn-toggle-extra span').textContent=open?'Детали ▴':'Детали ▾';
  };

  let previewVisible=!matchMedia('(max-width: 1000px)').matches;
  const syncPreview=()=>{
    $('#editor-layout').classList.toggle('hide-preview',!previewVisible);
    $('#preview-pane').hidden=!previewVisible;
    $('#preview-toggle-text').textContent=previewVisible?'Скрыть просмотр':'Предпросмотр';
    $('#btn-toggle-preview').setAttribute('aria-expanded',String(previewVisible));
  };
  syncPreview();
  $('#btn-toggle-preview').onclick=()=>{
    previewVisible=!previewVisible;
    syncPreview();
    if(previewVisible&&matchMedia('(max-width: 1000px)').matches)$('#preview-pane').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };

  $('#btn-copy-task-prompt')?.addEventListener('click',()=>{
    const taskPrompt='Из этой транскрипции выпиши только то, что преподаватель явно задал или попросил подготовить к следующей паре. Коротко: до 5 пунктов, без вступления. Сохрани номера упражнений, страницы, названия и сроки, если они названы. Не добавляй своих заданий и не выдавай примеры с занятия за домашнюю работу. Если задание не названо, напиши: «В записи задание к следующей паре не указано». Если фрагмент неразборчив, прямо отметь это.';
    navigator.clipboard.writeText(taskPrompt).then(()=>toast('Промпт задания скопирован в буфер!'));
  });

  const savedDraft=App.storage.get(draftKey);
  if(savedDraft){
    const banner=document.createElement('div');
    banner.className='draft-recovery';
    banner.innerHTML=`<div><strong>Есть локальный черновик</strong><p>Он не опубликован. ${(savedDraft.base!==item?.updated_at&&id?'Сохранённая версия могла измениться. ':'')}Восстановите его для проверки или удалите эту локальную копию.</p></div><div class="row"><button type="button" class="btn primary" data-recover>Восстановить</button><button type="button" class="btn ghost" data-discard>Удалить копию</button></div>`;
    $('#editor-form').before(banner);
    banner.querySelector('[data-recover]').onclick=()=>{
      if(id)expectedUpdatedAt=savedDraft.base||null;
      draftFields.forEach(k=>{if(savedDraft.fields?.[k]!=null)f.elements[k].value=savedDraft.fields[k];});
      texts.lecture_text=savedDraft.texts?.lecture_text||'';
      texts.full_text=savedDraft.texts?.full_text||'';
      texts.assignment_text=savedDraft.texts?.assignment_text??l.assignment_text??'';
      texts.extra_text=savedDraft.texts?.extra_text??l.extra_text??'';
      photos.set(savedDraft.extra_images??l.extra_images??[]);
      source.value=texts[textMode]||'';
      syncWeekFromDate();
      updateTabDots();
      updateFormat();
      changed();
      banner.remove();
      toast('Черновик восстановлен');
    };
    banner.querySelector('[data-discard]').onclick=async()=>{
      if(!await confirmAction('Удалить локальную копию?','Сохранённая лекция в базе останется без изменений.'))return;
      App.storage.del(draftKey);
      banner.remove();
    };
  }

  photos=Extras.editor($('#extra-editor'),l.extra_images,()=>{changed();updateTabDots();if(single()||textMode==='extra_text')preview();});
  updateFormat();
  window.addEventListener('save-draft-now',persistDraft);
  window.addEventListener('pagehide',()=>{clearTimeout(draftTimer);persistDraft();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persistDraft();});
  f.addEventListener('input',changed);
  source.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(preview,220);});
  document.querySelectorAll('[data-edit-mode]').forEach(b=>b.onclick=()=>{
    texts[textMode]=source.value;
    textMode=b.dataset.editMode;
    source.value=texts[textMode]||'';
    document.querySelectorAll('[data-edit-mode]').forEach(x=>x.classList.toggle('active',x===b));
    preview();
  });
  FormatTools.attach(source,()=>{changed();preview();});

  $('#import-text').onchange=guard(async e=>{
    const file=e.target.files[0];
    if(!file)return;
    if(file.size>2000000)throw new Error('Выберите текстовый файл до 2 МБ.');
    const text=await file.text();
    if(text.length>500000)throw new Error('Максимум 500 000 символов на одну версию.');
    if(source.value&&!await confirmAction('Заменить текст?','Текущая версия в редакторе будет заменена содержимым файла.'))return;
    source.value=text;
    updateTabDots();
    changed();
    preview();
    e.target.value='';
    toast('Файл успешно загружен в редактор');
  });

  async function saveLecture(publish){
    if(submitting)return;
    texts[textMode]=source.value;
    const titleVal=f.elements.title.value.trim();
    if(!titleVal){toast('Введите тему занятия');f.elements.title.focus();return;}
    if([item?.subject_id,f.elements.subject_id.value].some(id=>subjects.find(s=>s.id===id)?.archived_at)){
      toast('Предмет закрыт. Возобновите его в разделе «Предметы».');return;
    }
    if(publish&&!texts.lecture_text.trim()&&!(single()&&photos.get().length)){
      toast(single()?'Добавьте текст или хотя бы одну фотографию':'Для публикации нужен текст лекции');return;
    }
    if(photos.busy){toast('Дождитесь завершения загрузки фотографий');return;}

    const dateVal=f.elements.lecture_date.value;
    const subVal=f.elements.subject_id.value;
    const pairVal=f.elements.pair_number.value;
    const timeVal=f.elements.starts_at.value;

    const clashes=lectures.filter(x=>!x.deleted_at&&x.id!==id&&x.lecture_date===dateVal&&((timeVal&&x.starts_at?.slice(0,5)===timeVal)||(pairVal&&Number(x.pair_number)===Number(pairVal))));
    if(clashes.length&&!await confirmAction('В это время уже есть занятие',clashes.map(x=>x.title).join(', ')+'. Сохранить ещё один материал на эту пару?'))return;

    if(submitting)return;
    submitting=true;
    const saveVersion=editorVersion;
    const targetBtn=publish?$('#btn-publish-lecture'):$('#btn-save-draft');
    busy(targetBtn,true);
    try{
      const targetWeek=findWeekForDate(dateVal);
      const payload={
        title:titleVal,
        subject_id:subVal,
        week_id:targetWeek||null,
        lecture_date:dateVal,
        starts_at:timeVal||null,
        pair_number:pairVal?Number(pairVal):null,
        summary:f.elements.summary.value.trim(),
        presentation_mode:f.elements.presentation_mode.value,
        ...texts,
        extra_images:photos.get(),
        published:!!publish
      };

      let rows;
      if(id){
        if(!expectedUpdatedAt)throw new Error('content_conflict');
        rows=await DB.update('lectures',id,payload,expectedUpdatedAt);
        if(!rows?.[0])throw new Error('content_conflict');
      }else{
        rows=await DB.insert('lectures',payload);
      }
      if(!rows?.[0])throw new Error('Сохранение не подтверждено сервером.');

      const existingIdx = lectures.findIndex(x=>x.id===rows[0].id);
      if(existingIdx >= 0) lectures[existingIdx] = rows[0];
      else lectures.unshift(rows[0]);

      const previousDraftKey=draftKey;
      item=rows[0];
      id=item.id;
      expectedUpdatedAt=item.updated_at;
      l.published=payload.published;
      draftKey='lecture-draft:'+CONFIG.url+':'+DB.session.user.id+':'+id;
      dirty=editorVersion!==saveVersion;

      $('#editor-history').disabled=false;
      $('#status-badge').className='lecture-status-badge '+(payload.published?'published':'draft');
      $('#status-badge').textContent=payload.published?'● Опубликовано':'○ Черновик';
      $('#status-text').textContent='Сохранено · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      $('#save-status').classList.add('saved-ok');
      clearTimeout(draftTimer);
      App.storage.del(previousDraftKey);
      if(dirty)persistDraft();else App.storage.del(draftKey);
      if(!dirty)$('#draft-status').textContent='Все изменения сохранены в базе';
      toast(payload.published?'Лекция опубликована!':'Черновик сохранён!');
      if(!params.get('id')){
        params.set('id',id);
        {const route='editor.html?id='+encodeURIComponent(id);history.replaceState(null,'',window.AdminRelease?.url(route)||route);}
      }
    }catch(err){
      persistDraft();
      toast(err.message==='content_conflict'?'Лекция изменилась после открытия. Локальный черновик сохранён: откройте актуальную лекцию отдельно и перенесите нужные правки.':errorText(err));
      console.error(err);
    }finally{
      submitting=false;
      busy(targetBtn,false);
    }
  }

  $('#btn-save-draft').onclick=()=>saveLecture(false);
  $('#btn-publish-lecture').onclick=()=>saveLecture(true);
  f.onsubmit=e=>{e.preventDefault();saveLecture(l.published);};

  $('#editor-history').onclick=async()=>{
    if(dirty&&!await confirmAction('Открыть историю?','Перед восстановлением версии сохраните важные правки.'))return;
    persistDraft();
    await AdminDesk.history(id,async()=>{dirty=false;location.reload();});
  };

  $('#delete-lecture')?.addEventListener('click',guard(async()=>{
    if(!await confirmAction('Переместить в корзину?','Сохранённые тексты и история останутся в базе.'))return;
    await DB.rpc('admin_material_action',{p_items:[{id,updated_at:item.updated_at}],p_action:'trash'});
    clearTimeout(draftTimer);
    App.storage.del(draftKey);
    dirty=false;
    location.href=window.AdminRelease?.url('index.html')||'index.html';
  }));
}

 async function visitors(){await VisitorAdmin.start()}

 const formatVisitTime=value=>{const s=Math.max(0,Math.floor(Number(value)||0)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;return (h?h+' ч ':'')+(h||m?m+' мин ':'')+sec+' с'};
 async function stats(){
  $('#main').innerHTML=`<div class="page-head spread">
    <div>
      <h1>Статистика</h1>
      <p class="muted">Просмотры, активность аудитории и популярные темы</p>
    </div>
    <div class="custom-select-wrap" style="max-width:180px">
      <select id="stats-range" aria-label="Период статистики">
        <option value="7">За 7 дней</option>
        <option value="30" selected>За 30 дней</option>
        <option value="90">За 90 дней</option>
      </select>
      ${icon('chevron')}
    </div>
  </div>
  <div id="stats-content"></div>
  <div class="stats-footer-panel">
    <p class="admin-notice">Время считается, пока вкладка видна, и отображается с точностью до секунды. При потере связи или закрытии браузера часть времени может не сохраниться; одновременно открытые вкладки могут суммироваться. IP и регион могут относиться к VPN или сети провайдера.</p>
    <div class="admin-actions">
      <button class="btn ghost btn-sm" id="export-stats">Скачать JSON</button>
      <button class="btn ghost btn-sm text-danger" id="clear-stats">Очистить историю старше 90 дней</button>
    </div>
  </div>`;

  let data,requestId=0;
  const load=async()=>{
    const run=++requestId,days=Number($('#stats-range').value),[r,extra,presence]=await Promise.all([DB.rpc('admin_stats',{p_days:days}),DB.rpc('admin_analytics_v2',{p_days:days}),DB.rpc('admin_presence_overview',{p_days:days})]);
    if(run!==requestId)return;
    data=r;
    const max=Math.max(1,...(data.popular||[]).map(p=>Number(p.views)));
    $('#stats-content').innerHTML=`
      <div class="stats-summary-grid">
        <div class="stats-metric-card">
          <span class="stats-metric-label">Посетители</span>
          <strong class="stats-metric-val">${Number(data.visitors||0).toLocaleString('ru-RU')}</strong>
        </div>
        <div class="stats-metric-card">
          <span class="stats-metric-label">Посещения</span>
          <strong class="stats-metric-val">${Number(data.visits||0).toLocaleString('ru-RU')}</strong>
        </div>
        <div class="stats-metric-card">
          <span class="stats-metric-label">Открытий лекций</span>
          <strong class="stats-metric-val">${Number(data.views||0).toLocaleString('ru-RU')}</strong>
        </div>
        <div class="stats-metric-card">
          <span class="stats-metric-label">Активное время</span>
          <strong class="stats-metric-val stats-duration">${formatVisitTime(data.seconds).replace(/(\d) /g,'$1 ')}</strong>
        </div>
      </div>

      <div class="stats-grid">
        <section class="panel stats-section"><header><h2>Сейчас на сайте</h2></header><p><strong>${Number(presence.online||0)}</strong> видимых сессий за последние 35 секунд</p><p class="muted small">Количество приблизительное: вкладка может закрыться без последнего сигнала.</p></section>
        <section class="panel stats-section"><header><h2>Время по дням</h2></header><div class="timeline-list">${(presence.daily_seconds||[]).map(d=>`<div class="timeline-row"><span>${esc(d.date_key)}</span><strong>${formatVisitTime(d.seconds)}</strong></div>`).join('')||'<p class="muted">Нет данных.</p>'}</div></section>
        <section class="panel stats-section"><header><h2>Браузеры</h2></header><p class="muted small">По сохранённым техническим снимкам</p><div class="timeline-list">${(presence.browsers||[]).map(x=>`<div class="timeline-row"><span>${esc(x.name)}</span><strong>${Number(x.qty)}</strong></div>`).join('')||'<p class="muted">Нет данных.</p>'}</div></section>
        <section class="panel stats-section"><header><h2>Операционные системы</h2></header><p class="muted small">По сохранённым техническим снимкам</p><div class="timeline-list">${(presence.systems||[]).map(x=>`<div class="timeline-row"><span>${esc(x.name)}</span><strong>${Number(x.qty)}</strong></div>`).join('')||'<p class="muted">Нет данных.</p>'}</div></section>
      </div>
      <section class="panel stats-timeline"><h2>Активность по дням</h2><p class="muted small">Посетители и открытия лекций по московскому времени</p><div class="timeline-list">${(extra.daily||[]).slice(-14).reverse().map(d=>`<div class="timeline-row"><strong>${esc(d.date_key)}</strong><span>${Number(d.visitors)} посет.</span><span>${Number(d.views)} открытий</span></div>`).join('')||'<p class="muted">За этот период данных пока нет.</p>'}</div></section><section class="panel stats-modes"><h2>Что открывают</h2><div class="mode-list">${(extra.modes||[]).map(m=>`<div class="timeline-row"><span>${esc(({lecture:'Лекции',full:'Транскрипции',assignment:'Задания',extra:'Доп. материалы'})[m.mode]||m.mode)}</span><strong>${Number(m.views)}</strong></div>`).join('')||'<p class="muted">Нет данных.</p>'}</div></section>
      <div class="stats-grid">
        <section class="panel stats-section">
          <header><h2>Чаще открывают</h2></header>
          <div class="stats-bars-list">
            ${(data.popular||[]).length ? (data.popular||[]).map((p,idx)=>`
              <div class="bar-row">
                <div class="spread align-center bar-row-head">
                  <div class="row align-center gap-8">
                    <span class="bar-rank">#${idx+1}</span>
                    <span class="bar-title">${esc(p.lecture_title)}</span>
                  </div>
                  <b class="bar-count">${p.views}</b>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${Number(p.views)/max*100}%"></div></div>
              </div>
            `).join('') : '<p class="muted small">Пока нет открытий за выбранный период.</p>'}
          </div>

          <div class="stats-devices-block">
            <h3>Устройства</h3>
            <div class="stats-device-grid">
              <div class="stats-device-item">
                <span class="device-name">Телефон</span>
                <strong>${data.mobile||0}</strong>
              </div>
              <div class="stats-device-item">
                <span class="device-name">Планшет</span>
                <strong>${data.tablet||0}</strong>
              </div>
              <div class="stats-device-item">
                <span class="device-name">Компьютер</span>
                <strong>${data.desktop||0}</strong>
              </div>
            </div>
          </div>

          ${(data.top_countries||[]).length ? `
            <div class="stats-countries-block">
              <h3>Страны</h3>
              <div class="stats-countries-list">
                ${(data.top_countries||[]).map(c=>`
                  <div class="spread align-center small stats-country-row">
                    <span class="muted">${esc(c.country_code||'')} ${esc(c.country)}</span>
                    <strong>${c.devices}</strong>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </section>

        <section class="panel stats-section">
          <header><h2>Последняя активность</h2></header>
          <div class="stats-activity-list">
            ${(data.recent||[]).length ? (data.recent||[]).map(v=>`
              <div class="activity-item">
                <div class="activity-main">
                  <p class="activity-title">${esc(v.lecture_title)}</p>
                  <div class="activity-meta">
                    <span class="activity-mode ${v.mode}">${v.mode==='extra'?'Доп. материал':v.mode==='assignment'?'Задание':v.mode==='lecture'?'Лекция':'Полный текст'}</span>
                    <span class="dot-sep">·</span>
                    <span class="activity-device">${esc(v.device_name)}</span>
                  </div>
                </div>
                <time class="activity-time">${time(v.created_at)}</time>
              </div>
            `).join('') : '<p class="muted small">Здесь появится история чтения лекций.</p>'}
          </div>
        </section>
      </div>`;
  };

  $('#stats-range').onchange=guard(load);
  $('#export-stats').onclick=()=>{
    if(data)download('statistics.json',JSON.stringify({exported_at:new Date().toISOString(),days:Number($('#stats-range').value),...data},null,2),'application/json');
  };
  $('#clear-stats').onclick=guard(async()=>{
    if(!await confirmAction('Удалить старую историю?','События и снимки старше 90 дней будут удалены. Материалы и имена посетителей сохранятся.'))return;
    const before=new Date(Date.now()-90*86400000).toISOString(),count=await DB.rpc('clear_old_events',{p_before:before});
    toast('Удалено событий: '+count);
    await load();
  });
  await load();
 }
 
function help(){FormatTools.help($('#main'))}

 async function about(){
  const rows=await DB.select('site_about','select=*&id=eq.1');if(!rows?.[0])throw new Error('Сначала выполните admin/setup/04_update.sql в Supabase.');let record=rows[0],editVersion=0;
  $('#main').innerHTML=`<div class="page-head spread"><div><div class="eyebrow">Настройки публикации</div><h1>О сайте</h1><p>Изменения появятся на сайте после сохранения.</p></div><a class="btn ghost" href="../privacy.html" target="_blank" rel="noopener">Открыть страницу ${icon('arrow')}</a></div><form id="about-form"><div class="about-editor-grid"><section class="panel"><label class="form-field"><span>Заголовок</span><input id="about-title" maxlength="120" required></label><label class="form-field about-field"><span>Описание</span><textarea id="about-body" rows="12" maxlength="20000" aria-describedby="about-hint"></textarea></label><p id="about-hint" class="small muted">Абзацы разделяйте пустой строкой. **Жирный**, *курсив*, ## заголовок, списки и цитаты поддерживаются.</p><span id="about-count" class="small muted"></span></section><section class="panel about-preview"><div class="eyebrow">Предпросмотр</div><h2 id="about-preview-title"></h2><article id="about-preview-body" class="prose"></article></section></div><div class="about-savebar"><span id="about-state" role="status">Сохранено</span><button class="btn primary" id="about-save" type="submit">${icon('check')} Сохранить изменения</button></div></form>`;
  await SiteControl.mount();
  const title=$('#about-title'),body=$('#about-body'),state=$('#about-state');title.value=record.title;body.value=record.body;
  const preview=()=>{$('#about-preview-title').textContent=title.value;$('#about-preview-body').innerHTML=Markdown.render(body.value);$('#about-count').textContent=body.value.length.toLocaleString('ru-RU')+' / 20 000';};preview();let timer;
  $('#about-form').oninput=()=>{dirty=true;editVersion++;state.textContent='Есть несохранённые изменения';clearTimeout(timer);timer=setTimeout(preview,100)};
  $('#about-form').onsubmit=guard(async e=>{e.preventDefault();const version=editVersion,b=$('#about-save'),payload={p_title:title.value.trim(),p_body:body.value,p_revision:record.revision};if(!payload.p_title)throw new Error('Введите заголовок');busy(b,true);state.textContent='Сохраняем…';try{record=await DB.rpc('save_site_about',payload);if(!record?.revision)throw new Error('Сервер не подтвердил сохранение');dirty=editVersion!==version;state.textContent=dirty?'Есть новые несохранённые изменения':'Сохранено · '+time(record.updated_at);toast('Описание обновлено')}catch(err){state.textContent=err.message==='content_conflict'?'Описание изменено в другой вкладке. Скопируйте свой текст и обновите страницу.':'Не удалось сохранить. Ваш текст остался в редакторе.';if(err.message!=='content_conflict')toast(errorText(err))}finally{busy(b,false)}});
 }
 function loginScreen(message=''){
  document.body.classList.add('admin-logged-out');
  $('#main').innerHTML=`
    <div class="login-container">
      <section class="login-card panel">
        <div class="login-brand">
          <div class="login-logo-spark">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
            </svg>
          </div>
          <h1>Панель управления</h1>
          <p class="login-subtitle">Авторизация владельца и редакторов</p>
        </div>
        <form id="admin-login" class="login-form stack">
          <label class="form-field">
            <span>Электронная почта</span>
            <input name="email" type="email" autocomplete="username" required placeholder="admin@example.com" autofocus>
          </label>
          <label class="form-field">
            <span>Пароль</span>
            <input name="password" type="password" autocomplete="current-password" required placeholder="••••••••">
          </label>
          <p id="login-message" class="login-alert" role="status" ${message?'':'hidden'}>${esc(message)}</p>
          <button class="btn primary btn-full-width" type="submit">Войти в панель</button>
        </form>
        <div class="login-footer">
          <a href="../index.html" class="back-to-site">← На сайт</a>
        </div>
      </section>
    </div>`;

  $('#admin-login').onsubmit=async e=>{
    e.preventDefault();
    const f=e.target,b=f.querySelector('button'),msgEl=$('#login-message');
    if(msgEl){msgEl.hidden=true;msgEl.textContent='';}
    busy(b,true,'Входим…');
    try{
      await DB.login(f.elements.email.value.trim(),f.elements.password.value);
      await start();
    }catch(err){
      if(msgEl){
        msgEl.textContent=errorText(err);
        msgEl.hidden=false;
      }
    }finally{
      busy(b,false);
    }
  };
 }
 
function quickJump(){
  const bar=$('.top-right');
  if(!bar||$('#jump-open'))return;
  const button=document.createElement('button');
  button.className='btn ghost';button.id='jump-open';button.type='button';
  button.title='Поиск по разделам (Ctrl + K)';button.setAttribute('aria-label','Разделы');
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','admin-jump');
  button.setAttribute('aria-expanded','false');
  button.innerHTML=icon('search')+'<span>Разделы</span>';
  bar.prepend(button);

  const dialog=document.createElement('dialog');
  dialog.id='admin-jump';dialog.setAttribute('aria-labelledby','admin-jump-title');
  dialog.innerHTML=`
    <header class="jump-header">
      <div class="jump-heading"><span>AGU Notes · Управление</span><h2 id="admin-jump-title">Разделы</h2></div>
      <button class="jump-close" aria-label="Закрыть" type="button" autofocus><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      <form class="jump-search" method="dialog">${icon('search')}<input type="search" autocomplete="off" placeholder="Найти раздел…" aria-label="Найти раздел"></form>
    </header>
    <div class="jump-scroll"><nav aria-label="Разделы панели управления"></nav>
      <div class="jump-empty" hidden role="status"><strong>Раздел не найден</strong><span>Попробуй другое название.</span></div>
    </div>
    <footer class="jump-footer" aria-hidden="true"><span><kbd>↑</kbd> <kbd>↓</kbd> выбор</span><span><kbd>Enter</kbd> открыть</span><span><kbd>Esc</kbd> закрыть</span></footer>`;
  const input=dialog.querySelector('input'),nav=dialog.querySelector('nav');
  const scroller=dialog.querySelector('.jump-scroll'),close=dialog.querySelector('.jump-close'),empty=dialog.querySelector('.jump-empty');
  const links=[],groups=[];
  const normalize=text=>text.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
  function add(source,target,featured=false){
    const link=document.createElement('a');
    link.className=featured?'jump-link jump-featured':'jump-link';
    link.href=source.href;
    const glyph=source.querySelector('svg')?.cloneNode(true);
    if(glyph){glyph.setAttribute('aria-hidden','true');link.append(glyph);}
    const label=document.createElement('span');label.className='jump-label';label.textContent=source.textContent.trim();
    link.append(label);
    if(source.getAttribute('aria-current')==='page'){
      link.setAttribute('aria-current','page');
      const status=document.createElement('span');status.className='jump-current';status.textContent='Сейчас';link.append(status);
    }else if(featured){
      const arrow=document.createElement('span');arrow.className='jump-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='→';link.append(arrow);
    }
    target.append(link);links.push({link,label:normalize(label.textContent)});
    return link;
  }
  const create=$('.sidebar .admin-create-shortcut');
  if(create)add(create,nav,true);
  const sections=[...document.querySelectorAll('.side-nav .admin-nav-section')];
  if(sections.length){
    sections.forEach((source,i)=>{
      const group=document.createElement('section');group.className='jump-group';
      const title=document.createElement('h3');title.id='admin-jump-group-'+i;
      title.textContent=source.querySelector('.admin-nav-heading')?.textContent.trim()||'Разделы';
      group.setAttribute('aria-labelledby',title.id);
      const list=document.createElement('div');list.className='jump-links';
      group.append(title,list);nav.append(group);
      groups.push({group,items:[...source.querySelectorAll('a[href]')].map(a=>add(a,list))});
    });
  }else{
    document.querySelectorAll('.side-nav a[href]').forEach(a=>add(a,nav));
  }
  document.body.append(dialog);
  function filter(){
    const term=normalize(input.value);
    links.forEach(({link,label})=>link.hidden=!SiteSearch.compile(term)(label));
    groups.forEach(({group,items})=>group.hidden=items.every(link=>link.hidden));
    empty.hidden=links.some(({link})=>!link.hidden);
    scroller.scrollTop=0;
  }
  input.addEventListener('input',filter);
  close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    button.setAttribute('aria-expanded','false');
    if(button.isConnected)button.focus({preventScroll:true});
  });
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();
  });
  dialog.addEventListener('keydown',event=>{
    if(!['ArrowUp','ArrowDown'].includes(event.key)||event.altKey||event.ctrlKey||event.metaKey)return;
    const shown=links.filter(({link})=>!link.hidden).map(({link})=>link);
    if(!shown.length)return;
    event.preventDefault();
    const index=shown.indexOf(document.activeElement);
    const next=index<0?(event.key==='ArrowDown'?0:shown.length-1):(index+(event.key==='ArrowDown'?1:-1)+shown.length)%shown.length;
    shown[next].focus();
  });
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();links.find(({link})=>!link.hidden)?.link.click();};
  function open(focusSearch){
    if(dialog.open)return;
    input.value='';filter();dialog.showModal();
    button.setAttribute('aria-expanded','true');
    if(focusSearch)input.focus({preventScroll:true});
  }
  button.onclick=()=>open(!matchMedia('(pointer: coarse)').matches);
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'&&button.isConnected&&!document.querySelector('dialog[open]')){
      e.preventDefault();open(true);
    }
  });
 }
function mountSections(){
 const names={"library":"Все лекции","subjects":"Предметы","archive":"Архив","chats":"Чаты","saved":"Избранное","vault":"Пароли и ключи","docs":"Документы","transfer":"Передача","together":"Вместе","privacy":"О сайте"};
 const panel=document.createElement('details');panel.id='section-controls';
 panel.innerHTML=`<summary>${icon('settings')} Доступ к разделам <small>Проверяем…</small></summary><div class="sc-body"><p>Закрытый раздел останется в меню. Причину увидят при наведении или касании. Закрытие лекций или архива отключит и прямые ссылки на соответствующие материалы.</p><div class="sc-list"></div><p role="status" class="sc-msg"></p></div>`;
 const css=document.createElement('style');
 css.textContent=`
 #section-controls{background:#222120;border:1px solid #3a3836;border-radius:16px;margin:0 0 22px;color:#f6f3ef;min-width:0}
 #section-controls summary{cursor:pointer;font-size:16px;font-weight:650;padding:18px 20px}
 #section-controls small{color:#e6a184;float:right;font-size:12px;font-weight:550;line-height:22px}
 #section-controls .sc-body{padding:0 20px 12px}
 #section-controls p{font-size:13px;color:#bab5b1;line-height:1.55;margin:0 0 14px}
 #section-controls .sc-row{display:flex;align-items:center;gap:12px;border-top:1px solid #393634;min-height:62px;flex-wrap:wrap;padding:10px 0}
 #section-controls .sc-label{flex:1;min-width:100px;font-size:14px;font-weight:600;overflow-wrap:anywhere}
 #section-controls .sc-label span{display:block;color:#c1b8b2;font-size:12px;margin-top:4px;font-weight:400}
 #section-controls button{cursor:pointer;font:inherit;font-size:13px;border:1px solid #49433f;padding:9px 12px;border-radius:10px;color:#ede5df;background:#2d2927}
 #section-controls button:hover{border-color:#d88b68}
 #section-controls button:disabled{opacity:.6;cursor:wait}
 #section-controls .sc-toggle{display:flex;align-items:center;gap:9px;background:transparent;border:none;padding:10px 0}
 #section-controls .sc-toggle i{width:38px;height:22px;background:#565350;border-radius:18px;padding:3px;box-sizing:border-box}
 #section-controls .sc-toggle i:before{content:'';display:block;width:16px;height:16px;border-radius:50%;background:white}
 #section-controls [aria-checked=true] i{background:#cf7956}
 #section-controls [aria-checked=true] i:before{transform:translateX(16px)}
 #section-controls form{flex:1 0 100%;display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 6px}
 #section-controls form label{width:100%;font-size:12px;color:#cec4be}
 #section-controls form input{flex:1 1 260px;min-width:0;border:1px solid #514943;background:#191919;color:white;padding:12px;border-radius:9px;font-size:16px}
 #section-controls button.sc-submit{background:#e39570;color:#211915;font-weight:600}
 #section-controls .sc-msg{color:#edaa8a;margin:8px 0}
 `;document.head.append(css);
 const main=document.getElementById('main');main.querySelector('.kit-overview-metrics').after(panel);
 const list=panel.querySelector('.sc-list'),msg=panel.querySelector('.sc-msg');
 let data,busy=false;
 function render(){
  const count=Object.values(data).filter(v=>v.reason).length;
  panel.querySelector('small').classList.toggle('limited',count>0);
  panel.querySelector('small').textContent=count?'Закрыто · '+count:'Все открыты';
  list.replaceChildren();
  for(const [k,name] of Object.entries(names)){
   const {reason,rev}=data[k],row=document.createElement('div');row.className='sc-row';
   row.innerHTML='<div class="sc-label">'+name+'<span></span></div>'+(reason?'<button type="button" class="sc-edit">Причина</button>':'')+'<button type="button" role="switch" aria-label="'+name+'" aria-checked="'+!reason+'" class="sc-toggle">'+(reason?'Закрыт':'Открыт')+'<i></i></button>';
   row.querySelector('span').textContent=reason;
   list.append(row);
   async function save(value){
    if(busy)return;busy=true;
    row.querySelectorAll('button,input').forEach(b=>b.disabled=true);msg.textContent='';
    try{
     data=await DB.rpc('admin_section_set',{p_key:k,p_reason:value,p_rev:rev});
     render();msg.textContent=name+' — '+(value?'доступ закрыт':'доступ открыт');
     list.children[Object.keys(names).indexOf(k)].querySelector('.sc-toggle').focus({preventScroll:true})
    }catch(e){
     row.querySelectorAll('button,input').forEach(b=>b.disabled=false);
     msg.textContent=/section_conflict/.test(e.message)?'Настройки изменены. Обновите страницу.':'Не удалось сохранить. Проверьте соединение и повторите.';
     row.append(msg)
    }finally{busy=false}
   }
   function edit(){
    if(busy)return;
    panel.querySelector('.sc-body').append(msg);msg.textContent='';
    list.querySelector('form')?.remove();
    const form=document.createElement('form');
    form.innerHTML='<label for="sc-reason">Причина закрытия · до 10 слов и 100 символов</label><input id="sc-reason" required maxlength="100" autocomplete="off" placeholder="Например, обновляем раздел до вечера"><button type="submit" class="sc-submit">'+(reason?'Сохранить':'Закрыть раздел')+'</button><button type="button">Отмена</button>';
    row.append(form);
    const input=form.querySelector('input');input.value=reason;input.focus();
    const clean=()=>input.value.trim().replace(/\s+/g,' ');
    input.oninput=()=>input.setCustomValidity(!clean()?'Укажите причину':clean().split(' ').length>10?'Сократите причину до 10 слов':'');
    form.onsubmit=e=>{e.preventDefault();input.oninput();if(input.reportValidity())save(clean())};
    form.querySelector('[type=button]').onclick=()=>{form.remove();row.querySelector('.sc-toggle').focus()}
   }
   row.querySelector('.sc-toggle').onclick=()=>reason?save(''):edit();
   if(reason)row.querySelector('.sc-edit').onclick=edit
  }
  panel.querySelector('.sc-body').append(msg)
 }
 async function refresh(){
  if(busy)return;busy=true;
  try{data=await DB.rpc('section_status');render();msg.textContent=''}
  catch{msg.textContent='Не удалось загрузить настройки. Откройте панель ещё раз.'}
  finally{busy=false}
 }
 panel.ontoggle=()=>{if(panel.open)refresh()};
 refresh()
}
async function start(){shell();if(!DB.session){if(page==='help'){help();AdminStudio.enhance();return}loginScreen();return}try{profile=await DB.profile();if(profile.is_admin!==true||profile.blocked!==false){await DB.logout();loginScreen('У этого аккаунта нет прав администратора.');return}document.body.classList.remove('admin-logged-out');quickJump();document.querySelectorAll('.account-chip').forEach(x=>x.textContent=profile.display_name||'Администратор');if(['schedule','overview','lectures','trash','structure','editor'].includes(page))await base();const initial=await ({schedule:()=>AdminSchedule.planner({lectures,subjects,weeks}),overview:()=>AdminKit.overview({lectures,subjects,weeks}),lectures:materials,trash:materials,structure,editor,visitors,stats,help,about,'chat-moderation':()=>AdminModeration.open()}[page]||materials)();AdminStudio.enhance();if(page==='overview')mountSections();SiteControl.summary(page==='overview'?initial:null)}catch(e){$('#main').innerHTML=empty('Не удалось загрузить',(/extra_text|extra_images|lecture-extras/.test(e.message)?'Выполните SQL 07 из EXTRAS_UPDATE.html. Старые данные сохранятся.':/assignment_text/.test(e.message)?'Выполните SQL 06 из TASKS_UPDATE.html. Старые данные сохранятся.':/deleted_at|lecture_revisions|admin_material|schema cache/.test(e.message)?'Примените 05_admin_workspace.sql из ADMIN_UPDATE.html. Не запускайте заново 01_setup.sql.':errorText(e)),' <button class="btn" id="reload">Повторить</button>');$('#reload').onclick=()=>location.reload()}}

 document.querySelectorAll('[data-admin-logout]').forEach(b=>b.onclick=guard(async()=>{if(dirty&&!await confirmAction('Выйти без сохранения?','Несохранённые изменения будут потеряны.'))return;dirty=false;await DB.logout();loginScreen()}));
 window.addEventListener('session-lost',()=>{window.dispatchEvent(new Event('save-draft-now'));dirty=false;loginScreen('Сессия завершена. Войдите снова.')});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 try{await start()}catch(e){$('#app').innerHTML=`<main class="login-wrap"><p style="color:#ffb3b3">${esc(errorText(e))}</p><button class="btn" onclick="location.reload()">Повторить</button></main>`}
})();

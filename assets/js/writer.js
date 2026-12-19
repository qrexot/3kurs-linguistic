'use strict';
const $=s=>document.querySelector(s), root=$('main'), dlg=$('dialog');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let opening=false;
async function openDocument(fn){
 if(opening)return;
 opening=true;
 const wait=document.createElement('div');wait.className='opening';wait.setAttribute('role','status');wait.innerHTML=ico('file')+'Открываем документ…';
 const delay=setTimeout(()=>{document.body.append(wait);root.inert=true},150);
 try{await fn()}finally{clearTimeout(delay);wait.remove();root.inert=false;opening=false}
}
const rpc=(op,args={})=>parent.DB.rpc('writer_v1',{op,args});
let doc,filter='Все',folder='',query='',order='По дате',timer,banner,range,writing;
function note(msg){clearTimeout(banner);$('#notice').textContent=msg;banner=setTimeout(()=>$('#notice').textContent='',4500)}
function error(e){return /quota/.test(e.message)?'Хранилище заполнено':/conflict/.test(e.message)?'Есть другая версия. Сохраните копию через «Файл».':'Ошибка сохранения или доступа. Проверьте соединение и вход.'}
function run(fn){return async e=>{try{await fn(e)}catch(ex){note(error(ex))}}}
const paths={
 close:'M6 6l12 12M18 6L6 18',back:'M20 12H4m7-7-7 7 7 7',
 file:'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
 folder:'M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z',
 up:'M12 16V3m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
 down:'M12 3v13m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6m4-6v6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 pen:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4M12 21h9',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',
 link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 star:'M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z',
 plus:'M12 4v16M4 12h16',chevron:'M7 10l5 5 5-5',undo:'M4 11h10a6 6 0 0 1 6 6v1M9 6l-5 5 5 5',
 redo:'M20 11H10a6 6 0 0 0-6 6v1m11-12 5 5-5 5',
 grid:'M3 4h18v16H3zM3 10h18M3 15h18M10 4v16',
 photo:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',
 check:'M4 12l5 5L20 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
 print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6z',
 more:'M5 12h.1m6.9 0h.1m6.9 0h.1'
};
const ico=k=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?3.7:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
function modal(title,html){
 dlg.className='';dlg.setAttribute('aria-labelledby','dialog-title');
 dlg.innerHTML='<header><h2 id="dialog-title" class="grow">'+esc(title)+'</h2><button type="button" class="flat" aria-label="Закрыть">'+ico('close')+'</button></header>'+html;
 dlg.oncancel=null;dlg.querySelector('button').onclick=()=>dlg.close();
 if(!dlg.open)dlg.showModal()
}
dlg.onclick=e=>{if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.querySelector('header button').click()}};
function ask(title,detail,yes,fields=[],danger=false){
 return new Promise(resolve=>{
 modal(title,'<form>'+(detail?'<p>'+esc(detail)+'</p>':'')+fields.map(([label,val,type,max])=>'<label>'+esc(label)+'<input value="'+esc(val)+'" type="'+(type||'text')+'" '+(type==='number'?'required min="1" max="'+max+'"':type==='url'?'required pattern="https?://.+" placeholder="https://"':'maxlength="64"')+'></label>').join('')+'<div class="actions"><button type="button">Отмена</button><button class="'+(danger?'danger':'primary')+'">'+esc(yes)+'</button></div></form>');
 const finish=result=>{dlg.close();resolve(result)};
 dlg.oncancel=e=>{e.preventDefault();finish(null)};
 dlg.querySelector('header button').onclick=dlg.querySelector('form button').onclick=()=>finish(null);
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();finish([...dlg.querySelectorAll('input')].map(f=>f.value.trim()))};
 const first=dlg.querySelector('input')||dlg.querySelector('form button');first.focus();if(first.type==='text')first.select()
 })
}
function choices(title,items){
 modal(title,'<div class="menu"></div>');
 const icons={'Восстановить':'undo','Удалить навсегда':'trash','Переместить':'folder','Создать копию':'copy','В корзину':'trash','Закрыть доступ':'lock','Сохранить':'check','Сохранить копию':'copy','Скачать DOCX':'down','Текст TXT':'file','Печать / PDF':'print','Найти и заменить':'search','Подпись':'pen','Картинка':'photo','Таблица':'grid','Ссылка':'link','Дата':'file','Линия':'plus'};
 for(const [name,fn] of Object.entries(items)){
 const b=document.createElement('button'),k=icons[name]||'photo';b.innerHTML=ico(k)+esc(name);if(k==='trash')b.className='warn';b.onclick=run(()=>{dlg.close();return fn()});dlg.querySelector('.menu').append(b)}
}
function enhance(scope){
 scope.querySelectorAll('select:not([hidden])').forEach(select=>{
 const trigger=document.createElement('button');
 trigger.className='picker';trigger.title=select.title||select.getAttribute('aria-label');
 trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
 const sync=()=>{trigger.innerHTML=(select.id==='dir'?ico('folder'):'')+'<span>'+esc(select.selectedOptions[0]?.textContent||trigger.title)+'</span>'+ico('chevron');trigger.setAttribute('aria-label',trigger.title+' — '+trigger.textContent)};
 select.after(trigger);select.hidden=true;sync();
 trigger.onmousedown=e=>e.preventDefault();
 trigger.onclick=()=>{
 const panel=document.createElement('div');panel.className='popup';panel.popover='auto';panel.setAttribute('role','listbox');panel.setAttribute('aria-label',trigger.title);
 if(!panel.showPopover){trigger.remove();select.hidden=false;select.focus();return}
 const rect=trigger.getBoundingClientRect();
 for(const opt of select.options){
 if(!select.id&&opt.index===0)continue;
 const btn=document.createElement('button');btn.setAttribute('role','option');btn.setAttribute('aria-selected',opt.selected);btn.innerHTML='<span>'+esc(opt.text)+'</span>'+(opt.selected?ico('check'):'');
 if(trigger.title==='Шрифт')btn.style.fontFamily=opt.text;
 btn.onclick=()=>{panel.hidePopover();select.selectedIndex=opt.index;select.dispatchEvent(new Event('change'));sync()};
 panel.append(btn)
 }
 document.body.append(panel);panel.ontoggle=()=>{if(!panel.matches(':popover-open')){trigger.setAttribute('aria-expanded','false');panel.remove()}};
 panel.onkeydown=e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();let i=[...panel.children].indexOf(document.activeElement),len=panel.children.length;panel.children[e.key==='Home'?0:e.key==='End'?len-1:(i+len+(e.key==='ArrowUp'?-1:1))%len].focus()}};
 trigger.setAttribute('aria-expanded','true');panel.showPopover();
 const above=innerHeight-rect.bottom<210&&rect.top>innerHeight-rect.bottom;
 panel.style.maxHeight=Math.max(98,Math.min(330,(above?rect.top:innerHeight-rect.bottom)-15))+'px';
 panel.style.left=Math.max(6,Math.min(rect.left,innerWidth-panel.offsetWidth-6))+'px';
 panel.style.top=Math.max(4,Math.min(innerHeight-panel.offsetHeight-5,above?rect.top-panel.offsetHeight-5:rect.bottom+5))+'px';
 (panel.querySelector('[aria-selected=true]')||panel.firstChild).focus({preventScroll:true})
 }
 })
}
function options(list,current){return list.map(t=>'<option '+(t===current?'selected':'')+'>'+esc(t)+'</option>').join('')}
const templates={
 'Новый файл':'<p><br></p>',
 'Конспект':'<h1>Тема лекции</h1><p>'+new Date().toLocaleDateString('ru')+'</p><h2>Основные понятия</h2><ul><li>Термин — определение</li></ul><h2>Примеры</h2><p><br></p><h2>Выводы</h2><p><br></p>',
 'Заявление':'<p style="text-align:right">Декану факультета<br>от студента группы</p><h2 style="text-align:center">Заявление</h2><p>Прошу </p><p><br></p><p>Дата __________________</p><p>Подпись </p>',
 'Реферат':'<p style="text-align:center">Абхазский государственный университет</p><br><br><h1 style="text-align:center">Реферат</h1><p style="text-align:center">Тема работы</p><p style="text-align:right">Выполнил(а) </p><h2>Введение</h2><p><br></p><h2>Основная часть</h2><p><br></p><h2>Заключение</h2><p><br></p><h2>Список литературы</h2>'
};
const size=n=>n<1024? n+' Б':n<1048576?Math.ceil(n/1024)+' КБ':(n/1048576).toFixed(2)+' МБ';
async function create(title,body,dir=folder){
 if(new Blob([body]).size>4194304)return note('Документ превышает 4 МБ');
 const initial=version;const next=await rpc('new',{title:title.slice(0,160),body,folder:dir});
 if(initial!==version)return note('Копия сохранена в хранилище');clearTimeout(timer);version++;window.writerDirty=false;edit(next)
}
async function home(){
 const files=await rpc('list');if(window.writerDirty)return;const used=files.reduce((s,d)=>s+d.bytes,0);
 doc=null;root.className='library';
 const dirs=[...new Set(files.filter(d=>!d.trashed).map(d=>d.folder).filter(Boolean))].sort();
 if(!dirs.includes(folder))folder='';
 root.innerHTML=`<header><div class="grow"><h1>Документы</h1><small>Личное хранилище</small></div><div class="muted">‎${size(used)} из 50 МБ<div class="meter"><div style="width:${used/524288.0}%"></div></div>${files.length} из 500 файлов</div></header>
 <div class="templates">${Object.keys(templates).map((t,i)=>'<button><span class="mini">'+(i?'<i></i><i></i><i></i><i></i>':'+')+'</span>'+t+'</button>').join('')}</div>
 <div class="row filters"><label class="search grow">${ico("search")}<input class="grow" type="search" placeholder="Поиск по названию" value="${esc(query)}"></label><button id="import">${ico("up")}Импорт</button><select id="order" aria-label="Сортировка">${options(['По дате','По имени','По размеру'],order)}</select></div>
 <div class="strip"><select aria-label="Папка" id="dir"><option value="">Все папки</option>${options(dirs,folder)}</select>${['Все','Избранное','По ссылке','Корзина'].map(t=>'<button class="'+(t===filter?'on':'')+'">'+t+'</button>').join('')}</div><div id="files"></div>`;
 root.querySelectorAll('.templates button').forEach((b,i)=>b.onclick=run(()=>{let t=b.textContent.replace('+','');return openDocument(()=>create(i?t:'Без названия',templates[t]))}));
 $('#import').onclick=()=>pick('.txt,.docx',async f=>{
 if(f.size>8388608)return note('Файл больше 8 МБ');
 const word=/\.docx$/i.test(f.name);
 if(word&&!await ask('Импортировать DOCX?','Перенесём текст без рисунков и сложного оформления. Исходный файл останется без изменений.','Импортировать'))return;
 const body=word?await readWord(await f.arrayBuffer()):'<p>'+esc(await f.text()).replace(/\r?\n/g,'<br>')+'</p>';
 await create(f.name.replace(/\.[^.]+$/,''),body)
 });
 $('.grow[type=search]').oninput=e=>{query=e.target.value;draw()};
 $('#order').onchange=e=>{order=e.target.value;draw()};
 $('#dir').onchange=e=>{folder=e.target.value;draw()};
 root.querySelectorAll('.strip button').forEach(b=>b.onclick=()=>{filter=b.textContent;root.querySelectorAll('.strip button').forEach(x=>x.classList.toggle('on',x===b));draw()});
 function draw(){
 const list=files.filter(d=>d.trashed===(filter==='Корзина')&&(filter!=='Избранное'||d.starred)&&(filter!=='По ссылке'||d.shared)&&(!folder||folder===d.folder)&&d.title.toLowerCase().includes(query.toLowerCase()));
 if(order==='По имени')list.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
 if(order==='По размеру')list.sort((a,b)=>b.bytes-a.bytes);
 $('#files').innerHTML=list.length?'':'<div class="empty">'+ico(files.length?'search':'file')+(files.length?'Здесь пока нет документов':'Выберите шаблон или импортируйте DOCX или TXT')+'</div>';
 for(const d of list){
 const row=document.createElement('div');row.className='file';
 row.innerHTML=`<button title="${d.trashed?'Восстановить':'Избранное'}" class="accent">${d.trashed?'↶':d.starred?'★':'☆'}</button><button class="grow">${esc(d.title)}<small>${d.shared?'По ссылке · ':''}${d.folder?esc(d.folder)+' · ':''}${new Date(d.modified).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · ${size(d.bytes)}</small></button><button title="Действия">•••</button>`;
 const act=async(op,extra={})=>{await rpc(op,{id:d.id,rev:d.rev,...extra});await home()};
 const restore=()=>act('trash');
 row.children[0].innerHTML=ico(d.trashed?'undo':'star');row.children[0].classList.toggle('favorite',d.starred&&!d.trashed);
 row.children[1].innerHTML='<span class="file-icon">'+ico('file')+'</span><span class="file-text">'+row.children[1].innerHTML+'</span>';
 row.lastChild.innerHTML=ico('more');
 row.children[0].onclick=run(d.trashed?restore:()=>act('star'));
 row.children[1].onclick=run(d.trashed?()=>row.lastChild.click():()=>openDocument(async()=>edit(await rpc('get',{id:d.id}))));
 row.lastChild.onclick=()=>choices(d.title,d.trashed?{'Восстановить':restore,'Удалить навсегда':async()=>await ask('Удалить навсегда?', 'Документ «'+d.title+'» нельзя будет восстановить.', 'Удалить навсегда',[],true)&&act('delete')}:{
 'Переместить':async()=>{const [name]=await ask('Переместить документ','Введите название существующей или новой папки. Оставьте поле пустым, чтобы убрать документ из папки.','Переместить',[['Папка',d.folder]])||[];if(name!==undefined)return act('folder',{folder:name.trim().slice(0,64)})},
 'Создать копию':async()=>create(d.title+' — копия',(await rpc('get',{id:d.id})).body,d.folder),
 ...(d.shared?{'Закрыть доступ':()=>act('private')}:{}),
 'В корзину':async()=>await ask('В корзину?', '«'+d.title+'» можно будет восстановить из корзины.'+(d.shared?' Ссылка перестанет работать.':''),'В корзину',[],true)&&restore()});
 $('#files').append(row)
 }
 }draw();enhance(root)
}
// Rebuild only supported elements in a fresh tree, including for guest views.
function clean(html){
 const tpl=document.createElement('template');tpl.innerHTML=html;
 function visit(n,out,depth){
 if(depth>70)return;
 if(n.nodeType===3){out.append(n.data);return}
 if(n.nodeType!==1)return;
 let tag=n.localName;
 if(!/^(p|div|br|span|b|i|strong|em|u|s|strike|sup|sub|ul|ol|li|h[1-6]|table|tbody|thead|tr|td|th|blockquote|hr|a|font|img|pre|code|mark)$/.test(tag))return;
 const el=document.createElement(tag);
 if(tag==='img'){if(!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(n.getAttribute('src')))return;el.src=n.getAttribute('src');el.width=Math.min(720,n.width||250)}
 if(tag==='a'&&/^https?:\/\//i.test(n.getAttribute('href'))){el.href=n.href;el.rel='noopener noreferrer';el.target='_blank'}
 if(tag==='font')for(const k of ['size','face','color'])if(n.hasAttribute(k))el.setAttribute(k,n.getAttribute(k));
 if(n.hasAttribute('align'))el.style.textAlign=n.getAttribute('align');
 for(const k of ['color','backgroundColor','fontSize','fontWeight','fontFamily','fontStyle','textAlign','textDecorationLine','lineHeight','marginLeft','verticalAlign','listStyleType'])if(n.style?.[k]&&!/url|var\(/i.test(n.style[k]))el.style[k]=n.style[k];
 out.append(el);for(const c of n.childNodes)visit(c,el,depth+1)
 }
 const out=document.createElement('div');for(const c of tpl.content.childNodes)visit(c,out,0);return out.innerHTML
}
function pick(accept,fn){const file=document.createElement('input');file.type='file';file.accept=accept;file.onchange=async()=>{try{if(file.files[0])await fn(file.files[0])}catch{note('Не удалось открыть файл. Проверьте формат и размер.')}};file.click()}
const paper=()=>$('.paper'),title=()=>$('#title').value.trim()||'Без названия';
let version=0;
function change(){
 window.writerDirty=true;version++;clearTimeout(timer);timer=setTimeout(()=>save().catch(()=>{}),950);
 $('#status').textContent='Есть изменения';count()
}
function count(){let t=paper().innerText;$('#count').textContent=(t.match(/\S+/g)||[]).length+' слов · '+t.length+' зн.'}
async function save(){
 clearTimeout(timer);
 if(writing)await writing;
 if(!window.writerDirty)return;
 const active=doc,stamp=version,body=clean(paper().innerHTML);
 $('#status').textContent='Сохранение…';
 writing=(async()=>{
 try{
 if(new Blob([body]).size>4194304)throw Error('limit');
 const result=await rpc('save',{id:doc.id,rev:doc.rev,title:title(),body});
 if(active!==doc)return;doc.rev=result.rev;
 if(version===stamp){window.writerDirty=false;$('#status').textContent='Сохранено'}
 }catch(e){$('#status').textContent=e.message==='limit'?'Больше 4 МБ':error(e);throw e}
 })();
 try{await writing}finally{writing=null}
}
window.onbeforeunload=e=>{if(window.writerDirty){e.preventDefault();e.returnValue=true}};
function restoreRange(){
 paper().focus();if(!range||!paper().contains(range.commonAncestorContainer))return;
 const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
}
function cmd(k,v){restoreRange();document.execCommand(k,false,v);change()}
function edit(d){
 doc=d;range=null;root.className='editor';window.scrollTo(0,0);
 root.innerHTML=`<header><button id="back" title="Мои документы">←</button><input id="title" class="grow" aria-label="Название документа" maxlength="160" value="${esc(d.title)}"><button id="file">Файл</button><button id="share" class="primary">Поделиться</button></header>
 <div class="strip tools" role="toolbar"></div><div class="desk"><article class="paper" spellcheck="true" contenteditable="true" aria-label="Документ"></article></div>
 <footer class="row"><span class="grow" id="status">Сохранено</span><span id="count"></span><select aria-label="Масштаб" id="zoom">${options(['75%','90%','100%','125%','150%'],'100%')}</select></footer>`;
 paper().innerHTML=clean(d.body);count();
 $('#title').oninput=paper().oninput=change;
 $('#title').onfocus=()=>$('#title').select();
 $('#zoom').onchange=e=>paper().style.zoom=e.target.value;
 $('#back').onclick=run(async()=>{await save();if(!window.writerDirty)await home()});
 $('#share').onclick=run(share);
 $('#file').onclick=()=>choices('Файл',{
 'Сохранить':save,'Сохранить копию':()=>create(title()+' — копия',clean(paper().innerHTML),doc.folder),
 'Скачать DOCX':()=>download(wordFile(),'docx'),'Текст TXT':()=>download(new Blob([paper().innerText]),'txt'),
 'Печать / PDF':()=>window.print(),
 'Найти и заменить':replaceText
 });
 document.onselectionchange=()=>{const s=getSelection();if(s.rangeCount&&paper()?.contains(s.getRangeAt(0).commonAncestorContainer)){
 range=s.getRangeAt(0).cloneRange();for(const b of root.querySelectorAll('[data-command]'))b.classList.toggle('on',document.queryCommandState(b.dataset.command))
 }};
 paper().onpaste=e=>{e.preventDefault();let image=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));if(image)return insertImage(image).catch(()=>note('Не удалось вставить изображение'));cmd('insertText',e.clipboardData.getData('text/plain'))};
 paper().ondrop=e=>e.preventDefault();
 paper().onclick=e=>{if(e.target.tagName==='IMG')choices('Ширина изображения',Object.fromEntries([120,220,360,560].map(n=>[n+' px',()=>{e.target.width=n;change()}])))};
 const bar=$('.tools');
 function tool(label,hint,action){
 let b=document.createElement('button');b.textContent=label;b.title=hint;b.setAttribute('aria-label',hint);b.onmousedown=e=>e.preventDefault();
 if(typeof action==='string')b.dataset.command=action;
 b.onclick=()=>typeof action==='string'?cmd(action):action();bar.append(b);return b
 }
 function menu(label,items,fn){
 const el=document.createElement('select');el.title=label;el.setAttribute('aria-label',label);el.innerHTML=options([label,...items]);el.onchange=()=>{fn(el.value,el.selectedIndex);el.selectedIndex=0};bar.append(el)
 }
 tool('↶','Отменить','undo');tool('↷','Повторить','redo');
 tool('Вставка','Вставить объект',()=>choices('Вставка',{
 'Подпись':signature,'Картинка':()=>pick('image/jpeg,image/png,image/webp',insertImage),
 'Таблица':async()=>{const [r,c]=await ask('Вставить таблицу','','Вставить',[['Строки',3,'number',30],['Столбцы',3,'number',10]])||[];if(r>0&&r<=30&&c>0&&c<=10)cmd('insertHTML','<table>'+('<tr>'+'<td><br></td>'.repeat(c)+'</tr>').repeat(r)+'</table><p><br></p>')},
 'Ссылка':async()=>{const [u]=await ask('Вставить ссылку','','Вставить',[['Адрес сайта','','url']])||[];if(/^https?:\/\/.+/i.test(u)){if(!range||range.collapsed)cmd('insertHTML','<a href="'+esc(u)+'">'+esc(u)+'</a>');else cmd('createLink',u)}},
 'Дата':()=>cmd('insertText',new Date().toLocaleDateString('ru')),'Линия':()=>cmd('insertHorizontalRule')
 }));
 tool('✎','Подпись',signature);
 menu('Стиль',['Абзац','Заголовок 1','Заголовок 2','Заголовок 3','Цитата','Код'],(_,i)=>cmd('formatBlock',['','p','h1','h2','h3','blockquote','pre'][i]));
 for(const [l,h,k] of [['Ж','Полужирный','bold'],['К','Курсив','italic'],['Ч','Подчёркнутый','underline'],['S','Зачёркнутый','strikeThrough']]){
 const b=tool(l,h,k);b.style.cssText=({Ж:'font-weight:800',К:'font-style:italic',Ч:'text-decoration:underline',S:'text-decoration:line-through'})[l]}
 menu('Шрифт',['Times New Roman','Arial','Georgia','Inter','Courier New','Verdana'],v=>cmd('fontName',v));
 menu('Размер',['10','13','16','18','24','32','48'],(_,i)=>cmd('fontSize',i));
 for(const [k,label,v] of [['foreColor','Цвет текста','#252525'],['hiliteColor','Выделение','#ffdf85']]){
 const el=document.createElement('input');el.type='color';el.value=v;el.title=label;el.onchange=()=>cmd(k,el.value);bar.append(el)}
 menu('Выравнивание',['Слева','По центру','Справа','По ширине'],(_,i)=>cmd('justify'+['','Left','Center','Right','Full'][i]));
 menu('Интервал',['1','1.15','1.5','2'],v=>{restoreRange();const n=getSelection().anchorNode;let block=(n.nodeType===1?n:n.parentElement).closest('div,p,h1,h2,h3,li,blockquote');if(!block||!paper().contains(block)){cmd('formatBlock','p');block=getSelection().anchorNode.parentElement.closest('p')}if(block){block.style.lineHeight=v;change()}});
 for(const [l,h,k] of [['• ≡','Маркеры','insertUnorderedList'],['1. ≡','Нумерация','insertOrderedList'],['→','Отступ','indent'],['←','Уменьшить отступ','outdent'],['x²','Верхний индекс','superscript'],['x₂','Нижний индекс','subscript'],['Tx','Очистить формат','removeFormat']])tool(l,h,k);
 $('#back').innerHTML=ico('back');$('#share').innerHTML=ico('link')+'Поделиться';$('#file').innerHTML='Файл'+ico('chevron');
 for(const [i,key] of ['undo','redo','plus','pen'].entries()){
 const btn=bar.children[i];btn.innerHTML=ico(key)+(i===2?'Вставка':'')
 }
 enhance(root);
 bar.onwheel=e=>{if(e.deltaY){bar.scrollLeft+=e.deltaY;e.preventDefault()}};
 document.execCommand('defaultParagraphSeparator',false,'p');paper().focus()
}
document.onkeydown=e=>{if(doc&&(e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();run(save)()}};
function replaceText(){
 modal('Замена текста','<input placeholder="Найти" id="from"><input placeholder="Заменить на" id="to"><button id="replace">Заменить всё</button>');
 $('#replace').onclick=()=>{let a=$('#from').value,b=$('#to').value;if(!a)return;
 const walk=document.createTreeWalker(paper(),NodeFilter.SHOW_TEXT);let n,k=0;
 while(n=walk.nextNode()){let parts=n.data.split(a);k+=parts.length-1;if(parts.length>1)n.data=parts.join(b)}
 dlg.close();if(k)change();note('Заменено: '+k)}
}
async function share(){
 await save();
 modal('Доступ по ссылке','<p>'+(doc.token?'Любой, у кого есть ссылка, увидит последнюю сохранённую версию без входа, включая подпись.':'Документ виден только вам. После создания ссылки любой её получатель сможет читать и печатать документ без входа.')+'</p>'+(doc.token?'<input readonly id="url"><div class="row"><button class="primary" id="copy">Копировать</button><button id="toggle">Закрыть доступ</button></div>':'<button class="primary" id="toggle">Создать ссылку</button>'));
 if(doc.token){$('#url').value=location.href.split(/[?#]/)[0]+'#'+doc.token;$('#url').onclick=e=>e.target.select();$('#copy').onclick=async e=>{$('#url').select();try{await navigator.clipboard.writeText($('#url').value);e.target.textContent='Скопировано'}catch{e.target.textContent='Скопируйте выделенный адрес'}}}
 $('#toggle').onclick=run(async e=>{e.target.disabled=true;root.inert=true;dlg.close();try{const r=await rpc(doc.token?'private':'share',{id:doc.id,rev:doc.rev});doc.rev=r.rev;doc.token=r.token;await share()}finally{root.inert=false}})
}
function signature(){
 modal('Подпись','<canvas width="900" height="340"></canvas><p class="muted">Распишитесь пальцем или мышью. Вставляется рисунок без проверки личности и цифрового сертификата.</p><div class="row"><button id="clear">Очистить</button><button class="primary" id="sign" disabled>Вставить</button></div>');
 const c=$('canvas'),ctx=c.getContext('2d');ctx.lineWidth=5;ctx.lineCap='round';ctx.strokeStyle='#152c69';
 function point(e){let r=c.getBoundingClientRect();return [(e.clientX-r.left)*900/r.width,(e.clientY-r.top)*340/r.height]}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e))};
 c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId)&&e.buttons){ctx.lineTo(...point(e));ctx.stroke();$('#sign').disabled=false}};
 $('#clear').onclick=()=>{ctx.clearRect(0,0,900,340);$('#sign').disabled=true};
 $('#sign').onclick=()=>{dlg.close();cmd('insertHTML','<img width="220" alt="Подпись" src="'+c.toDataURL()+'">')}
}
async function insertImage(f){
 if(f.size>20971520)return note('Изображение больше 20 МБ');
 const img=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(img.width,img.height));
 c.width=img.width*scale;c.height=img.height*scale;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);img.close();
 cmd('insertHTML','<img width="'+Math.min(c.width,520)+'" src="'+c.toDataURL('image/jpeg',.85)+'">')
}
function download(blob,ext){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function guest(){
 const link=location.hash.slice(1);
 if(!/^[a-f0-9-]{36}$/i.test(link))throw Error();
 const res=await fetch(CONFIG.url+'/rest/v1/rpc/writer_read_v1',{method:'POST',headers:{apikey:CONFIG.key,Authorization:'Bearer '+CONFIG.key,'Content-Type':'application/json'},body:JSON.stringify({link}),cache:'no-store'});
 const data=await res.json();if(!res.ok||!data)throw Error();
 document.title=data.title;root.className='public';root.innerHTML='<header><b class="grow">'+esc(data.title)+'</b><small>Только чтение</small><button>Печать / PDF</button></header><article class="paper">'+clean(data.body)+'</article>'; $('button').onclick=()=>window.print()
}
if(location.hash){guest().catch(()=>root.textContent='Документ недоступен. Проверьте ссылку и соединение.');window.onhashchange=()=>location.reload()}
else if(parent===window)location.replace('index.html?view=docs');
else home().catch(()=>{root.innerHTML='<p>Не удалось загрузить документы. Проверьте вход в аккаунт.</p><button>Повторить</button>';$('button').onclick=()=>location.reload()}).finally(()=>window.frameElement?.writerReady?.());

// Minimal OOXML package with stored ZIP members.
function zip(files){
 const encoder=new TextEncoder(),parts=[],directory=[];
 function record(...fields){
 const a=[];for(let [v,n=2] of fields)while(n--){a.push(v&255);v>>>=8}return new Uint8Array(a)
 }
 let offset=0;
 for(const [name,content] of Object.entries(files)){
 const raw=typeof content==='string'?encoder.encode(content):content;
 let crc=-1;for(const byte of raw){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 const meta=record([20],[0],[0],[0],[33],[~crc,4],[raw.length,4],[raw.length,4],[name.length],[0]);
 parts.push(record([0x04034b50,4]),meta,name,raw);
 directory.push(record([0x02014b50,4],[20]),meta,record([0],[0],[0],[0,4],[offset,4]),name);
 offset+=30+name.length+raw.length
 }
 const dir=new Blob(directory),n=Object.keys(files).length;
 return new Blob([...parts,dir,record([0x06054b50,4],[0],[0],[n],[n],[dir.size,4],[offset,4],[0])],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
function wordFile(){
 const base='http://schemas.openxmlformats.org/',rel=base+'officeDocument/2006/relationships',draw=base+'drawingml/2006/',rels='<Relationships xmlns="'+base+'package/2006/relationships">';
 const files={};let xml='',links='',line='',align='',idx=0;
 function flush(force=false){
 if(line||force)xml+='<w:p><w:pPr><w:jc w:val="'+align+'"/></w:pPr>'+line+'</w:p>';line=''
 }
 function render(n){
 if(n.nodeType===3){
 const s=getComputedStyle(n.parentElement),color=s.color.match(/\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join('');
 line+='<w:r><w:rPr>'+(+s.fontWeight>=600?'<w:b/>':'')+(s.fontStyle==='italic'?'<w:i/>':'')+(n.parentElement.closest('u')?'<w:u w:val="single"/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+Math.round(parseFloat(s.fontSize)*1.5)+'"/></w:rPr><w:t xml:space="preserve">'+esc(n.data.replace(/[\x00-\x08\x0b-\x1f]/g,'')).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r>';return
 }
 if(n.nodeType!==1)return;
 if(n.tagName==='IMG'){
 const id=++idx,path='media/image'+id+'.'+n.src.split(';')[0].split('/')[1],x=Math.min(n.width,590)*9525,y=Math.round(x*n.naturalHeight/(n.naturalWidth||1));
 files['word/'+path]=Uint8Array.from(atob(n.src.split(',')[1]),c=>c.charCodeAt(0));
 links+='<Relationship Id="i'+id+'" Type="'+rel+'/image" Target="'+path+'"/>';
 line+=`<w:r><w:drawing><wp:inline><wp:extent cx="${x}" cy="${y}"/><wp:docPr id="${id}" name="Picture ${id}"/><a:graphic><a:graphicData uri="${draw}picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="i${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${x}" cy="${y}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;return
 }
 if(n.tagName==='BR'){line+='<w:r><w:br/></w:r>';return}
 const block=/^(H[1-6]|DIV|P|LI|BLOCKQUOTE|TR|PRE|ARTICLE)$/.test(n.tagName);
 if(block){flush();align=({center:'center',right:'right',justify:'both'})[getComputedStyle(n).textAlign]||'left'}
 if(n.tagName==='LI')line+='<w:r><w:t xml:space="preserve">'+(n.parentNode.tagName==='OL'?[...n.parentNode.children].indexOf(n)+1+'. ':'• ')+'</w:t></w:r>';
 if(n.tagName==='TABLE'){
 flush();xml+='<w:tbl><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="888888"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+'<w:gridCol/>'.repeat(n.rows[0]?.cells.length||1)+'</w:tblGrid>';
 for(const row of n.rows){xml+='<w:tr>';for(const cell of row.cells){xml+='<w:tc>';render(cell);flush(true);xml+='</w:tc>'}xml+='</w:tr>'}xml+='</w:tbl>';return
 }
 for(const child of n.childNodes)render(child);if(block)flush()
 }
 render(paper());
 files['[Content_Types].xml']='<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="webp" ContentType="image/webp"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
 files['_rels/.rels']=rels+'<Relationship Id="r1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>';
 files['word/_rels/document.xml.rels']=rels+links+'</Relationships>';
 files['word/document.xml']=`<w:document xmlns:w="${base}wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:wp="${draw}wordprocessingDrawing" xmlns:a="${draw}main" xmlns:pic="${draw}picture"><w:body>${xml}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`;
 return zip(files)
}
async function readWord(buffer){
 const view=new DataView(buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true),decode=b=>new TextDecoder().decode(b);
 let end=buffer.byteLength-22;
 while(end>=0&&u32(end)!==0x06054b50)end--;
 if(end<0)throw Error();
 let p=u32(end+16);
 for(let i=0;i<u16(end+10);i++){
 if(u32(p)!==0x02014b50)throw Error();
 const len=u16(p+28);
 if(decode(buffer.slice(p+46,p+46+len))==='word/document.xml'){
 let pos=u32(p+42);pos+=30+u16(pos+26)+u16(pos+28);
 let stream=new Blob([buffer.slice(pos,pos+u32(p+20))]).stream();
 if(u16(p+10)===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
 const reader=stream.getReader(),chunks=[];let total=0;
 while(true){const {value,done}=await reader.read();if(done)break;if((total+=value.length)>8388608){reader.cancel();throw Error()}chunks.push(value)}
 const xml=await new Blob(chunks).text();if(/<!DOCTYPE/i.test(xml))throw Error();
 const tree=new DOMParser().parseFromString(xml,'application/xml');
 const paragraphs=[...tree.getElementsByTagNameNS('*','p')];if(!paragraphs.length||paragraphs.length>25000)throw Error();
 return paragraphs.map(p=>'<p>'+([...p.getElementsByTagNameNS('*','t')].map(t=>esc(t.textContent)).join('')||'<br>')+'</p>').join('')
 }
 p+=46+len+u16(p+30)+u16(p+32)
 }
 throw Error()
}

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

let doc,filter='Все',folder='',query='',order='По дате',timer,banner,range,writing;
function note(msg){clearTimeout(banner);$('#notice').textContent=msg;banner=setTimeout(()=>$('#notice').textContent='',4500)}
function error(e){if(/writer_no_embedded_images/.test(e.message))return 'Картинки можно добавить только по HTTPS-ссылке';return /quota/.test(e.message)?'Хранилище заполнено':/conflict/.test(e.message)?'Есть другая версия. Сохраните копию через «Файл».':'Ошибка сохранения или доступа. Проверьте соединение и вход.'}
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
 const icons={'Восстановить':'undo','Удалить навсегда':'trash','Переместить':'folder','Создать копию':'copy','В корзину':'trash','Закрыть доступ':'lock','Сохранить':'check','Сохранить копию':'copy','Скачать DOCX':'down','Текст TXT':'file','Восстановить черновик':'undo','Печать / PDF':'print','Найти и заменить':'search','Подпись':'pen','Изображение по ссылке':'photo','Таблица':'grid','Ссылка':'link','Дата':'file','Линия':'plus','Содержание':'book','Статистика':'spacing','Символы и IPA':'format','Время':'undo','Задача':'check','Неразрывный пробел':'align'};
 const anchor=title==='Вставка'&&items['Символы и IPA']?$('.tools [aria-label="Вставка"]'):title==='Файл'&&items['Скачать DOCX']?$('#file'):null;
 if(anchor)return flyout(anchor,title,(box,item,heading)=>{
 box.classList.add('actions-list');heading(title);
 for(const [name,fn] of Object.entries(items)){
 const b=item(name,fn);b.innerHTML=ico(icons[name]||'file')+esc(name)
 }
 });
 modal(title,'<div class="menu"></div>');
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
const size=n=>n<1024? n+' Б':n<1048576?Math.ceil(n/1024)+' КБ':(n/1048576).toFixed(2)+' МБ';
async function create(title,body,dir=folder){
 if(new Blob([body]).size>4194304)return note('Документ превышает 4 МБ');
 const initial=version;const next=await rpc('new',{title:title.slice(0,160),body,folder:dir});
 if(initial!==version)return note('Копия сохранена в хранилище');clearTimeout(timer);version++;window.writerDirty=false;edit(next)
}
async function home(){
 const files=await rpc('list');if(window.writerDirty)return;const used=files.reduce((s,d)=>s+d.bytes,0);
 root.onwriterleave?.();doc=null;root.className='library';window.frameElement?.classList.remove('editing');
 const dirs=[...new Set(files.filter(d=>!d.trashed).map(d=>d.folder).filter(Boolean))].sort();
 if(!dirs.includes(folder))folder='';
 root.innerHTML=`<header><div class="grow"><h1>Документы</h1><small>Мои файлы</small></div><div class="muted">‎${size(used)} из 50 МБ<div class="meter"><div style="width:${used/524288.0}%"></div></div>${files.length} из 500 файлов</div></header>

 <div class="row filters"><label class="search grow">${ico("search")}<input class="grow" type="search" aria-label="Поиск по названию" placeholder="Поиск по названию" value="${esc(query)}"></label><button id="import">${ico("up")}Импорт</button><button class="primary" id="new-word">${ico("plus")}Создать Word</button><select id="order" aria-label="Сортировка">${options(['По дате','По имени','По размеру'],order)}</select></div>
 <div class="strip"><select aria-label="Папка" id="dir"><option value="">Все папки</option>${options(dirs,folder)}</select>${['Все','Избранное','По ссылке','Корзина'].map(t=>'<button class="'+(t===filter?'on':'')+'" aria-pressed="'+(t===filter)+'">'+t+'</button>').join('')}</div><div class="trash-tools" id="trash-tools" hidden><button id="empty-trash" type="button">${ico("trash")}Очистить корзину</button></div><div id="files"></div>`;
 $('#new-word').onclick=run(()=>openDocument(()=>create('Без названия','<p><br></p>')));
 $('#import').onclick=()=>pick('.txt,.docx',async f=>{
 if(f.size>8388608)return note('Файл больше 8 МБ');
 const word=/\.docx$/i.test(f.name);
 if(word&&!await ask('Импортировать DOCX?','Создадим отдельную копию со стилями и разрывами страниц. Встроенные изображения не загружаются. Для одинаковой вёрстки на всех устройствах может понадобиться исходный шрифт.','Импортировать'))return;
 const body=word?await readWord(await f.arrayBuffer()):'<p>'+esc(await f.text()).replace(/\r?\n/g,'<br>')+'</p>';
 await create(f.name.replace(/\.[^.]+$/,''),body)
 });
 $('.grow[type=search]').oninput=e=>{query=e.target.value;draw()};
 $('#order').onchange=e=>{order=e.target.value;draw()};
 $('#dir').onchange=e=>{folder=e.target.value;draw()};
 root.querySelectorAll('.strip button').forEach(b=>b.onclick=()=>{filter=b.textContent;root.querySelectorAll('.strip button[aria-pressed]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b))});draw()});
 const trashDocs=files.filter(d=>d.trashed).map(({id,rev})=>({id,rev}));
 const purge=$('#empty-trash'),trashTools=$('#trash-tools');
 purge.onclick=async()=>{
  if(purge.disabled||filter!=='Корзина'||!trashDocs.length)return;
  purge.disabled=true;
  try{
   const reply=await ask('Очистить корзину?','Будут удалены навсегда все документы в корзине ('+trashDocs.length+'), включая скрытые поиском или фильтром папок. Восстановить документы и их версии не получится.','Удалить навсегда',[],true);
   if(!reply||!purge.isConnected)return;
   root.inert=true;
   const outcome=await parent.DB.rpc('writer_empty_trash_v1',{p_expected:trashDocs});
   if(outcome?.deleted!==trashDocs.length)throw Error('trash_changed');
   if(purge.isConnected){
    try{await home();note('Корзина очищена. Удалено: '+outcome.deleted+'.')}
    catch{note('Корзина очищена. Обновите список документов.')}
   }
  }catch(e){
   if(!purge.isConnected)return;
   if(e.message==='trash_changed'){
    try{await home()}catch{}
    note('Корзина изменилась. Проверьте список и подтвердите ещё раз.')
   }else note('Не удалось очистить корзину. Попробуйте ещё раз.')
  }finally{root.inert=false;purge.disabled=false}
 };
 function draw(){
 trashTools.hidden=filter!=='Корзина'||!trashDocs.length;
 const matchTitle=SiteSearch.compile(query);
 const list=files.filter(d=>d.trashed===(filter==='Корзина')&&(filter!=='Избранное'||d.starred)&&(filter!=='По ссылке'||d.shared)&&(!folder||folder===d.folder)&&matchTitle(d.title));
 if(order==='По имени')list.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
 if(order==='По размеру')list.sort((a,b)=>b.bytes-a.bytes);
 $('#files').innerHTML=list.length?'':'<div class="empty">'+ico(files.length?'search':'file')+(filter==='Корзина'&&!trashDocs.length?'Корзина пуста':files.length?'Здесь пока нет документов':'Создайте документ Word или импортируйте DOCX или TXT')+'</div>';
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
function imageURL(raw){
 if(!raw||raw.length>2048||!/^https:\/\//i.test(raw))return '';
 try{const u=new URL(raw);return u.hostname&&u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
// Tab stops are stored in twips. The computed width is only for the current browser.
function tabMark(stop={}){
 const el=document.createElement('span');
 el.className='word-tab';el.contentEditable='false';
 el.dataset.align=['left','right','center','decimal'].includes(stop.align)?stop.align:'left';
 el.dataset.leader=['dot','hyphen','underscore','middleDot','heavy'].includes(stop.leader)?stop.leader:'none';
 el.dataset.stop=String(Math.min(30000,Math.max(0,Math.round(Number(stop.pos)||0))));
 el.textContent='\t';return el
}
function tabStops(parent,props){
 const current=new Map((parent||[]).map(s=>[s.pos,s]));
 const tabs=Array.from(props?.children||[]).find(n=>n.localName==='tabs');
 for(const n of tabs?.children||[]){
 const get=k=>n.getAttribute('w:'+k)||n.getAttribute(k);
 const pos=Number(get('pos')),align=get('val');
 if(!Number.isFinite(pos)||pos<=0)continue;
 if(align==='clear')current.delete(pos);
 else if(align!=='bar')current.set(pos,{pos,align:align==='end'?'right':align,leader:get('leader')||'none'})
 }
 return [...current.values()].sort((a,b)=>a.pos-b.pos)
}
const tocStop={align:'right',leader:'dot',pos:0};
function replaceGap(p,stop,onlyTabs=false){
 const text=p.textContent,match=/([^\s.])([\t \u00a0.…]+)(\d{1,5}|[ivxlcdm]{1,8})\s*$/iu.exec(text);
 if(!match||onlyTabs&&!match[2].includes('\t')||!/[\p{L}]/u.test(text.slice(0,match.index+1)))return false;
 const start=match.index+1,end=start+match[2].length,walk=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),r=document.createRange();
 let n,offset=0,found=false;
 while(n=walk.nextNode()){
 const limit=offset+n.length;
 if(!found&&start>=offset&&start<limit){r.setStart(n,start-offset);found=true}
 if(found&&end<=limit){
 r.setEnd(n,end-offset);r.deleteContents();r.insertNode(tabMark(stop));return true
 }
 offset=limit
 }
 return false
}
function oldContents(container){
 let inIndex=false;
 for(const p of container.children){
 if(!/^(P|DIV|H[1-6])$/.test(p.tagName)){if(p.tagName==='HR')inIndex=false;continue}
 const text=p.textContent.trim();
 if(/^(содержание|оглавление|table of contents|contents)\s*:?$/i.test(text)){inIndex=true;continue}
 if(!inIndex||!text)continue;
 if(p.querySelector('.word-tab'))continue;
 if(!replaceGap(p,tocStop,true)&&!text.includes('\t')&&!/\d+$/.test(text))inIndex=false
 }
}
function positionTabs(page){
 const markers=page.querySelectorAll('.word-tab');if(!markers.length)return;
 const rows=new Map();
 for(const m of markers){
 const p=m.closest('p,li,h1,h2,h3,h4,h5,h6,div,td,th');
 if(!p||!page.contains(p))continue;
 if(!rows.has(p))rows.set(p,[]);
 rows.get(p).push(m);
 m.style.setProperty('--advance','0px')
 }
 const scale=page.getBoundingClientRect().width/page.offsetWidth||1;
 const geometry=[];
 for(const [p,tabs] of rows){
 const css=getComputedStyle(p),box=p.getBoundingClientRect(),left=parseFloat(css.marginLeft)||0;
 const width=p.clientWidth||box.width/scale;
 let correction=0,prevY=-1;
 for(let i=0;i<tabs.length;i++){
 const m=tabs[i],rect=m.getBoundingClientRect(),r=document.createRange();
 r.setStartAfter(m);if(tabs[i+1])r.setEndBefore(tabs[i+1]);else r.setEnd(p,p.childNodes.length);
 let suffix=0;
 const rects=[...r.getClientRects()].filter(x=>x.width>0&&x.height>0);
 const lines=new Map();
 for(const q of rects){
 const y=Math.round(q.bottom),pair=lines.get(y)||[Infinity,-Infinity];pair[0]=Math.min(pair[0],q.left);pair[1]=Math.max(pair[1],q.right);lines.set(y,pair)
 }
 for(const [a,b] of lines.values())suffix+=(b-a)/scale;
 if(Math.abs(rect.top-prevY)>3)correction=0;prevY=rect.top;
 let x=(rect.left-box.left)/scale+correction;
 if(x>width+1)x=x%818;
 const {align,stop}=m.dataset;
 let dest=+stop?Math.min(width,+stop/15-left):align==='right'?width:align==='center'?width/2:Math.min(width,(Math.floor((x+left+.5)/48)+1)*48-left);
 if(align==='right')dest-=suffix;
 if(align==='center')dest-=suffix/2;
 if(align==='decimal'){const s=r.toString();const sep=s.search(/[.,]/);dest-=suffix*(sep<0?1:sep/Math.max(1,s.length))}
 const advance=Math.max(0,Math.min(width,dest-x-.8));correction+=advance;
 geometry.push([m,advance])
 }}
 for(const [m,advance] of geometry)m.style.setProperty('--advance',advance.toFixed(2)+'px')
}
function tabXML(block,layout){
 const tags=[...block.querySelectorAll('.word-tab')].filter(t=>t.closest('p,div,li,h1,h2,h3,h4,h5,h6')===block);
 if(!tags.length)return '';
 const width=(794-layout.left-layout.right)*15;
 const stops=new Map();
 for(const el of tags){
 const {align,leader,stop}=el.dataset;
 const pos=+stop||({right:width,center:Math.round(width/2)})[align];
 if(pos)stops.set(pos,'<w:tab w:val="'+align+'" w:pos="'+pos+'" w:leader="'+leader+'"/>')
 }
 return stops.size?'<w:tabs>'+[...stops.entries()].sort((a,b)=>a[0]-b[0]).map(e=>e[1]).join('')+'</w:tabs>':''
}
function insertTab(stop){
 if(!paper()?.isContentEditable)return;
 restoreRange();const target=editorRange();if(!target)return;
 const m=tabMark(stop),page=paper();
 if(!target.collapsed)target.deleteContents();
 if(target.startContainer===page){
 const before=page.childNodes[target.startOffset-1],after=page.childNodes[target.startOffset];
 if(before?.nodeType===1&&before.matches('p,div,h1,h2,h3,h4,li')){
 target.selectNodeContents(before);target.collapse(false)
 }else if(after?.nodeType===1&&after.matches('p,div,h1,h2,h3,h4,li')){
 target.selectNodeContents(after);target.collapse(true)
 }else{const p=document.createElement('p');target.insertNode(p);target.selectNodeContents(p);target.collapse(true)}
 }
 target.insertNode(m);
 const tail=document.createTextNode('\u200b');m.after(tail);
 const caret=document.createRange();caret.setStart(tail,1);caret.collapse(true);setSelection(caret);change()
}
function formatIndex(leader){
 const selected=range?.cloneRange();
 const rows=[...paper().querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,div')].filter(p=>!p.querySelector('p,li,div')&&selected?.intersectsNode(p));
 const stop={...tocStop,leader};let changed=0;
 for(const row of rows){
 const old=[...row.querySelectorAll('.word-tab')].at(-1);
 if(old){old.replaceWith(tabMark(stop));changed++}
 else if(replaceGap(row,stop))changed++;
 else continue;
 row.style.textAlign='left'
 }
 if(!changed){if(!selected||selected.collapsed)return insertTab(stop);note('Выделите строки с номерами страниц в конце');return}
 range=null;change();note('Оформлено строк: '+changed)
}
function tabDialog(){
 const current=editorRange();if(current)range=current;
 modal('Табуляция','<p>Для оглавления выделите строки с номерами страниц и нажмите «Оформить строки». Для новой строки поставьте курсор после названия.</p><div class="tab-sample">Введение<i></i>3</div><label>Заполнитель<select id="leader"><option value="dot">Точки ·····</option><option value="hyphen">Дефисы -----</option><option value="underscore">Линия _____</option><option value="none">Без заполнителя</option></select></label><div class="actions"><button id="addTab">Вставить справа</button><button class="primary" id="formatTabs">Оформить строки</button></div><div class="more-tabs"><label>Выравнивание<select id="tabAlign"><option value="left">По левому краю</option><option value="center">По центру</option><option value="right">По правому краю</option></select></label><label>Позиция от поля, см<input id="tabPos" type="number" step="0.1" min="0.1" max="21" value="8"></label><button id="customTab">Вставить по позиции</button></div>');
 const chosen=()=>$('#leader').value;
 $('.tab-sample').dataset.leader=chosen();$('#leader').onchange=()=>$('.tab-sample').dataset.leader=chosen();
 $('#formatTabs').onclick=()=>{const l=chosen();dlg.close();formatIndex(l)};
 $('#addTab').onclick=()=>{const l=chosen();dlg.close();insertTab({...tocStop,leader:l})};
 $('#customTab').onclick=()=>{const input=$('#tabPos');if(!input.reportValidity()||!input.value)return;
 const stop={pos:Math.round(+input.value*1440/2.54),align:$('#tabAlign').value,leader:chosen()};dlg.close();insertTab(stop)}
}

function clean(html){
 const tpl=document.createElement('template');tpl.innerHTML=html;
 function visit(n,out,depth){
 if(depth>70)return;
 if(n.nodeType===3){out.append(n.data.replace(/\u200b/g,''));return}
 if(n.nodeType!==1)return;
 let tag=n.localName;
 if(!/^(p|div|br|span|b|i|strong|em|u|s|strike|sup|sub|ul|ol|li|h[1-6]|table|tbody|thead|tr|td|th|blockquote|hr|a|font|img|pre|code|mark)$/.test(tag))return;
 if(tag==='span'&&n.classList.contains('word-tab')){out.append(tabMark({pos:n.dataset.stop,align:n.dataset.align,leader:n.dataset.leader}));return}
 const el=document.createElement(tag);if(tag==='hr'&&n.classList.contains('page-break'))el.className='page-break';
 if(tag==='span'&&n.dataset?.wordPage&&n.dataset.wordPage.length<1800){el.dataset.wordPage=n.dataset.wordPage;el.hidden=true;out.append(el);return}
 if(n.classList?.contains('word-next'))el.className='word-next';
 if(tag==='td'||tag==='th'){
 if(n.colSpan>1)el.colSpan=Math.min(50,n.colSpan);
 if(/^\d+(\.\d+)?%$/.test(n.style.width))el.style.width=n.style.width;
 if(n.style.borderStyle==='none'||n.style.border==='none')el.style.border='none'
 }
 if(tag==='img'){
 const src=imageURL(n.getAttribute('src'));if(!src)return;
 el.referrerPolicy='no-referrer';el.alt='Изображение по ссылке';el.width=Math.min(720,n.width||420);el.src=src
 }
 if(tag==='a'&&/^https?:\/\//i.test(n.getAttribute('href'))){el.href=n.href;el.rel='noopener noreferrer';el.target='_blank'}
 if(tag==='font')for(const k of ['size','face','color'])if(n.hasAttribute(k))el.setAttribute(k,n.getAttribute(k));
 if(n.hasAttribute('align'))el.style.textAlign=n.getAttribute('align');
 for(const k of ['color','backgroundColor','fontSize','fontWeight','fontFamily','fontStyle','textAlign','textDecorationLine','lineHeight','marginLeft','marginRight','marginTop','marginBottom','textIndent','textTransform','fontVariant','letterSpacing','breakInside','breakAfter','textDecoration','verticalAlign','listStyleType'])if(n.style?.[k]&&!/url|var\(/i.test(n.style[k]))el.style[k]=n.style[k];
 out.append(el);for(const c of n.childNodes)visit(c,el,depth+1)
 }
 const out=document.createElement('div');for(const c of tpl.content.childNodes)visit(c,out,0);oldContents(out);return out.innerHTML
}
function pick(accept,fn){const file=document.createElement('input');file.type='file';file.accept=accept;file.onchange=async()=>{try{if(file.files[0])await fn(file.files[0])}catch{note('Не удалось открыть файл. Проверьте формат и размер.')}};file.click()}
const paper=()=>$('.paper'),title=()=>$('#title').value.trim()||'Без названия';
let version=0;
function change(){
 schedulePages();if(lockedOut)return;queueDraft();if(collision){window.writerDirty=true;count();return}
 window.writerDirty=true;version++;clearTimeout(timer);timer=setTimeout(()=>save().catch(()=>{}),950);
 $('#status').textContent='Есть изменения';count()
}
function count(){let t=paper().innerText;$('#count').textContent=(t.match(/\S+/g)||[]).length+' слов · '+t.length+' зн.'}
const guestKey=location.hash.startsWith('#edit=')?location.hash.slice(6):'';
let baseline,collision=null,lockedOut=false,syncing=false,busyEditor=false,composing=false;
async function guestCall(op,args={}){
 const r=await fetch(CONFIG.url+'/rest/v1/rpc/writer_collab_v1',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(18000),headers:{apikey:CONFIG.key,Authorization:'Bearer '+CONFIG.key,'Content-Type':'application/json'},body:JSON.stringify({link:guestKey,op,args})});
 const data=await r.json();if(!r.ok)throw Error(data.message||'offline');return data
}
function rpc(op,args={}){
 if(!guestKey)return parent.DB.rpc('writer_v1',{op,args});
 if(!['sync','save'].includes(op))throw Error('denied');
 return guestCall(op,args)
}
function snap(){return {title:title(),body:clean(paper().innerHTML)}}
let draftDbPromise,draftSession;
function draftScope(d){
 if(guestKey||parent===window||!d?.id)return null;
 const user=parent.DB?.session?.user?.id;
 return user?JSON.stringify([user,d.id]):null
}
function openDraftDb(){
 if(!draftDbPromise)draftDbPromise=new Promise((resolve,reject)=>{
 const request=indexedDB.open('agu-writer-drafts',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id'}).createIndex('scope','scope');
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('blocked'))
 }).catch(()=>null);
 return draftDbPromise
}
function persistDraft(s=draftSession){
 if(!s)return;
 clearTimeout(s.timer);s.timer=null;
 if(!s.db||!window.writerDirty||doc!==s.doc||draftScope(doc)!==s.scope)return;
 try{
 const tx=s.db.transaction('drafts','readwrite'),local=snap();
 tx.objectStore('drafts').put({id:s.id,scope:s.scope,rev:s.conflictRev??doc.rev,...local,at:Date.now()});
 tx.onabort=()=>{if(draftSession===s&&window.writerDirty)status('Черновик на устройстве не сохранён')}
 }catch{}
}
function queueDraft(){
 const s=draftSession;if(!s)return;
 clearTimeout(s.timer);s.timer=setTimeout(()=>persistDraft(s),160)
}
function finishDraft(){
 const s=draftSession;if(!s)return;
 clearTimeout(s.timer);s.timer=null;
 if(!s.db)return;
 try{
 const store=s.db.transaction('drafts','readwrite').objectStore('drafts');
 store.delete(s.id);
 const recovered=s.recovered;
 if(recovered){
 const request=store.get(recovered.id);
 request.onsuccess=()=>{const saved=request.result;if(saved&&saved.scope===s.scope&&saved.at===recovered.at&&saved.rev===recovered.rev&&saved.title===recovered.title&&saved.body===recovered.body)store.delete(recovered.id)}
 }
 }catch{}
 s.recovered=null
}
function draftChoices(){
 const s=draftSession;if(!s?.choices?.length)return note('На устройстве нет черновика');
 if(window.writerDirty){note('Сначала сохраните текущие изменения.');return}
 choices('Черновики на устройстве',Object.fromEntries(s.choices.map((d,i)=>[
 (i+1)+'. '+new Date(d.at).toLocaleString('ru')+' · '+d.title,
 ()=>{
 if(s!==draftSession||doc!==s.doc||draftScope(doc)!==s.scope||window.writerDirty)return;
 s.recovered=d;s.choices=s.choices.filter(x=>x.id!==d.id);
 const remote={...doc,...baseline},older=d.rev!==doc.rev;
 setBody(d.body);$('#title').value=d.title;window.writerDirty=true;
 if(older){s.conflictRev=d.rev;collision=remote;status('Черновик и общая версия различаются');$('#resolve').hidden=false;persistDraft(s);resolveConflict()}
 else{change();persistDraft(s);note('Черновик восстановлен')}
 }
 ])))
}
function beginDraftSession(active){
 const scope=draftScope(active);if(!scope)return ()=>{};
 const s=draftSession={doc:active,scope,id:crypto.randomUUID(),choices:[]};
 openDraftDb().then(db=>{
 if(!db||s!==draftSession||draftScope(doc)!==scope)return;
 s.db=db;
 try{
 const request=db.transaction('drafts').objectStore('drafts').index('scope').getAll(scope);
 request.onsuccess=()=>{
 if(s!==draftSession||draftScope(doc)!==scope)return;
 s.choices=request.result.filter(x=>x.id!==s.id&&(x.title!==baseline.title||x.body!==baseline.body)).sort((a,b)=>b.at-a.at).slice(0,12);
 if(s.choices.length)note('Найден черновик на этом устройстве. Файл → Восстановить черновик.')
 }
 }catch{}
 if(window.writerDirty)persistDraft(s)
 });
 const flush=()=>persistDraft(s),hide=()=>{if(document.hidden)flush()};
 window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hide);
 return ()=>{flush();window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide);if(draftSession===s)draftSession=null}
}
function patch(base,text){
 let a=0,b=base.length,c=text.length;
 while(a<b&&a<c&&base[a]===text[a])a++;
 while(b>a&&c>a&&base[b-1]===text[c-1]){b--;c--}
 return {a,b,insert:text.slice(a,c)}
}
function combine(base,left,right){
 if(left===right||right===base)return left;
 if(left===base)return right;
 let x=patch(base,left),y=patch(base,right);
 if(x.a>y.a)[x,y]=[y,x];
 if(x.b>y.a||x.a===y.a)return null;
 // Avoid combining partial tags, entities and overlapping formatting.
 for(const p of [x,y]){
 const cut=base.slice(p.a,p.b);
 if(/[<>]/.test(cut+p.insert))return null;
 for(const pos of [p.a,p.b]){
 if(base.lastIndexOf('<',pos-1)>base.lastIndexOf('>',pos-1)&&pos>0)return null;
 if(/&[a-zA-Z#0-9]*$/.test(base.slice(Math.max(0,pos-16),pos)))return null
 }}
 return base.slice(0,x.a)+x.insert+base.slice(x.b,y.a)+y.insert+base.slice(y.b)
}
function mergeBody(base,left,right){
 const simple=combine(base,left,right);if(simple!==null)return simple;
 const blocks=html=>{const t=document.createElement('template');t.innerHTML=html;return [...t.content.childNodes].map(n=>n.outerHTML??esc(n.textContent))};
 const b=blocks(base),l=blocks(left),r=blocks(right);
 if(b.length===l.length&&b.length===r.length){
 const out=b.map((v,i)=>combine(v,l[i],r[i]));if(!out.includes(null))return out.join('')
 }
 if(l.length!==b.length&&r.length===b.length||r.length!==b.length&&l.length===b.length){
 const edited=l.length===b.length?l:r,added=edited===l?r:l;
 const p=patch(b,added),q=patch(b,edited);
 if(q.b<=p.a||q.a>=p.b)return [...edited.slice(0,p.a),...p.insert,...edited.slice(p.b)].join('')
 }
 return null
}
function mapCaret(old,newText,pos){
 const p=patch(old,newText);
 return pos<=p.a?pos:pos>=p.b?pos+p.insert.length-(p.b-p.a):p.a+Math.min(pos-p.a,p.insert.length)
}
function setBody(html){
 const page=paper(),sel=editorRange()||range,focus=document.activeElement===page,old=page.textContent;
 let offsets;
 if(sel&&page.contains(sel.commonAncestorContainer)){
 const r=document.createRange();r.selectNodeContents(page);r.setEnd(sel.startContainer,sel.startOffset);
 offsets=[r.toString().length];r.setEnd(sel.endContainer,sel.endOffset);offsets.push(r.toString().length)
 }
 page.innerHTML=clean(html);loadUsedFonts();range=null;fontSnapshot=null;
 if(offsets){
 const result=document.createRange(),now=page.textContent;
 for(const [i,v] of offsets.entries()){
 let pos=mapCaret(old,now,v),walk=document.createTreeWalker(page,NodeFilter.SHOW_TEXT),n;
 while(n=walk.nextNode()){if(pos<=n.length)break;pos-=n.length}
 result[i?'setEnd':'setStart'](n||page,n?pos:0)
 }
 range=result;if(focus)setSelection(result)
 }
 count();schedulePages()
}
function status(text){if($('#status'))$('#status').textContent=text}
function revoked(){
 lockedOut=true;clearTimeout(timer);paper().contentEditable='false';$('#title').readOnly=true;
 root.classList.add('reading');$('#resume').hidden=true;
 status('Доступ закрыт');note('Редактирование закрыто. Можно скачать оставшийся на экране текст.')
}
function acceptRemote(next,preserveDraft=false){
 const local=snap(),remote={body:clean(next.body),title:next.title};
 let body=remote.body,name=remote.title;
 if(window.writerDirty){
 body=mergeBody(baseline.body,local.body,remote.body);
 name=combine(baseline.title,local.title,remote.title);
 if(body===null||name===null||clean(body)!==body){
 collision=next;clearTimeout(timer);status('Конфликт правок');$('#resolve').hidden=false;
 if(!dlg.open)resolveConflict();return false
 }}
 Object.assign(doc,next);baseline=remote;
 if(body!==local.body)setBody(body);
 if(name!==local.title)$('#title').value=name;
 window.writerDirty=body!==remote.body||name!==remote.title;
 if(window.writerDirty)queueDraft();else if(!preserveDraft)finishDraft();status(window.writerDirty?'Объединяем правки…':'Синхронизировано');return true
}
function resolveConflict(){
 if(!collision)return;
 const next=collision;
 modal('Правки пересеклись','<p>Один фрагмент изменили одновременно. Ваш текст остался в редакторе. Сравните его с сохранённым вариантом.</p><div class="compare"></div><div class="row"><button id="keepfile">Скачать мою версию</button><button id="take">Открыть общую</button><button id="both" class="primary">Сохранить оба текста</button></div>');
 for(const [label,content] of [['Ваша версия',snap()],['Общая версия',next]]){
 const div=document.createElement('div');div.innerHTML='<b>'+label+' · '+esc(content.title)+'</b><article>'+clean(content.body)+'</article>';$('.compare').append(div);positionTabs(div.querySelector('article'))
 }
 $('#keepfile').onclick=()=>download(wordFile(),'docx');
 const choose=async both=>{
 if(both&&new Blob([next.body,paper().innerHTML]).size>4194000){$('#both').textContent='Нет места для обоих текстов';return}
 const mine=snap();dlg.close();
 if(!both&&!await ask('Открыть общую версию?','Ваши несохранённые изменения будут заменены. Скачайте их заранее.','Открыть',[],true))return;
 collision=null;if(draftSession)draftSession.conflictRev=null;$('#resolve').hidden=true;window.writerDirty=false;
 // Keep the draft until the combined version is saved.
 acceptRemote(next,both);
 if(both){setBody(next.body+'<hr><p><b>'+esc(mine.title)+' — второй вариант</b></p>'+mine.body);change()}else finishDraft()
 };
 $('#take').onclick=run(()=>choose(false));$('#both').onclick=run(()=>choose(true))
}
async function refreshRemote(){
 if(!doc||lockedOut||syncing||writing||busyEditor||collision||composing||document.hidden||dlg.open||$('.fly')||(!guestKey&&!doc.edit_key&&!window.writerDirty&&Date.now()-doc.lastPoll<14000))return;
 const current=doc,rev=current.rev;syncing=true;current.lastPoll=Date.now();
 try{
 const next=await rpc('sync',{id:current.id,rev});
 if(doc!==current||rev!==current.rev||writing||busyEditor||composing||dlg.open||$('.fly'))return;
 if(next.rev!==rev&&!window.writerDirty)acceptRemote(next);
 else if(!window.writerDirty&&$('#status')?.textContent.includes('Нет связи'))status('Синхронизировано');
 if(window.writerDirty&&!timer&&!collision)save().catch(()=>{})
 }catch(e){if(current!==doc)return;if(/revoked|missing|denied/.test(e.message))revoked();else status('Нет связи · повторим автоматически')}
 finally{syncing=false}
}
async function save(){
 clearTimeout(timer);timer=null;
 if(lockedOut||collision)throw Error('conflict');
 if(writing)await writing;
 if(!window.writerDirty)return;
 if(composing)throw Error('input');
 const active=doc;
 writing=(async()=>{
 for(let attempt=0;attempt<3;attempt++){
 const stamp=version,local=snap();status('Сохранение…');
 try{
 if(new Blob([local.body]).size>4194304)throw Error('limit');
 const result=await rpc('save',{id:active.id,rev:active.rev,...local});
 if(active!==doc)return;doc.rev=result.rev;baseline=local;
 if(version===stamp){window.writerDirty=false;finishDraft();status('Сохранено');return}persistDraft()
 }catch(e){
 if(active!==doc)return;
 if(/conflict/.test(e.message)&&!composing){
 const next=await rpc('sync',{id:active.id,rev:active.rev});
 if(active!==doc)return;
 if(next.body!==undefined&&acceptRemote(next)){if(!window.writerDirty)return;continue}
 }else if(/revoked|missing|denied/.test(e.message))revoked();
 else status(e.message==='limit'?'Больше 4 МБ':error(e));
 throw e
 }}
 if(window.writerDirty){status('Ожидание синхронизации…');throw Error('pending')}
 })();
 try{await writing}finally{writing=null}
}

let pageQueued=false;
function schedulePages(){
 if(pageQueued)return;
 pageQueued=true;queueMicrotask(()=>{pageQueued=false;$('.spread')?.measure?.()})
}
function wordLayout(page){
 let data={};
 try{data=JSON.parse(page.querySelector('[data-word-page]')?.dataset.wordPage||'{}')||{}}catch{}
 const result={};
 for(const k of ['left','right','top','bottom'])result[k]=Math.max(12,Math.min(225,Math.round(Number(data[k])||76)));
 for(const k of ['header','footer']){
 result[k]=typeof data[k]==='string'?data[k].slice(0,150):'';
 result[k+'Align']=['left','right','center'].includes(data[k+'Align'])?data[k+'Align']:'center'
 }
 result.start=Math.min(9999,Math.max(0,Math.floor(Number(data.start??1))||0));result.first=!!data.first;
 return result
}
function printPageCss(layout){
 const literal=value=>'"'+value.replace(/[\u0000-\u001f\u007f"\\]/g,c=>'\\'+c.charCodeAt(0).toString(16)+' ')+'"';
 const margins=['top','right','bottom','left'].map(k=>layout[k]+'px').join(' ');
 const slots=['header','footer'].filter(k=>layout[k]).map(k=>['@'+(k==='header'?'top':'bottom')+'-'+layout[k+'Align'],layout[k]==='#'?'counter(page)':literal(layout[k]),k]);
 const box=([slot,value,k])=>slot+'{content:'+value+';font:15px/1.2 Times New Roman,serif;color:#232323;vertical-align:middle;text-align:'+layout[k+'Align']+'}';
 const first=(layout.start===1?'' :'counter-set:page '+layout.start+';')+(layout.first?slots.map(([slot])=>slot+'{content:none}').join(''):'');
 return '@page{size:A4;margin:'+margins+';'+slots.map(box).join('')+'}'+(first?'@page :first{'+first+'}':'')
}
function pages(){
 const page=paper(),desk=$('.desk'),spread=document.createElement('div'),nav=document.createElement('div'),stack=document.createElement('div');
 stack.className='sheet-stack';spread.className='spread';page.before(stack);stack.append(spread);spread.append(page);
 nav.className='sheets';nav.innerHTML='<button aria-label="Предыдущий лист">‹</button><button class="number" title="Перейти к странице"></button><button aria-label="Следующий лист">›</button>';
 $('footer').prepend(nav);
 const pitch=818,step=1165,mirrors=new Map();
 let total=1,current=0,active=0,z=1,layout,stamp=0,frame=0,followFrame=0;
 const ac=new AbortController(),opts={signal:ac.signal};
 const printStyle=document.createElement('style');printStyle.media='print';document.head.append(printStyle);
 window.addEventListener('beforeprint',()=>{printStyle.textContent=printPageCss(wordLayout(page))},opts);
 window.addEventListener('afterprint',schedulePages,opts);
 const label=document.createElement('div');label.className='page-indicator';desk.before(label);
 function resetLayout(){
 layout=wordLayout(page);
 const printCss=printPageCss(layout);if(printStyle.textContent!==printCss)printStyle.textContent=printCss;
 const bodyWidth=794-layout.left-layout.right,bodyHeight=1123-layout.top-layout.bottom;
 stack.style.setProperty('--page-w',bodyWidth+'px');stack.style.setProperty('--page-h',bodyHeight+'px');
 stack.style.setProperty('--page-t',layout.top+'px');stack.style.setProperty('--page-gap',pitch-bodyWidth+'px');
 stack.style.setProperty('--page-l',layout.left+'px')
 }
 function position(box,n){
 // Keep stable headers, footers and page counters during ordinary typing.
 const key=JSON.stringify([n,total,layout]);
 if(box.layoutKey===key&&box.querySelector(':scope > .sheet-tag'))return;
 box.layoutKey=key;
 box.style.top=n*step+'px';box.style.setProperty('--offset',n*pitch+'px');
 box.querySelectorAll(':scope > .sheet-tag,:scope > .running').forEach(e=>e.remove());
 const tag=document.createElement('div');tag.className='sheet-tag';tag.textContent='Страница '+(n+1)+' из '+total;box.append(tag);
 for(const k of ['header','footer']){
 if(!layout[k]||(n===0&&layout.first))continue;
 const line=document.createElement('div');line.className='running';line.textContent=layout[k]==='#'?String(n+layout.start):layout[k];line.style.textAlign=layout[k+'Align'];
 line.style.left=layout.left+'px';line.style.right=layout.right+'px';
 const inset=Math.max(1,layout[k==='header'?'top':'bottom']/2-10)+'px';
 if(k==='header')line.style.top=inset;
 // The spread includes the divider, but the footer belongs to the white sheet.
 else line.style.bottom='calc(var(--sheet-divider-height, 42px) + '+inset+')';
 box.append(line)
 }
 }
 function mirror(n){
 let box=mirrors.get(n);
 if(!box){
 box=document.createElement('div');box.className='spread replica';box.setAttribute('aria-hidden','true');box.dataset.page=n;
 stack.append(box);mirrors.set(n,box)
 }
 if(box.generation===stamp)return;
 const clone=page.cloneNode(true);clone.contentEditable='false';clone.removeAttribute('aria-label');clone.classList.add('page-copy');
 box.replaceChildren(clone);position(box,n);box.generation=stamp
 }
 function renderVisible(){
 if(!stack.isConnected)return;
 const start=Math.max(0,Math.floor((desk.scrollTop-40)/(step*z))),end=Math.min(total-1,Math.floor((desk.scrollTop+desk.clientHeight+50)/(step*z)));
 for(const [n,box] of mirrors)if(n===active||n<start||n>end){box.remove();mirrors.delete(n)}
 for(let n=start;n<=end;n++)if(n!==active)mirror(n)
 }
 function activate(n){
 if(n===active)return;
 active=n;position(spread,n);renderVisible()
 }
 function locate(){
 const top=desk.scrollTop,mid=top+Math.min(desk.clientHeight/2,step*z*.48);
 current=Math.max(0,Math.min(total-1,Math.floor(mid/(step*z))));
 const counter='А4 · '+(current+1)+' / '+total;
 if(nav.children[1].textContent!==counter){
  nav.children[1].textContent=counter;
  label.textContent='Стр. '+(current+1)+' из '+total;
  nav.firstChild.disabled=current===0;nav.lastChild.disabled=current===total-1;
 }
 renderVisible()
 }
 function move(index){
 const n=Math.max(0,Math.min(total-1,index));
 desk.scrollTo({top:n*step*z,behavior:'instant'});locate()
 }
 nav.firstChild.onclick=()=>move(current-1);nav.lastChild.onclick=()=>move(current+1);
 nav.children[1].onclick=async()=>{if(total<2)return;const [n]=await ask('Перейти к странице','','Перейти',[['Номер страницы',current+1,'number',total]])||[];if(n)move(+n-1)};
 function scale(){
 const old=current,mode=$('#zoom')?.value||'Авто';
 z=mode==='Авто'?Math.max(.25,Math.min(1.32,(desk.clientWidth-28)/794)):parseFloat(mode)/100;
 stack.style.zoom=z;spread.measure();move(old)
 }
 spread.measure=()=>{
 if(!spread.isConnected)return;
 resetLayout();positionTabs(page);stamp++;
 const bodyWidth=794-layout.left-layout.right;
 total=Math.max(1,Math.round((page.scrollWidth-bodyWidth)/pitch)+1);
 active=Math.min(active,total-1);
 stack.style.height=(total*step)+'px';position(spread,active);locate()
 };
 if($('#zoom'))$('#zoom').onchange=scale;
 function follow(){
 if(!doc||document.activeElement!==page||composing)return;
 const r=editorRange();if(!r?.collapsed)return;
 let rect=r.getBoundingClientRect();
 if(!rect.height){const n=anchorElement();if(n===page||!n)return;rect=n.getBoundingClientRect()}
 const view=desk.getBoundingClientRect(),base=spread.getBoundingClientRect();
 const n=active+Math.floor((rect.left-base.left+4)/(pitch*z));
 if(n!==active&&n>=0&&n<total){activate(n);rect=r.getBoundingClientRect()}
 if(rect.height&&(rect.top<view.top||rect.bottom>view.bottom))desk.scrollTop+=rect.top-view.top-view.height*.4
 }
 function hit(e){
 const box=e.target.closest('.replica');if(!box)return;
 if(e.type==='pointerdown'&&page.isContentEditable)e.preventDefault();
 const n=Number(box.dataset.page);activate(n);
 if(!doc||!page.isContentEditable)return;
 const x=e.clientX,y=e.clientY;
 let r=document.caretRangeFromPoint?.(x,y);
 if(!r&&document.caretPositionFromPoint){const pos=document.caretPositionFromPoint(x,y);if(pos){r=document.createRange();r.setStart(pos.offsetNode,pos.offset);r.collapse(true)}}
 if(r&&page.contains(r.startContainer)){
 typingFont='';fontSnapshot=null;page.focus({preventScroll:true});setSelection(r);
 if(e.type==='pointerdown')stack.addEventListener('pointerup',()=>{if(document.activeElement!==page&&page.contains(r.startContainer)){page.focus({preventScroll:true});setSelection(r)}},{once:true,signal:ac.signal})
 }
 }
 stack.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')hit(e)},opts);
 stack.addEventListener('click',hit,opts);
 page.addEventListener('load',schedulePages,{...opts,capture:true});
 function scheduleFollow(){
  if(!followFrame)followFrame=requestAnimationFrame(()=>{followFrame=0;follow()})
 }
 page.addEventListener('input',()=>{schedulePages();scheduleFollow()},opts);
 document.addEventListener('selectionchange',scheduleFollow,opts);
 document.fonts.addEventListener('loadingdone',schedulePages,opts);
 desk.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;locate()})},{...opts,passive:true});
 let width=desk.clientWidth;
 const observer=new ResizeObserver(()=>{if(desk.clientWidth!==width){width=desk.clientWidth;scale()}else locate()});observer.observe(desk);scale();
 return ()=>{ac.abort();observer.disconnect();printStyle.remove();cancelAnimationFrame(frame);cancelAnimationFrame(followFrame);mirrors.clear()}
}
function startSession(){
 baseline=snap();collision=null;composing=lockedOut=false;window.writerDirty=false;
 const stopDrafts=beginDraftSession(doc);
 const resolve=document.createElement('button');resolve.id='resolve';resolve.textContent='Сравнить';resolve.hidden=true;resolve.onclick=resolveConflict;$('#status').after(resolve);
 if(guestKey){
 $('#share').hidden=true;$('#back').hidden=true;
 $('#title').title='Гостевое редактирование';status('Гостевой доступ');
 }
 paper().oncompositionstart=()=>{composing=true};paper().oncompositionend=()=>{composing=false;change()};
 const stopPages=pages(),interval=setInterval(refreshRemote,2400);document.addEventListener('visibilitychange',refreshRemote);
 const previous=root.onwriterleave;
 root.onwriterleave=()=>{stopDrafts();clearInterval(interval);document.removeEventListener('visibilitychange',refreshRemote);stopPages();previous?.();clearTimeout(timer)};
}
function pageBreak(){
 cmd('insertHTML','<hr class="page-break"><p><br></p>');schedulePages();
}

window.onbeforeunload=e=>{if(window.writerDirty){e.preventDefault();e.returnValue=true}};
function restoreRange(){
 paper().focus();if(!range||!paper().contains(range.commonAncestorContainer))return;
 const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
}
function cmd(k,v){if(k==='removeFormat')typingFont='';restoreRange();document.execCommand(k,false,v);change()}
const fontGroups={
 'Основные':'Times New Roman|Arial|Georgia|Inter|Literata|Verdana|Courier New',
 'Без засечек':'Roboto|Arimo|Open Sans|Montserrat|Manrope|Nunito|Nunito Sans|Rubik|Raleway|Ubuntu|PT Sans|PT Sans Narrow|PT Sans Caption|Fira Sans|Fira Sans Condensed|Noto Sans|Source Sans 3|IBM Plex Sans|Exo 2|Oswald|Roboto Condensed|Mulish|Jost|Golos Text|Onest|Commissioner|Comfortaa|Didact Gothic|Cuprum|Play|Wix Madefor Display',
 'С засечками':'PT Serif|PT Serif Caption|Merriweather|Lora|Noto Serif|Source Serif 4|Roboto Slab|Playfair Display|EB Garamond|Cormorant Garamond|Cormorant|Bitter|IBM Plex Serif|Tinos|Vollkorn|Old Standard TT|Oranienbaum|Prata|Spectral|Alice|Brygada 1918',
 'Рукописные':'Caveat|Marck Script|Pacifico|Bad Script|Neucha|Pangolin|Comforter|Great Vibes|Lobster',
 'Для заголовков':'Russo One|Unbounded|Yeseva One|Amatic SC|Balsamiq Sans|Poiret One|Stalinist One|Pattaya|Philosopher',
 'Моноширинные':'Roboto Mono|JetBrains Mono|IBM Plex Mono|Fira Code|Ubuntu Mono|Cousine|Source Code Pro|PT Mono'
};
const fonts=Object.values(fontGroups).join('|').split('|'),loadedFonts=new Set(fontGroups['Основные'].split('|'));
const familyName=s=>s.split(',')[0].replace(/["']/g,'').trim();
function loadFamily(name){
 if((!fonts.includes(name)&&!['Carlito','Caladea'].includes(name))||loadedFonts.has(name))return;
 loadedFonts.add(name);
 const link=document.createElement('link');link.rel='stylesheet';
 link.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(name).replaceAll('%20','+')+'&display=swap';
 link.onerror=()=>{loadedFonts.delete(name);link.remove()};
 document.head.append(link)
}
function loadUsedFonts(scope=paper()){
 scope.querySelectorAll('font[face],[style]').forEach(n=>(n.style.fontFamily||n.getAttribute('face')||'').split(',').slice(0,2).forEach(f=>loadFamily(familyName(f))))
}
const pathsExtra={
 tabs:'M3 7h3m3 0h1m3 0h1m3 0h1M3 17h13m-4-4 4 4-4 4M20 4v16',
 bold:'M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z',
 italic:'M10 4h9M5 20h9M15 4 9 20',
 underline:'M6 4v7a6 6 0 0 0 12 0V4M4 21h16',
 strikeThrough:'M18 7c0-5-12-5-12 0 0 2 2 3 5 4M6 17c1 5 13 4 12-1 0-1-1-2-2-2M3 12h18',
 insertUnorderedList:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
 insertOrderedList:'M10 6h11M10 12h11M10 18h11M3 5l2-1v5m-2 6c0-2 4-2 3 0l-3 4h4',
 align:'M3 5h18M3 10h12M3 15h18M3 20h10',
 spacing:'M5 4v16M2 7l3-3 3 3M2 17l3 3 3-3M12 5h9M12 12h9M12 19h9',
 ink:'M5 18 12 3l7 15M8 13h8',marker:'m5 13 10-10 5 5-10 10H6l-2-2zM7 11l5 5',
 erase:'m4 12 9-9 8 8-9 9H8l-6-6zM8 8l8 8M12 20h9',
 format:'M3 5h14M10 5v15M4 5v3M17 5v3M7 20h6M16 15h6m-3-3v6',
 focus:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'
};
Object.assign(paths,pathsExtra);
function anchorElement(){
 const n=range?.startContainer;
 return n&&paper()?.contains(n)?(n.nodeType===1?n:n.parentElement):paper()
}
function setParagraph(prop,value){
 restoreRange();
 let blocks=[...paper().querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,pre,blockquote,td,th')].filter(n=>range?.intersectsNode(n));
 if(!blocks.length){cmd('formatBlock','p');const n=getSelection().anchorNode;blocks=[(n.nodeType===1?n:n.parentElement).closest('p')].filter(Boolean)}
 for(const n of blocks)if(!blocks.some(child=>child!==n&&n.contains(child)))n.style[prop]=value;
 change()
}
let chosenSize=12;
function sizeText(size){
 if(!Number.isFinite(size)||size<6||size>144)return note('Размер от 6 до 144 пт');
 restoreRange();chosenSize=size;
 document.execCommand('styleWithCSS',false,false);
 document.execCommand('fontSize',false,'7');
 convertSizes();change()
}
function convertSizes(size=chosenSize){
 for(const node of paper().querySelectorAll('font[size="7"]')){
 node.removeAttribute('size');node.style.fontSize=size+'pt'
 }
}
function tableTools(){
 const cell=anchorElement()?.closest('td,th');
 if(!cell)return note('Поставьте курсор в ячейку таблицы');
 const row=cell.parentElement,t=row.closest('table'),i=cell.cellIndex;
 function act(fn){fn();range=null;paper().focus();change()}
 function addRow(delta){act(()=>{const r=t.insertRow(row.rowIndex+delta);for(let k=0;k<row.cells.length;k++)r.insertCell().append(document.createElement('br'))})}
 function addCol(delta){act(()=>{for(const r of t.rows)r.insertCell(Math.min(i+delta,r.cells.length)).append(document.createElement('br'))})}
 choices('Таблица',{
 'Строка выше':()=>addRow(0),'Строка ниже':()=>addRow(1),'Столбец слева':()=>addCol(0),'Столбец справа':()=>addCol(1),
 'Выделить строку':()=>act(()=>{for(const c of row.cells)c.style.backgroundColor=c.style.backgroundColor?'':'#f4e3d9'}),
 'Удалить строку':()=>t.rows.length>1?act(()=>row.remove()):note('В таблице осталась одна строка'),
 'Удалить столбец':()=>row.cells.length>1?act(()=>{for(const r of t.rows)r.cells[i]?.remove()}):note('В таблице остался один столбец'),
 'Удалить таблицу':async()=>{if(await ask('Удалить таблицу?','Все строки и столбцы будут удалены.','Удалить',[],true))act(()=>t.remove())}
 })
}
function transformText(fn){
 if(!range||range.collapsed)return note('Сначала выделите текст');
 const nodes=[],walk=document.createTreeWalker(paper(),NodeFilter.SHOW_TEXT);
 let n;while(n=walk.nextNode())if(range.intersectsNode(n))nodes.push([n,n===range.startContainer?range.startOffset:0,n===range.endContainer?range.endOffset:n.length]);
 for(const [node,a,b] of nodes)node.replaceData(a,b-a,fn(node.data.slice(a,b)));
 change()
}
function documentStats(){
 const t=paper().innerText.trim(),words=t.match(/\S+/g)||[];
 const data=[['Слова',words.length],['Знаки с пробелами',t.length],['Без пробелов',t.replace(/\s/g,'').length],['Абзацы',t.split(/\n+/).filter(Boolean).length],['Время чтения',Math.ceil(words.length/200)+' мин'],['Размер',size(new Blob([paper().innerHTML]).size)]];
 modal('Статистика',data.map(([k,v])=>'<div class="metric"><span>'+k+'</span><b>'+v+'</b></div>').join(''))
}
function outline(){
 const hs=[...paper().querySelectorAll('h1,h2,h3,h4,h5,h6')];
 if(!hs.length)return note('Примените стиль заголовка к разделам документа');
 modal('Содержание','<div class="menu"></div>');
 for(const h of hs){
 const b=document.createElement('button');b.style.paddingLeft=(+h.localName[1]*12)+'px';b.textContent=h.textContent||'Без заголовка';
 b.onclick=()=>{dlg.close();h.scrollIntoView({block:'start'});getSelection().collapse(h,0)};dlg.querySelector('.menu').append(b)
 }
}
function insertSymbols(){
 modal('Символы','<div class="symbols"></div>');
 for(const c of [...'«»„“”‘’—–…•№©®™§¶°±×÷≈≠≤≥∞√∑π∆αβγλ→←↑↓↔✓✗★☆☐☑€£₽¥₴²³½¼¾áéíóúñüöäßæəɜʌɑɒɔʊɪɛʃʒθðŋˈˌː']){
 const b=document.createElement('button');b.textContent=c;b.onclick=()=>{dlg.close();cmd('insertText',c)};dlg.querySelector('.symbols').append(b)}
}
function flyout(anchor,label,build){
 document.querySelectorAll('.fly').forEach(p=>p.dispose?.());
 const box=document.createElement('div');box.className='fly';box.setAttribute('role','dialog');box.setAttribute('aria-label',label);box.popover='auto';
 const rect=anchor.getBoundingClientRect(),abort=new AbortController();
 const close=()=>{abort.abort();anchor.setAttribute('aria-expanded','false');box.remove()};
 function item(name,action,where=box){
 const b=document.createElement('button');b.textContent=name;b.onmousedown=e=>e.preventDefault();
 b.onclick=run(()=>{close();return action()});where.append(b);return b
 }
 function heading(text){const el=document.createElement('strong');el.textContent=text;box.append(el)}
 box.dispose=close;build(box,item,heading,close,abort.signal);
 document.body.append(box);anchor.setAttribute('aria-expanded','true');
 if(box.showPopover){box.showPopover();box.ontoggle=e=>{if(e.newState==='closed')close()}}
 else document.addEventListener('pointerdown',e=>{if(!box.contains(e.target))close()},{signal:abort.signal});
 box.style.top=Math.max(5,Math.min(rect.bottom+6,innerHeight-box.offsetHeight-6))+'px';
 box.style.left=Math.max(6,Math.min(rect.left,innerWidth-box.offsetWidth-6))+'px';
 box.onkeydown=e=>{
 if(e.key==='Escape'){e.preventDefault();close();restoreRange()}
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const buttons=[...box.querySelectorAll('button:not([hidden])')],i=buttons.indexOf(document.activeElement);buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()}
 };
 box.querySelector('input,button')?.focus({preventScroll:true});
 const width=innerWidth;window.addEventListener('resize',()=>{if(Math.abs(innerWidth-width)>50)close()},{signal:abort.signal})
}
let typingFont='',fontSnapshot=null;
function editorRange(){
 const sel=getSelection();
 if(!sel?.rangeCount)return null;
 const r=sel.getRangeAt(0);
 return paper()?.contains(r.commonAncestorContainer)?r.cloneRange():null
}
function captureFontRange(){
 fontSnapshot=editorRange()||range?.cloneRange()||null
}
function setSelection(r){
 const sel=getSelection();sel.removeAllRanges();sel.addRange(r);range=r.cloneRange()
}
function selectedRuns(r){
 const runs=[],walker=document.createTreeWalker(paper(),NodeFilter.SHOW_TEXT);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
 if(!r.intersectsNode(n))continue;
 const a=n===r.startContainer?r.startOffset:0,b=n===r.endContainer?r.endOffset:n.length;
 if(b>a)runs.push({n,a,b})
 }
 return runs
}
function currentFace(node){
 return familyName(getComputedStyle(node.nodeType===3?node.parentElement:node).fontFamily)
}
function paintRuns(r,name){
 const runs=selectedRuns(r);if(!runs.length)return r;
 for(const run of runs){
 const {n,a,b}=run;
 if(currentFace(n)===name)continue;
 if(b<n.length)n.splitText(b);
 const text=a?n.splitText(a):n,span=document.createElement('span');
 span.style.fontFamily='"'+name+'"';
 text.before(span);span.append(text);
 run.n=text;run.a=0;run.b=text.length
 }
 const first=runs[0],last=runs.at(-1),result=document.createRange();
 result.setStart(first.n,first.a);result.setEnd(last.n,last.b);return result
}
function applyFamily(name,saved){
 if(!fonts.includes(name)||!paper())return;
 loadFamily(name);
 const page=paper();page.focus({preventScroll:true});
 if(saved&&page.contains(saved.commonAncestorContainer))setSelection(saved);
 const target=editorRange();if(!target)return;
 const empty=target.collapsed,originalText=target.toString();
 typingFont=empty?name:'';
 // Native formatting keeps undo available. Check actual runs for partial or ignored commands.
 try{
 document.execCommand('styleWithCSS',false,true);
 document.execCommand('fontName',false,name)
 }catch{}finally{document.execCommand('styleWithCSS',false,false)}
 if(!empty){
 const actual=editorRange();
 const kept=actual&&!actual.collapsed&&actual.toString()===originalText?actual:target;
 setSelection(paintRuns(kept,name));change()
 }else{
 range=editorRange()||target;
 }
 $('.face span').textContent=name
}
function ensureTypingFont(e){
 if(!typingFont||e.isComposing||!e.inputType?.startsWith('insert')||!e.data)return;
 const r=editorRange();if(!r?.collapsed||r.startContainer.nodeType!==3)return;
 const text=r.startContainer,end=r.startOffset;
 if(currentFace(text)===typingFont||end<e.data.length||text.data.slice(end-e.data.length,end)!==e.data)return;
 const part=r.cloneRange();part.setStart(text,end-e.data.length);
 const result=paintRuns(part,typingFont);result.collapse(false);setSelection(result)
}
function showFamily(){
 if(!range||!paper())return;
 const node=range.collapsed?anchorElement():selectedRuns(range)[0]?.n||anchorElement();
 $('.face span').textContent=(range.collapsed&&typingFont)||currentFace(node)
}
function fontPicker(anchor){
 const saved=fontSnapshot||editorRange()||range?.cloneRange();fontSnapshot=null;
 flyout(anchor,'Выбор шрифта',(box,item,heading,close,signal)=>{
 box.classList.add('font-picker');
 box.innerHTML='<label>'+ico('search')+'<input type="search" placeholder="Поиск среди '+fonts.length+' шрифтов" aria-label="Поиск шрифта"></label><div class="font-list"></div>';
 const list=box.lastChild,input=box.querySelector('input');
 const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){loadFamily(e.target.dataset.family);observer.unobserve(e.target)}},{root:list,rootMargin:'55px'});
 signal.addEventListener('abort',()=>observer.disconnect());
 function draw(){
 observer.disconnect();list.replaceChildren();
 let recent=[];try{recent=JSON.parse(localStorage.getItem('writer-recent-fonts')||'[]').filter(n=>fonts.includes(n))}catch{}
 const filter=input.value.trim().toLowerCase();
 const current=anchor.querySelector('span').textContent;
 for(const [group,names] of Object.entries({'Недавние':recent.join('|'),...fontGroups})){
 const visible=names.split('|').filter(n=>n&&n.toLowerCase().includes(filter));if(!visible.length||filter&&group==='Недавние')continue;
 const caption=document.createElement('strong');caption.textContent=group;list.append(caption);
 for(const name of visible){
 const b=item(name,()=>{applyFamily(name,saved);try{localStorage.setItem('writer-recent-fonts',JSON.stringify([name,...recent.filter(f=>f!==name)].slice(0,5)))}catch{}},list);
 b.dataset.family=name;b.style.fontFamily='"'+name+'",serif';b.innerHTML='<span>'+esc(name)+'</span><span>Аа Бб</span>';if(name===current)b.classList.add('selected');observer.observe(b)
 }}
 if(!list.childElementCount)list.textContent='Шрифт не найден';
 list.scrollTop=0
 }
 input.oninput=draw;input.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};draw()
 })
}
function sizePicker(anchor){
 flyout(anchor,'Размер шрифта',(box,item,heading,close)=>{
 box.classList.add('sizes');heading('Размер в пунктах');
 const input=document.createElement('input');input.type='number';input.min=6;input.max=144;input.step=.5;input.value=Math.round(parseFloat(getComputedStyle(anchorElement()).fontSize)*1.5)/2;
 const set=v=>{sizeText(v);anchor.querySelector('span').textContent=v};
 box.append(input);item('Применить',()=>set(+input.value));input.onkeydown=e=>{if(e.key==='Enter'){close();set(+input.value)}};
 const grid=document.createElement('div');box.append(grid);
 for(const n of [8,9,10,11,12,13,14,15,16,18,20,22,24,26,28,32,36,40,44,48,54,60,72,96])item(n,()=>set(n),grid)
 })
}
function palette(anchor,highlight){
 flyout(anchor,anchor.title,(box,item,heading,close)=>{
 heading(anchor.title);
 const grid=document.createElement('div');grid.className='swatches';box.append(grid);
 function paint(v){cmd(highlight?'hiliteColor':'foreColor',v);anchor.style.setProperty('--ink-color',v)}
 for(const hex of '161616 434343 777777 aaaaaa cccccc eeeeee ffffff 8b1b27 a84415 9a6a00 216343 125d86 39389a 7c3477 d63147 e77337 f0ac26 38a169 3182ce 7657d7 ba4b94 ff8494 ffaa73 ffd955 7dd69f 82c9fa b7a8ff f09ed0 ffccd2 ffdfbe fff3ac c1f2d5 cceaff e0dbff fbd7ee'.split(' ')){
 const b=item('',()=>paint('#'+hex),grid);b.title='#'+hex;b.setAttribute('aria-label',b.title);b.style.backgroundColor=b.title
 }
 item(highlight?'Убрать выделение':'Автоматический цвет',()=>paint(highlight?'transparent':'#232323'));
 const label=document.createElement('label');label.textContent='Свой цвет';const input=document.createElement('input');input.type='color';input.value=highlight?'#fff3ac':'#232323';input.onchange=()=>{close();paint(input.value)};label.append(input);box.append(label)
 })
}
function spacingMenu(anchor){
 flyout(anchor,'Абзац',(box,item,heading)=>{
 item('Табуляция и точки…',tabDialog);heading('Межстрочный интервал');
 const row=document.createElement('div');row.className='segments';box.append(row);
 for(const n of [1,1.15,1.5,2,2.5])item(n,()=>setParagraph('lineHeight',n),row);
 heading('Отступ первой строки');
 item('Красная строка · 1,25 см',()=>setParagraph('textIndent','1.25cm'));item('Без отступа',()=>setParagraph('textIndent','0'));
 heading('После абзаца');
 const space=row.cloneNode(false);box.append(space);for(const n of [0,4,6,8,12,16])item(n+' пт',()=>setParagraph('marginBottom',n+'pt'),space)
 })
}
function edit(d){
 root.onwriterleave?.();doc=d;range=null;typingFont='';fontSnapshot=null;root.className=guestKey?'editor guest-edit':'editor';window.frameElement?.classList.add('editing');window.scrollTo(0,0);
 root.innerHTML=`<header><button id="back" title="Мои документы">←</button><input id="title" class="grow" aria-label="Название документа" maxlength="160" value="${esc(d.title)}"><button id="file">Файл</button><button id="share" class="primary">Поделиться</button></header>
 <div class="strip tools" role="toolbar"></div><div class="desk"><article class="paper" spellcheck="true" contenteditable="true" aria-label="Документ"></article></div>
 <footer class="row"><span class="grow" id="status">Сохранено</span><span id="count"></span><select aria-label="Масштаб" id="zoom">${options(['Авто','75%','90%','100%','125%','150%','175%','200%'],'Авто')}</select></footer>`;
 paper().innerHTML=clean(d.body);convertSizes(36);loadUsedFonts();count();
 $('#title').oninput=change;paper().oninput=e=>{ensureTypingFont(e);convertSizes();change()};
 paper().addEventListener('pointerdown',()=>{typingFont='';fontSnapshot=null});
 paper().addEventListener('keydown',e=>{
 if(e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
 const r=editorRange();if(!r)return;
 e.preventDefault();range=r;
 const block=anchorElement()?.closest('p,h1,h2,h3,h4,li,div');
 const near=block?.previousElementSibling;
 const prior=near?.querySelector('.word-tab[data-leader="dot"]');
 if(prior&&!block.querySelector('.word-tab'))insertTab({...tocStop,pos:+prior.dataset.stop});
 else insertTab({align:'left'});
 return
 }
 if(/^(Arrow|Home|End|Page)/.test(e.key)||(e.ctrlKey||e.metaKey)&&['a','z','y'].includes(e.key.toLowerCase()))typingFont=''});
 $('#title').onfocus=()=>$('#title').select();
 $('#zoom').onchange=e=>{paper().style.zoom=e.target.value==='Авто'?'':e.target.value};
 $('#back').onclick=run(async()=>{await save();if(!window.writerDirty)await home()});
 $('#share').onclick=run(share);
 $('#file').onclick=()=>choices('Файл',{
 'Сохранить':save,...(draftSession?.choices?.length?{'Восстановить черновик':draftChoices}:{}),...(guestKey?{}:{'История версий':historyPanel,'Сохранить копию':()=>create(title()+' — копия',clean(paper().innerHTML),doc.folder)}),
 'Скачать DOCX':()=>download(wordFile(),'docx'),'Текст TXT':()=>download(new Blob([paper().innerText]),'txt'),
 'Печать / PDF':()=>window.print(),
 'Найти и заменить':replaceText,'Статистика':documentStats,'Содержание':outline
 });
 document.onselectionchange=()=>{const s=getSelection();if(s.rangeCount&&paper()?.contains(s.getRangeAt(0).commonAncestorContainer)){
 if(document.activeElement!==paper())return;
 range=s.getRangeAt(0).cloneRange();if(!range.collapsed)typingFont='';
 const css=getComputedStyle(anchorElement());showFamily();points.firstChild.textContent=Math.round(parseFloat(css.fontSize)*1.5)/2;
 for(const b of root.querySelectorAll('[data-command]'))b.classList.toggle('on',document.queryCommandState(b.dataset.command))
 }};
 paper().onpaste=e=>{
 e.preventDefault();
 const t=e.clipboardData.getData('text/plain');
 if(t)cmd('insertText',t);
 else if(e.clipboardData.files.length)note('Для картинки выберите «Вставка → Изображение по ссылке»')
 };
 paper().ondrop=e=>{e.preventDefault();note('Добавить картинку можно только по HTTPS-ссылке')};
 paper().addEventListener('beforeinput',e=>{if(e.inputType==='insertFromDrop'||e.inputType==='insertFromPaste')e.preventDefault()});
 paper().onclick=e=>{if(e.target.tagName==='IMG')choices('Ширина изображения',Object.fromEntries([120,220,360,560].map(n=>[n+' px',()=>{e.target.width=n;change()}])))};
 const bar=$('.tools');
 function tool(label,hint,action){
 let b=document.createElement('button');b.textContent=label;b.title=hint;b.setAttribute('aria-label',hint);b.onmousedown=e=>e.preventDefault();
 if(typeof action==='string')b.dataset.command=action;
 b.onclick=()=>typeof action==='string'?cmd(action):action();bar.append(b);return b
 }
 function group(){const sep=document.createElement('i');sep.className='divider';bar.append(sep)}
 function iconTool(k,hint,action,label='',dropdown=false){
 const b=tool('',hint,action);b.innerHTML=ico(k)+(label?'<span>'+label+'</span>':'')+(dropdown?ico('chevron'):'');if(dropdown)b.setAttribute('aria-haspopup','dialog');return b
 }
 function listTool(key,label,values,fn){
 const b=iconTool(key,label,()=>flyout(b,label,(box,item,heading)=>{heading(label);values.forEach((v,i)=>item(v,()=>fn(i,v)))}),'',true);return b
 }
 iconTool('undo','Отменить · Ctrl+Z','undo');iconTool('redo','Повторить · Ctrl+Y','redo');group();
 const insert=iconTool('plus','Вставка',()=>choices('Вставка',{
 'Табуляция с точками':tabDialog,'Разрыв страницы':pageBreak,'Символы и IPA':insertSymbols,'Время':()=>cmd('insertText',new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})),
 'Задача':()=>cmd('insertText','☐ '),'Неразрывный пробел':()=>cmd('insertText','\u00a0'),
  'Подпись':signature,'Изображение по ссылке':linkedImage,
 'Таблица':async()=>{const [r,c]=await ask('Вставить таблицу','','Вставить',[['Строки',3,'number',30],['Столбцы',3,'number',10]])||[];if(r>0&&r<=30&&c>0&&c<=10)cmd('insertHTML','<table>'+('<tr>'+'<td><br></td>'.repeat(c)+'</tr>').repeat(r)+'</table><p><br></p>')},
 'Ссылка':async()=>{const [u]=await ask('Вставить ссылку','','Вставить',[['Адрес сайта','','url']])||[];if(/^https?:\/\/.+/i.test(u)){if(!range||range.collapsed)cmd('insertHTML','<a href="'+esc(u)+'">'+esc(u)+'</a>');else cmd('createLink',u)}},
 'Дата':()=>cmd('insertText',new Date().toLocaleDateString('ru')),'Линия':()=>cmd('insertHorizontalRule')
 }),'Вставка',true);
 group();
 const style=listTool('format','Стиль',['Обычный текст','Заголовок 1','Заголовок 2','Заголовок 3','Заголовок 4','Цитата','Код'],i=>cmd('formatBlock',['p','h1','h2','h3','h4','blockquote','pre'][i]));
 const face=tool('','Шрифт',()=>fontPicker(face));face.className='face';face.addEventListener('pointerdown',captureFontRange);face.innerHTML='<span>Times New Roman</span>'+ico('chevron');
 const points=tool('','Размер шрифта в пунктах',()=>sizePicker(points));points.className='points';points.innerHTML='<span>12</span>'+ico('chevron');
 group();
 for(const [k,label] of [['bold','Полужирный · Ctrl+B'],['italic','Курсив · Ctrl+I'],['underline','Подчёркнутый · Ctrl+U'],['strikeThrough','Зачёркнутый']])iconTool(k,label,k);
 const ink=iconTool('ink','Цвет текста',()=>palette(ink,false));ink.className='tint';
 const mark=iconTool('marker','Цвет выделения',()=>palette(mark,true));mark.className='tint';mark.style.setProperty('--ink-color','#f9cf65');
 group();
 listTool('align','Выравнивание',['По левому краю','По центру','По правому краю','По ширине'],i=>cmd(['justifyLeft','justifyCenter','justifyRight','justifyFull'][i]));
 const spacing=iconTool('spacing','Интервал и отступы',()=>spacingMenu(spacing),'',true);
 iconTool('tabs','Табуляция с точками',tabDialog);
 iconTool('insertUnorderedList','Маркированный список','insertUnorderedList');
 iconTool('insertOrderedList','Нумерованный список','insertOrderedList');
 group();
 iconTool('link','Добавить ссылку',async()=>{const [u]=await ask('Ссылка','','Вставить',[['Адрес сайта','','url']])||[];if(u&&/^https?:\/\/.+/i.test(u))range&&!range.collapsed?cmd('createLink',u):cmd('insertHTML','<a href="'+esc(u)+'">'+esc(u)+'</a>')});
 iconTool('grid','Изменить таблицу',tableTools);
 iconTool('pen','Текстовая подпись',signature);
 iconTool('erase','Очистить форматирование','removeFormat');
 iconTool('book','Содержание',outline);
 iconTool('search','Найти и заменить',replaceText);
 const more=iconTool('more','Дополнительно',()=>flyout(more,'Дополнительно',(box,item,heading)=>{
 heading('Текст');
 item('ПРОПИСНЫЕ',()=>transformText(t=>t.toLocaleUpperCase()));item('строчные',()=>transformText(t=>t.toLocaleLowerCase()));
 item('Убрать лишние пробелы',()=>transformText(t=>t.replace(/ {2,}/g,' ')));
 for(const [label,k] of [['Верхний индекс','superscript'],['Нижний индекс','subscript'],['Увеличить отступ','indent'],['Уменьшить отступ','outdent'],['Убрать ссылку','unlink'],['Выделить всё','selectAll']])item(label,()=>cmd(k));
 item('Табуляция с точками',tabDialog);heading('Документ');if(!guestKey)item('История версий',historyPanel);item('Статистика',documentStats);item('Содержание',outline);item('Символы и IPA',insertSymbols);
 item('Проверка орфографии · '+(paper().spellcheck?'вкл.':'выкл.'),()=>{paper().spellcheck=!paper().spellcheck;note(paper().spellcheck?'Проверка включена':'Проверка отключена')});
 item('Режим чтения',()=>{paper().contentEditable='false';root.classList.add('reading');$('#resume').hidden=false;note('Для выхода нажмите «Редактировать»')})
 }),'Ещё');
 const resume=document.createElement('button');resume.id='resume';resume.hidden=true;resume.textContent='Редактировать';resume.onclick=()=>{paper().contentEditable='true';root.classList.remove('reading');resume.hidden=true;paper().focus()};$('footer').prepend(resume);
 $('#count').onclick=documentStats;$('#count').title='Статистика';
 $('#back').innerHTML=ico('back');$('#share').innerHTML=ico('link')+'Поделиться';$('#file').innerHTML='Файл'+ico('chevron');
 enhance(root);
 const rail=document.createElement('div');rail.className='rail';bar.before(rail);rail.append(bar);
 const arrows=[-1,1].map(dir=>{
  const b=document.createElement('button');b.className='pan';b.title=dir<0?'Инструменты слева':'Инструменты справа';b.setAttribute('aria-label',b.title);b.innerHTML=ico('chevron');
  b.onmousedown=e=>e.preventDefault();b.onclick=()=>bar.scrollBy({left:dir*Math.max(160,bar.clientWidth*.65),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  rail.append(b);return b
 });
 const syncRail=()=>{const end=bar.scrollWidth-bar.clientWidth;arrows[0].hidden=bar.scrollLeft<2;arrows[1].hidden=end-bar.scrollLeft<2};
 bar.onscroll=syncRail;
 const observer=new ResizeObserver(syncRail);observer.observe(bar);document.fonts.ready.then(syncRail);
 root.onwriterleave=()=>{observer.disconnect();document.querySelectorAll('.fly').forEach(p=>p.dispose?.())};
 bar.onwheel=e=>{if(e.deltaY&&bar.scrollWidth>bar.clientWidth){bar.scrollLeft+=e.deltaY;e.preventDefault()}};
 startSession();document.execCommand('defaultParagraphSeparator',false,'p');paper().focus({preventScroll:true})
}
document.onkeydown=e=>{if(doc&&document.activeElement===paper()&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();pageBreak();return}if(doc&&(e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();run(save)()}};
function replaceText(){
 modal('Замена текста','<input placeholder="Найти" id="from"><input placeholder="Заменить на" id="to"><button id="replace">Заменить всё</button>');
 $('#replace').onclick=()=>{let a=$('#from').value,b=$('#to').value;if(!a)return;
 const walk=document.createTreeWalker(paper(),NodeFilter.SHOW_TEXT);let n,k=0;
 while(n=walk.nextNode()){let parts=n.data.split(a);k+=parts.length-1;if(parts.length>1)n.data=parts.join(b)}
 dlg.close();if(k)change();note('Заменено: '+k)}
}
async function share(){
 if(guestKey)return;
 await save();if(!doc||window.writerDirty)return;
 const activeDocument=doc;let expiry=null;
 try{expiry=await parent.DB.rpc('writer_share_expiries',{p_document:doc.id})}catch{}
 if(doc!==activeDocument)return;
 modal('Доступ по ссылке','<p>Ссылки работают без входа, пока сайт открыт. Новая ссылка на чтение действует 30 дней, на редактирование — 7 дней.</p><div id="accessLinks"></div>');
 for(const [label,description,key,on,off,prefix] of [
 ['Чтение','Просмотр и печать текущей версии.','token','share','noread','#'],
 ['Редактирование','Любой получатель сможет менять название и текст. История и управление доступом остаются у вас.','edit_key','editlink','noedit','#edit=']]){
 const section=document.createElement('section'),deadline=expiry?.[key==='token'?'read':'edit'];
 const expired=!!doc[key]&&deadline&&Date.parse(deadline)<=Date.now(),enabled=!!doc[key]&&!expired;
 const until=deadline?(expired?' Срок ссылки истёк.':' Действует до '+new Date(deadline).toLocaleString('ru')+'.'):'';
 section.innerHTML='<b>'+label+'</b><p>'+description+esc(until)+'</p>'+(enabled?'<input aria-label="'+label+'" readonly>':'')+'<div class="row">'+(enabled?'<button class="copy primary">Копировать</button>':'')+'<button class="toggle">'+(enabled?'Отозвать':'Создать ссылку')+'</button></div>';
 if(enabled){
 const url=section.querySelector('input');url.value=location.href.split(/[?#]/)[0]+prefix+doc[key];url.onclick=()=>url.select();
 section.querySelector('.copy').onclick=async e=>{url.select();try{await navigator.clipboard.writeText(url.value);e.target.textContent='Скопировано'}catch{e.target.textContent='Скопируйте выделенный адрес'}}
 }
 section.querySelector('.toggle').onclick=run(async()=>{
 const active=doc;dlg.close();busyEditor=true;root.inert=true;
 try{
 for(let i=0;i<3;i++){
 try{const next=await rpc(enabled?off:on,{id:active.id,rev:active.rev});if(active!==doc)return;Object.assign(doc,{rev:next.rev,edit_key:next.edit_key,token:next.token});await share();return}
 catch(e){if(!/conflict/.test(e.message)||active!==doc)throw e;const fresh=await rpc('get',{id:active.id});if(doc!==active)return;acceptRemote(fresh)}
 }
 note('Документ изменился. Повторите действие.')
 }finally{busyEditor=false;root.inert=false}
 });
 $('#accessLinks').append(section)
 }
}
async function historyPanel(){
 if(guestKey)return;
 await save();const current=doc;
 const entries=await rpc('history',{id:current.id});if(current!==doc)return;
 modal('История версий','<p>До 20 предыдущих версий в пределах 8 МБ. Автосохранения одного автора за 45 секунд объединяются.</p><div class="menu versions"></div>');
 if(!entries.length)$('.versions').textContent='Пока нет предыдущих версий.';
 for(const v of entries){
 const b=document.createElement('button');
 b.innerHTML=ico('file')+'<span>'+esc(v.title)+'<small>№ '+v.rev+' · '+new Date(v.at).toLocaleString('ru')+' · '+esc(v.by)+' · '+size(v.bytes)+'</small></span>';
 b.onclick=run(async()=>{
 const previous=await rpc('preview',{id:current.id,snapshot:v.rev});if(current!==doc)return;
 modal('Версия № '+v.rev,'<p>'+esc(previous.title)+'</p><article class="version-preview">'+clean(previous.body)+'</article><div class="actions"><button id="past">Назад</button><button id="restore" class="primary">Восстановить</button></div>');
 loadUsedFonts($('.version-preview'));positionTabs($('.version-preview'));$('#past').onclick=run(historyPanel);
 $('#restore').onclick=run(async()=>{
 if(!await ask('Восстановить версию № '+v.rev+'?','Текущий вариант останется в истории. Изменения увидят все, у кого есть ссылка.','Восстановить'))return;
 if(current!==doc||window.writerDirty)return;
 busyEditor=true;root.inert=true;
 try{
 const restored=await rpc('restore',{id:current.id,rev:current.rev,snapshot:v.rev});
 if(current===doc){edit(restored);note('Версия восстановлена')}
 }catch(e){if(/conflict/.test(e.message))note('Есть новые правки. Проверьте их перед восстановлением.');else throw e}
 finally{busyEditor=false;root.inert=false}
 })
 });$('.versions').append(b)
 }
}

async function signature(){
 const [name]=await ask('Текстовая подпись','В документ будет вставлено имя курсивом.','Вставить',[['Имя и фамилия','']])||[];
 if(name)cmd('insertHTML','<i>'+esc(name)+'</i>&nbsp;')
}
async function linkedImage(){
 const [address]=await ask('Изображение по ссылке','Хранится только адрес. При открытии документа браузер загрузит картинку с внешнего сайта. Используйте общедоступную прямую ссылку.','Вставить',[['HTTPS-ссылка','','url']])||[];
 if(!address)return;
 const src=imageURL(address);
 if(!src)return note('Нужна HTTPS-ссылка до 2048 символов без логина и пароля');
 cmd('insertHTML','<img referrerpolicy="no-referrer" alt="Изображение по ссылке" width="420" src="'+esc(src)+'">')
}
function download(blob,ext){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function guest(){
 if(guestKey){
 if(!/^[a-f0-9-]{36}$/i.test(guestKey))throw Error();
 const data=await guestCall('sync');edit(data);return
 }
 const link=location.hash.slice(1);
 if(!/^[a-f0-9-]{36}$/i.test(link))throw Error();
 const res=await fetch(CONFIG.url+'/rest/v1/rpc/writer_read_v1',{method:'POST',headers:{apikey:CONFIG.key,Authorization:'Bearer '+CONFIG.key,'Content-Type':'application/json'},body:JSON.stringify({link}),cache:'no-store'});
 const data=await res.json();if(!res.ok||!data)throw Error();
 document.title=data.title;root.className='public';root.innerHTML='<header><b class="grow">'+esc(data.title)+'</b><small>Только чтение</small><button>Печать / PDF</button></header><div class="desk"><article class="paper">'+clean(data.body)+'</article></div><footer></footer>'; loadUsedFonts();pages();$('button').onclick=()=>window.print()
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
 const files={},layout=wordLayout(paper());let xml='',links='',line='',align='',idx=0,props='',sections='',types='';
 const tw=v=>Math.round((parseFloat(v)||0)*15);
 for(const kind of ['header','footer']){
 const text=layout[kind];if(!text)continue;
 const path=kind+'1.xml';
 links+='<Relationship Id="'+kind+'" Type="'+rel+'/'+kind+'" Target="'+path+'"/>';
 sections+='<w:'+kind+'Reference w:type="default" r:id="'+kind+'"/>';
 types+='<Override PartName="/word/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+kind+'+xml"/>';
 const tag=kind==='header'?'hdr':'ftr';
 files['word/'+path]='<w:'+tag+' xmlns:w="'+base+'wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="'+layout[kind+'Align']+'"/></w:pPr>'+(text==='#'?'<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>':'<w:r><w:t>'+esc(text)+'</w:t></w:r>')+'</w:p></w:'+tag+'>'
 }
 function flush(force=false){
 if(line||force)xml+='<w:p><w:pPr>'+props+'<w:jc w:val="'+align+'"/></w:pPr>'+line+'</w:p>';line=''
 }
 function render(n){
 if(n.nodeType===3){
 const s=getComputedStyle(n.parentElement),color=s.color.match(/\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join('');
 line+='<w:r><w:rPr><w:rFonts w:ascii="'+esc(familyName(s.fontFamily))+'" w:hAnsi="'+esc(familyName(s.fontFamily))+'"/>'+(n.parentElement.closest('s,strike')?'<w:strike/>':'')+(+s.fontWeight>=600?'<w:b/>':'')+(s.fontStyle==='italic'?'<w:i/>':'')+(n.parentElement.closest('u')||s.textDecorationLine?.includes('underline')?'<w:u w:val="single"/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+Math.round(parseFloat(s.fontSize)*1.5)+'"/></w:rPr><w:t xml:space="preserve">'+esc(n.data.replace(/[\x00-\x08\x0b-\x1f\u200b]/g,'')).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r>';return
 }
 if(n.nodeType!==1)return;
 if(n.classList?.contains('word-tab')){line+='<w:r><w:tab/></w:r>';return}
 if(n.tagName==='IMG'){
 const url=imageURL(n.getAttribute('src'));if(!url)return;
 const id=++idx,x=Math.min(n.width||420,590)*9525,y=Math.round(x*(n.naturalWidth?n.naturalHeight/n.naturalWidth:0.65));
 links+='<Relationship Id="i'+id+'" Type="'+rel+'/image" TargetMode="External" Target="'+esc(url)+'"/>';
 line+=`<w:r><w:drawing><wp:inline><wp:extent cx="${x}" cy="${y}"/><wp:docPr id="${id}" name="Picture ${id}"/><a:graphic><a:graphicData uri="${draw}picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:link="i${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${x}" cy="${y}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;return
 }
 if(n.tagName==='HR'&&n.classList.contains('page-break')){line+='<w:r><w:br w:type="page"/></w:r>';return}
 if(n.tagName==='BR'){if(n.parentElement.childNodes.length===1)line+='<w:r><w:t/></w:r>';else line+='<w:r><w:br/></w:r>';return}
 const block=/^(H[1-6]|DIV|P|LI|BLOCKQUOTE|TR|PRE|ARTICLE)$/.test(n.tagName);
 if(block){
 flush();const css=getComputedStyle(n);align=({center:'center',right:'right',justify:'both'})[css.textAlign]||'left';
 const indent=tw(css.textIndent),linePx=parseFloat(css.lineHeight),height=Number.isFinite(linePx)?Math.round(linePx/parseFloat(css.fontSize)*240/1.15):240;
 props=(n.classList.contains('word-next')?'<w:pageBreakBefore/>':'')+tabXML(n,layout)+
 '<w:spacing w:before="'+tw(css.marginTop)+'" w:after="'+tw(css.marginBottom)+'" w:line="'+height+'" w:lineRule="auto"/><w:ind w:left="'+tw(css.marginLeft)+'" w:right="'+tw(css.marginRight)+'" w:'+(indent<0?'hanging':'firstLine')+'="'+Math.abs(indent)+'"/>'
 }
 if(n.tagName==='LI')line+='<w:r><w:t xml:space="preserve">'+(n.parentNode.tagName==='OL'?[...n.parentNode.children].indexOf(n)+1+'. ':'• ')+'</w:t></w:r>';
 if(n.tagName==='TABLE'){
 flush();xml+='<w:tbl><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="888888"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+'<w:gridCol/>'.repeat(n.rows[0]?.cells.length||1)+'</w:tblGrid>';
 for(const row of n.rows){xml+='<w:tr>';for(const cell of row.cells){xml+='<w:tc><w:tcPr>'+(cell.colSpan>1?'<w:gridSpan w:val="'+cell.colSpan+'"/>':'')+'</w:tcPr>';render(cell);flush();if(!xml.endsWith('</w:p>'))xml+='<w:p/>';xml+='</w:tc>'}xml+='</w:tr>'}xml+='</w:tbl>';return
 }
 for(const child of n.childNodes)render(child);if(block)flush()
 }
 render(paper());
 files['[Content_Types].xml']='<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="webp" ContentType="image/webp"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+types+'</Types>';
 files['_rels/.rels']=rels+'<Relationship Id="r1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>';
 files['word/_rels/document.xml.rels']=rels+links+'</Relationships>';
 files['word/document.xml']=`<w:document xmlns:w="${base}wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:wp="${draw}wordprocessingDrawing" xmlns:a="${draw}main" xmlns:pic="${draw}picture"><w:body>${xml}<w:sectPr>${sections}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${layout.top*15}" w:right="${layout.right*15}" w:bottom="${layout.bottom*15}" w:left="${layout.left*15}" w:header="560" w:footer="560"/><w:pgNumType w:start="${layout.start}"/>${layout.first?'<w:titlePg/>':''}</w:sectPr></w:body></w:document>`;
 return zip(files)
}
// Read selected OOXML parts locally. Never fetch external relationships.
async function readWord(buffer){
 const v=new DataView(buffer),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),decode=b=>new TextDecoder().decode(b);
 let end=buffer.byteLength-22;
 while(end>=Math.max(0,buffer.byteLength-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50||u16(end+10)>6000)throw Error('zip');
 const entries=new Map();let cursor=u32(end+16),total=0;
 for(let i=0;i<u16(end+10);i++){
 if(u32(cursor)!==0x02014b50)throw Error('zip');
 const len=u16(cursor+28),name=decode(buffer.slice(cursor+46,cursor+46+len));
 entries.set(name,cursor);cursor+=46+len+u16(cursor+30)+u16(cursor+32)
 }
 async function part(name){
 const p=entries.get('word/'+name);if(p===undefined)return null;
 let pos=u32(p+42);if(u32(pos)!==0x04034b50)throw Error('zip');
 pos+=30+u16(pos+26)+u16(pos+28);
 let stream=new Blob([buffer.slice(pos,pos+u32(p+20))]).stream();
 if(u16(p+10)===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
 else if(u16(p+10)!==0)throw Error('compression');
 const reader=stream.getReader(),chunks=[];
 while(true){const {value,done}=await reader.read();if(done)break;if((total+=value.length)>20971520){await reader.cancel();throw Error('size')}chunks.push(value)}
 const blob=new Blob(chunks),xml=new TextDecoder(new Uint8Array(await blob.slice(0,1).arrayBuffer())[0]===255?'utf-16le':'utf-8').decode(await blob.arrayBuffer());
 if(/<!DOCTYPE/i.test(xml))throw Error('doctype');
 const tree=new DOMParser().parseFromString(xml,'application/xml');
 if(tree.querySelector('parsererror'))throw Error('xml');return tree
 }
 const main=await part('document.xml'),styles=await part('styles.xml'),nums=await part('numbering.xml'),rels=await part('_rels/document.xml.rels'),theme=await part('theme/theme1.xml');
 const all=(e,k)=>Array.from(e?.getElementsByTagNameNS('*',k)||[]),kids=e=>Array.from(e?.children||[]),child=(e,k)=>kids(e).find(c=>c.localName===k);
 const attr=(e,k='val')=>e?.getAttribute('w:'+k)??e?.getAttribute(k)??e?.getAttribute('r:'+k)??null;
 const val=(e,k)=>attr(child(e,k)),on=e=>!!e&&!['off','0','false','none'].includes(attr(e));
 const num=(n,d=0)=>n===null||n===undefined||!Number.isFinite(+n)?d:+n;
 const pt=(n,div=20)=>Math.round(num(n)/div*100)/100+'pt';
 const hex=s=>/^[a-f\d]{6}$/i.test(s)?'#'+s:null;
 const body=all(main,'body')[0];if(!body||all(body,'p').length>25000)throw Error('document');
 const byId=new Map(all(styles,'style').map(n=>[attr(n,'styleId'),n]));
 const normal=[...byId.values()].find(n=>attr(n,'type')==='paragraph'&&attr(n,'default')==='1');
 const refs=new Map(all(rels,'Relationship').map(n=>[attr(n,'Id'),attr(n,'Target')]));
 const themeFonts={};for(const type of ['major','minor'])themeFonts[type]=attr(child(all(theme,type+'Font')[0],'latin'),'typeface');
 const styleCache=new Map(),defaultRun=all(styles,'rPrDefault')[0],defaultPara=all(styles,'pPrDefault')[0];
 function runProps(r){
 const css={};if(!r)return css;
 const f=child(r,'rFonts'),font=attr(f,'ascii')||attr(f,'hAnsi')||themeFonts[attr(f,'asciiTheme')?.slice(0,5)];
 if(font&&/^[\p{L}\d ._-]{1,70}$/u.test(font)){
 const alias=({calibri:'Carlito',cambria:'Caladea','times new roman':'Tinos',arial:'Arimo'})[font.toLowerCase()];
 const fallback=/calibri|aptos|arial|helvetica|tahoma|verdana/i.test(font)?'Arial, sans-serif':/courier|consolas/i.test(font)?'monospace':'"Times New Roman", serif';
 css.fontFamily='"'+font+'", '+(alias?'"'+alias+'", ':'')+fallback
 }
 if(val(r,'sz'))css.fontSize=pt(Math.max(8,Math.min(480,+val(r,'sz'))),2);
 if(child(r,'b'))css.fontWeight=on(child(r,'b'))?'700':'400';
 if(child(r,'i'))css.fontStyle=on(child(r,'i'))?'italic':'normal';
 if(child(r,'u')||child(r,'strike'))css.textDecoration=[on(child(r,'u'))?'underline':'',on(child(r,'strike'))?'line-through':''].join(' ').trim()||'none';
 if(hex(val(r,'color')))css.color=hex(val(r,'color'));
 if(hex(attr(child(r,'shd'),'fill')))css.backgroundColor=hex(attr(child(r,'shd'),'fill'));
 if(val(r,'highlight')&&val(r,'highlight')!=='none')css.backgroundColor=val(r,'highlight');
 if(val(r,'vertAlign'))css.verticalAlign=({superscript:'super',subscript:'sub'})[val(r,'vertAlign')]||'baseline';
 if(on(child(r,'caps')))css.textTransform='uppercase';
 if(on(child(r,'smallCaps')))css.fontVariant='small-caps';
 if(val(r,'spacing'))css.letterSpacing=pt(val(r,'spacing'));
 return css
 }
 function paraProps(p){
 const css={};if(!p)return css;
 const align=val(p,'jc');if(align)css.textAlign=({both:'justify',distribute:'justify',start:'left',end:'right'})[align]||align;
 const space=child(p,'spacing'),indent=child(p,'ind');
 for(const [k,key] of [['before','marginTop'],['after','marginBottom']])if(attr(space,k)!==null)css[key]=pt(attr(space,k));
 if(attr(space,'line'))css.lineHeight=['exact','atLeast'].includes(attr(space,'lineRule'))?pt(attr(space,'line')):String(Math.round(+attr(space,'line')/240*1150)/1000);
 for(const [k,key] of [['left','marginLeft'],['start','marginLeft'],['right','marginRight'],['end','marginRight'],['firstLine','textIndent']])if(attr(indent,k)!==null)css[key]=pt(attr(indent,k));
 if(attr(indent,'hanging'))css.textIndent=pt(-attr(indent,'hanging'));
 if(on(child(p,'keepLines')))css.breakInside='avoid';
 if(on(child(p,'keepNext')))css.breakAfter='avoid';
 if(child(p,'pageBreakBefore'))css.breakBefore=on(child(p,'pageBreakBefore'))?'column':'auto';
 return css
 }
 function style(id,depth=0){
 if(!id||depth>14||!byId.has(id))return {p:{},r:{}};
 if(styleCache.has(id))return styleCache.get(id);
 const s=byId.get(id),parent=style(val(s,'basedOn'),depth+1),p=child(s,'pPr');
 const result={tabs:tabStops(parent.tabs||tabStops([],child(defaultPara,'pPr')),p),p:{...parent.p,...paraProps(p)},r:{...parent.r,...runProps(child(s,'rPr'))},num:child(p,'numPr')||parent.num};
 styleCache.set(id,result);return result
 }
 const baseRun={fontFamily:'"Times New Roman", serif',fontSize:'12pt',...runProps(child(defaultRun,'rPr'))};
 const basePara={marginTop:'0pt',marginBottom:'0pt',lineHeight:'1.15',...paraProps(child(defaultPara,'pPr'))};
 const sect=child(body,'sectPr')||all(body,'sectPr').at(-1),firstSect=all(body,'sectPr')[0]||sect;
 const margins=child(firstSect,'pgMar')||child(sect,'pgMar');
 const layout={};
 for(const k of ['left','right','top','bottom'])layout[k]=Math.max(12,Math.min(225,Math.round(num(attr(margins,k),1134)/15)));
 layout.first=on(child(firstSect,'titlePg'));layout.start=Math.max(0,num(attr(child(sect,'pgNumType'),'start'),1));
 for(const type of ['header','footer']){
 const refsHere=all(body,type+'Reference');
 const ref=refsHere.find(n=>attr(n,'type')==='default')||refsHere[0],path=refs.get(attr(ref,'id'))?.replace(/^\/?word\//,'');
 if(!path||!(/^(header|footer)\d*\.xml$/.test(path)))continue;
 const tree=await part(path);
 const pageField=all(tree,'instrText').some(n=>/\bPAGE\b/i.test(n.textContent))||all(tree,'fldSimple').some(n=>/\bPAGE\b/i.test(attr(n,'instr')));
 layout[type]=pageField?'#':all(tree,'t').map(n=>n.textContent).join('').trim().slice(0,150);
 layout[type+'Align']=val(all(tree,'pPr')[0],'jc')||'center'
 }
 const definitions=new Map(all(nums,'abstractNum').map(n=>[attr(n,'abstractNumId'),n])),lists=new Map(all(nums,'num').map(n=>[attr(n,'numId'),n])),counters=new Map();
 function numbering(n,el){
 const id=val(n,'numId'),level=Math.max(0,Math.min(8,num(val(n,'ilvl')))),list=lists.get(id);if(!list||id==='0')return;
 const def=definitions.get(val(list,'abstractNumId')),lvl=kids(def).find(n=>attr(n,'ilvl')===String(level));if(!lvl)return;
 const counts=counters.get(id)||[];counts.length=level+1;counts[level]=(counts[level]??num(val(lvl,'start'),1)-1)+1;counters.set(id,counts);
 const fmt=val(lvl,'numFmt'),pattern=val(lvl,'lvlText')||'%1.';
 let marker=fmt==='bullet'?'•':pattern.replace(/%([1-9])/g,(_,i)=>String(counts[i-1]||1));
 if(['lowerLetter','upperLetter'].includes(fmt))marker=String.fromCharCode((fmt==='lowerLetter'?97:65)+(counts[level]-1)%26)+'.';
 if(!el.style.marginLeft)el.style.marginLeft=(level+1)*18+'pt';
 if(!el.style.textIndent)el.style.textIndent='-15pt';
 el.append(marker+'\u00a0\u00a0')
 }
 const out=document.createElement('div');
 const meta=document.createElement('span');meta.dataset.wordPage=JSON.stringify(layout);meta.hidden=true;out.append(meta);
 let pending=false,hasContent=false,drawings=0;
 const hardBreak=host=>{const hr=document.createElement('hr');hr.className='page-break';host.append(hr)};
 function paragraph(node,host){
 const pp=child(node,'pPr'),id=val(pp,'pStyle')||attr(normal,'styleId'),s=style(id);
 const heading=/^(?:heading|заголовок)\s*([1-6])/i.exec(val(byId.get(id),'name')||id||'');
 const css={...baseRun,fontWeight:'400',...basePara,...s.r,...s.p,...paraProps(pp)};
 const runDefault={...baseRun,...s.r};
 const top=host===out;
 if(top&&(pending||css.breakBefore==='column')&&hasContent)hardBreak(host);
 if(top)pending=false;delete css.breakBefore;
 const tabs=tabStops(s.tabs||tabStops([],child(defaultPara,'pPr')),pp);
 const tocStyle=/^(?:toc|оглавление|содержание)\s*\d*/i.test(id||'')||/^(?:toc|оглавление|содержание)\s*\d*/i.test(val(byId.get(id),'name')||'');
 let el=null,tab=0,afterBreak=false;
 function start(){
 el=document.createElement(heading?'h'+heading[1]:'p');Object.assign(el.style,css);host.append(el);
 if(afterBreak){el.style.textIndent='0';el.style.marginTop='0'}
 }
 start();numbering(child(pp,'numPr')||s.num,el);
 function brk(){
 if(!top)return;
 if(!el.childNodes.length)el.remove();
 if(host.lastElementChild?.className!=='page-break'&&host.children.length>1)hardBreak(host);
 afterBreak=true;start()
 }
 function inline(container,depth=0){
 if(depth>12)return;
 for(const run of kids(container)){
 if(['hyperlink','smartTag','sdt','sdtContent','ins','fldSimple','customXml'].includes(run.localName)){inline(run,depth+1);continue}
 if(run.localName!=='r')continue;
 const rp=child(run,'rPr');if(on(child(rp,'vanish')))continue;
 const props={...style(val(rp,'rStyle')).r,...runProps(rp)};
 let span=null;
 for(const item of kids(run)){
 const k=item.localName;
 if(k==='br'&&attr(item,'type')==='page'){brk();span=null;continue}
 if(k==='lastRenderedPageBreak'){
 if(top&&!afterBreak&&!child(pp,'pageBreakBefore')&&hasContent&&el.previousElementSibling?.className!=='page-break'){
 if(el.childNodes.length){brk();span=null}else el.classList.add('word-next')
 }
 continue
 }
 if(k==='drawing'||k==='pict'){drawings++;continue}
 if(k==='tab'){
 const available=tabs.filter(t=>t.pos>num(attr(child(pp,'ind'),'left')));
 const right=available.find(t=>t.align==='right'&&t.leader&&t.leader!=='none');
 const stop=(el.textContent.trim()&&right&&(!available[tab]||!available[tab].leader)&&tocStyle)?right:available[tab]||(tocStyle?tocStop:{});
 el.append(tabMark(stop));tab++;span=null;continue
 }
 if(k==='br'||k==='cr'){el.append(document.createElement('br'));span=null;continue}
 if(!['t','noBreakHyphen','softHyphen'].includes(k))continue;
 const text=k==='t'?item.textContent:k==='noBreakHyphen'?'‑':'\u00ad';if(!text)continue;
 if(!span){
 const href=container.localName==='hyperlink'?refs.get(attr(container,'id')):null;
 span=document.createElement(/^https?:\/\//i.test(href||'')?'a':'span');if(span.localName==='a'){span.href=href;span.target='_blank';span.rel='noopener noreferrer'}
 for(const [prop,value] of Object.entries(props))if(value!==runDefault[prop])span.style[prop]=value;
 if(span.style.length||span.localName==='a')el.append(span);else span=el
 }
 span.append(text)
 }
 }
 }
 inline(node);
 if(!el.childNodes.length){
 if(afterBreak)el.remove();
 else {Object.assign(el.style,runProps(child(pp,'rPr')));el.append(document.createElement('br'))}
 }
 if(top){
 hasContent=true;
 const sectHere=child(pp,'sectPr');
 if(sectHere&&!['continuous','nextColumn'].includes(val(sectHere,'type')))pending=true
 }
 }
 function table(tbl,host){
 if(host===out&&pending){hardBreak(host);pending=false}
 const table=document.createElement('table'),pr=child(tbl,'tblPr'),borders=child(pr,'tblBorders');
 const borderless=borders&&kids(borders).every(n=>['nil','none'].includes(attr(n)));
 const widths=kids(child(tbl,'tblGrid')).map(n=>num(attr(n,'w'))),totalWidth=widths.reduce((a,b)=>a+b,0);
 for(const row of kids(tbl).filter(n=>n.localName==='tr')){
 const tr=table.insertRow();let index=0;
 for(const cell of kids(row).filter(n=>n.localName==='tc')){
 const td=tr.insertCell(),settings=child(cell,'tcPr'),span=Math.max(1,Math.min(50,num(val(settings,'gridSpan'),1)));
 if(span>1)td.colSpan=span;
 if(totalWidth&&widths[index])td.style.width=widths.slice(index,index+span).reduce((a,b)=>a+b,0)*100/totalWidth+'%';
 index+=span;
 if(borderless)td.style.border='none';
 td.style.verticalAlign=({center:'middle',bottom:'bottom'})[val(settings,'vAlign')]||'top';
 const shade=hex(attr(child(settings,'shd'),'fill'));if(shade)td.style.backgroundColor=shade;
 for(const p of kids(cell))if(p.localName==='p')paragraph(p,td)
 }}
 host.append(table);hasContent=true
 }
 function blocks(node,depth=0){
 if(depth>12)return;
 for(const c of kids(node)){
 if(c.localName==='p')paragraph(c,out);
 if(c.localName==='tbl')table(c,out);
 if(['sdt','sdtContent','customXml','ins'].includes(c.localName))blocks(c,depth+1)
 }}
 blocks(body);if(!hasContent)throw Error('empty');
 if(drawings)note('Встроенные рисунки пропущены. Можно добавить их по ссылке.');
 return clean(out.innerHTML)
}

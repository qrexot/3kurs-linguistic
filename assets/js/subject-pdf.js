const vendor=new URL('../vendor/subject-pdf/',import.meta.url);
const asset=name=>new URL(name,vendor).href;
const fontNames=['NotoSans-Regular.ttf','NotoSans-Bold.ttf'];
const dayFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const tones={ink:'#262321',muted:'#655953',accent:'#914a34',line:'#dfd3cc',tint:'#f7eee9'};
const downloadIcon='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg>';
let runtime,active;

function loadRuntime(){
 if(runtime)return runtime;
 const script=window.jspdf?.jsPDF?Promise.resolve():new Promise((resolve,reject)=>{
  const element=document.createElement('script');
  element.src=asset('jspdf-4.2.1.umd.min.js');
  element.onload=resolve;element.onerror=()=>{element.remove();reject(new Error('pdf_library'));};
  document.head.append(element);
 });
 const font=name=>fetch(asset(name)).then(r=>{
  if(!r.ok)throw new Error('pdf_font');return r.arrayBuffer();
 }).then(bytes=>{
  const view=new Uint8Array(bytes);let result='';
  for(let p=0;p<view.length;p+=8192)result+=String.fromCharCode(...view.subarray(p,p+8192));
  return result;
 });
 runtime=Promise.all([script,...fontNames.map(font)]).then(([,normal,bold])=>{
  if(!window.jspdf?.jsPDF)throw new Error('pdf_library');
  return {jsPDF:window.jspdf.jsPDF,normal,bold};
 }).catch(error=>{runtime=null;throw error;});
 return runtime;
}

const dateLabel=date=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date??''))return 'Без даты';
 const parsed=new Date(date+'T00:00:00Z');
 return Number.isFinite(+parsed)?dayFormat.format(parsed):'Без даты';
};
const info=row=>[dateLabel(row.lecture_date),row.pair_number>0?row.pair_number+'-я пара':'',/^\d{2}:\d{2}/.test(row.starts_at??'')?row.starts_at.slice(0,5):''].filter(Boolean).join(' · ');
const clean=text=>String(text??'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/\u00a0/g,' ');

function blocks(raw){
 const template=document.createElement('template');
 template.innerHTML=Markdown.render(raw);
 const out=[];
 const inline=n=>{
  if(n.nodeType===3)return n.nodeValue||'';
  if(n.nodeType!==1||n.matches('.md-note-back,script,style'))return '';
  if(n.tagName==='BR')return '\n';
  if(n.tagName==='IMG')return n.getAttribute('alt')||'';
  return [...n.childNodes].map(inline).join('');
 };
 const put=(text,kind='p',indent=0)=>{
  const value=clean(text).trim();
  if(value)out.push({text:value,kind,indent});
 };
 function walk(node,depth=0){
  if(node.nodeType===3){put(node.nodeValue);return;}
  if(node.nodeType!==1||node.matches('.md-note-back,script,style'))return;
  const tag=node.tagName;
  if(/^H[1-6]$/.test(tag)||tag==='SUMMARY'){put(inline(node),'heading');return;}
  if(tag==='P'||tag==='PRE'){put(inline(node));return;}
  if(tag==='TABLE'){
   for(const row of node.rows)put([...row.cells].map(inline).join(' | '));
   return;
  }
  if(tag==='UL'||tag==='OL'){
   let ordinal=Number(node.getAttribute('start'))||1;
   for(const li of node.children){
    if(li.tagName!=='LI')continue;
    const parts=[...li.childNodes].filter(n=>!n.matches?.('ul,ol')).map(n=>inline(n)+(n.tagName==='P'?'\n':'')).join('').trim();
    put((tag==='OL'?(ordinal++)+'. ':'• ')+parts,'p',Math.min(depth+1,4)*4);
    [...li.children].filter(n=>n.matches('ul,ol')).forEach(n=>walk(n,depth+1));
   }
   return;
  }
  if(node.matches('div,section,article,aside,details,blockquote,figure,dl')){
   [...node.childNodes].forEach(n=>walk(n,depth));return;
  }
  put(inline(node));
 }
 [...template.content.childNodes].forEach(n=>walk(n));
 return out.length?out:clean(raw).split(/\n\s*\n/).map(text=>({text,kind:'p',indent:0}));
}

export async function renderSubjectPdf(title,rows,progress=()=>{},isCurrent=()=>true){
 const {jsPDF,normal,bold}=await loadRuntime();
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
 fontNames.forEach((name,i)=>{
  doc.addFileToVFS(name,i?bold:normal);doc.addFont(name,'Noto',i?'bold':'normal');
 });
 doc.setProperties({title:title+' — полные транскрипции',subject:'AGU Notes — полные транскрипции',creator:'AGU Notes'});
 doc.setDisplayMode('fullwidth','continuous','UseNone');
 const left=20,right=190,top=25,bottom=273;
 const indexes=[];
 const style=(size,weight='normal',color=tones.ink)=>{doc.setFont('Noto',weight);doc.setFontSize(size);doc.setTextColor(color);};
 const wrap=(text,width)=>clean(text).split('\n').flatMap(line=>line?doc.splitTextToSize(line,width):['']);
 const multiline=(lines,x,y,step)=>{for(const line of lines){if(line)doc.text(line,x,y);y+=step;}return y;};
 const rule=(y)=>{doc.setDrawColor(tones.line);doc.setLineWidth(.25);doc.line(left,y,right,y);};
 const header=label=>{
  style(8,'bold',tones.accent);doc.text('AGU NOTES',left,15);
  style(8,'normal',tones.muted);
  doc.text(wrap(label,115)[0]||'',right,15,{align:'right'});
  rule(19);
 };
 const fresh=label=>{doc.addPage();header(label);return top;};
 let y=32;
 doc.setFillColor(tones.accent);doc.roundedRect(left,19,12,1.5,.75,.75,'F');
 style(9,'bold',tones.accent);doc.text('AGU NOTES  /  ПОДБОРКА ПО ПРЕДМЕТУ',left,y);
 y+=14;
 style(25,'bold');y=multiline(wrap(title,right-left),left,y,10);
 style(12,'normal',tones.muted);doc.text('Полные транскрипции',left,y+2);
 style(10,'normal',tones.muted);
 const dates=rows.map(r=>r.lecture_date).filter(Boolean);
 const range=dates.length?(dates[0]===dates.at(-1)?dateLabel(dates[0]):dateLabel(dates[0])+' — '+dateLabel(dates.at(-1))):'Без дат';
 y=multiline(wrap(range,right-left),left,y+10,5)+5;
 rule(y);y+=10;
 style(13,'bold');doc.text('Содержание',left,y);y+=9;

 for(const row of rows){
  style(10,'bold');
  const lines=wrap(row.title||'Лекция',right-left-20);
  const height=lines.length*4.8+10;
  if(y+height>bottom){y=fresh('Содержание')+3;style(13,'bold');doc.text('Содержание · продолжение',left,y);y+=9;}
  const index={page:doc.getNumberOfPages(),y,height};indexes.push(index);
  style(10,'bold');multiline(lines,left,y,4.8);
  style(8.5,'normal',tones.muted);doc.text(info(row),left,y+lines.length*4.8);
  y+=height;
 }

 for(let n=0;n<rows.length;n++){
  if(!isCurrent())throw new DOMException('Cancelled','AbortError');
  const row=rows[n],lectureTitle=row.title||'Лекция';
  progress(n+1,rows.length);
  // Give progress and the close button a chance to update even for large subjects.
  await new Promise(resolve=>setTimeout(resolve,0));
  if(!isCurrent())throw new DOMException('Cancelled','AbortError');
  y=fresh(title)+8;
  const page=doc.getNumberOfPages();
  const entry=indexes[n];
  doc.setPage(entry.page);
  style(9,'bold',tones.accent);doc.text(String(page),right,entry.y,{align:'right'});
  doc.link(left,entry.y-4,right-left,entry.height,{pageNumber:page});
  doc.setPage(page);
  style(10,'bold',tones.accent);doc.text(info(row),left,y);y+=11;
  style(19,'bold');y=multiline(wrap(lectureTitle,right-left),left,y,8)+2;
  rule(y);y+=9;
  for(const item of blocks(row.full_text)){
   const heading=item.kind==='heading',lineHeight=heading?5.5:5.05;
   const set=()=>style(heading?12:10.5,heading?'bold':'normal');
   set();
   const lines=wrap(item.text,right-left-item.indent);
   if(y+(heading?lineHeight*2:lineHeight)>bottom){y=fresh(lectureTitle);set();}
   for(const line of lines){
    if(y>bottom){y=fresh(lectureTitle);set();}
    if(line)doc.text(line,left+item.indent,y);
    y+=lineHeight;
   }
   y+=heading?3:2.2;
  }
 }
 const pages=doc.getNumberOfPages();
 const site=new URL('./',location.href);
 const footer=site.protocol==='https:'?'AGU Notes · '+site.host+site.pathname.slice(0,-1):'AGU Notes';
 for(let i=1;i<=pages;i++){
  doc.setPage(i);rule(281);
  style(8,'normal',tones.muted);
  doc.text(footer,left,286.5);
  doc.text(i+' / '+pages,right,286.5,{align:'right'});
 }
 return doc.output('blob');
}

async function transcripts(id,allowed){
 const rows=[];
 // Pull only the selected subject and the full-transcript column. Never read drafts or the alternate lecture text.
 for(let offset=0;;offset+=24){
  if(!allowed())throw new DOMException('Cancelled','AbortError');
  const query='select=id,title,lecture_date,pair_number,starts_at,full_text&subject_id=eq.'+encodeURIComponent(id)+
    '&published=eq.true&deleted_at=is.null&presentation_mode=eq.standard&full_text=not.is.null&order=lecture_date.asc.nullslast,pair_number.asc.nullslast,starts_at.asc.nullslast,id.asc&limit=24&offset='+offset;
  const batch=await DB.select('lectures',query);
  if(!Array.isArray(batch))throw new Error('pdf_records');
  rows.push(...batch.filter(row=>typeof row.full_text==='string'&&row.full_text.trim()));
  if(batch.length<24)return rows;
 }
}
export function closeSubjectPdf(){active?.close();}

export function openSubjectPdf({subject,trigger,allowed,visible=allowed}){
 if(!visible()||!subject?.id)return;
 closeSubjectPdf();
 const keyboard=trigger?.matches(':focus-visible')===true;
 const dialog=document.createElement('dialog');
 dialog.className='subject-pdf-dialog';dialog.setAttribute('aria-labelledby','subject-pdf-title');
 dialog.innerHTML=`
  <div class="subject-pdf-card">
    <header class="subject-pdf-head">
      <h2 id="subject-pdf-title">Транскрипции в PDF</h2>
      <button class="subject-pdf-close" type="button" aria-label="Закрыть"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    </header>
    <div class="subject-pdf-body">
      <strong class="subject-pdf-name"></strong>
      <p class="subject-pdf-status" role="status" aria-live="polite"></p>
      <div class="subject-pdf-locked" hidden>
        <span class="subject-pdf-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>
        <div><h3>Скачивание недоступно</h3><p>Для этого аккаунта отключено копирование текста.</p></div>
      </div>
    </div>
    <footer class="subject-pdf-footer" hidden>
      <a class="subject-pdf-action subject-pdf-ready" download hidden>${downloadIcon}<span>Скачать PDF</span></a>
      <div class="subject-pdf-alternatives" hidden>
        <a class="subject-pdf-secondary" target="_blank" rel="noopener" aria-label="Открыть PDF в новой вкладке">Открыть PDF</a>
        <button class="subject-pdf-secondary subject-pdf-share" type="button" hidden>Поделиться</button>
      </div>
      <button class="subject-pdf-action subject-pdf-done" type="button" hidden>Понятно</button>
      <button class="subject-pdf-action subject-pdf-retry" type="button" hidden>Повторить</button>
    </footer>
  </div>`;
 const $=selector=>dialog.querySelector(selector);
 const status=$('[role=status]'),footer=$('footer'),ready=$('.subject-pdf-ready'),alternatives=$('.subject-pdf-alternatives');
 const preview=alternatives.querySelector('a'),share=$('.subject-pdf-share'),done=$('.subject-pdf-done'),retry=$('.subject-pdf-retry');
 const notice=$('.subject-pdf-locked');
 $('.subject-pdf-name').textContent=subject.name;
 let file,urls=[],used=false,run=0,busy=false;
 function clear(){
  const revoke=urls;urls=[];file=null;
  if(used)setTimeout(()=>revoke.forEach(url=>URL.revokeObjectURL(url)),120000);
  else revoke.forEach(url=>URL.revokeObjectURL(url));
  used=false;ready.removeAttribute('href');preview.removeAttribute('href');
  ready.hidden=true;alternatives.hidden=true;share.hidden=true;
 }
 function deny(){
  clear();status.textContent='';notice.hidden=false;footer.hidden=false;
  retry.hidden=true;done.hidden=false;
  if(dialog.open&&keyboard)done.focus({preventScroll:true});
 }
 function message(text,canRetry=false){
  status.textContent=text;
  retry.hidden=!canRetry;done.hidden=canRetry;footer.hidden=false;
 }
 function verifyLink(event){
  if(!allowed()||!urls.length){event.preventDefault();deny();return;}
  used=true;
 }
 ready.onclick=verifyLink;preview.onclick=verifyLink;
 share.onclick=async()=>{
  if(!allowed()||!file){deny();return;}
  try{await navigator.share({files:[file]});}
  catch(error){
   if(dialog.open&&error.name!=='AbortError')status.textContent='Не получилось открыть меню. Попробуй «Открыть PDF» или «Скачать PDF».';
  }
 };
 async function prepare(){
  if(busy||!dialog.open)return;
  if(!allowed()){deny();return;}
  const token=++run,live=()=>token===run&&dialog.open&&allowed();
  busy=true;
  clear();notice.hidden=true;done.hidden=true;retry.hidden=true;footer.hidden=true;
  dialog.setAttribute('aria-busy','true');
  status.textContent='Загружаем транскрипции…';
  const permission=async()=>{const access=await VisitorAccess.status();return allowed()&&!!access?.allowed&&access.copy_disabled!==true;};
  try{
   if(!await permission()){if(dialog.open&&token===run)deny();return;}
   const rows=await transcripts(subject.id,live);
   if(!live())return;
   if(!rows.length){message('У этого предмета пока нет полных транскрипций.');return;}
   const blob=await renderSubjectPdf(subject.name,rows,(i,n)=>{
    status.textContent='Собираем PDF: '+i+' из '+n+'…';
   },live);
   if(!live())return;
   if(!await permission()){if(dialog.open&&token===run)deny();return;}
   if(!live())return;
   const filename=(subject.name.replace(/[\\/:*?"<>|]/g,' ').trim().slice(0,90)||'Предмет')+' — полные транскрипции.pdf';
   // Separate the attachment from the preview. A PDF URL may open a viewer on
   // some embedded/mobile browsers even when a download is requested.
   preview.href=URL.createObjectURL(blob);urls.push(preview.href);
   const delivery=new Blob([blob],{type:'application/octet-stream'});
   ready.href=URL.createObjectURL(delivery);urls.push(ready.href);
   ready.download=filename;
   try{
    if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
     const candidate=new File([blob],filename,{type:'application/pdf'});
     if(navigator.canShare({files:[candidate]})){file=candidate;share.hidden=false;}
    }
   }catch{}
   ready.hidden=false;alternatives.hidden=false;footer.hidden=false;
   const word={one:'транскрипция',few:'транскрипции',many:'транскрипций'}[new Intl.PluralRules('ru').select(rows.length)]||'транскрипций';
   status.textContent='PDF готов · '+rows.length+' '+word;
   if(keyboard)ready.focus({preventScroll:true});
  }catch(error){
   if(live()&&error.name!=='AbortError')message('Не удалось подготовить PDF. Попробуй ещё раз.',true);
  }finally{
   if(token===run){busy=false;dialog.removeAttribute('aria-busy');}
  }
 }
 $('.subject-pdf-close').onclick=done.onclick=()=>dialog.close();
 retry.onclick=()=>void prepare();
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{
  run++;clear();dialog.remove();if(active===dialog)active=null;
  if(trigger?.isConnected)trigger.focus({preventScroll:true});
 });
 document.body.append(dialog);active=dialog;dialog.showModal();
 if(allowed())void prepare();else deny();
}

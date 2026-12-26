(()=>{
const dialog=document.createElement('dialog');
dialog.style.cssText='background:#222;color:#eee;border:1px solid #444;border-radius:18px;padding:24px;width:min(390px,82vw);box-sizing:border-box';
dialog.innerHTML='<form method="dialog"><button class="btn ghost btn-sm" style="float:right">Закрыть</button></form><h3>Открытая ссылка</h3><p>Любой, у кого есть ссылка, увидит название предмета и опубликованную версию этой лекции со всеми доступными разделами и сканами. Ссылку можно переслать.</p><input readonly aria-label="Ссылка" style="width:100%;margin-bottom:16px"><div class="row" style="flex-wrap:wrap"><button class="btn" data-act="create">Создать ссылку</button><button class="btn" data-act="copy">Скопировать</button><button class="btn ghost" data-act="revoke">Отключить</button></div><p role="status"></p>';
document.body.append(dialog);
const input=dialog.querySelector('input'),status=dialog.querySelector('[role=status]'),buttons=dialog.querySelectorAll('[data-act]');
let busy=false;
async function run(action){
 if(busy)return;
 if(action==='copy'){try{await navigator.clipboard.writeText(input.value);status.textContent='Ссылка скопирована'}catch{input.select();status.textContent='Скопируйте выделенную ссылку'}return}
 busy=true;status.textContent='Подождите…';input.hidden=true;
 buttons.forEach(b=>b.style.display='none');
 try{
 const token=await DB.rpc('manage_read_link',{p_id:new URLSearchParams(location.search).get('id'),p_action:action});
 input.value=token?new URL('../share.html#'+token,location.href).href:'';
 input.hidden=!token;
 buttons.forEach(b=>b.style.display=(b.dataset.act==='create'?!token:!!token)?'':'none');
 status.textContent=token?'Ссылка активна до отключения или снятия с публикации.':'Доступ по ссылке закрыт.';
 }catch{status.textContent='Не удалось проверить доступ. Убедитесь, что лекция опубликована, и повторите попытку.'}finally{busy=false}
}
buttons.forEach(b=>b.onclick=()=>run(b.dataset.act));
function sync(){
 const badge=document.getElementById('status-badge');if(!badge)return;
 let button=document.getElementById('share-lecture');
 if(!button){button=document.createElement('button');button.type='button';button.id='share-lecture';button.className='btn ghost btn-sm';button.textContent='Открытая ссылка';badge.after(button);button.onclick=()=>{dialog.showModal();run('status')}}
 button.style.display=badge.classList.contains('published')?'':'none';
}
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});sync();
})();
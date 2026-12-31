'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const mock=`
window.calls=[];
window.DB={
 session:{user:{id:'demo'}},ensureVisitor:async()=>{},profile:async()=>({blocked:false}),
 request:async p=>{if(p.includes('/sign/')){calls.push('sign');return {signedURL:'/test.png'}}return {paused:false}},
 rpc:async (name,args)=>{
  calls.push(name);
  switch(name){
   case 'section_status':return Object.fromEntries('library subjects archive chats saved vault docs transfer together privacy'.split(' ').map(k=>[k,{reason:'',rev:1}]));
   case 'reader_access_status':return {allowed:true,admin:true};
   case 'my_name_requirement':return false;
   case 'upsert_device':return {device_id:'test'};
   case 'chat_handle':return 'demo';
   case 'chat_display_status':case 'chat_avatars':return {};
   case 'transfer_link':return {id:'demo'};
   default:return [];
  }
 },
 select:async (table,query)=>{
  calls.push(table);
  const q=new URLSearchParams(query);
  if(table==='subjects')return [{id:'test',name:'Язык'}];
  if(table==='lecture_catalog_compact'){
   const offset=Number(q.get('offset')),limit=Number(q.get('limit'));
   return window.fixtures.slice(offset,offset+limit);
  }
  if(table==='site_about')return [{title:'О сайте',body:'Материалы'}];
  if(table==='lectures')return [{...fixtures[0],lecture_text:'Лекция',extra_text:'Описание',extra_images:Array.from({length:20},(_,i)=>({path:'abc/'+i+'.jpg'}))}];
  return [];
 }
};
`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:740},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(6000);
  const errors=[],resources=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.fixtures=Array.from({length:813},(_,i)=>({
    id:'id'+i,short_id:i+1,title:'Занятие '+i,subject_id:'test',has_task:i%2===0,
    lecture_date:new Date(Date.UTC(2026,11,31-Math.floor(i/3))).toISOString().slice(0,10),
    pair_number:(i%3)+1
   }));
  });
  await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='localhost')return route.abort();
   resources.push(url.pathname);
   if(url.pathname.endsWith('/api.js'))return route.fulfill({contentType:'application/javascript',body:mock});
   return route.fulfill({path:path.join(__dirname,'..',url.pathname)});
  });
  await p.goto('http://localhost/index.html');
  await p.locator('body:not(.awaiting-access) .lecture-row').first().waitFor({state:'attached'});
  assert(!resources.some(src=>/\/(chats|chat-controls|transfer|together)\.(css|js)$/.test(src)));
  assert(await p.evaluate(()=>Boolean(window.PrivateCalls&&window.VoiceLab)));
  assert.equal(await p.evaluate(()=>calls.filter(n=>n==='lecture_catalog_compact').length),2);
  const sample=()=>p.evaluate(()=>[...document.querySelectorAll('#list .month-heading,#list .date-group')].map(node=>[node.open||false,node.textContent]));
  for(const order of ['new','old']){
   await p.evaluate(order=>{
    const sort=document.getElementById('sort');sort.value=order;sort.dispatchEvent(new Event('change'));
    window.first=document.querySelector('.lecture-row');document.querySelector('.date-group').open=false;
   },order);
   await p.waitForTimeout(50);
   await p.evaluate(()=>document.getElementById('load-more').click());
   assert(await p.evaluate(()=>first.isConnected&&!first.closest('details').open));
   assert.equal(await p.locator('.lecture-row').count(),80);
   const appended=await sample();
   await p.evaluate(()=>document.getElementById('sort').dispatchEvent(new Event('change')));
   assert.deepEqual(await sample(),appended);
  }
  await p.locator('.mobile-nav a[href="chats.html"]').tap();
  await p.locator('.chat-compose').waitFor({state:'attached'});
  await p.waitForFunction(()=>calls.includes('chat_display_status'));
  for(const key of ['chat_threads','chat_groups_list'])assert.equal(await p.evaluate(k=>calls.filter(n=>n===k).length,key),1);
  await p.goto('http://localhost/lecture.html?l=1&mode=extra');
  await p.waitForFunction(()=>calls.includes('sign'));
  assert((await p.evaluate(()=>calls.filter(n=>n==='sign').length))<20);
  await p.locator('.photo-open').last().scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>document.querySelector('.photo-open:last-of-type')&&[...document.querySelectorAll('.photo-open')].at(-1).textContent!=='Загрузка фото…');
  await p.goto('http://localhost/privacy.html');
  await p.locator('.about-layout').waitFor();
  assert(!await p.evaluate(()=>calls.includes('lecture_catalog_compact')));
  assert.deepEqual(errors,[]);
  console.log('Feature loading, grouped pagination, chat requests, reader photos and standalone pages passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

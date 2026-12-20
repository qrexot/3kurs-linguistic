const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),migrations=path.join(root,'supabase/migrations');
const sql=fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(x=>x.endsWith('_instagram_gallery.sql'))),'utf8');
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [owner,other,admin,newOwner]=[1,2,3,4].map(uid);
async function dbTest(){
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema lecture_private;
   create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''test.uid'',true),'''')::uuid';
   create function lecture_private.is_admin() returns boolean language sql as 'select auth.uid() = ''${admin}''::uuid';
   create table lecture_private.reader_accounts(id uuid primary key, login text, active boolean default true);
   create function lecture_private.current_reader_id() returns uuid language sql as 'select id from lecture_private.reader_accounts where active and id=auth.uid()';
   insert into lecture_private.reader_accounts(id,login) values ('${owner}','leonard'),('${other}','other');`);
  await db.exec(sql);
  const act=async(user,action,link=null,title=null,role='authenticated')=>{
   await db.exec(`set role ${role}; set test.uid='${user}';`);
   return (await db.query('select public.agu_instagram_gallery_v1($1,$2,$3) as v',[action,link,title])).rows[0].v;
  };
  assert.deepEqual(await act(owner,'status'),{enabled:false});
  await assert.rejects(act(owner,'list'),/gallery_denied/);
  await assert.rejects(act(owner,'admin-enable'),/gallery_denied/);
  await assert.rejects(act('','status',null,null,'anon'),/permission denied/);
  assert.deepEqual(await act(admin,'admin-status'),{available:true,enabled:false});
  assert.deepEqual(await act(admin,'admin-enable'),{available:true,enabled:true});
  assert.deepEqual(await act(owner,'status'),{enabled:true});
  assert.deepEqual(await act(other,'status'),{enabled:false});
  await assert.rejects(act(admin,'list'),/gallery_denied/);
  await assert.rejects(act(other,'save','p/ABCde'),/gallery_denied/);
  await assert.rejects(act(owner,'save','stories/ABCde'),/invalid_gallery_link/);
  await assert.rejects(act(owner,'save','https://evil.invalid/p/ABCde'),/invalid_gallery_link/);
  assert.deepEqual(await act(owner,'save','p/ABCde','Photo'),{enabled:true,items:[{path:'p/ABCde',title:'Photo'}]});
  assert.deepEqual(await act(owner,'save','p/ABCde','Renamed'),{enabled:true,items:[{path:'p/ABCde',title:'Renamed'}]});
  assert.deepEqual(await act(admin,'admin-disable'),{available:true,enabled:false});
  await assert.rejects(act(owner,'remove','p/ABCde'),/gallery_denied/);
  await act(admin,'admin-enable');
  assert.equal((await act(owner,'list')).items.length,1);
  assert.deepEqual(await act(owner,'remove','p/ABCde'),{enabled:true,items:[]});
  await assert.rejects(db.query('select * from lecture_private.instagram_gallery_links'),/permission denied/);
  await db.exec(`reset role; delete from lecture_private.reader_accounts where id='${owner}'; insert into lecture_private.reader_accounts(id,login) values ('${newOwner}','leonard');`);
  await assert.rejects(act(admin,'admin-enable'),/gallery_owner_missing/);
  assert.deepEqual(await act(newOwner,'status'),{enabled:false});
  console.log('SQL: default off; owner only; admin only switch; no automatic transfer to recycled login');
 }finally{await db.close()}
}
async function webTest(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
  for(const width of [320,390,1440]){
   const page=await browser.newPage({viewport:{width,height:750},isMobile:width<500,hasTouch:width<500});
   let requestedEmbed=0;const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(6000);
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='www.instagram.com'){
     requestedEmbed++;return r.fulfill({contentType:'text/html',body:'<h1>Instagram embed fixture</h1>'});
    }
    if(u.hostname!=='localhost')return r.abort();
    if(u.pathname.startsWith('/assets/'))return r.fulfill({path:path.join(root,u.pathname)});
    return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
     <link rel="stylesheet" href="/assets/css/site.css"><link rel="stylesheet" href="/assets/css/responsive.css">
     <body class="awaiting-access"><div id="app"></div><script src="/assets/js/core.js"></script><script>
     let enabled=false,items=[];
     window.setEnabled=v=>{enabled=v;window.dispatchEvent(new Event('online'))};
     window.SiteAvailability={start:async()=>{}};
     window.DB={session:{user:{id:'fixture'}},ensureVisitor:async()=>{},profile:async()=>({}),rpc:async(n,x)=>{
      if(n==='upsert_device')return {device_id:'test'};
      if(n!=='agu_instagram_gallery_v1')return {};
      if(x.p_action==='status')return {enabled};
      if(!enabled)throw Object.assign(new Error('gallery_denied'),{code:'42501'});
      if(x.p_action==='save')items=[{path:x.p_path,title:x.p_title},...items.filter(i=>i.path!==x.p_path)];
      if(x.p_action==='remove')items=items.filter(i=>i.path!==x.p_path);return {enabled,items};
     },select:async()=>[]};
     window.NameGate={ensure:async()=>{}};window.VisitorAccess={ensure:async()=>({admin:false}),status:async()=>({allowed:true})};
     window.UI=new Proxy({skeleton:()=>''},{get:(o,k)=>o[k]||(()=>{})});window.SearchUI={sync(){},init(){}};
     window.Chats={close(){}};window.VaultPage={close(){}};
     </script><script src="/assets/js/app.js"></script>`});
   });
   await page.goto('http://localhost/subjects.html');
   await page.locator('body:not(.awaiting-access)').waitFor();
   const icon=page.locator('#ig-gallery-trigger');
   assert.equal(await icon.isVisible(),false);
   await page.evaluate(()=>setEnabled(true));
   await icon.waitFor();
   assert.equal(await icon.textContent(),'');
   const box=await icon.boundingBox();assert(box.x>=0&&box.x+box.width<=width&&box.height>=44);
   await icon.click();const dialog=page.getByRole('dialog',{name:'Медиагалерея'});
   await dialog.getByText('Коллекция пока пуста.',{exact:false}).waitFor();
   const submit=dialog.getByRole('button',{name:'Добавить'});
   const url=dialog.getByRole('textbox',{name:'Ссылка на пост или Reel'});
   await url.fill('https://www.instagram.com/stories/somebody/123/');await submit.click();
   await dialog.getByText('Нужна прямая HTTPS-ссылка',{exact:false}).waitFor();
   await url.fill('https://www.instagram.com/reel/Abc_123456/?igsh=ignored');
   await dialog.getByRole('textbox',{name:'Подпись'}).fill('Тестовое видео');
   await submit.click();await dialog.getByRole('heading',{name:'Тестовое видео'}).waitFor();
   assert.equal(requestedEmbed,0);
   assert.equal(await dialog.getByRole('link',{name:'Открыть в Instagram'}).getAttribute('href'),'https://www.instagram.com/reel/Abc_123456/');
   await dialog.getByRole('button',{name:'Показать',exact:true}).click();
   await dialog.frameLocator('iframe').getByText('Instagram embed fixture').waitFor();
   assert.equal(requestedEmbed,1);
   assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.evaluate(()=>setEnabled(false));await dialog.waitFor({state:'hidden'});
   assert.equal(await icon.isVisible(),false);assert.equal(await page.locator('.ig-frame').count(),0);
   await page.evaluate(()=>setEnabled(true));await icon.waitFor();await icon.click();
   await dialog.getByRole('heading',{name:'Тестовое видео'}).waitFor();
   page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Убрать из коллекции: Тестовое видео'}).click();
   await dialog.getByText('Коллекция пока пуста.',{exact:false}).waitFor();
   await page.evaluate(()=>window.dispatchEvent(new Event('session-lost')));
   await dialog.waitFor({state:'hidden'});assert.equal(await icon.isVisible(),false);
   assert.deepEqual(errors,[]);
   console.log('UI '+width+'px: no label, add, preview only on click, disable, remove, lock');
   await page.close();
  }
  const adminPage=await browser.newPage({viewport:{width:390,height:760}});
  await adminPage.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.hostname!=='localhost')return r.abort();
   if(u.pathname==='/toolkit.js')return r.fulfill({path:path.join(root,'admin/assets/toolkit.js')});
   return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><main id="main"></main>
     <script>
     let enabled=false;
     window.App={esc:String,icon:()=>'',date:String};
     window.DB={rpc:async(name,params)=>{
       if(name!=='agu_instagram_gallery_v1')return {};
       if(params.p_action==='admin-enable')enabled=true;
       if(params.p_action==='admin-disable')enabled=false;
       return {enabled,available:true};
     }};
     </script><script src="/toolkit.js"></script><script>AdminKit.overview({lectures:[],subjects:[],weeks:[]})</script>`});
  });
  await adminPage.goto('http://localhost/');
  const panel=adminPage.locator('#kit-instagram-access'),status=panel.getByRole('status');
  await panel.getByText('Выключена. Кнопка скрыта у всех.').waitFor();
  await panel.getByRole('button',{name:'Включить для leonard'}).click();
  await panel.getByText('Включена только для leonard.').waitFor();
  await panel.getByRole('button',{name:'Выключить',exact:true}).click();
  await panel.getByText('Выключена. Кнопка скрыта у всех.').waitFor();
  assert(await status.isVisible());
  await adminPage.close();console.log('admin UI: default off, enable, disable with server state');
 }finally{await browser.close()}
}
(async()=>{await dbTest();await webTest()})().catch(e=>{console.error(e);process.exitCode=1});

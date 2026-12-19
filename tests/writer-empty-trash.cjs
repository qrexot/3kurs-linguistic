const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright');
const base=path.join(__dirname,'..');
const migrations=path.join(base,'supabase/migrations');
const sql=fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(name=>name.endsWith('_writer_empty_trash.sql'))),'utf8');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [me,other,a,b,active,foreign]=[1,2,3,4,5,6].map(uuid);
const snapshot=[{id:a,rev:1},{id:b,rev:2}];

async function testSql(){
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema lecture_private;
 create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''test.uid'',true),'''')::uuid';
 create table public.profiles(id uuid primary key,blocked boolean,is_admin boolean default false);
 create function lecture_private.is_admin() returns boolean language sql as 'select exists(select 1 from public.profiles where id=auth.uid() and is_admin and not blocked)';
 create function lecture_private.current_reader_id() returns uuid language sql as 'select auth.uid()';
 create table lecture_private.writer_docs(id uuid primary key,owner_id uuid,trashed boolean,rev integer);
 create table lecture_private.writer_versions(doc_id uuid references lecture_private.writer_docs on delete cascade);
 insert into public.profiles values('${me}',false),('${other}',false);
 insert into lecture_private.writer_docs values('${a}','${me}',true,1),('${b}','${me}',true,2),('${active}','${me}',false,1),('${foreign}','${other}',true,1);
 insert into lecture_private.writer_versions values('${a}');
 set test.uid='${me}';`);
 await db.exec(sql);
 const purge=async(list)=>(await db.query('select public.writer_empty_trash_v1($1::jsonb) as v',[JSON.stringify(list)])).rows[0].v;
 await assert.rejects(()=>purge([{id:a,rev:1}]),/trash_changed/);
 await assert.rejects(()=>purge([{id:a,rev:1},{id:b,rev:1}]),/trash_changed/);
 await assert.rejects(()=>purge([{id:a,rev:1},{id:foreign,rev:1}]),/trash_changed/);
 await assert.rejects(()=>purge([{id:a,rev:1},{id:active,rev:1}]),/trash_changed/);
 assert.equal((await db.query('select * from lecture_private.writer_docs')).rows.length,4);
 assert.deepEqual(await purge([...snapshot].reverse()),{deleted:2});
 assert.deepEqual((await db.query('select id from lecture_private.writer_docs order by id')).rows.map(r=>r.id),[active,foreign]);
 assert.equal((await db.query('select * from lecture_private.writer_versions')).rows.length,0);
 assert.deepEqual(await purge([]),{deleted:0});
 await db.exec(`set test.uid='';`);
 await assert.rejects(()=>purge(snapshot),/denied/);
 console.log('bulk SQL: exact account, trash-only, atomic and current snapshot');
 }finally{await db.close()}
}
async function testUi(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
 for(const width of [320,1440]){
  const page=await browser.newPage({viewport:{width,height:760},isMobile:width<500,hasTouch:width<500});
  page.setDefaultTimeout(5500);
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();
   if(u.pathname!=='/')return r.fulfill({path:path.join(base,u.pathname)});
   const rows=[{id:a,rev:1,title:'Visible',folder:'Drafts',trashed:true},{id:b,rev:2,title:'Hidden',folder:'Other',trashed:true},{id:active,rev:1,title:'Active',folder:'',trashed:false}].map(x=>({...x,modified:'2026-12-19',bytes:100,starred:false,shared:false}));
   return r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100%;height:95dvh;border:0}</style><script>let rows=${JSON.stringify(rows)};window.purgeCalls=[];window.DB={rpc:async(name,args)=>{if(name==='writer_v1'&&args.op==='list')return rows;if(name==='writer_empty_trash_v1'){purgeCalls.push(args.p_expected);const n=rows.filter(x=>x.trashed).length;rows=rows.filter(x=>!x.trashed);return {deleted:n}}}};</script><iframe src="/writer.html"></iframe>`});
  });
  await page.goto('http://localhost/');
  const w=page.frameLocator('iframe');
  await w.getByRole('heading',{name:'Документы'}).waitFor();
  const clear=w.getByRole('button',{name:'Очистить корзину',exact:true});
  assert.equal(await clear.isVisible(),false);
  await w.getByRole('button',{name:'Корзина',exact:true}).click();
  await clear.waitFor();assert.equal(await clear.count(),1);
  const box=await clear.boundingBox();assert(box.x>=0&&box.x+box.width<=width&&box.height>=44);
  await w.getByRole('searchbox',{name:'Поиск по названию'}).fill('Visible');
  assert.equal(await w.locator('.file').count(),1);
  await clear.click();
  assert.match(await w.locator('dialog').textContent(),/\(2\)/);
  await w.getByRole('button',{name:'Отмена',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>purgeCalls),[]);
  await clear.click();
  await w.getByRole('button',{name:'Удалить навсегда',exact:true}).click();
  await w.getByText('Корзина пуста',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>purgeCalls),[snapshot]);
  assert.equal(await clear.isVisible(),false);
  await w.getByRole('searchbox',{name:'Поиск по названию'}).fill('');
  await w.getByRole('button',{name:'Все',exact:true}).click();
  assert.equal(await w.locator('.file').count(),1);
  assert.match(await w.locator('.file').textContent(),/Active/);
  await page.close();console.log('bulk UI: cancellation, hidden search rows and active files at '+width+'px');
 }
 }finally{await browser.close()}
}
(async()=>{await testSql();await testUi()})().catch(e=>{console.error(e);process.exitCode=1});

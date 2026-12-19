const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261219173950_agu_search_and_favorites.sql'),'utf8');
(async()=>{
 const db=new PGlite();
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',first='00000000-0000-4000-8000-000000000003';
 try{
 await db.exec(`
 create role authenticated;create role anon;create schema auth;create schema lecture_private;
 create table lecture_private.reader_accounts(id uuid primary key);
 create table public.profiles(id uuid primary key);
 create table public.subjects(id uuid primary key,name text);
 create table public.lectures(id uuid primary key,subject_id uuid references public.subjects,title text,summary text,lecture_date date,lecture_text text,full_text text,assignment_text text,extra_text text,extra_images jsonb,published boolean,deleted_at timestamptz);
 create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''test.uid'',true),'''')::uuid';
 create function lecture_private.current_reader_id() returns uuid language sql as 'select id from lecture_private.reader_accounts where id=auth.uid()';
 create function lecture_private.is_admin() returns boolean language sql as 'select false';
 insert into lecture_private.reader_accounts values('${a}'),('${b}');
 insert into public.subjects values('${a}','Методика');
 insert into public.lectures values('${first}','${a}','Анализ','Кратко','2026-12-19','Ёлки растут','разбор предложений',null,null,'[]',true,null),
 ('00000000-0000-4000-8000-000000000004','${a}','Черновик',null,null,'ёлки растут',null,null,null,'[]',false,null),
 ('00000000-0000-4000-8000-000000000005','${a}','Корзина',null,null,'ёлки растут',null,null,null,'[]',true,now());
 `);
 await db.exec(sql);
 const rpc=async(sql,params=[])=> (await db.query(sql,params)).rows[0]?.v;
 const find=term=>rpc('select public.lecture_search_v1($1) as v',[term]);
 const hit=await find('елки методика');
 assert.equal(hit.length,1);assert.equal(hit[0].id,first);assert.match(hit[0].snippet,/Ёлки/);
 assert.deepEqual(await find('точно нет'),[]);assert.deepEqual(await find(''),[]);
 await db.exec(`set test.uid='${a}'`);
 assert.equal(await rpc('select public.lecture_favorites_v1($1,true) as v',[first]),true);
 assert.deepEqual(await rpc('select public.lecture_favorites_v1() as v'),[first]);
 await db.exec(`set test.uid='${b}'`);
 assert.deepEqual(await rpc('select public.lecture_favorites_v1() as v'),[]);
 assert.equal(await rpc('select public.lecture_favorites_v1($1,false) as v',[first]),false);
 await db.exec(`set test.uid='${a}'`);
 assert.deepEqual(await rpc('select public.lecture_favorites_v1() as v'),[first]);
 assert.equal(await rpc("select has_function_privilege('anon','public.lecture_search_v1(text,uuid)','execute') as v"),false);
 console.log('server search, hidden lectures and favorites isolation passed on fixtures')
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

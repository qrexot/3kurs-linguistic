const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261219173815_agu_access_and_data_safety.sql'),'utf8');
const ids={reader:'00000000-0000-4000-8000-000000000001',admin:'00000000-0000-4000-8000-000000000002',doc:'00000000-0000-4000-8000-000000000003',read:'00000000-0000-4000-8000-000000000004',edit:'00000000-0000-4000-8000-000000000005',rotate:'00000000-0000-4000-8000-000000000006'};

(async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 create role anon; create role authenticated; create schema auth; create schema lecture_private;
 create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''test.uid'',true),'''')::uuid';
 create table public.profiles(id uuid primary key,is_admin boolean,blocked boolean);
 create table public.site_availability(id int primary key,paused boolean);
 create table public.devices(visitor_group uuid,blocked boolean,visit_count int,view_count int,active_seconds bigint);
 create table public.page_events(device_id uuid);
 create table public.device_presence_sessions(device_id uuid);
 create table public.user_notifications(id int);
 create table lecture_private.reader_accounts(id uuid primary key,login text,active boolean);
 create table lecture_private.writer_docs(id uuid primary key,reader_id uuid references lecture_private.reader_accounts on delete cascade,
    admin_id uuid,owner_id uuid,token uuid,edit_key uuid,trashed boolean default false,rev int default 1,
    title text,body text,author text,modified timestamptz);
 create table lecture_private.writer_versions(doc_id uuid references lecture_private.writer_docs on delete cascade,body text);
 create table lecture_private.account_vault_v1(reader_id uuid references lecture_private.reader_accounts on delete cascade);
 create table lecture_private.vault_pending_v1(reader_id uuid references lecture_private.reader_accounts on delete cascade);
 create table lecture_private.reader_bindings(id int);
 create function lecture_private.is_admin() returns boolean language sql as 'select exists(select 1 from public.profiles where id=auth.uid() and is_admin and not blocked)';
 create function lecture_private.current_reader_id() returns uuid language sql as 'select id from lecture_private.reader_accounts where id=auth.uid() and active';
 insert into public.profiles values ('${ids.admin}',true,false),('${ids.reader}',false,true);
 insert into public.site_availability values(1,false);
 insert into public.devices values('${ids.reader}',true,3,8,75);
 insert into public.page_events values('${ids.reader}');
 insert into public.device_presence_sessions values('${ids.reader}');
 insert into public.user_notifications values(1);
 insert into lecture_private.reader_bindings values(1);
 insert into lecture_private.reader_accounts values('${ids.reader}','reader-fixture',true);
 insert into lecture_private.writer_docs(id,reader_id,owner_id,token,edit_key,title,body,author)
 values('${ids.doc}','${ids.reader}','${ids.reader}','${ids.read}','${ids.edit}','Fixture','before','Owner');
 insert into lecture_private.writer_versions values('${ids.doc}','before');
 insert into lecture_private.account_vault_v1 values('${ids.reader}');
 `);
 await db.exec(sql);
 const q=async(sql,params=[])=> (await db.query(sql,params)).rows[0]?.v;
 const read=(id=ids.read)=>q('select public.writer_read_v1($1) as v',[id]);
 const sync=()=>q("select public.writer_collab_v1($1,'sync') as v",[ids.edit]);
 assert.equal((await read()).body,'before');
 assert.equal((await sync()).rev,1);
 assert.equal(await q("select public.writer_collab_v1($1,'save','{\"rev\":1,\"title\":\"Fixture\",\"body\":\"approved\"}') as v",[ids.edit]).then(x=>x.rev),2);
 await db.exec('update public.site_availability set paused=true');
 assert.equal(await read(),null);await assert.rejects(sync,/revoked/);
 await db.exec('update public.site_availability set paused=false; update lecture_private.reader_accounts set active=false');
 assert.equal(await read(),null);await assert.rejects(sync,/revoked/);
 await db.exec("update lecture_private.reader_accounts set active=true; update lecture_private.writer_docs set read_link_expires_at=now()-interval '1 day',edit_link_expires_at=now()-interval '1 day'");
 assert.equal(await read(),null);await assert.rejects(sync,/revoked/);
 await db.query('update lecture_private.writer_docs set token=$1',[ids.rotate]);
 assert.equal(await read(),null);assert.equal((await read(ids.rotate)).body,'approved');
 await db.exec(`set test.uid='${ids.reader}'`);
 assert((await q('select public.writer_share_expiries($1) as v',[ids.doc])).read);
 await assert.rejects(()=>q('select public.admin_reader_deletion_summary($1) as v',[ids.reader]),/access_denied/);
 await assert.rejects(()=>q("select public.admin_reset_visitors('ОЧИСТИТЬ СТАТИСТИКУ') as v"),/access_denied/);
 await db.exec(`set test.uid='${ids.admin}'`);
 const summary=await q('select public.admin_reader_deletion_summary($1) as v',[ids.reader]);
 assert.deepEqual(summary,{documents:1,versions:1,has_vault:true,has_pending_vault:false});
 await assert.rejects(()=>q("select public.admin_delete_reader_account($1,'reader-fixture') as v",[ids.reader]),/confirm_account_data/);
 await assert.rejects(()=>q("select public.admin_delete_reader_account_confirmed($1,'wrong',true) as v",[ids.reader]),/account_confirmation_failed/);
 assert.equal((await q('select public.admin_reset_visitors() as v')).events,1);
 const reset=await q("select public.admin_reset_visitors('ОЧИСТИТЬ СТАТИСТИКУ') as v");
 assert.equal(reset.scope,'statistics_only');
 assert.equal(await q('select count(*)::int as v from public.page_events'),0);
 assert.deepEqual((await db.query('select blocked,visit_count,view_count,active_seconds::int from public.devices')).rows,[{blocked:true,visit_count:0,view_count:0,active_seconds:0}]);
 for(const table of ['public.device_presence_sessions','public.user_notifications','lecture_private.reader_bindings','lecture_private.writer_docs'])assert.equal(await q('select count(*)::int as v from '+table),1);
 assert.equal(await q("select has_function_privilege('anon','public.admin_reader_deletion_summary(uuid)','execute') as v"),false);
 assert.equal(await q("select has_function_privilege('anon','public.writer_read_v1(uuid)','execute') as v"),true);
 await q("select public.admin_delete_reader_account_confirmed($1,'reader-fixture',true) as v",[ids.reader]);
 assert.equal(await q('select count(*)::int as v from lecture_private.writer_docs'),0);
 console.log('access, expiration, destructive-action guard and statistics isolation passed on fixtures');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

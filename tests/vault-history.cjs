const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
try{
for(const width of [320,390,1440]){
 const p=await b.newPage({viewport:{width,height:width<500?590:900},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});p.setDefaultTimeout(6500);await p.context().grantPermissions(['clipboard-read','clipboard-write']);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.hostname!=='localhost'&&u.protocol!=='blob:')return r.abort();
 if(u.protocol==='blob:')return r.continue();
 if(u.pathname!=='/')return r.fulfill({path:path.join(__dirname,'..',u.pathname)});
 return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--ink:#eeeae6;--font-ui:system-ui;--font-display:Georgia;--font-mono:monospace;--accent-soft:#e4a08726;--ease:ease-out;color:var(--ink);background:#191919}body,.vault-page{height:100dvh;margin:0;display:block}.vault-page{overflow:hidden}</style><main></main>
 <script>const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
 window.fixture={owner:'test-owner',revision:0,envelope:null};
 window.DB={rpc:async(name,args)=>{if(name==='vault_import_v1')return null;if(!args.p_envelope)return {...fixture};if(args.p_revision!==fixture.revision)throw Error('vault_conflict');fixture.revision++;fixture.envelope=args.p_envelope;return {owner:fixture.owner,revision:fixture.revision}}};
 window.confirm=()=>true;</script>
 <script src="/assets/js/vault-entry.js"></script><script>VaultPage.open(document.querySelector('main'))</script>`});
 });
 await p.goto('http://localhost/');
 const pass='synthetic fixture master 123!';
 const a='fixture-old-<>&-secret',nextSecret='fixture-new-secret-2026';
 const click=id=>p.locator('[data-a="'+id+'"]').filter({visible:true}).click();
 const dialog=p.getByRole('dialog',{name:'История паролей'});
 const save=async()=>{await p.getByRole('button',{name:'Сохранить',exact:true}).click();await p.locator('#history-trigger').waitFor()};
 await p.locator('#master').fill(pass);
 await p.locator('#again').fill(pass);
 await p.getByRole('button',{name:'Создать хранилище'}).click();
 await p.locator('.create [data-a="new"]').click();
 await p.locator('#title').fill('Тестовая запись');
 await p.locator('#login').fill('test@example.invalid');
 await p.locator('#secret').fill(a);
 await save();
 await click('history');
 assert(await dialog.getByText('Предыдущих паролей пока нет').isVisible());
 await p.keyboard.press('Escape');
 await dialog.waitFor({state:'hidden'});
 assert(await p.locator('#history-trigger').evaluate(el=>el.getRootNode().activeElement===el));
 await click('edit');
 await p.locator('#note').fill('Новая заметка');
 await p.locator('#secret').fill(nextSecret);
 await p.locator('#entry-files').setInputFiles([{name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('secret-free-test-attachment')}]);
 await save();
 const lock=async()=>{const local=p.locator('article [data-a="lock"]').filter({visible:true});if(await local.count())await local.click();else await p.locator('#actions [data-a="lock"]').click();};
 const unlock=async()=>{await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('#master').fill(pass);await p.getByRole('button',{name:'Разблокировать',exact:true}).click();await p.getByRole('button',{name:/Тестовая запись/}).waitFor();if(width<500)await p.getByRole('button',{name:/Тестовая запись/}).click();};
 await lock();await unlock();await click('history');
 await dialog.waitFor();
 assert.equal(await dialog.locator('li').count(),1);
 const rect=await dialog.boundingBox();
 assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=(width<500?590:900));
 assert(await dialog.locator('li').evaluate(e=>e.scrollWidth<=e.clientWidth));
 assert(!(await dialog.textContent()).includes(a));
 await click('history-show-0');
 assert.equal(await dialog.locator('.history-secret').textContent(),a);
 if(width===1440){
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden});
  await dialog.waitFor({state:'hidden'});await click('history');
  assert(!(await dialog.textContent()).includes(a))
 }
 await click('history-copy-0');
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),a);
 await click('history-restore-0');
 assert(await dialog.getByText(/Изменится только пароль/).isVisible());
 await click('history-cancel');
 assert.equal(await dialog.locator('.history-confirm').isVisible(),false);
 await click('history-restore-0');await click('history-apply');
 await dialog.waitFor({state:'hidden'});await p.getByText('Пароль восстановлен в сейфе').waitFor();
 await click('show-secret');assert.equal(await p.locator('#v-secret').textContent(),a);
 assert(await p.getByText('test@example.invalid',{exact:true}).last().isVisible());
 assert(await p.getByText('fixture.txt',{exact:false}).isVisible());
 await click('show-note');assert.equal(await p.locator('#v-note').textContent(),'Новая заметка');
 await click('edit');await p.locator('#note').fill('Отдельное изменение заметки');await save();
 await click('history');
 assert.equal(await dialog.locator('li').count(),1);
 await click('history-show-0');assert.equal(await dialog.locator('.history-secret').textContent(),nextSecret);
 await click('history-close');
 await lock();assert(!(await p.locator('.vault-page').evaluate(e=>e.shadowRoot.textContent)).includes(nextSecret));
 await unlock();await click('history');await click('history-show-0');
 assert.equal(await dialog.locator('.history-secret').textContent(),nextSecret);
 await click('history-close');
 if(width===1440){
  // A concurrent save prevents restoration; the selected version remains intact.
  await click('history');await click('history-restore-0');
  const prior=await p.evaluate(()=>{fixture.revision++;return fixture.envelope});
  await click('history-apply');
  await dialog.getByText(/Записи изменены на другом устройстве/).waitFor();
  assert.equal(await p.evaluate(()=>fixture.envelope),prior);
  await click('history-close');await lock();await unlock();
  // Older entries age out, but only after ten distinct replacements.
  for(let j=0;j<11;j++){
   await click('edit');await p.locator('#secret').fill('bounded-fixture-'+j);await save()
  }
  await click('history');assert.equal(await dialog.locator('li').count(),10);
  await click('history-show-0');assert.equal(await dialog.locator('li').first().locator('.history-secret').textContent(),'bounded-fixture-9');
  await click('history-show-9');assert.equal(await dialog.locator('li').last().locator('.history-secret').textContent(),'bounded-fixture-0');
  assert.equal(await dialog.locator('[data-shown]').count(),1);
  await click('history-close')
 }
 // No cleartext password is sent in the normal encrypted RPC envelope.
 const envelope=await p.evaluate(()=>JSON.parse(fixture.envelope));
 assert.equal(envelope.v,1);assert.deepEqual(Object.keys(envelope).sort(),['c','i','s','v']);
 assert(!JSON.stringify(envelope).includes(a)&&!JSON.stringify(envelope).includes(nextSecret));
 assert.deepEqual(errors,[]);await p.close();console.log('history scenario checked at '+width+'px')
}
}finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

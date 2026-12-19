const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
try{
for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.hostname!=='localhost'&&u.protocol!=='blob:')return r.abort();
 if(u.protocol==='blob:')return r.continue();
 if(u.pathname!=='/')return r.fulfill({path:path.join(__dirname,'..',u.pathname)});
 return r.fulfill({contentType:'text/html; charset=utf-8',body:`<style>:root{--ink:#eeeae6;--font-ui:system-ui;--font-display:Georgia;--font-mono:monospace;--accent-soft:#e4a08726;--ease:ease-out;color:var(--ink);background:#191919}body,.vault-page{height:100dvh;margin:0;display:block}.vault-page{overflow:hidden}</style><main></main>
 <script>const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){return attach.call(this,{...o,mode:'open'})};
 window.fixture={owner:'test-owner',revision:0,envelope:null};
 window.DB={rpc:async(name,args)=>{if(name==='vault_import_v1')return null;if(!args.p_envelope)return {...fixture};if(args.p_revision!==fixture.revision)throw Error('vault_conflict');fixture.revision++;fixture.envelope=args.p_envelope;return {owner:fixture.owner,revision:fixture.revision}}};
 window.confirm=()=>true;</script>
 <script src="/assets/js/vault-entry.js"></script><script>VaultPage.open(document.querySelector('main'))</script>`});
 });
 await p.goto('http://localhost/');
 const pass='synthetic fixture master 123!';
 await p.locator('#master').fill(pass);
 await p.locator('#again').fill(pass);
 await p.getByRole('button',{name:'Создать хранилище'}).click();
 await p.getByRole('heading',{name:'Хранилище',exact:true}).waitFor();
 await p.locator('.create [data-a="new"]').click();
 await p.locator('#title').fill('Старая запись');
 await p.locator('#login').fill('test@example.invalid');
 await p.locator('#secret').fill('synthetic sample');
 await p.getByRole('button',{name:'Сохранить',exact:true}).click();
 await p.getByRole('heading',{name:'Старая запись'}).waitFor();
 const lockButton=p.locator('article [data-a="lock"]').filter({visible:true});
 if(await lockButton.count())await lockButton.click();else await p.locator('#actions [data-a="lock"]').click();
 await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('#master').fill(pass);await p.getByRole('button',{name:'Разблокировать',exact:true}).click();
 await p.getByRole('button',{name:/Старая запись/}).waitFor();
 await p.getByRole('button',{name:'Управление сейфами и папками'}).click();
 await p.locator('#group-name').fill('Личный тест');
 await p.locator('#group-save').click();
 await p.locator('.space-list strong').filter({hasText:'Личный тест'}).waitFor();
 await p.locator('#group-type').selectOption('folder');
 await p.locator('#group-vault').selectOption({label:'Личный тест'});
 await p.locator('#group-name').fill('Документы');
 await p.locator('#group-save').click();
 await p.getByText('Документы',{exact:true}).waitFor();
 await p.getByRole('button',{name:'К записям'}).click();
 await p.locator('#vault-view').selectOption({label:'Личный тест'});
 await p.locator('#folder-view').selectOption({label:'Документы'});
 await p.locator('.create [data-a="new"]').click();
 await p.getByRole('button',{name:'Личные данные',exact:true}).click();
 await p.locator('#title').fill('Тестовая карточка');
 await p.locator('#special-fullname').fill('Тест Тестов');
 await p.locator('#entry-files').setInputFiles([{name:'example.txt',mimeType:'text/plain',buffer:Buffer.from('fixture only')}]);
 await p.locator('#file-draft').getByText('example.txt').waitFor();
 await p.getByRole('button',{name:'Сохранить',exact:true}).click();
 await p.getByRole('heading',{name:'Тестовая карточка'}).waitFor();
 await p.getByRole('button',{name:'Показать',exact:true}).click();
 assert.equal(await p.locator('#v-fullname').textContent(),'Тест Тестов');
 const [download]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Скачать',exact:true}).click()]);
 assert.equal(download.suggestedFilename(),'example.txt');assert.equal(await fs.readFile(await download.path(),'utf8'),'fixture only');
 const box=await p.evaluate(()=>fixture.envelope);assert(!box.includes('example')&&!box.includes('Тест')&&!box.includes('fixture only'));
 if(await p.locator('article [data-a="lock"]').filter({visible:true}).count()) await p.locator('article [data-a="lock"]').filter({visible:true}).click();else await p.locator('#actions [data-a="lock"]').click();
 await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('#master').fill(pass);await p.getByRole('button',{name:'Разблокировать',exact:true}).click();await p.getByRole('button',{name:/Тестовая карточка/}).waitFor();
 assert.equal(await p.locator('#vault-view option').filter({hasText:'Личный тест'}).count(),1);
 assert.equal(await p.locator('#v-fullname').textContent(),'••••••••••••');
 await p.locator('.create [data-a="new"]').click();await p.getByRole('button',{name:'Карта',exact:true}).click();
 await p.locator('#title').fill('Тестовая карта');await p.locator('#special-number').fill('4111 1111 1111 1111');await p.getByRole('button',{name:'Сохранить',exact:true}).click();await p.getByRole('heading',{name:'Тестовая карта'}).waitFor();
 assert.equal(await p.locator('#v-number').textContent(),'••••••••••••');assert(!errors.length,errors.join(','));
 const lock2=p.locator('article [data-a="lock"]').filter({visible:true});
 if(await lock2.count())await lock2.click();else await p.locator('#actions [data-a="lock"]').click();
 await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('#master').fill(pass);await p.getByRole('button',{name:'Разблокировать',exact:true}).click();
 await p.getByRole('button',{name:/Старая запись/}).waitFor();await p.getByRole('button',{name:/Тестовая карта/}).waitFor();
 await p.getByRole('button',{name:'Сменить мастер-пароль'}).click();
 const pass2='second synthetic master 42!';
 await p.locator('#old').fill(pass);await p.locator('#master').fill(pass2);await p.locator('#again').fill(pass2);
 await p.getByRole('button',{name:'Сменить пароль',exact:true}).click();await p.getByRole('heading',{name:'Хранилище',exact:true}).waitFor();
 await p.locator('#actions [data-a="lock"]').click();await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('#master').fill(pass2);await p.getByRole('button',{name:'Разблокировать',exact:true}).click();
 await p.getByRole('button',{name:/Старая запись/}).waitFor();await p.getByRole('button',{name:/Тестовая карточка/}).waitFor();
 console.log(width,'vault + folder + masked identity/card + encrypted file save/reopen/download pass');
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})

const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
try{
for(const width of [320,390,1440]){
 const p=await b.newPage({viewport:{width,height:width<500?700:800},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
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
 const click=a=>p.locator('[data-a="'+a+'"]').filter({visible:true}).click();
 const pick=p.locator('#entry-picker');
 const safe=p.locator('#entry-vault-trigger'),folder=p.locator('#entry-folder-trigger');
 await p.locator('#master').fill(pass);
 await p.locator('#again').fill(pass);
 await p.getByRole('button',{name:'Создать хранилище'}).click();
 await p.locator('#space-trigger').click();await click('spaces');
 await p.locator('#group-name').fill('Учёба');await p.locator('#group-save').click();
 await p.locator('.space-list strong').getByText('Учёба',{exact:true}).waitFor();
 await p.locator('#group-name').fill('Личный');await p.locator('#group-save').click();
 await p.locator('.space-list strong').getByText('Личный',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Папка',exact:true}).click();await p.locator('#group-vault-title').click();
 await p.locator('.space-parent-options').getByRole('button',{name:'Учёба',exact:true}).click();
 await p.locator('#group-name').fill('Материалы');
 await p.locator('#group-save').click();await p.locator('.space-list strong').getByText('Материалы',{exact:true}).waitFor();
 await p.getByRole('button',{name:'К записям'}).click();await p.locator('.create [data-a="new"]').click();
 assert.equal(await p.locator('.location-fields select').count(),0);
 for(const type of ['login','key','note','card','identity']){
  await click('type-'+type);
  await safe.click();await pick.waitFor();
  assert.equal(await pick.getByRole('button',{name:'Основной',exact:true}).getAttribute('aria-pressed'),'true');
  await p.keyboard.press('Escape');await pick.waitFor({state:'hidden'});
  assert.equal(await safe.getAttribute('aria-expanded'),'false');
  await folder.click();assert(await pick.getByText('В этом сейфе пока нет папок.').isVisible());await click('entrypick-close')
 }
 await click('type-login');await safe.press('ArrowDown');await pick.waitFor();
 assert(await pick.getByRole('button',{name:'Основной',exact:true}).evaluate(el=>el.getRootNode().activeElement===el));
 await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
 await pick.waitFor({state:'hidden'});assert.match(await safe.textContent(),/Учёба/);
 await folder.click();await pick.getByRole('button',{name:'Материалы',exact:true}).click();assert.match(await folder.textContent(),/Материалы/);
 await safe.click();
 const rect=await pick.boundingBox();assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=(width<500?700:800));
 if(process.env.MENU_SHOTS)await pick.screenshot({path:'/tmp/entry-picker-'+width+'.png'});
 await pick.getByRole('button',{name:'Учёба',exact:true}).click();assert.match(await folder.textContent(),/Материалы/);
 await safe.click();await pick.getByRole('button',{name:'Личный',exact:true}).click();assert.match(await folder.textContent(),/Без папки/);
 await safe.click();await pick.getByRole('button',{name:'Учёба',exact:true}).click();await folder.click();await pick.getByRole('button',{name:'Материалы',exact:true}).click();
 await p.locator('#title').fill('Тест расположения');await p.locator('#login').fill('fixture@example.invalid');
 await p.getByRole('button',{name:'Сохранить',exact:true}).click();await p.getByRole('heading',{name:'Тест расположения',exact:true}).waitFor();
 await p.locator('article [data-a="edit"]').click();assert.match(await safe.textContent(),/Учёба/);assert.match(await folder.textContent(),/Материалы/);
 assert.deepEqual(errors,[]);await p.close();console.log('entry picker workflow passed at '+width+'px')
}
 const access=await fs.readFile(path.join(__dirname,'../assets/js/access.js'),'utf8');
 const start=access.indexOf('<label class="reader-remember"'),end=access.indexOf('</label>',start)+8;
 assert(start>0);const toggle=access.slice(start,end);
 for(const mobile of [true,false]){
  const p=await b.newPage({viewport:{width:mobile?390:1180,height:700},isMobile:mobile,hasTouch:mobile});
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/assets/css/site.css')return r.fulfill({path:path.join(__dirname,'../assets/css/site.css')});
   if(u.pathname!=='/')return r.abort();
   return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/css/site.css"><section class="reader-login">'+toggle+'</section>'})
  });
  await p.goto('http://localhost/');
  const input=p.locator('#reader-remember'),switchEl=p.locator('.reader-remember-switch');
  assert(await input.count());const label=p.locator('.reader-remember');
  if(mobile)await label.tap();else await p.keyboard.press('Tab');
  if(mobile)assert(await input.isChecked());else{
   assert.equal(await switchEl.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
   await p.keyboard.press('Space');assert(await input.isChecked())
  }
  assert.equal(await label.evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),'rgba(0, 0, 0, 0)');
  assert.equal(await input.evaluate(el=>getComputedStyle(el).boxShadow),'none');
  assert.equal(await switchEl.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(213, 139, 111)');
  await p.close();console.log('login switch passed: '+(mobile?'touch':'keyboard'))
 }
}finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

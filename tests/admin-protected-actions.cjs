const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const summary={documents:2,versions:5,has_vault:true};
  const records=[{id:'reader-a',login:'demo',label:'Тест',active:true,browser_count:0,max_browsers:1,browsers:[]}];
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.hostname!=='localhost')return r.abort();
   if(url.pathname!=='/')return r.fulfill({path:path.join(__dirname,'..',url.pathname)});
   return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="main"></main>
<script>const records=${JSON.stringify(records)};window.calls=[];window.summary=${JSON.stringify(summary)};window.stats={events:13,presence:3,profiles:2,reset:false};
window.App={$:s=>document.querySelector(s),esc:x=>String(x??'').replace(/[<>"&]/g,c=>'&#'+c.charCodeAt(0)+';'),icon:()=>'',toast:m=>window.lastToast=m,empty:()=>'',errorText:e=>e.message};
window.SearchUI={init:()=>{}};
window.DB={rpc:async(op,args)=>{window.calls.push({op,args});
 if(op==='admin_reader_accounts')return records;
 if(op==='admin_account_handles')return {};
 if(op==='admin_reader_deletion_summary'){if(window.summaryError)throw Error(window.summaryError);return window.summary}
 if(op==='admin_delete_reader_account_confirmed'){records.length=0;return null}
 if(op==='admin_reset_visitors'){if(args)return {reset:true};return window.stats}
 if(op==='admin_account_visitors')return {total:0,rows:[],summary:{}};
 return [];}};</script>
<script src="/admin/assets/reader-accounts.js"></script><script src="/admin/assets/visitors.js"></script>
<button type="button" id="accounts" onclick="ReaderAccounts.show()">Аккаунты</button>
<button type="button" id="visitors" onclick="VisitorAdmin.start()">Посетители</button>`});
  });
  await page.goto('http://localhost/');
  const calls=op=>page.evaluate(name=>window.calls.filter(c=>c.op===name),op);
  await page.locator('#accounts').click();
  const button=page.getByRole('button',{name:'Удалить аккаунт',exact:true});
  await button.click();
  let modal=page.getByRole('dialog',{name:'Удалить аккаунт навсегда?'});
  await modal.getByText('Версии документов:',{exact:false}).waitFor();
  assert.match(await modal.innerText(),/Пароли и ключи»:\s+будет удалено/i);
  assert.match(await modal.innerText(),/Документы Word \(включая корзину\):\s+2/);
  const input=modal.getByRole('textbox',{name:'Введите логин для подтверждения'});
  const destructive=modal.getByRole('button',{name:'Удалить навсегда'});
  await input.fill('demo');
  assert(await destructive.isDisabled());
  await modal.getByRole('checkbox').check();
  assert(await destructive.isEnabled());
  await modal.getByRole('button',{name:'Отмена'}).click();
  assert.equal((await calls('admin_delete_reader_account_confirmed')).length,0);
  await page.evaluate(()=>{window.summaryError='temporary'});
  await button.click();
  await modal.getByText('temporary').waitFor();
  assert.equal(await destructive.count(),0);
  await modal.getByRole('button',{name:'Отмена'}).click();
  await page.evaluate(()=>{window.summaryError=null});
  await button.click();
  await input.fill('DEMO');
  await modal.getByRole('checkbox').check();
  assert(await destructive.isDisabled());
  await input.fill('demo');
  await destructive.click();
  await modal.waitFor({state:'hidden'});
  assert.deepEqual((await calls('admin_delete_reader_account_confirmed')).map(c=>c.args),[{p_id:'reader-a',p_login:'demo',p_confirm_data:true}]);
  await page.locator('.reader-accounts-dialog header button').click();

  await page.locator('#visitors').click();
  const stats=page.locator('#reset-visitors');
  await page.evaluate(()=>{window.stats={events:2,profiles:1,requests:9}});
  await stats.click();
  await page.getByText('Безопасное очищение статистики пока недоступно. Данные не изменены.').waitFor();
  assert.equal(await page.locator('#reset-execute').count(),0);
  await page.locator('dialog[open] [data-close]').click();
  await page.evaluate(()=>{window.stats={events:13,presence:3,profiles:2,reset:false}});
  await stats.click();
  modal=page.locator('dialog[open]');
  assert.match(await modal.innerText(),/привязки браузеров, блокировки, объявления и уведомления сохранятся/);
  const confirmation=modal.locator('#reset-confirmation'),run=modal.locator('#reset-execute');
  await confirmation.fill('СБРОСИТЬ ПОСЕТИТЕЛЕЙ');
  assert(await run.isDisabled());
  await confirmation.fill('ОЧИСТИТЬ СТАТИСТИКУ');
  assert(await run.isEnabled());
  await run.click();
  await modal.waitFor({state:'hidden'});
  assert.deepEqual((await calls('admin_reset_visitors')).filter(c=>c.args).map(c=>c.args),[{p_confirmation:'ОЧИСТИТЬ СТАТИСТИКУ'}]);
  assert.deepEqual(errors,[]);
  console.log('Protected admin actions passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

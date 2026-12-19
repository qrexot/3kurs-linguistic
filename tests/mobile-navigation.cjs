const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
 for(const width of [320,390,800,1440]){
  const mobile=width<900,height=width===320?500:780;
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.hostname!=='localhost')return r.abort();
   if(u.pathname.startsWith('/assets/'))return r.fulfill({path:path.join(__dirname,'..',u.pathname)});
   await r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/css/site.css"><link rel="stylesheet" href="/assets/css/responsive.css"><link rel="stylesheet" href="/assets/css/chats.css"><link rel="stylesheet" href="/assets/css/vault-shell.css"><body class="awaiting-access"><div id="app"></div>
   <script src="/assets/js/core.js"></script><script>
   window.SiteAvailability={start:async()=>{}};
   window.DB={session:{user:{id:'fixture'}},ensureVisitor:async()=>{},profile:async()=>({}),rpc:async n=>n==='upsert_device'?{device_id:'test'}:{},select:async table=>table==='site_about'?[{title:'О сайте',body:'Тест'}]:[]};
   window.NameGate={ensure:async()=>{}};window.VisitorAccess={ensure:async()=>({admin:true}),status:async()=>({allowed:true})};
   window.UI=new Proxy({beginList:()=>({}),skeleton:()=>''},{get:(o,k)=>o[k]||(()=>{})});
   window.SearchUI={sync(){},init(){}};window.Markdown={render:()=>''};
   window.Chats={prepare:async()=>{},close(){},open:async main=>{main.innerHTML='<section class="chats" data-screen="inbox"><h1>Чаты</h1></section>'}};
   window.VaultPage={open:main=>{main.innerHTML='<section class="vault-page"><h1>Пароли и ключи</h1></section>'},close(){}};
   </script><script src="/assets/js/app.js"></script>`});
  });
  await p.goto('http://localhost/subjects.html');
  await p.locator('body:not(.awaiting-access)').waitFor();
  const dock=p.locator('.mobile-nav'),more=dock.getByRole('button',{name:'Ещё',exact:true}),d=p.getByRole('dialog',{name:'Ещё разделы'});
  if(!mobile){
   assert(!(await dock.isVisible()));assert.equal(await p.locator('.side-nav a').count(),6);
   assert(await p.locator('.side-bottom a[href="privacy.html"]').isVisible());
  }else{
   assert.equal(await dock.locator(':scope > a').count(),3);
   assert.equal(await dock.locator(':scope > *').count(),4);
   assert.equal(await dock.getByRole('link',{name:'Предметы'}).getAttribute('aria-current'),'page');
   const b=await dock.boundingBox();
   assert(b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height);
   for(const control of await dock.locator(':scope > *').all())assert((await control.boundingBox()).width>=44);
   await more.tap();await d.waitFor();
   if(process.env.NAV_SHOTS)await d.screenshot({path:'/tmp/mobile-more-'+width+'.png'});
   assert.deepEqual(await d.getByRole('link').allTextContents(),['Архив','Избранное','О сайте','Пароли и ключи']);
   assert.equal(await more.getAttribute('aria-expanded'),'true');
   await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});assert(await more.evaluate(e=>document.activeElement===e));
   await more.tap();await p.touchscreen.tap(5,20);await d.waitFor({state:'hidden'});
   for(const [name,slug] of [['Архив','archive'],['Избранное','saved'],['О сайте','privacy'],['Пароли и ключи','vault']]){
    await more.tap();await d.getByRole('link',{name,exact:true}).tap();
    await p.locator('body[data-page='+slug+']').waitFor();await d.waitFor({state:'hidden'});
    assert(await more.evaluate(e=>e.classList.contains('active')));
    await more.tap();assert.equal(await d.getByRole('link',{name,exact:true}).getAttribute('aria-current'),'page');
    await d.getByRole('button',{name:'Закрыть меню'}).tap()
   }
   await dock.getByRole('link',{name:'Чаты',exact:true}).tap();await p.locator('body[data-page=chats]').waitFor();
   assert.equal(await dock.getByRole('link',{name:'Чаты',exact:true}).getAttribute('aria-current'),'page');
   assert(!(await more.evaluate(e=>e.classList.contains('active'))));
   await more.tap();await d.waitFor();
   await p.evaluate(()=>window.dispatchEvent(new Event('session-lost')));await d.waitFor({state:'hidden'});
   assert(!(await dock.isVisible()));
  }
  assert.deepEqual(errors,[]);await p.close();console.log('navigation verified at '+width+'px')
 }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

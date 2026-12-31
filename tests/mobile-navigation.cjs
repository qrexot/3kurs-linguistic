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
   const sections=Object.fromEntries('library subjects archive chats saved vault docs transfer together privacy'.split(' ').map(name=>[name,{reason:'',rev:1}]));
   window.DB={session:{user:{id:'fixture'}},ensureVisitor:async()=>{},profile:async()=>({}),rpc:async n=>n==='section_status'?sections:n==='upsert_device'?{device_id:'test'}:{},select:async table=>table==='site_about'?[{title:'О сайте',body:'Тест'}]:[]};
   window.NameGate={ensure:async()=>{}};window.VisitorAccess={ensure:async()=>({admin:true}),status:async()=>({allowed:true})};
   window.UI=new Proxy({beginList:()=>({}),skeleton:()=>''},{get:(o,k)=>o[k]||(()=>{})});
   window.SearchUI={sync(){},init(){}};window.Markdown={render:()=>''};
   window.navMotion=[];
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(frames,options){if(this.id==='main')window.navMotion.push({frames,duration:options.duration});return animate.call(this,frames,options)};
   window.Chats={prepare:async()=>window.holdChats?await new Promise(resolve=>{window.releaseChats=()=>resolve({})}):{},close(){},open:async main=>{main.innerHTML='<section class="chats" data-screen="inbox"><h1>Чаты</h1></section>'}};
   window.VaultPage={open:main=>{main.innerHTML='<section class="vault-page"><h1>Пароли и ключи</h1></section>'},close(){}};
   </script><script src="/assets/js/app.js"></script>`});
  });
  await p.goto('http://localhost/subjects.html');
  await p.locator('body:not(.awaiting-access)').waitFor();
  const dock=p.locator('.mobile-nav'),more=dock.getByRole('button',{name:'Ещё',exact:true}),d=p.getByRole('dialog',{name:'Ещё разделы'});
  if(!mobile){
   assert(!(await dock.isVisible()));assert.equal(await p.locator('.side-nav a').count(),9);
   assert(await p.locator('.side-bottom a[href="privacy.html"]').isVisible());
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.locator('.side-nav a[href="chats.html"]').click();
   await p.waitForFunction(()=>navMotion.length===1);
   assert.equal(await p.evaluate(()=>navMotion[0].duration),220);
  }else{
   assert.equal(await dock.locator(':scope > a').count(),3);
   assert.equal(await dock.locator(':scope > *').count(),4);
   assert.equal(await dock.getByRole('link',{name:'Предметы'}).getAttribute('aria-current'),'page');
   const b=await dock.boundingBox();
   assert(b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height);
   const centers=[],iconSizes=[];
   for(const control of await dock.locator(':scope > *').all()){
    const box=await control.boundingBox();assert(box.width>=44);centers.push(box.x+box.width/2);
    iconSizes.push(await control.locator('svg').first().boundingBox());
   }
   assert(centers.slice(1).every((x,i)=>Math.abs(x-centers[i]-(centers[1]-centers[0]))<1));
   assert(iconSizes.every(box=>box.width===22&&Math.abs(box.y-iconSizes[0].y)<1));
   assert.equal(await more.textContent(),'');
   await more.tap();await d.waitFor();
   if(process.env.NAV_SHOTS)await d.screenshot({path:'/tmp/mobile-more-'+width+'.png'});
   assert.deepEqual(await d.getByRole('link').allTextContents(),['Документы','Передача','Вместе','Архив','Избранное','О сайте','Пароли и ключи']);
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
   const inboxDock=await dock.boundingBox();assert(Math.abs(inboxDock.y-b.y)<1);
   assert.equal(await p.locator('#main').evaluate(e=>getComputedStyle(e.closest('.shell')).paddingBottom),'76px');
   assert.deepEqual(await p.evaluate(()=>navMotion),[]);
   await p.emulateMedia({reducedMotion:'no-preference'});
   const swipe=async direction=>p.evaluate(d=>{
    const target=document.getElementById('main'),x=d>0?53:226,endX=d>0?226:53;
    const touch=(clientX,clientY)=>new Touch({identifier:1,target,clientX,clientY});
    const start=touch(x,200),end=touch(endX,202);
    target.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[start]}));
    target.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[end]}));
    target.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[end]}));
   },direction);
   await swipe(1);await p.locator('body[data-page=subjects]').waitFor();
   await p.waitForFunction(()=>navMotion.length===2);
   await p.waitForFunction(()=>document.getElementById('main').getAnimations().length===0);
   const [out,motion]=await p.evaluate(()=>navMotion);
   assert.equal(out.duration,86);assert.equal(motion.duration,190);
   assert.equal(out.frames[1].transform,'translateX(9px)');
   assert.equal(motion.frames[0].transform,'translateX(-9px)');
   await p.evaluate(()=>{window.holdChats=true});
   await swipe(-1);await p.waitForFunction(()=>typeof window.releaseChats==='function');
   assert.equal(await p.locator('body').getAttribute('data-page'),'subjects');
   assert.equal(await p.locator('#main').evaluate(e=>getComputedStyle(e).opacity),'1');
   await p.evaluate(()=>window.releaseChats());await p.locator('body[data-page=chats]').waitFor();
   await p.waitForFunction(()=>navMotion.length===4);
   await p.waitForFunction(()=>document.getElementById('main').getAnimations().length===0);
   await more.tap();await d.waitFor();
   await p.evaluate(()=>window.dispatchEvent(new Event('session-lost')));await d.waitFor({state:'hidden'});
   assert(!(await dock.isVisible()));
  }
  assert.deepEqual(errors,[]);await p.close();console.log('navigation verified at '+width+'px')
 }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

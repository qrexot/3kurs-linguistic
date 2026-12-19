const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
  for(const width of [320,360,390,430,1280]){
   const mobile=width<500;
   const page=await browser.newPage({viewport:{width,height:760},isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
   page.setDefaultTimeout(5000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=='localhost')return route.abort();
    if(url.pathname!=='/')return route.fulfill({path:path.join(__dirname,'..',url.pathname)});
    const records=[
     {id:'first',title:'Курсовая работа с очень длинным названием, которое не должно двигать кнопки',bytes:720,rev:1,modified:'2026-12-18',folder:'Учёба',starred:true,shared:false,trashed:false},
     {id:'second',title:'Семинар',bytes:600,rev:1,modified:'2026-12-17',folder:'Заметки',starred:false,shared:false,trashed:false}
    ];
    return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{margin:0;border:0}iframe{width:100%;height:100dvh;display:block}</style><script>const files=${JSON.stringify(records)};const body='<p>First</p><hr class="page-break"><p>Second</p>'; window.DB={rpc:async(name,{op,args})=>op==='list'?files:op==='get'?{...files.find(d=>d.id===args.id),body}:op==='sync'?{rev:1}:op==='new'?{...files[0],...args}:null};</script><iframe src="/writer.html" title="Документы"></iframe>`});
   });
   await page.goto('http://localhost/');
   const frame=page.frameLocator('iframe');
   const title=frame.getByRole('heading',{name:'Документы',exact:true});
   await title.waitFor();
   const css=sel=>frame.locator(sel).evaluate(el=>({shadow:getComputedStyle(el).boxShadow,display:getComputedStyle(el).display}));
   const rect=sel=>frame.locator(sel).boundingBox();
   if(mobile){
    const search=await rect('.search'), create=await rect('#new-word'), upload=await rect('#import');
    assert(create.y>search.y&&Math.abs(create.y-upload.y)<1);
    assert(Math.abs(create.width-upload.width)<1&&create.height>=44);
    const sort=await rect('.filters .picker'),folder=await rect('.strip .picker');
    assert(sort.y>create.y&&Math.abs(sort.y-folder.y)<1&&Math.abs(sort.width-folder.width)<1);
    const tabs=await frame.locator('.strip button[aria-pressed]').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
    assert.equal(tabs.length,4);
    assert(tabs.every((r,i)=>r.y===tabs[0].y&&r.height>=44&&r.right<=width&&(i===0||r.left>=tabs[i-1].right)));
    const actions=await rect('.file:first-child button:last-child');
    assert(actions.x+actions.width<=width&&actions.height>=44);
    assert.equal((await css('#new-word')).shadow,'none');
   }else assert.equal((await css('.library')).display,'block');
   await frame.getByRole('button',{name:'Избранное',exact:true}).filter({hasNot:frame.locator('svg')}).click();
   assert.equal(await frame.locator('.file').count(),1);
   assert.equal(await frame.locator('.strip button[aria-pressed=true]').textContent(),'Избранное');
   await frame.getByRole('button',{name:'Все',exact:true}).click();
   await frame.getByRole('searchbox',{name:'Поиск по названию'}).fill('Семинар');
   assert.equal(await frame.locator('.file').count(),1);
   await frame.getByRole('searchbox').fill('');
   const chooserPromise=page.waitForEvent('filechooser');
   await frame.getByRole('button',{name:'Импорт',exact:true}).click();
   await chooserPromise;
   if(process.env.WRITER_SHOTS)await page.screenshot({path:'/tmp/writer-library-'+width+'.png'});
   await frame.locator('.file:first-child .grow').click();
   await frame.getByRole('textbox',{name:'Название документа'}).waitFor();
   if(mobile){
    for(const sel of ['#back','#title','#file','#share','.tools [data-command=undo]','.sheets .number']){
     const r=await rect(sel);
     assert(r.height>=44&&r.x>=0&&r.x+r.width<=width,sel+' should fit and be touchable');
     assert.equal((await css(sel)).shadow,'none');
    }
    const right=frame.getByRole('button',{name:'Инструменты справа'});
    await right.click();
    assert((await frame.locator('.tools').evaluate(el=>el.scrollLeft))>0);
   }else assert.equal((await css('.editor>header')).display,'contents');
   await frame.getByRole('button',{name:'Файл',exact:true}).click();
   await frame.getByRole('button',{name:'Скачать DOCX',exact:true}).waitFor();
   await page.keyboard.press('Escape');
   await frame.getByRole('button',{name:'Следующий лист'}).click();
   assert.match(await frame.locator('.sheets .number').textContent(),/2 \/ 2/);
   await frame.getByRole('button',{name:'Предыдущий лист'}).click();
   if(process.env.WRITER_SHOTS)await page.screenshot({path:'/tmp/writer-editor-'+width+'.png'});
   await frame.getByRole('button',{name:'Мои документы'}).click();
   await title.waitFor();
   await frame.getByRole('button',{name:'Создать Word'}).click();
   await frame.getByRole('textbox',{name:'Название документа'}).waitFor();
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('Document library and editor workflow passed at '+width+'px');
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

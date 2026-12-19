const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
try{
 const page=await browser.newPage();page.setDefaultTimeout(6000);
 let offline=true, server={id:'doc1',title:'Fixture',body:'<p>Saved at server</p>',rev:1};
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.hostname!=='localhost')return r.abort();
  if(u.pathname!=='/')return r.fulfill({path:path.join(__dirname,'..',u.pathname)});
  return r.fulfill({contentType:'text/html',body:`<!doctype html><script>window.DB={session:{user:{id:${JSON.stringify(u.searchParams.get('owner')||'userA')}}},rpc:async(name,{op,args})=>{const doc=${JSON.stringify(server)}, offline=${offline};if(op==='save'){if(offline)throw Error('offline');window.saved=args;return {rev:doc.rev+1}}if(op==='list')return [{...doc,bytes:10,folder:'',modified:'2026-12-19',trashed:false}];if(op==='sync')return {rev:doc.rev};return doc}};</script><iframe src="/writer.html" style="width:100%;height:90vh"></iframe>`});
 });
 const opener=async url=>{
  await page.goto('http://localhost/'+url);
  const w=page.frameLocator('iframe');await w.locator('.file .grow').click();await w.locator('.paper[contenteditable=true]').waitFor();return w
 };
 page.on('dialog',d=>d.accept());
 let frame=await opener('?owner=userA');
 await frame.locator('.paper[contenteditable=true]').fill('Unsaved local text');
 await page.waitForTimeout(450);
 frame=await opener('?owner=userB');
 await frame.getByRole('button',{name:'Файл',exact:true}).click();
 await frame.getByRole('button',{name:'Восстановить черновик'}).waitFor({state:'hidden'});
 offline=false;
 frame=await opener('?owner=userA');
 await frame.getByText(/Найден черновик на этом устройстве/).waitFor();
 await frame.getByRole('button',{name:'Файл',exact:true}).click();
 await frame.getByRole('button',{name:'Восстановить черновик'}).click();
 await frame.getByRole('button',{name:/Fixture/}).last().click();
 assert.match(await frame.locator('.paper[contenteditable=true]').textContent(),/Unsaved local text/);
 await page.waitForFunction(()=>window.saved?.body.includes('Unsaved local text'));
 server={...server,body:'<p>Unsaved local text</p>',rev:2};
 frame=await opener('?owner=userA');
 await frame.getByRole('button',{name:'Файл',exact:true}).click();
 await frame.getByRole('button',{name:'Восстановить черновик'}).waitFor({state:'hidden'});
 console.log('unsaved Word draft recovery, account isolation and cleanup passed')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

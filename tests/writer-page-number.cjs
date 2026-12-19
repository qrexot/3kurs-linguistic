const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 try{
  for(const scenario of [
   {width:1440,edit:true,bottom:12,start:1,first:false,align:'center'},
   {width:390,edit:true,bottom:48,start:1,first:false,align:'right'},
   {width:390,edit:false,bottom:12,start:4,first:true,align:'left'}
  ]){
   const {width,edit,bottom,start,first,align}=scenario;
   const page=await browser.newPage({bypassCSP:true,viewport:{width,height:800},isMobile:width<500,hasTouch:width<500});
   page.setDefaultTimeout(5000);
   const meta=JSON.stringify({bottom,start,first,header:'Header',footer:'#',footerAlign:align});
   const payload={id:'fixture',title:'Page number fixture',rev:1,
    body:`<span data-word-page='${meta}' hidden></span><p>First</p><hr class="page-break"><p>Second</p><hr class="page-break"><p>Third</p>`};
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=='localhost')return route.abort();
    if(url.pathname==='/assets/js/config.js')return route.fulfill({contentType:'application/javascript',body:"const CONFIG={url:location.origin,key:'fixture'};"});
    if(url.pathname.startsWith('/rest/'))return route.fulfill({json:payload});
    return route.fulfill({path:path.join(__dirname,'..',url.pathname)});
   });
   await page.goto('http://localhost/writer.html#'+(edit?'edit=':'')+'11111111-1111-4111-8111-111111111111');
   const next=page.getByRole('button',{name:'Следующий лист'});
   for(let n=0;n<3;n++){
    if(n)await next.click();
    const divider=page.locator('.sheet-tag',{hasText:`Страница ${n+1} из 3`});
    await divider.waitFor();
    const actual=await divider.evaluate((tag,expected)=>{
     const box=tag.parentElement;
     const rect=tag.getBoundingClientRect(),sheet=box.getBoundingClientRect();
     const number=[...box.querySelectorAll(':scope > .running')].find(line=>line.textContent===expected);
     return {offset:rect.top-sheet.top,height:rect.height,header:box.textContent.includes('Header'),
      number:number&&{gap:rect.top-number.getBoundingClientRect().bottom,align:getComputedStyle(number).textAlign}};
    },String(start+n));
    assert(Math.abs(actual.offset/actual.height-1123/42)<.05,'divider stays in its existing position');
    if(!n&&first){assert.equal(actual.number,undefined);assert.equal(actual.header,false)}
    else{
     assert.equal(actual.header,true);
     assert.equal(actual.number?.align,align);
     assert(actual.number.gap>0,'page number must be entirely above the divider');
    }
   }
   assert(await next.isDisabled());
   await page.close();
   console.log(`Page numbers and dividers passed at ${width}px (${edit?'edit':'read'})`);
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

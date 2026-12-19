const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{execFileSync}=require('node:child_process');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--no-proxy-server']});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'agu-print-'));
 try{
 for(const [start,first,want] of [[1,false,['1','2','3']],[4,false,['4','5','6']],[1,true,['','2','3']],[4,true,['','5','6']]]){
 const page=await browser.newPage({bypassCSP:true});
 const meta=JSON.stringify({start,first,top:76,bottom:76,footer:'#',footerAlign:'center'});
 const html=`<span data-word-page='${meta}' hidden></span><p>First</p><hr class="page-break"><p>Second</p><hr class="page-break"><p>Third</p>`;
 await page.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.hostname!=='localhost')return r.abort();
 if(u.pathname==='/assets/js/config.js')return r.fulfill({contentType:'application/javascript',body:"const CONFIG={url:location.origin,key:'fixture'};"});
 if(u.pathname.startsWith('/rest/'))return r.fulfill({json:{title:'Print fixture',body:html}});
 return r.fulfill({path:path.join(__dirname,'..',u.pathname)});
 });
 await page.goto('http://localhost/writer.html#11111111-1111-4111-8111-111111111111');
 await page.locator('.sheet-tag').first().waitFor();
 const file=path.join(tmp,'check.pdf');await page.pdf({path:file,preferCSSPageSize:true});
 const texts=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'}).split('\f').map(v=>v.trim()).filter(Boolean);
 const actual=texts.map(v=>v.split('\n').map(l=>l.trim()).find(l=>/^\d+$/.test(l))||'');
 assert.deepEqual(actual,want,'wrong footer pages for start='+start+' and title='+first);
 await page.close()
 }
 console.log('PDF page numbers, custom start and title page passed')
 }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

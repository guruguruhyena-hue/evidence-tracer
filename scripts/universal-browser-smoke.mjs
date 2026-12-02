import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),tmp=await mkdtemp(path.join(tmpdir(),'evidence-smoke-'));
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const f=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep))throw Error('Path');const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.csv':'text/csv'};res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(await readFile(f))}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({locale:'en-US',acceptDownloads:true});const page=await context.newPage(),errors=[],downloads=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.on('download',d=>downloads.push(d));
 await context.route('**/*',async route=>{const url=route.request().url();if(url.startsWith(base+'/'))return route.continue();if(url.startsWith('https://api.mainnet-beta.solana.com')||url.startsWith('https://solana-rpc.publicnode.com')){const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'};if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({jsonrpc:'2.0',id:1,result:url.includes('mainnet-beta')?[{signature:'B'.repeat(64),slot:123,err:null,blockTime:1700000000}]:[]})})}return route.abort()});
 await page.goto(base+'/universal.html');await page.locator('#lang').selectOption('en');assert.equal(await page.locator('html').getAttribute('lang'),'en');await page.locator('#lang').selectOption('ja');assert.equal(await page.locator('html').getAttribute('lang'),'ja');await page.locator('#lang').selectOption('en');
 const action=async id=>{await page.locator('#'+id).click();await page.waitForFunction(()=>document.querySelector('#status').textContent==='Done'||document.querySelector('#status').textContent.startsWith('Error:'));assert.equal(await page.locator('#status').textContent(),'Done')};
 await page.locator('#caseTitle').fill('Fictional smoke case');
 await page.locator('#originals').setInputFiles([{name:'before.txt',mimeType:'text/plain',buffer:Buffer.from('Account verification\nOld text\n')},{name:'after.txt',mimeType:'text/plain',buffer:Buffer.from('Account verification\nDestination address\n0x'+'a'.repeat(40)+'\n')}]);await action('register');assert.match(await page.locator('#eList').textContent(),/E-0001/);assert.match(await page.locator('#eList').textContent(),/E-0002/);
 await page.locator('summary[data-i="documentDiff"]').click();await page.locator('#diffBefore').selectOption('E-0001');await page.locator('#diffAfter').selectOption('E-0002');await action('runDiff');assert.match(await page.locator('#diffOut').textContent(),/Destination address/);
 await page.locator('summary[data-i="extract"]').click();await page.locator('#extractSource').selectOption('E-0002');await action('runExtract');assert.match(await page.locator('#extractOut').textContent(),/EVM_ADDRESS/);
 for(const [from,to] of [['demo-a','demo-b'],['demo-b','demo-c']]){await page.locator('#timestamp').fill('2026-01-01T10:00:00Z');await page.locator('#type').selectOption('transfer');await page.locator('#asset').fill('DEMO');await page.locator('#amount').fill('1');await page.locator('#chain').fill('evm:1');await page.locator('#eventIndex').fill('0');await page.locator('#from').fill(from);await page.locator('#to').fill(to);await page.locator('#txid').fill('fictional-'+from);await page.locator('#evidenceIds').fill('E-0001');await action('submitEvent')}
 assert.equal(await page.locator('#timelineList .event').count(),2);assert.equal(await page.locator('#graphOut svg').count(),1);
 await page.locator('#runlocal').click();assert.match(await page.locator('#localOut').textContent(),/Structural checks/);
 await page.locator('#consent').check();await page.locator('summary[data-i="history"]').click();await page.locator('#historyAddress').fill('A'.repeat(32));await action('runHistory');assert.match(await page.locator('#historyOut').textContent(),/PROVIDER_DIFFERENCE/);
 await page.locator('summary[data-i="snapshot"]').click();await page.locator('#snapshotConsent').check();await action('saveSnapshot');await page.reload();await page.locator('summary[data-i="snapshot"]').click();await action('loadSnapshot');assert.equal(await page.locator('#caseTitle').inputValue(),'Fictional smoke case');assert.equal(await page.locator('#timelineList .event').count(),2);assert.match(await page.locator('#eList').textContent(),/Original attached/);
 await action('zip');await page.waitForFunction(()=>document.querySelector('#status').textContent==='Done');for(let i=0;i<50&&downloads.length<2;i++)await new Promise(r=>setTimeout(r,100));assert.equal(downloads.length,2);for(const d of downloads)await d.saveAs(path.join(tmp,d.suggestedFilename()));
 const z=await readFile(path.join(tmp,'evidence-case.zip')),s=await readFile(path.join(tmp,'evidence-case.zip.sha256'),'utf8');assert.equal(s.split(' ')[0],createHash('sha256').update(z).digest('hex'));
 const unpack=path.join(tmp,'unpacked');const py=spawnSync('python3',['-c','import zipfile,sys,hashlib,json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; m=json.loads(z.read("manifest.json")); assert all(hashlib.sha256(z.read(e["path"])).hexdigest()==e["sha256"] for e in m["files"]); z.extractall(sys.argv[2])',path.join(tmp,'evidence-case.zip'),unpack],{encoding:'utf8'});assert.equal(py.status,0,py.stderr);
 await page.locator('summary[data-i="verifyZip"]').click();await page.locator('#folder').setInputFiles(unpack);await action('verifyZip');assert.match(await page.locator('#zipOut').textContent(),/"ok": true/);
 await page.locator('#caseTitle').fill('Changed');await action('restoreZip');assert.equal(await page.locator('#caseTitle').inputValue(),'Fictional smoke case');
 await action('clearSnapshot');assert.deepEqual(errors,[]);console.log('Universal browser smoke passed: JA/EN, evidence, document diff, identifier extraction, timeline, SVG, mocked SOL API, IndexedDB, ZIP hash and restore.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await rm(tmp,{recursive:true,force:true})}

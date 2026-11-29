import {extendedAudit} from './src/forensic-extended.js';
import {audit,digest,verifyFiles,safePath} from './src/forensic-core.js';
import {zipStore} from './src/forensic-zip.js';
import {download} from './src/export.js';
const $=id=>document.getElementById(id),enc=new TextEncoder();let current=null,inputBytes=null;
const json=x=>enc.encode(JSON.stringify(x,null,2));
function save(name,b,type){download(name,new Blob([b],{type}),type)}
function status(s){$('status').textContent=s}
function show(r){const root=$('results');root.replaceChildren();for(const [title,rows] of [['取引チェック',r.events],['内部交換候補',r.findings],['資金経路（入力記録）',r.links],['外部精算グループ',r.settlements],['合算・部分集約・収支',r.sweepGroups],['レンディング利益候補',r.lendingReview]]){
 const h=document.createElement('h3');h.textContent=title+'：'+rows.length+'件';root.append(h);
 const pre=document.createElement('pre');pre.textContent=JSON.stringify(rows.slice(0,100),null,2);root.append(pre);
 }const p=document.createElement('p');p.textContent=r.limitations.join(' / ')+' 表示は各100件まで、JSONには全件収録。';root.append(p)}
$('run').onclick=async()=>{current=null;inputBytes=null;$('results').replaceChildren();try{const f=$('input').files[0];if(!f||f.size>20*1024*1024)throw Error('JSON 20 MiB以下を選択');inputBytes=new Uint8Array(await f.arrayBuffer());const input=JSON.parse(new TextDecoder().decode(inputBytes));current=extendedAudit(input,audit(input));current.inputSha256=await digest(inputBytes);show(current);status('入力データの検証完了（ライブ照会なし）')}catch(e){status(e.message)}};
$('save').onclick=()=>{if(current)save('audit.json',json(current),'application/json')};
$('print').onclick=()=>window.print();
$('pack').onclick=async()=>{const b=$('pack');b.disabled=true;try{if(!current)throw Error('先に検証してください');const files=new Map([['input.json',inputBytes],['audit.json',json(current)],['README.txt',enc.encode('Imported-data audit only. Verify source and chain independently. Extract and use Forensic Audit folder verification. SHA-256 is byte integrity only.')]]);let size=inputBytes.length;
 for(const [i,f] of Array.from($('originals').files).entries()){size+=f.size;if(size>140*1024*1024)throw Error('原本容量上限');const name='originals/'+String(i+1).padStart(4,'0')+'_'+f.name.replace(/[\\:\x00-\x1f\x7f/]/g,'_');if(!safePath(name))throw Error('Invalid file name');files.set(name,new Uint8Array(await f.arrayBuffer()))}
 const manifest=[];for(const [path,data] of files)manifest.push({path,size:data.byteLength,sha256:await digest(data)});
 files.set('manifest.json',json({schema:'evidence-tracer-forensic-package/1',files:manifest}));files.set('SHA256SUMS.txt',enc.encode(manifest.map(x=>x.sha256+'  '+x.path).join('\n')+'\n'));
 const blob=zipStore(files),hash=await digest(await blob.arrayBuffer());download('evidence-audit.zip',blob);status('ZIP SHA-256: '+hash);save('evidence-audit.zip.sha256',enc.encode(hash+'  evidence-audit.zip\n'),'text/plain')
 }catch(e){status(e.message)}finally{b.disabled=false}};
$('verify').onclick=async()=>{const b=$('verify');b.disabled=true;try{const entries=new Map();let total=0;for(const f of $('folder').files){total+=f.size;if(total>150*1024*1024||entries.size>=5000)throw Error('Folder limit');const p=f.webkitRelativePath.split('/').slice(1).join('/');if(!safePath(p)||entries.has(p))throw Error('Invalid path');entries.set(p,new Uint8Array(await f.arrayBuffer()))}
 const m=entries.get('manifest.json');if(!m)throw Error('manifest.json not found');const parsed=JSON.parse(new TextDecoder().decode(m));if(parsed.schema!=='evidence-tracer-forensic-package/1')throw Error('Unsupported manifest format');
 const result=await verifyFiles(entries,parsed.files);$('verification').textContent=JSON.stringify(result,null,2);
 }catch(e){$('verification').textContent=e.message}finally{b.disabled=false}};

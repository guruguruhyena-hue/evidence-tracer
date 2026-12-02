import {digest} from './forensic-core.js';
import {solTransfer,xrpTransfer} from './universal-plus-core.js';
export async function recheckAdditional(e,fetcher=fetch){
 const observations=[];
 const providers=e.chain==='sol'?['https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com']:e.chain==='xrp'?['https://s1.ripple.com:51234/','https://s2.ripple.com:51234/']:[];
 if(!providers.length)return {status:'UNSUPPORTED_CHAIN',observations};
 if(e.chain==='sol'&&!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(e.txid)||e.chain==='xrp'&&!/^[a-f0-9]{64}$/i.test(e.txid))return {status:'INVALID_TXID',observations};
 for(const url of providers){
  const body=e.chain==='sol'?{jsonrpc:'2.0',id:1,method:'getTransaction',params:[e.txid,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:0}]}:{method:'tx',params:[{transaction:e.txid,binary:false,api_version:1}]};
  const o={url,request:body,retrievedAt:new Date().toISOString()};observations.push(o);const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
  try{const res=await fetcher(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});o.httpStatus=res.status;const raw=await res.text();if(raw.length>4000000)throw Error('Response limit');o.raw=raw;o.sha256=await digest(new TextEncoder().encode(raw));if(!res.ok)throw Error('HTTP '+res.status);const j=JSON.parse(raw);if(j.error||j.result?.error)throw Error('RPC error');o.result=e.chain==='sol'?solTransfer(j,e):xrpTransfer(j,e)}catch(err){o.error=String(err.message||err)}finally{clearTimeout(timer)}
 }
 const results=observations.filter(o=>o.result&&o.result.status!=='UNAVAILABLE_OR_UNSUPPORTED').map(o=>o.result);
 let status='UNAVAILABLE_OR_UNSUPPORTED';if(results.length===1)status='SINGLE_PROVIDER_'+results[0].status;else if(results.length===2)status=JSON.stringify(results[0])===JSON.stringify(results[1])?'TWO_PROVIDER_'+results[0].status:'PROVIDER_DISAGREEMENT';
 return {schema:'evidence-tracer-live-check/1',chain:e.chain,txid:e.txid,status,observations,note:'Individual transaction observations only; no complete history, ownership or finality guarantee beyond provider claims.'};
}
export async function readOriginal(meta,bytes){
 if(!bytes||bytes.byteLength>35*1024*1024)throw Error('Extraction limit 35 MiB');
 if(/\.pdf$/i.test(meta.name)){
  const mod=await import('../vendor/pdf.mjs');mod.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdf.worker.mjs',import.meta.url).href;
  const task=mod.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,disableFontFace:true,useSystemFonts:false,isOffscreenCanvasSupported:false});
  try{const pdf=await task.promise;if(pdf.numPages>150)throw Error('150 page limit');const pages=[];let length=0;
   for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p),content=await page.getTextContent();const text=content.items.map(i=>typeof i.str==='string'?i.str+(i.hasEOL?'\n':' '):'').join('');length+=text.length;if(length>2000000)throw Error('Text limit');pages.push({page:p,text});page.cleanup()}
   return {pages,text:pages.map(p=>p.text).join('\n'),format:'PDF_TEXT_LAYER',note:'Extraction order may differ from layout. No OCR.'};
  }finally{await task.destroy()}
 }
 if(!/\.(txt|csv|json|eml|md|log|xml|html?)$/i.test(meta.name))throw Error('Unsupported extraction format; original remains unchanged');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(text.length>2000000)throw Error('Text limit');return {text,format:'UTF8_TEXT',note:'No rendering, script execution, MIME attachment or encoded-word decoding.'};
}

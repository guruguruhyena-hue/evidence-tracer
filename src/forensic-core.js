// Local evidence audit. Imported claims are not independent chain verification.
export function decimal(v){
 const m=String(v??'').trim().match(/^(\d+)(?:\.(\d+))?$/);
 if(!m||m[0].length>100)throw Error('Invalid decimal string');
 let s=(m[2]||'').length,n=BigInt(m[1]+(m[2]||''));
 while(s&&n%10n===0n){n/=10n;s--}return {n,s};
}
export function equal(a,b){try{const x=decimal(a),y=decimal(b);return x.n===y.n&&x.s===y.s}catch{return false}}
function time(v){const s=String(v||'');return Date.parse(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(?::\d\d)?$/.test(s)?s.replace(' ','T')+'+09:00':s)}
const addr=(v,chain)=>String(v||'').trim()[String(chain).startsWith('evm:')?'toLowerCase':'toString']();
export function audit(input){
 const {swaps=[],transfers=[],registry=[],targets=[],merchant=[]}=input;
 if(![swaps,transfers,registry,targets,merchant].every(Array.isArray))throw Error('Arrays required');
 if(transfers.length>10000||swaps.length>1000||registry.length>1000||targets.length>1000||merchant.length>1000)throw Error('Input limit exceeded');
 const seen=new Set(),events=[],findings=[],links=[];
 const reg=new Map(registry.map(r=>[r.chain+'|'+r.asset,addr(r.contract,r.chain)]));
 for(const [i,r] of transfers.entries()){
  const chain=String(r.chain||''),txid=String(r.txid||''),asset=String(r.asset||''),idx=String(r.eventIndex??'');
  const flags=[];let valid=true;
  try{if(typeof r.amount!=='string')throw Error();if(decimal(r.amount).n===0n)flags.push('ZERO_AMOUNT')}catch{flags.push('INVALID_AMOUNT');valid=false}
  if(!chain||!txid||!/^\d+$/.test(idx)||!asset||!r.from||!r.to||!Number.isFinite(time(r.timestamp))){flags.push('IDENTITY_INCOMPLETE');valid=false}
  const key=chain+'|'+(chain.startsWith('evm:')?txid.toLowerCase():txid)+'|'+idx;
  if(valid){if(seen.has(key)){flags.push('DUPLICATE_EVENT');valid=false}else seen.add(key)}
  const expected=reg.get(chain+'|'+asset);
  if(expected===undefined){flags.push('REGISTRY_MISSING');valid=false}
  else if(addr(r.contract,chain)!==expected){flags.push('CONTRACT_MISMATCH');valid=false}
  for(const t of targets.filter(t=>t.chain===chain)){
   const a=addr(t.address,chain),b=addr(r.from,chain);
   if(chain.startsWith('evm:')&&/^0x[0-9a-f]{40}$/.test(a)&&/^0x[0-9a-f]{40}$/.test(b)&&a!==b&&a.slice(0,6)===b.slice(0,6)&&a.slice(-4)===b.slice(-4)){flags.push('SIMILAR_SENDER_REVIEW');break}
  }
  if(flags.includes('ZERO_AMOUNT'))valid=false;
  const e={...r,row:i+1,flags,eligible:valid};events.push(e);
 }
 for(const s of swaps){
  const t=time(s.timestamp);let candidates=[];
  if(s.chain&&s.depositAddress&&s.aggregationAddress&&Number.isFinite(t)&&typeof s.amountIn==='string'){
   candidates=events.filter(r=>r.eligible&&r.chain===s.chain&&r.asset===s.assetIn&&addr(r.from,r.chain)===addr(s.depositAddress,r.chain)&&addr(r.to,r.chain)===addr(s.aggregationAddress,r.chain)&&time(r.timestamp)>t&&equal(r.amount,s.amountIn)).map(r=>({row:r.row,txid:r.txid,eventIndex:r.eventIndex,timestamp:r.timestamp,amount:r.amount}));
  }
  findings.push({id:s.id,status:candidates.length?'LATER_EQUAL_AMOUNT_TRANSFER_CANDIDATE':'NO_EXACT_CANDIDATE_IN_INPUT',candidates,execution:'UNVERIFIED',note:'Equal amount and later time do not establish ownership or swap execution. Partial and combined sweeps need manual review.'});
 }
 for(const r of events.filter(e=>e.eligible))links.push({chain:r.chain,from:r.from,to:r.to,asset:r.asset,amount:r.amount,txid:r.txid,eventIndex:r.eventIndex});
 const merchantGroups=new Map();
 for(const r of merchant){const id=String(r.orderId||'');if(!id)continue;if(!merchantGroups.has(id))merchantGroups.set(id,[]);merchantGroups.get(id).push(r)}
 const settlements=[...merchantGroups].map(([orderId,records])=>({orderId,records,status:'IMPORTED_ORDER_GROUP_REVIEW_REQUIRED',note:'No inferred debits, bank receipt or netting without independent evidence.'}));
 return {schema:'evidence-tracer-forensic-audit/1',generatedAt:new Date().toISOString(),events,findings,links,settlements,limitations:['Imported records and registry are user supplied, not live verified.','No exact candidate does not prove no transaction.','No legal ownership, asset shortfall, crime or loss conclusion.']};
}
export async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')}
export function safePath(p){return typeof p==='string'&&p.length<=500&&!/[\\:\x00-\x1f\x7f]/.test(p)&&!p.startsWith('/')&&p.split('/').every(x=>x&&x!=='.'&&x!=='..')}
export async function verifyFiles(entries,expected){
 if(!Array.isArray(expected)||!expected.length)throw Error('Empty manifest');
 const seen=new Set(),results=[];
 for(const e of expected){if(!safePath(e.path)||seen.has(e.path)||!/^[a-f0-9]{64}$/i.test(e.sha256))throw Error('Invalid manifest entry');seen.add(e.path);
 const b=entries.get(e.path);results.push({path:e.path,status:!b?'MISSING':(await digest(b))!==e.sha256.toLowerCase()?'MISMATCH':e.size!==undefined&&b.byteLength!==e.size?'SIZE_MISMATCH':'MATCH'});}
 return {results,extra:[...entries.keys()].filter(p=>!seen.has(p)&&!['manifest.json','SHA256SUMS.txt'].includes(p)),note:'Byte integrity only; not authenticity.'};
}

import {digest,equal} from './forensic-core.js';
const RPC={
 'evm:1':'https://ethereum-rpc.publicnode.com',
 'evm:10':'https://optimism-rpc.publicnode.com',
 'evm:8453':'https://base-rpc.publicnode.com',
 'evm:137':'https://polygon-bor-rpc.publicnode.com',
 'evm:42161':'https://arbitrum-one-rpc.publicnode.com'
};
const BTC=['https://blockstream.info/api/tx/','https://mempool.space/api/tx/'];
const topic='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const hex=x=>typeof x==='string'&&/^0x[0-9a-f]+$/i.test(x);
function amount(n,d){if(!Number.isInteger(d)||d<0||d>36)throw Error('Invalid decimals');const s=n.toString().padStart(d+1,'0');return d?s.slice(0,-d)+'.'+s.slice(-d):s}
export async function recheck(r,fetcher=fetch){
 const observations=[];const chain=r.chain,txid=String(r.txid||'').toLowerCase();
 async function request(url,body){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);
  const o={url,request:body||null,retrievedAt:new Date().toISOString()};observations.push(o);
  try{const res=await fetcher(url,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{accept:'application/json'},body:body?JSON.stringify(body):undefined,signal:ctl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
   o.httpStatus=res.status;const raw=await res.text();if(raw.length>4000000)throw Error('Response limit');o.raw=raw;o.sha256=await digest(new TextEncoder().encode(raw));if(!res.ok)throw Error('HTTP '+res.status);return JSON.parse(raw);
  }catch(e){o.error=String(e.message||e);throw e}finally{clearTimeout(timer)}
 }
 const rpc=async(method,params)=>{const j=await request(RPC[chain],{jsonrpc:'2.0',id:1,method,params});if(j.error||j.id!==1||!Object.hasOwn(j,'result'))throw Error('RPC error or invalid response');return j.result};
 let status='UNVERIFIED',details={};
 try{
  if(chain==='btc'){
   if(!/^[a-f0-9]{64}$/.test(txid)||!/^\d+$/.test(String(r.eventIndex)))throw Error('Invalid BTC reference');
   const results=[];
   for(const base of BTC){try{const j=await request(base+txid),out=j.vout?.[Number(r.eventIndex)];if(j.txid!==txid||!out||!Number.isSafeInteger(out.value)||out.value<0)throw Error('Invalid vout');results.push({provider:base,to:out.scriptpubkey_address,amount:amount(BigInt(out.value),8),confirmed:j.status?.confirmed===true,block:j.status?.block_height??null});}catch(e){results.push({provider:base,error:e.message})}}
   details={results,scope:'vout destination and quantity only; BTC sender attribution not checked'};
   const good=results.filter(x=>!x.error);
   if(good.length===2&&good.every(x=>x.confirmed&&x.to===r.to&&equal(x.amount,r.amount))&&good[0].block===good[1].block)status='TWO_PROVIDER_OUTPUT_MATCH';
   else if(good.length===2&&good.every(x=>x.confirmed)&&good[0].to===good[1].to&&equal(good[0].amount,good[1].amount)&&good[0].block===good[1].block)status='OUTPUT_MISMATCH';
   else status='INCOMPLETE_OR_PROVIDER_DISAGREEMENT';
  }else if(Object.hasOwn(RPC,chain)){
   if(!/^0x[a-f0-9]{64}$/.test(txid))throw Error('Invalid EVM txid');
   const id=await rpc('eth_chainId',[]);if(!hex(id)||BigInt(id)!==BigInt(chain.split(':')[1]))throw Error('Chain mismatch');
   const receipt=await rpc('eth_getTransactionReceipt',[txid]);const tx=await rpc('eth_getTransactionByHash',[txid]);
   if(!receipt||!tx||receipt.transactionHash?.toLowerCase()!==txid||tx.hash?.toLowerCase()!==txid||receipt.blockHash!==tx.blockHash||!hex(receipt.blockNumber)||receipt.blockNumber!==tx.blockNumber||!['0x0','0x1'].includes(receipt.status))throw Error('Missing or inconsistent receipt');
   if(receipt.status==='0x0'){status='FAILED_TRANSACTION';details={block:receipt.blockNumber};}
   else{
    const block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]);if(!block||block.hash!==receipt.blockHash||!hex(block.timestamp))throw Error('Block mismatch');
    let from,to,qty,contract=String(r.contract||'').toLowerCase(),dec;
    if(contract){
     if(!/^0x[a-f0-9]{40}$/.test(contract)||!/^\d+$/.test(String(r.eventIndex)))throw Error('Invalid token reference');
     const log=receipt.logs?.find(l=>hex(l.logIndex)&&BigInt(l.logIndex)===BigInt(r.eventIndex));
     if(!log||log.removed||log.address?.toLowerCase()!==contract||log.topics?.length!==3||log.topics[0]?.toLowerCase()!==topic||!log.topics.slice(1).every(t=>/^0x0{24}[a-f0-9]{40}$/i.test(t))||!/^0x[a-f0-9]{64}$/i.test(log.data))throw Error('Requested ERC20 log not established');
     const d=await rpc('eth_call',[{to:contract,data:'0x313ce567'},receipt.blockNumber]);if(!/^0x[a-f0-9]{64}$/i.test(d)||BigInt(d)>36n)throw Error('Historical decimals unavailable');
     dec=Number(BigInt(d));from='0x'+log.topics[1].slice(-40);to='0x'+log.topics[2].slice(-40);qty=amount(BigInt(log.data),dec);
    }else{
     if(r.eventIndex!=='0'&&r.eventIndex!==0)throw Error('Native direct transfer requires eventIndex 0; internal traces unsupported');
     from=tx.from;to=tx.to;dec=18;if(!hex(tx.value))throw Error('Invalid value');qty=amount(BigInt(tx.value),dec);
    }
    if(!from||!to)throw Error('Missing address');
    const stamp=new Date(Number(BigInt(block.timestamp))*1000).toISOString();
    details={from,to,amount:qty,contract,decimals:dec,block:receipt.blockNumber,blockHash:receipt.blockHash,timestamp:stamp,scope:contract?'ERC20 Transfer event; registry authenticity not independently established':'Top-level native value only'};
    const same=from.toLowerCase()===String(r.from||'').toLowerCase()&&to.toLowerCase()===String(r.to||'').toLowerCase()&&equal(qty,r.amount);
    status=same?'RPC_TRANSFER_FIELDS_MATCH':'RPC_TRANSFER_FIELDS_MISMATCH';
   }
  }else throw Error('Unsupported chain; SOL/XRP and other networks require separate verification');
 }catch(e){details.error=String(e.message||e);if(status==='UNVERIFIED')status='UNAVAILABLE_OR_UNSUPPORTED'}
 return {schema:'evidence-tracer-live-check/1',chain,txid,status,details,observations,note:'Explicit provider observation; no legal attribution or finality guarantee. No history-completeness claim. Raw response text hash identifies saved UTF-8 representation.'};
}

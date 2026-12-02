export function networkGraph(events,selected,max=120){
 const key=(c,a)=>c+"|"+(c.startsWith("evm:")?a.toLowerCase():a);
 const edges=events.filter(e=>["transfer","receipt","deposit"].includes(e.type)&&e.chain&&e.from&&e.to).map(e=>({id:e.id,from:key(e.chain,e.from),to:key(e.chain,e.to),chain:e.chain,asset:e.asset,amount:e.amount,timestamp:e.timestamp,source:e.from,destination:e.to}));
 const seed=edges.find(e=>e.id===selected),nodes=new Set(seed?[seed.from,seed.to]:[]),chosen=new Map();
 if(seed){chosen.set(seed.id,seed);for(let depth=0;depth<3;depth++){const frontier=new Set(nodes);for(const e of edges){if(chosen.size>=max)break;if(frontier.has(e.from)||frontier.has(e.to)){chosen.set(e.id,e);nodes.add(e.from);nodes.add(e.to)}}}}
 else for(const e of edges.slice(0,max)){chosen.set(e.id,e);nodes.add(e.from);nodes.add(e.to)}
 return {edges:[...chosen.values()],nodeCount:nodes.size,limited:edges.length>chosen.size,note:"Reported connections only; not chronological fund attribution or bridge matching."};
}

export function extractCandidates(text){
 if(typeof text!=="string"||text.length>2000000)throw Error("Text limit");
 const hits=[],seen=new Set();for(const [kind,re] of [["EVM_TX",/\b0x[a-fA-F0-9]{64}\b/g],["EVM_ADDRESS",/\b0x[a-fA-F0-9]{40}\b/g],["HEX64",/\b[a-fA-F0-9]{64}\b/g],["BTC_BECH32",/\bbc1[ac-hj-np-z02-9]{11,87}\b/g],["BASE58_CANDIDATE",/\b[1-9A-HJ-NP-Za-km-z]{32,88}\b/g]]){
 for(const m of text.matchAll(re)){if(kind==="HEX64"&&text.slice(Math.max(0,m.index-2),m.index)==="0x")continue;const k=m[0];if(seen.has(k))continue;seen.add(k);hits.push({kind,value:k,offset:m.index});if(hits.length>=500)return {hits,truncated:true}}
 }return {hits,truncated:false};
}

export function compareText(before,after){
 if(typeof before!=="string"||typeof after!=="string"||before.length>2000000||after.length>2000000)throw Error("Text limit");
 const lines=s=>s.replace(/\r\n?/g,"\n").split("\n").map(x=>x.trim()).filter(Boolean);
 const a=lines(before),b=lines(after);if(a.length>20000||b.length>20000)throw Error("Line limit");
 const counts=l=>{const m=new Map();for(const s of l)m.set(s,(m.get(s)||0)+1);return m};
 const am=counts(a),bm=counts(b),added=[],removed=[];
 for(const [s,n] of bm)if(n>(am.get(s)||0))added.push({text:s,count:n-(am.get(s)||0)});
 for(const [s,n] of am)if(n>(bm.get(s)||0))removed.push({text:s,count:n-(bm.get(s)||0)});
 return {beforeLines:a.length,afterLines:b.length,added,removed,normalizedSequenceEqual:a.length===b.length&&a.every((s,i)=>s===b[i]),note:"Whitespace-trimmed line multiset comparison; layout, order, scans and semantic meaning require manual review."};
}

export function solTransfer(raw,e){
 const t=raw?.result;if(!t||t.transaction?.signatures?.[0]!==e.txid||!t.meta)return {status:"UNAVAILABLE_OR_UNSUPPORTED"};
 if(t.meta.err!==null)return {status:"FAILED_TRANSACTION",slot:t.slot};
 const ix=t.transaction.message.instructions?.[Number(e.eventIndex)];if(!ix||ix.programId!=="11111111111111111111111111111111"||ix.parsed?.type!=="transfer"||!Number.isSafeInteger(ix.parsed.info?.lamports)||ix.parsed.info.lamports<0)return {status:"UNSUPPORTED_INSTRUCTION",slot:t.slot};
 if(e.asset!=="SOL"||e.contract)return {status:"UNSUPPORTED_ASSET"};
 const i=ix.parsed.info, n=BigInt(i.lamports),v=n.toString().padStart(10,"0"),amount=v.slice(0,-9)+"."+v.slice(-9);
 const canon=s=>{const m=/^(\d+)(?:\.(\d+))?$/.exec(s);if(!m)return null;return BigInt(m[1])*1000000000n+BigInt((m[2]||"").padEnd(9,"0"))};
 const valid=/^\d+(?:\.\d{1,9})?$/.test(e.amount);
 return {status:valid&&i.source===e.from&&i.destination===e.to&&canon(e.amount)===n?"RPC_TRANSFER_FIELDS_MATCH":"RPC_TRANSFER_FIELDS_MISMATCH",slot:t.slot,source:i.source,destination:i.destination,amount,feeLamports:t.meta.fee,scope:"Top-level system transfer only; no SPL tokens or inner instructions"};
}

export function xrpTransfer(raw,e){
 const r=raw?.result;if(!r||r.validated!==true)return {status:"UNAVAILABLE_OR_UNSUPPORTED"};
 const t=r.tx_json||r,meta=r.meta;
 if(String(r.hash||t.hash||"").toUpperCase()!==e.txid.toUpperCase()||!meta)return {status:"UNAVAILABLE_OR_UNSUPPORTED"};
 if(meta.TransactionResult!=="tesSUCCESS")return {status:"FAILED_TRANSACTION"};
 if(t.TransactionType!=="Payment"||e.asset!=="XRP"||e.contract||e.eventIndex!=="0"||typeof meta.delivered_amount!=="string"||!/^\d+$/.test(meta.delivered_amount))return {status:"UNSUPPORTED_PAYMENT"};
 const n=BigInt(meta.delivered_amount),v=n.toString().padStart(7,"0"),amount=v.slice(0,-6)+"."+v.slice(-6);
 const m=/^(\d+)(?:\.(\d{1,6}))?$/.exec(e.amount),qty=m?BigInt(m[1])*1000000n+BigInt((m[2]||"").padEnd(6,"0")):null;
 return {status:t.Account===e.from&&t.Destination===e.to&&qty===n?"RPC_TRANSFER_FIELDS_MATCH":"RPC_TRANSFER_FIELDS_MISMATCH",source:t.Account,destination:t.Destination,amount,destinationTag:t.DestinationTag??null,ledger:r.ledger_index??t.ledger_index,scope:"Validated native XRP delivered amount; destination tag displayed, not matched"};
}
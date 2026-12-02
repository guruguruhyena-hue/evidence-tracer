export function layoutGraph(graph,maxNodes=24){
 const keys=new Map(),edges=[];
 for(const e of graph.edges){const pending=[...new Set([e.from,e.to])].filter(k=>!keys.has(k));if(keys.size+pending.length>maxNodes||edges.length>=48)continue;for(const k of pending)keys.set(k,{key:k,address:k.slice(k.indexOf("|")+1),chain:k.slice(0,k.indexOf("|"))});edges.push(e)}
 const list=[...keys.values()],columns=Math.min(4,Math.max(1,Math.ceil(Math.sqrt(list.length||1))));
 const nodes=list.map((n,i)=>({...n,x:24+(i%columns)*205,y:36+Math.floor(i/columns)*100}));
 return {nodes,edges,width:Math.max(230,columns*205+20),height:Math.max(120,Math.ceil(nodes.length/columns)*100+35),limited:graph.limited||edges.length<graph.edges.length};
}

export function compareHistories(a,b){
 const x=new Set(a.records.map(r=>r.signature)),y=new Set(b.records.map(r=>r.signature));
 const onlyA=[...x].filter(s=>!y.has(s)),onlyB=[...y].filter(s=>!x.has(s));
 return {counts:[x.size,y.size],onlyA,onlyB,status:onlyA.length||onlyB.length?"PROVIDER_DIFFERENCE":a.stop==="ERROR"||b.stop==="ERROR"?"INCOMPLETE_ERROR":!x.size?"EMPTY_RESPONSES_NOT_PROOF":a.stop==="PAGE_LIMIT"||b.stop==="PAGE_LIMIT"?"BOUNDED_MATCH_NOT_COMPLETE":"RETURNED_WINDOW_MATCH_NOT_COMPLETE",note:"Agreement concerns returned signatures only. Provider retention, pruning, changing tip and omissions may limit coverage. No proof of absence."};
}

export async function collectHistory(address,minSlot,maxPages,rpc,limit=200){
 if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)||!Number.isSafeInteger(minSlot)||minSlot<0||!Number.isInteger(maxPages)||maxPages<1||maxPages>10||!Number.isInteger(limit)||limit<1||limit>1000)throw Error("Invalid history query");
 const records=[],seen=new Set();let before=null,previousSlot=Infinity,stop="PAGE_LIMIT",error=null,pages=0;
 try{for(let p=0;p<maxPages;p++){
  const config={limit,commitment:"finalized"};if(before)config.before=before;
  const rows=await rpc("getSignaturesForAddress",[address,config]);pages++;
  if(!Array.isArray(rows)||rows.length>limit)throw Error("Invalid signature page");
  let below=false;for(const r of rows){
   if(!r||typeof r.signature!=="string"||!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(r.signature)||!Number.isSafeInteger(r.slot)||r.slot<0||r.slot>previousSlot||seen.has(r.signature))throw Error("Repeated signature or invalid cursor/slot order");
   seen.add(r.signature);previousSlot=r.slot;if(r.slot<minSlot){below=true;continue}
   records.push({signature:r.signature,slot:r.slot,blockTime:r.blockTime??null,err:r.err??null});
  }
  if(below){stop="LOWER_SLOT_REACHED";break}if(!rows.length){stop="EMPTY_PAGE";break}if(rows.length<limit){stop="SHORT_PAGE";break}before=rows.at(-1).signature;
 }}catch(e){stop="ERROR";error=String(e.message||e)}
 return {records,pages,stop,error,oldestSlot:records.length?records.at(-1).slot:null,newestSlot:records.length?records[0].slot:null};
}
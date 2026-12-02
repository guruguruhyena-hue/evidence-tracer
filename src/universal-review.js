import {digest} from './forensic-core.js';
import {collectHistory,compareHistories} from './universal-review-core.js';
const DB='evidence-tracer-universal-local-v1',STORE='snapshots',KEY='current';
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Local storage blocked'))})}
async function transaction(mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction(STORE,mode),r=fn(t.objectStore(STORE));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error||r.error);t.onabort=()=>reject(t.error||Error('Storage aborted'))})}finally{d.close()}}
export async function saveSnapshot(value){return transaction('readwrite',s=>s.put(value,KEY))}
export async function loadSnapshot(){return transaction('readonly',s=>s.get(KEY))}
export async function clearSnapshot(){return transaction('readwrite',s=>s.delete(KEY))}
export async function solHistory(address,minSlot,maxPages,fetcher=fetch){
 const endpoints=['https://api.mainnet-beta.solana.com','https://solana-rpc.publicnode.com'];
 const providers=await Promise.all(endpoints.map(async url=>{
  const observations=[];
  const result=await collectHistory(address,minSlot,maxPages,async(method,params)=>{
   const request={jsonrpc:'2.0',id:1,method,params},o={url,request,retrievedAt:new Date().toISOString()};observations.push(o);
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
   try{const res=await fetcher(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(request),signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});o.httpStatus=res.status;const raw=await res.text();if(raw.length>2000000)throw Error('Response limit');o.raw=raw;o.sha256=await digest(new TextEncoder().encode(raw));if(!res.ok)throw Error('HTTP '+res.status);const j=JSON.parse(raw);if(j.id!==1||j.error||!Array.isArray(j.result))throw Error('RPC error or invalid response');return j.result}
   catch(e){o.error=String(e.message||e);throw e}finally{clearTimeout(timer)}
  });
  return {url,...result,observations}
 }));
 return {schema:'evidence-tracer-sol-history/1',address,minSlot,maxPages,generatedAt:new Date().toISOString(),providers,comparison:compareHistories(...providers)};
}
export function graphSvg(layout,selected='',onSelect){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 const make=(tag,attrs={},text)=>{const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(text!==undefined)x.textContent=text;return x};
 svg.setAttribute('viewBox','0 0 '+layout.width+' '+layout.height);svg.setAttribute('role','img');svg.setAttribute('aria-label','Reported transfer connections');svg.setAttribute('width',layout.width);svg.setAttribute('height',layout.height);
 svg.append(make('rect',{width:layout.width,height:layout.height,fill:'#111d29',rx:8}));
 const defs=make('defs'),marker=make('marker',{id:'flowArrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'});marker.append(make('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#75dfce'}));defs.append(marker);svg.append(defs);
 const lookup=new Map(layout.nodes.map(n=>[n.key,n]));
 for(const e of layout.edges){const a=lookup.get(e.from),b=lookup.get(e.to);if(!a||!b)continue;const same=a.key===b.key,forward=a.x<=b.x,ax=a.x+(forward?172:0),bx=b.x+(forward?0:172),ay=a.y+25,by=b.y+25;
 const d=same?'M '+(a.x+172)+' '+ay+' q 24 -45 -25 -30':a.y===b.y?'M '+ax+' '+ay+' L '+bx+' '+by:'M '+ax+' '+ay+' C '+(ax+18)+' '+ay+' '+(bx-18)+' '+by+' '+bx+' '+by;
 const g=make('g');const path=make('path',{d,fill:'none',stroke:e.id===selected?'#f2bc68':'#75dfce','stroke-width':e.id===selected?3:1.3,'marker-end':'url(#flowArrow)',opacity:.85});
 g.append(make('title',{},e.chain+' '+e.amount+' '+e.asset+' | '+e.source+' → '+e.destination),path);if(onSelect){g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',e.source+' → '+e.destination);g.addEventListener('click',()=>onSelect(e.id));g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();onSelect(e.id)}})}svg.append(g)}
 for(const n of layout.nodes){const g=make('g');g.append(make('title',{},n.chain+' '+n.address),make('rect',{x:n.x,y:n.y,width:172,height:50,rx:6,fill:'#20433f',stroke:'#51998e'}),make('text',{x:n.x+8,y:n.y+17,fill:'#79e0cf','font-size':11},n.chain),make('text',{x:n.x+8,y:n.y+36,fill:'#edf4fa','font-size':11},n.address.length>22?n.address.slice(0,10)+'…'+n.address.slice(-8):n.address));svg.append(g)}
 return svg
}

import {safePath} from './forensic-core.js';
function crc(b){let c=-1;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0}
export function zipStore(entries){
 const parts=[],central=[];let offset=0,total=0;
 if(entries.size>5000)throw Error('Too many files');
 for(const [path,data] of entries){if(!safePath(path))throw Error('Unsafe path');const n=new TextEncoder().encode(path),b=new Uint8Array(data);total+=b.length;if(total>150*1024*1024)throw Error('Package exceeds 150 MiB');
 const h=new Uint8Array(30+n.length),v=new DataView(h.buffer),c=crc(b);
 v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,c,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);h.set(n,30);
 const q=new Uint8Array(46+n.length),w=new DataView(q.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,c,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);q.set(n,46);
 parts.push(h,b);central.push(q);offset+=h.length+b.length}
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.size,true);v.setUint16(10,entries.size,true);v.setUint32(12,central.reduce((a,b)=>a+b.length,0),true);v.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/zip'});
}

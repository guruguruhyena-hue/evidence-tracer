export function normalize(row,id){
 const s=(v,max=4000)=>{if(v==null)return "";if(typeof v!=="string"||v.length>max)throw Error("Invalid text field");return v.trim()};
 const type=s(row.type,40)||"note";
 if(!["deposit","exchange","lending","interest","withdrawal_request","withdrawal_sent","receipt","transfer","refund","communication","note"].includes(type))throw Error("Unknown event type");
 const timestamp=s(row.timestamp,60),amount=s(row.amount,100),asset=s(row.asset,40),eventIndex=s(row.eventIndex,20);
 if(timestamp&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(timestamp)||!Number.isFinite(Date.parse(timestamp))))throw Error("ISO 8601 timestamp with timezone required");
 if(amount&&(!/^\d+(?:\.\d{1,36})?$/.test(amount)||!asset))throw Error("Decimal string and asset required");
 if(eventIndex&&!/^(0|[1-9]\d*)$/.test(eventIndex))throw Error("Invalid event index");
 const refs=row.evidenceIds??[];if(!Array.isArray(refs)||refs.length>100||refs.some(x=>typeof x!=="string"||x.length>100))throw Error("Invalid evidence references");
 return {id:s(id,100),timestamp,type,amount,asset,chain:s(row.chain,40),from:s(row.from,300),to:s(row.to,300),txid:s(row.txid,300),eventIndex,contract:s(row.contract,300),evidenceIds:[...new Set(refs)],notes:s(row.notes),origin:s(row.origin,100)||"USER_RECORDED"};
}

export function parseCSV(text){
 if(typeof text!=="string"||text.length>10000000)throw Error("CSV limit");
 text=text.replace(/^\uFEFF/,"");let rows=[],line=[],field="",quoted=false,after=false;
 const push=()=>{line.push(field);field="";after=false};const end=()=>{push();if(line.some(v=>v!==""))rows.push(line);line=[];if(rows.length>5001)throw Error("CSV row limit")};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;after=true}}else field+=c;continue}if(c===","){push();continue}if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;end();continue}if(after)throw Error("Unexpected character after quoted field");if(c==='"'){if(field)throw Error("Unexpected quote");quoted=true}else field+=c}
 if(quoted)throw Error("Unclosed quote");if(field||line.length||after)end();if(!rows.length)throw Error("Empty CSV");
 const headers=rows.shift().map(x=>x.trim());if(new Set(headers).size!==headers.length||!headers.includes("type")||!headers.includes("timestamp"))throw Error("CSV requires unique type,timestamp headers");
 return rows.map(r=>{if(r.length!==headers.length)throw Error("CSV column count mismatch");return Object.fromEntries(headers.map((h,i)=>[h,r[i]]))});
}

export function warnings(events,evidence){
 const known=new Set(evidence.map(e=>e.id)),seen=new Set();return events.map(e=>{const flags=[];if(!e.timestamp)flags.push("NO_TIME");if(!e.evidenceIds.length)flags.push("NO_SOURCE");if(e.evidenceIds.some(x=>!known.has(x)))flags.push("MISSING_SOURCE");if(e.amount&&/^0+(?:\.0+)?$/.test(e.amount))flags.push("ZERO_AMOUNT");
 if(["transfer","receipt"].includes(e.type)){if(!e.chain||!e.txid||!e.eventIndex||!e.to)flags.push("INCOMPLETE_TRANSFER");else{const k=[e.chain,/^(btc|evm:)/.test(e.chain)?e.txid.toLowerCase():e.txid,e.eventIndex].join("|");if(seen.has(k))flags.push("POSSIBLE_DUPLICATE");seen.add(k)}}
 if(e.type==="withdrawal_sent")flags.push("SERVICE_SENT_NOT_RECEIPT");return {id:e.id,flags}});
}

export function order(events){return [...events].sort((a,b)=>(a.timestamp?Date.parse(a.timestamp):Infinity)-(b.timestamp?Date.parse(b.timestamp):Infinity)||a.id.localeCompare(b.id))}

export function csv(events){const keys=["id","timestamp","type","asset","amount","chain","from","to","txid","eventIndex","contract","evidenceIds","notes","origin"];const q=v=>{let x=Array.isArray(v)?v.join("|"):String(v??"");if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"'};return "\uFEFF"+keys.join(",")+"\r\n"+events.map(e=>keys.map(k=>q(e[k])).join(",")).join("\r\n")}
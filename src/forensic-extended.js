export function extendedAudit(input,base){
 const units=v=>{if(typeof v!=='string'||!/^\d+(?:\.\d{1,36})?$/.test(v)||v.length>100)throw Error('Decimal string required (max 36 places)');const [a,b='']=v.split('.');return BigInt(a)*10n**36n+BigInt(b.padEnd(36,'0'))};
 const fmt=n=>{const sign=n<0n?'-':'';n=n<0n?-n:n;const s=n.toString().padStart(37,'0');return sign+s.slice(0,-36)+(s.slice(-36).replace(/0+$/,'')?'.'+s.slice(-36).replace(/0+$/,''):'')};
 const time=s=>Date.parse(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(?::\d\d)?$/.test(s||'')?s.replace(' ','T')+'+09:00':s);
 const addr=(s,c)=>c.startsWith('evm:')?String(s||'').toLowerCase():String(s||'');
 const scopes=input.sweepScopes||[], loans=input.loans||[], backing=input.backingCandidates||[];
 if(![scopes,loans,backing].every(Array.isArray)||scopes.length>100||loans.length>1000||backing.length>10000)throw Error('Extended input limit');
 const rows=base.events.filter(e=>e.eligible&&!e.flags.includes('SIMILAR_SENDER_REVIEW'));
 const groupResults=[];
 for(const s of scopes){
  const c=String(s.chain||''), a=addr(s.depositAddress,c),b=addr(s.aggregationAddress,c),start=time(s.start),end=time(s.end);
  if(!c||!a||!b||a===b||!s.asset||!Number.isFinite(start)||!Number.isFinite(end)||start>=end)throw Error('Invalid sweep scope');
  const scoped=rows.filter(e=>e.chain===c&&e.asset===s.asset&&time(e.timestamp)>=start&&time(e.timestamp)<=end);
  const incoming=scoped.filter(e=>addr(e.to,c)===a&&addr(e.from,c)!==a);
  const outgoing=scoped.filter(e=>addr(e.from,c)===a&&addr(e.to,c)===b);
  const otherOut=scoped.filter(e=>addr(e.from,c)===a&&addr(e.to,c)!==a&&addr(e.to,c)!==b);
  const swaps=(input.swaps||[]).filter(x=>x.chain===c&&x.assetIn===s.asset&&addr(x.depositAddress,c)===a&&addr(x.aggregationAddress,c)===b&&time(x.timestamp)>=start&&time(x.timestamp)<=end);
  const sum=es=>es.reduce((n,e)=>n+units(e.amount),0n);
  const inTotal=sum(incoming),outTotal=sum(outgoing),otherTotal=sum(otherOut);
  // Fee and opening/closing amounts are explicitly supplied, not inferred from differences.
  const fee=units(s.observedFee||'0'),opening=s.openingBalance==null?null:units(s.openingBalance),closing=s.closingBalance==null?null:units(s.closingBalance);
  const residual=opening===null||closing===null?null:opening+inTotal-outTotal-otherTotal-fee-closing;
  const candidates=[];
  const sorted=[...outgoing].sort((a,b)=>time(a.timestamp)-time(b.timestamp));
  const sortedSwaps=[...swaps].sort((a,b)=>time(a.timestamp)-time(b.timestamp));
  // Enumerate contiguous groups of up to 8 on each side, not arbitrary subset matching.
  // Candidate groups may overlap; never allocate them as independent principal.
  let truncated=false;
  outer:for(let i=0;i<sortedSwaps.length;i++){
   let expected=0n;
   for(let j=i;j<Math.min(i+8,sortedSwaps.length);j++){
    expected+=units(sortedSwaps[j].amountIn);
    for(let k=0;k<sorted.length;k++){
     if(time(sorted[k].timestamp)<=time(sortedSwaps[j].timestamp))continue;
     let actual=0n;
     for(let l=k;l<Math.min(k+8,sorted.length);l++){
      actual+=units(sorted[l].amount);
      const diff=actual-expected;
      if(diff===0n||(s.observedFee!==undefined&&fee>0n&&diff===-fee)){
       candidates.push({swapIds:sortedSwaps.slice(i,j+1).map(x=>x.id),rows:sorted.slice(k,l+1).map(x=>x.row),expected:fmt(expected),actual:fmt(actual),difference:fmt(diff),kind:diff===0n?'EXACT_GROUP':'FEE_DIFFERENCE_CANDIDATE'});
       if(candidates.length>=500){truncated=true;break outer}
      }
      if(actual>expected)break;
     }
    }
   }
  }
  groupResults.push({id:s.id,chain:c,asset:s.asset,incomingRows:incoming.map(e=>e.row),sweepRows:outgoing.map(e=>e.row),otherOutRows:otherOut.map(e=>e.row),inTotal:fmt(inTotal),sweepTotal:fmt(outTotal),otherOutTotal:fmt(otherTotal),reportedFee:fmt(fee),opening:opening===null?null:fmt(opening),closing:closing===null?null:fmt(closing),residual:residual===null?null:fmt(residual),candidates,truncated,status:residual===null?'BALANCES_NOT_SUPPLIED':residual===0n?'IMPORTED_BALANCE_ARITHMETIC_MATCH':'IMPORTED_BALANCE_DIFFERENCE',note:'Scope totals include all eligible imported transfers, including possible gas top-ups. Fee is user supplied, must apply to this asset and interval. Exact group matches overlap and do not prove allocation; groups limited to 8 contiguous swaps/sweeps. No candidate does not prove absence.'});
 }
 const loanResults=loans.map(l=>{
  const principal=units(l.principal),profit=units(l.profit),from=time(l.start),to=time(l.end);
  if(!l.id||!l.chain||!l.asset||!Number.isFinite(from)||!Number.isFinite(to)||from>=to)throw Error('Invalid loan');
  const refs=backing.filter(b=>b.loanId===l.id);
  const checked=refs.map(b=>{
   const e=rows.find(e=>e.row===b.transferRow);
   const eligible=!!e&&e.chain===l.chain&&e.asset===l.asset&&time(e.timestamp)>=from&&time(e.timestamp)<=to&&Array.isArray(l.wallets)&&l.wallets.some(w=>addr(w,l.chain)===addr(e.to,l.chain))&&typeof b.source==='string'&&b.source.trim().length>0;
   return {transferRow:b.transferRow,source:b.source,kind:b.kind,amount:eligible?e.amount:null,status:eligible?'IMPORTED_INFLOW_CANDIDATE':'INSUFFICIENT_CORRESPONDENCE'};
  });
  const unique=new Map(checked.filter(x=>x.status==='IMPORTED_INFLOW_CANDIDATE').map(x=>[x.transferRow,x]));
  const candidateTotal=[...unique.values()].reduce((n,x)=>n+units(x.amount),0n);
  return {id:l.id,asset:l.asset,principal:fmt(principal),claimedProfit:fmt(profit),claimedTotal:fmt(principal+profit),candidateInflowTotal:fmt(candidateTotal),candidateMinusClaimedProfit:fmt(candidateTotal-profit),candidates:checked,status:'PROFIT_BACKING_NOT_ESTABLISHED',note:'Candidate inflows may be principal, other customers, loans or unrelated transfers. Do not sum candidates across loans. Requires protocol position/receipts, opening/closing balances and off-chain records.'};
 });
 return {...base,sweepGroups:groupResults,lendingReview:loanResults};
}

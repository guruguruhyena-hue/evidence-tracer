import {recheck} from './src/forensic-live.js';
import {download} from './src/export.js';
const $=id=>document.getElementById(id);let result=null;
$('run').onclick=async()=>{result=null;$('save').disabled=true;const b=$('run');b.disabled=true;try{if(!$('consent').checked)throw Error('同意が必要です');const f=$('file').files[0];if(!f||f.size>20*1024*1024)throw Error('JSON 20 MiB以下を選択');const x=JSON.parse(await f.text()),i=Number($('row').value)-1;if(!Number.isInteger(i)||i<0||!x.transfers?.[i])throw Error('行番号が不正');$('out').textContent='公開APIへ照会中';result=await recheck(x.transfers[i]);$('out').textContent=JSON.stringify(result,null,2);$('save').disabled=false}catch(e){$('out').textContent=e.message}finally{b.disabled=false}};
$('save').onclick=()=>{if(result)download('live-recheck.json',JSON.stringify(result,null,2),'application/json')};

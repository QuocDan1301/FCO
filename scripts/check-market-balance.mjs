import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-bp-protection-'));
const previewUrl = process.env.FCO_LAYOUT_URL || 'http://127.0.0.1:5174/FCO/?game-layout-preview=1';
console.log('Layout screenshots and reports:',here);
const profile = await mkdtemp(path.join(here, 'card-test-browser-'));
const proc = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--mute-audio','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], { windowsHide: true, stdio: 'ignore' });
let ws;
try {
  let port;
  for (let i=0;i<100;i++) { try { port = Number((await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]); break; } catch { await new Promise(r=>setTimeout(r,100)); } }
  if (!port) throw new Error('Chrome did not start');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const target = targets.find(t=>t.type==='page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0; const pending = new Map(); const errors=[];
  ws.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p?.reject(m.error):p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  await send('Page.enable'); await send('Runtime.enable');

  const waitFor=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}throw new Error('Timed out: '+expression);};
  for(const balance of [0,1000000000000000000]){
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://127.0.0.1:5174/FCO/?market-column-preview=1&balance='+balance});
    await waitFor("!!document.querySelector('.mk-search input')");
    await evaluate("(()=>{const e=document.querySelector('.mk-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'Messi');e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
    await evaluate("document.querySelector('.mk-search').requestSubmit();true");
    await waitFor("document.querySelectorAll('.market-row').length>0");
    const result=await evaluate("(()=>{const rows=[...document.querySelectorAll('.market-row:not(.is-dim) .market-price:not(.is-unpriced)')];return {count:rows.length,dim:rows.filter(e=>e.classList.contains('is-unaffordable')).length,opacities:rows.map(e=>Number(getComputedStyle(e.querySelector('b')).opacity)),hasNote:document.querySelector('.market-workspace').textContent.includes('Chưa đủ số dư')}})()");
    if(!result.count||result.hasNote)throw new Error('Missing rows or obsolete balance note '+JSON.stringify(result));
    if(balance===0&&(result.dim!==result.count||result.opacities.some(n=>n>.5)))throw new Error('Insufficient BP prices are not dimmed '+JSON.stringify(result));
    if(balance>0&&(result.dim!==0||result.opacities.some(n=>n!==1)))throw new Error('Affordable prices are dimmed '+JSON.stringify(result));
    await writeFile(path.join(here,'market-balance-'+balance+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    console.log('Balance '+balance+': '+result.count+' rows, '+result.dim+' dimmed, no obsolete note');
  }
  if(errors.length)throw new Error(errors.join(';'));
  console.log('PASS. Screenshots: '+here);
}finally{if(ws)ws.close();proc.kill();}

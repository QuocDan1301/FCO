import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = os.tmpdir();
const testUrl = process.env.CARD_TEST_URL || 'http://127.0.0.1:5174/FCO/?card-calibration=1&size=160&debug=0';
const profile = await mkdtemp(path.join(here, 'card-test-browser-'));
const proc = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], { windowsHide: true, stdio: 'ignore' });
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

  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:testUrl});
  let ready=false;
  for(let i=0;i<150;i++){if(await evaluate("document.querySelectorAll('[data-calibration-tier]').length===56")){ready=true;break;}await new Promise(r=>setTimeout(r,200));}
  if(!ready)throw new Error('Comparison page unavailable');
  const report=await evaluate(`(()=>{
    const source=document.querySelector('[data-card-season="my"]');
    const tests=[
      ['fco-used-card','',80,110],
      ['reveal-card','opening-finished',220,300],
      ['hero-card-front','hero-cards',200,280],
      ['fco-target-card','fco-upgrade',180,260],
      ['uc-shake','',200,280],
      ['material-slot','',80,110],
      ['mk-card','',180,218]
    ];
    return tests.map(([cls,parent,w,h])=>{
      const surround=document.createElement('div');surround.className=parent;
      Object.assign(surround.style,{position:'fixed',left:'0px',top:'0px',width:w+'px',height:h+'px',visibility:'hidden'});
      const host=document.createElement('div');host.className=cls;
      Object.assign(host.style,{width:w+'px',height:h+'px'});
      const clone=source.cloneNode(true);clone.classList.add('compact');clone.querySelector('.card-artwork').classList.add('compact');
      host.appendChild(clone);surround.appendChild(host);document.body.appendChild(surround);
      const r=clone.getBoundingClientRect(),art=clone.querySelector('.card-artwork').getBoundingClientRect();
      const row={context:cls,width:r.width,height:r.height,artWidth:art.width,artHeight:art.height};surround.remove();return row;
    });
  })()`);
  console.log(JSON.stringify(report,null,2));
  await writeFile(path.join(here,process.argv[2] || 'card-visibility-report.json'),JSON.stringify(report,null,2));
  if(report.some(r=>r.width<1||r.height<1||r.artWidth<1||r.artHeight<1))throw new Error('A player card collapsed inside a legacy display slot');
  console.log('PASS: all legacy card slots have visible canvas and artwork bounds.');
} finally {ws?.close();proc.kill();}

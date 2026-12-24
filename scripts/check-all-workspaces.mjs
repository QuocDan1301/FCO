import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-workspaces-check-'));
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

  const waitFor=async expression=>{for(let i=0;i<180;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}throw new Error('Timed out: '+expression);};
  await send('Page.navigate',{url:previewUrl});
  await waitFor("!!document.querySelector('.app-dock')");
  const report=[];
  for(const size of [{width:1920,height:1005},{width:1366,height:768}]){
    await send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:1,mobile:false});
    for(const view of ['collection','lineup','market','inventory','upgrade','shop','missions','locker','history','ranks','upgrade-ranks','plus8','pvp']){
      await evaluate(`sessionStorage.setItem('fco-update-next-view',${JSON.stringify(view)});true`);
      await send('Page.navigate',{url:previewUrl});
      await waitFor(`!!document.querySelector('.main-content.view-${view}')`);
      await waitFor("!!document.querySelector('.main-content>.workspace')");
      const r=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};const m=document.querySelector('.main-content');return {menu:rect(document.querySelector('.topbar-bar')),first:rect(m.firstElementChild),panel:rect(m.querySelector('.workspace')),dock:rect(document.querySelector('.app-dock')),w:innerWidth}})()`);
      if(Math.abs(r.first.y-r.menu.bottom)>1)throw new Error(view+' has a gap below the menu: '+JSON.stringify(r));
      if(r.panel.w<100||r.panel.h<100||r.panel.x<-.5||r.panel.right>r.w+.5||r.panel.bottom>r.dock.y+1)throw new Error(view+' overflows or collapses: '+JSON.stringify(r));
      report.push({size,view,...r});
      console.log(size.width+' '+view+': '+r.panel.w.toFixed(1)+' × '+r.panel.h.toFixed(1)+', gap '+(r.first.y-r.menu.bottom).toFixed(1));
      if(size.width===1920&&['market','inventory','shop','missions','locker'].includes(view)){
        await writeFile(path.join(here,view+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
      }
    }
  }
  if(errors.length)throw new Error('Runtime errors: '+errors.join(';'));
  await writeFile(path.join(here,'report.json'),JSON.stringify(report,null,2));
  console.log('PASS: all 13 standard pages at both viewport sizes. '+here);
} finally {if(ws)ws.close();proc.kill();}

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

  const waitFor=async expression=>{for(let i=0;i<240;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}throw new Error('Timed out: '+expression);};
  const reports=[];
  for(const size of [{width:1920,height:1005},{width:1366,height:768}]){
    await send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:previewUrl});
    await waitFor("!!document.querySelector('.topbar-bar')");
    await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
    await waitFor("!!document.querySelector('.squad-act-upgrade')");
    await evaluate("document.querySelector('.squad-act-upgrade').click();true");
    await waitFor("!!document.querySelector('.fco-protect:not(:disabled)')");
    await evaluate("document.querySelector('.fco-protect').click();true");
    await waitFor("!!document.querySelector('.bp-protect')");
    await evaluate("(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.bp-protect img')].map(async im=>{try{await im.decode()}catch{}}));await new Promise(r=>setTimeout(r,250));return true})()");
    const geometry=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {panel:rect(document.querySelector('.bp-protect-modal .modal-panel')),player:rect(document.querySelector('.bp-protect-card .player-card')),settings:rect(document.querySelector('.bp-protect-settings')),actions:rect(document.querySelector('.bp-protect-actions')),root:rect(document.querySelector('.bp-protect')),viewport:{w:innerWidth,h:innerHeight}}})()`);
    if(geometry.panel.x<-.5||geometry.panel.y<-.5||geometry.panel.right>size.width+.5||geometry.panel.bottom>size.height+.5)throw new Error('Modal exceeds screen '+JSON.stringify(geometry));
    if(geometry.player.w<50||geometry.player.h<50)throw new Error('Player card collapsed');
    if(size.width>620&&geometry.actions.bottom>geometry.panel.bottom+1)throw new Error('Actions overflow modal '+JSON.stringify(geometry));
    await writeFile(path.join(here,`bp-protection-${size.width}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    reports.push({size,...geometry});console.log(size.width+'×'+size.height+': modal '+geometry.panel.w.toFixed(1)+'×'+geometry.panel.h.toFixed(1));
    if(!await evaluate("document.querySelector('.bp-protect-confirm').disabled"))throw new Error('Unchanged settings should not confirm');
    await evaluate("document.querySelector('[aria-label=\"Tăng tỷ lệ bảo vệ\"]').click();true");
    await waitFor("document.querySelector('#bp-protect-range').value==='10'");
    const costs=await evaluate("(()=>{const number=s=>Number(s.replaceAll(',',''));return {full:number(document.querySelectorAll('.bp-protect-prices strong')[1].textContent),cost:number(document.querySelector('.bp-protect-total dd').textContent)}})()");
    if(costs.cost!==Math.round(costs.full*.1))throw new Error('Incorrect protection cost '+JSON.stringify(costs));
    await evaluate("document.querySelector('.bp-protect-actions button:last-child').click();true");
    await waitFor("!document.querySelector('.bp-protect')");
    await evaluate("document.querySelector('.fco-protect').click();true");
    await waitFor("!!document.querySelector('#bp-protect-range')");
    if(await evaluate("document.querySelector('#bp-protect-range').value")!=='0')throw new Error('Cancel saved draft changes');
    await evaluate("document.querySelector('.bp-protect-fixed input').click();document.querySelector('[aria-label=\"Tăng tỷ lệ bảo vệ\"]').click();true");
    await waitFor("!document.querySelector('.bp-protect-confirm').disabled");
    await evaluate("document.querySelector('.bp-protect-confirm').click();true");
    await waitFor("!document.querySelector('.bp-protect')");
    if(!await evaluate("document.querySelector('.fco-protect').textContent.includes('10%')"))throw new Error('Confirmed protection not applied');
    await evaluate("document.querySelector('.fco-protect').click();true");
    await waitFor("!!document.querySelector('#bp-protect-range')");
    if(!await evaluate("document.querySelector('#bp-protect-range').value==='10' && document.querySelector('.bp-protect-fixed input').checked"))throw new Error('Confirmed settings were not retained');
    await evaluate("new Promise(resolve=>setTimeout(resolve,250))");
    const checkbox=await evaluate("(()=>{const e=document.querySelector('.bp-protect-fixed input'),r=e.getBoundingClientRect(),s=getComputedStyle(e),p=getComputedStyle(e,'::after');return {x:r.x,y:r.y,w:r.width,h:r.height,appearance:s.appearance,glyphBackground:p.backgroundImage,glyphWidth:p.width,glyphHeight:p.height}})()");
    if(checkbox.appearance!=='none'||checkbox.glyphBackground!=='none'||Math.abs(parseFloat(checkbox.glyphWidth)-6)>.1||Math.abs(parseFloat(checkbox.glyphHeight)-11)>.1)throw new Error('Native/global checkbox glyph is still active '+JSON.stringify(checkbox));
    await writeFile(path.join(here,`checkbox-${size.width}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png',clip:{x:Math.floor(checkbox.x)-8,y:Math.floor(checkbox.y)-8,width:Math.ceil(checkbox.w)+16,height:Math.ceil(checkbox.h)+16,scale:3}})).data,'base64'));
    for(let i=0;i<9;i++){await evaluate("document.querySelector('[aria-label=\"Tăng tỷ lệ bảo vệ\"]').click();true");await new Promise(r=>setTimeout(r,10));}
    await waitFor("document.querySelector('#bp-protect-range').value==='100'");
    if(!await evaluate("document.querySelector('[aria-label=\"Tăng tỷ lệ bảo vệ\"]').disabled"))throw new Error('Slider can exceed 100%');
    const blocked=await evaluate("!!document.querySelector('.bp-protect-notices .is-warning')");
    if(blocked&&!await evaluate("document.querySelector('.bp-protect-confirm').disabled"))throw new Error('Invalid protection can be confirmed');
    console.log('Cost calculation, draft cancel, confirm, fixed setting and 100% bound passed.');
  }
  if(errors.length)throw new Error('Runtime errors: '+errors.join(';'));
  await writeFile(path.join(here,'report.json'),JSON.stringify(reports,null,2));
  console.log('PASS. Screenshots: '+here);
}finally{if(ws)ws.close();proc.kill();}

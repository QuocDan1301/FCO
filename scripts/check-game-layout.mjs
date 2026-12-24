import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-layout-check-'));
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

  const baseline=process.argv.includes('baseline');
  const viewports=baseline?[{width:1920,height:1005}]:[{width:1920,height:1005},{width:2560,height:1440},{width:1600,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:768},{width:844,height:390},{width:844,height:390,touch:true}];
  const reports=[];
  const waitFor=async expression=>{for(let i=0;i<200;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,150));}throw new Error('Timed out: '+expression);};
  for(const size of viewports){
    await send('Emulation.setTouchEmulationEnabled',{enabled:!!size.touch,maxTouchPoints:1});
    await send('Emulation.setDeviceMetricsOverride',{width:size.width,height:size.height,deviceScaleFactor:1,mobile:!!size.touch,screenWidth:size.width,screenHeight:size.height});
    await send('Page.navigate',{url:previewUrl});
    await waitFor("!!document.querySelector('.topbar-bar')");
    await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
    await waitFor("!!document.querySelector('.squad-workspace')");
    await evaluate(`(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.app img')].map(async im=>{im.loading='eager';try{await im.decode()}catch{}}));return true;})()`);
    const geometry=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {window:{w:innerWidth,h:innerHeight,scale:visualViewport?.scale},header:rect(document.querySelector('.topbar')),menu:rect(document.querySelector('.topbar-bar')),tabs:rect(document.querySelector('.squad-tabs')),panel:rect(document.querySelector('.squad-workspace')),left:rect(document.querySelector('.squad-left')),right:rect(document.querySelector('.squad-right')),dock:rect(document.querySelector('.app-dock')),avatar:rect(document.querySelector('.avatar')),lineupRows:[...document.querySelectorAll('.squad-row-lineup')].slice(0,3).map(rect),benchRows:[...document.querySelectorAll('.squad-row-bench')].slice(0,3).map(rect),lists:[...document.querySelectorAll('.squad-list')].map(e=>({rect:rect(e),scrollHeight:e.scrollHeight,clientHeight:e.clientHeight})),titleButtons:[...document.querySelectorAll('.topbar-bar>button')].map(rect),blank:document.querySelector('.load-notice')?.textContent};})()`);
    if(!baseline){
      if(geometry.panel.w<1||geometry.panel.h<1||geometry.left.h<1||geometry.right.h<1)throw new Error('Collapsed squad layout '+JSON.stringify(geometry));
      if(geometry.panel.y<geometry.menu.bottom-1||geometry.panel.bottom>geometry.dock.y+1)throw new Error('Squad panel overlaps navigation '+JSON.stringify(geometry));
      if(geometry.panel.x<0||geometry.panel.right>geometry.window.w+1||geometry.dock.bottom>geometry.window.h+1)throw new Error('Game exceeds viewport '+JSON.stringify(geometry));
      if(Math.abs(geometry.header.x-geometry.panel.x)>1||Math.abs(geometry.header.w-geometry.panel.w)>1)throw new Error('Shell edges differ '+JSON.stringify(geometry));
      if(geometry.tabs.bottom>geometry.panel.y+1)throw new Error('Tabs overlap squad panel');
      if(Math.abs(geometry.tabs.y-geometry.menu.bottom)>1)throw new Error('Squad workspace leaves a gap below navigation');
      if(geometry.lists.some(l=>l.clientHeight<30))throw new Error('Roster list has no usable height');
      const clippedMenu=await evaluate("[...document.querySelectorAll('.topbar-bar>button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)");
      if(clippedMenu.length)throw new Error('Main menu text is clipped: '+JSON.stringify(clippedMenu));
      const price=await evaluate("(()=>{const p=document.querySelector('.squad-row-bench .squad-price'),r=p.getBoundingClientRect(),b=document.querySelector('.squad-right').getBoundingClientRect();return {display:getComputedStyle(p).display,w:r.width,right:r.right,bound:b.right}})()");
      if(price.display==='none'||price.w<1||price.right>price.bound+1)throw new Error('Roster price column is hidden or clipped: '+JSON.stringify(price));
      await evaluate("document.querySelector('.squad-right .squad-list').scrollTop=500;true");
      if(!(await evaluate("document.querySelector('.squad-right .squad-list').scrollTop>0")))throw new Error('Roster list cannot scroll');
      await evaluate("document.querySelector('.squad-right .squad-list').scrollTop=0;true");
    }
    const screenshot=await send('Page.captureScreenshot',{format:'png'});
    const label=baseline?'before':`${size.width}x${size.height}${size.touch?'-touch':''}`;
    await writeFile(path.join(here,`game-layout-${label}.png`),Buffer.from(screenshot.data,'base64'));
    reports.push({size,...geometry});console.log(label+': squad panel '+geometry.panel.w.toFixed(1)+' × '+geometry.panel.h.toFixed(1));
    if(!baseline&&size.width===1920){
      await evaluate("[...document.querySelectorAll('.squad-tabs button')].find(b=>b.textContent==='Đội hình').click();true");
      await waitFor("!!document.querySelector('.lineup-workspace')");
      const r=await evaluate("(()=>{const p=document.querySelector('.lineup-workspace').getBoundingClientRect(),d=document.querySelector('.app-dock').getBoundingClientRect();return {w:p.width,h:p.height,bottom:p.bottom,dock:d.y}})()");
      if(r.w<1||r.h<1||r.bottom>r.dock+1)throw new Error('Formation view regression');
      await evaluate("[...document.querySelectorAll('.app-dock-items button')].find(b=>b.textContent==='TTCN').click();true");
      await waitFor("!!document.querySelector('.market-workspace')");
      const market=await evaluate("(()=>{const p=document.querySelector('.market-workspace').getBoundingClientRect();return {w:p.width,h:p.height}})()");
      if(market.w<1||market.h<1)throw new Error('Market view regression');
      await evaluate("[...document.querySelectorAll('.app-dock-items button')].find(b=>b.textContent==='Vật phẩm').click();true");
      await waitFor("!!document.querySelector('.inv-workspace')");
      const inv=await evaluate("(()=>{const p=document.querySelector('.inv-workspace').getBoundingClientRect();return {w:p.width,h:p.height}})()");
      if(inv.w<1||inv.h<1)throw new Error('Inventory view regression');
      await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
      await waitFor("!!document.querySelector('.squad-workspace')");
      await evaluate("document.querySelector('.squad-row-lineup .squad-act-upgrade').click();true");
      await waitFor("!!document.querySelector('.fco-upgrade')");
      const target=await evaluate("(()=>{const r=document.querySelector('.fco-target-card .unified-card').getBoundingClientRect();return {w:r.width,h:r.height}})()");
      if(target.w<1||target.h<1)throw new Error('Upgrade target disappeared');
      await evaluate("document.querySelector('.fco-line:not(:disabled)').click();true");
      await waitFor("!!document.querySelector('.fco-used-card .unified-card')");
      const material=await evaluate("(()=>{const r=document.querySelector('.fco-used-card .unified-card').getBoundingClientRect();return {w:r.width,h:r.height}})()");
      if(material.w<1||material.h<1)throw new Error('Upgrade material disappeared');
      console.log('Formation, market, inventory and upgrade cards retain usable layouts.');
    }
  }
  if(!baseline){
    await send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1005,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:previewUrl+'&empty=1'});
    await waitFor("!!document.querySelector('.topbar-bar')");
    await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
    await waitFor("!!document.querySelector('.squad-workspace')");
    const empty=await evaluate("(()=>{const r=document.querySelector('.squad-workspace').getBoundingClientRect();return {w:r.width,h:r.height,empty:!!document.querySelector('.squad-left .squad-empty')}})()");
    if(!empty.empty||empty.w<1||empty.h<1)throw new Error('Empty squad layout failed');
    const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(here,'game-layout-empty.png'),Buffer.from(shot.data,'base64'));
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,screenWidth:390,screenHeight:844,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:previewUrl});
    await waitFor("!!document.querySelector('#rotate-gate')");
    const gate=await evaluate("getComputedStyle(document.querySelector('#rotate-gate')).display");
    if(gate==='none')throw new Error('Portrait rotation guidance disappeared');
    console.log('Empty squad and portrait-phone rotation guidance passed.');
  }
  await writeFile(path.join(here,`game-layout-${baseline?'baseline':'report'}.json`),JSON.stringify({reports,errors},null,2));
  if(errors.length)throw new Error('Runtime errors: '+JSON.stringify(errors));
} finally {ws?.close();proc.kill();}

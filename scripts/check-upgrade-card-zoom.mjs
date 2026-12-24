import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-upgrade-fit-'));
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
  const cases=[...['pxr','db','my','naruto','prime','eternal','uc','tsubasa','cap'].map(tier=>({tier,width:1920,height:1005})),...[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:768},{width:844,height:390},{width:390,height:844}].map(size=>({tier:'pxr',...size}))];
  const report=[];
  for(const item of cases){
    await send('Emulation.setDeviceMetricsOverride',{width:item.width,height:item.height,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:previewUrl+'&tier='+item.tier+(item.tier==='pxr'?'&player=4865':'')});
    await waitFor("!!document.querySelector('.topbar-bar')");
    await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
    await waitFor("!!document.querySelector('.squad-act-upgrade')");
    await evaluate("document.querySelector('.squad-act-upgrade').click();true");
    await waitFor("!!document.querySelector('.fco-target-card>.unified-card')");
    await evaluate("(async()=>{await document.fonts.ready;const e=document.querySelector('.fco-target-card .face-art-img');if(e)try{await e.decode()}catch{};return true})()");
    const r=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};const card=document.querySelector('.fco-target-card>.unified-card');return {slot:rect(card.parentElement),card:rect(card),art:rect(card.querySelector('.card-artwork')),stats:rect(document.querySelector('.fco-stats')),left:rect(document.querySelector('.fco-left')),change:rect(document.querySelector('.fco-change')),style:{scale:getComputedStyle(card).scale,translate:getComputedStyle(card).translate},season:card.dataset.cardSeason}})()`);
    const inside=(a,b)=>a.x>=b.x-.5&&a.y>=b.y-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
    if(r.slot.w<10||r.slot.h<10||r.card.w<10||r.card.h<10)throw new Error('Card or slot collapsed '+JSON.stringify({item,...r}));
    if(!inside(r.art,r.left)||r.art.bottom>r.change.y+.5)throw new Error('Artwork crosses the panel or change-player button '+JSON.stringify({item,...r}));
    if(item.width===1024&&r.art.h<150)throw new Error('Tablet card is too small '+JSON.stringify(r));
    if(r.style.scale!=='1.1')throw new Error('Card-only scale missing '+JSON.stringify({item,...r}));
    if(item.width===1920&&(r.slot.w>172||r.slot.h>240))throw new Error('Target slot was enlarged '+JSON.stringify(r));
    if(r.stats.x>=r.slot.right-1&&r.art.right>r.stats.x-.5)throw new Error('Artwork overlaps player statistics');
    report.push({item,...r});console.log(item.tier+' '+item.width+'×'+item.height+': art '+r.art.w.toFixed(1)+'×'+r.art.h.toFixed(1)+' at unchanged slot '+r.slot.w.toFixed(1)+'×'+r.slot.h.toFixed(1));
    if(item.tier==='pxr'||['eternal','db'].includes(item.tier))await writeFile(path.join(here,`upgrade-fit-${item.tier}-${item.width}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  if(errors.length)throw new Error('Browser runtime errors: '+errors.join(';'));
  await writeFile(path.join(here,'report.json'),JSON.stringify(report,null,2));
  console.log('PASS. Screenshots: '+here);
}finally{if(ws)ws.close();proc.kill();}

import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-card-identity-'));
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
  const samples=[];
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  for(const player of [926,904,984,930])for(const size of [160,259]){
    await send('Page.navigate',{url:`http://127.0.0.1:5174/FCO/?card-calibration=1&debug=0&tier=cu&size=${size}&player=${player}&level=11`});
    await waitFor("!!document.querySelector('.face-art-identity .season-badge')");
    await evaluate("document.fonts.ready");
    const r=await evaluate(`(()=>{const e=document.querySelector('.face-art-identity'),group=e.querySelector('b'),badge=e.querySelector('.season-badge'),text=e.querySelector('.card-identity-text'),art=e.parentElement;const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {group:rect(group),badge:rect(badge),text:rect(text),art:rect(art),canvas:rect(art.querySelector('.card-season-repair')),long:e.classList.contains('is-long'),name:text.textContent,ovr:art.querySelector('.face-art-ovr').textContent,level:art.querySelector('.face-art-level').alt}})()`);
    if(r.text.right>r.art.x+r.art.w*.8+1)throw new Error('Name reaches the frame border '+JSON.stringify(r));
    if(r.long)throw new Error('Reference name should fit without clipping '+JSON.stringify(r));
    if(r.badge.right>r.text.x+.5||r.badge.w<2||r.text.w<3)throw new Error('Badge/name overlap or collapsed text '+JSON.stringify(r));
    if(!r.long&&Math.abs(r.group.x+r.group.w/2-r.art.x-r.art.w/2)>1)throw new Error('Identity group is not centered '+JSON.stringify(r));
    samples.push({player,size,...r});
    if(size===259)await writeFile(path.join(here,'identity-cu-'+player+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png',clip:{x:Math.max(0,Math.floor(r.art.x)-8),y:Math.max(0,Math.floor(r.art.y)-8),width:Math.ceil(r.art.w)+16,height:Math.ceil(r.art.h)+16,scale:2}})).data,'base64'));
    console.log(player+' '+size+': '+r.name+', badge x='+r.badge.x.toFixed(1)+', level '+r.level+', OVR '+r.ovr);
  }
  const short=samples.find(s=>s.player===904&&s.size===259),normal=samples.find(s=>s.player===926&&s.size===259);
  if(short.badge.x-short.art.x<=normal.badge.x-normal.art.x)throw new Error('Season badge did not move with name length');
  await send('Page.navigate',{url:'http://127.0.0.1:5174/FCO/?card-calibration=1&size=160&debug=0'});
  await waitFor("document.querySelectorAll('.calibration-grid article').length>50");
  await evaluate("(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.face-art-img')].map(async im=>{try{await im.decode()}catch{}}));return true})()");
  await waitFor("document.querySelectorAll('.face-art-identity').length>40");
  const all=await evaluate("[...document.querySelectorAll('.face-art-identity')].map(e=>({name:e.textContent,count:e.querySelectorAll('.season-badge').length,display:getComputedStyle(e.querySelector('.season-badge')).display}))");
  if(all.some(e=>e.count!==1||e.display==='none'))throw new Error('Missing or duplicate season badge');
  if(errors.length)throw new Error('Runtime errors '+errors.join(';'));
  await writeFile(path.join(here,'identities.json'),JSON.stringify(samples,null,2));
  console.log('PASS: '+all.length+' standard season identities; existing inline-badge seasons preserved. '+here);
}finally{if(ws)ws.close();proc.kill();}

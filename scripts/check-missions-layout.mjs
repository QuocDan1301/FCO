import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-missions-check-'));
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
  for(const size of [{width:1920,height:1005},{width:1366,height:768},{width:1024,height:768},{width:844,height:390},{width:390,height:844}]){
    await send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://127.0.0.1:5174/FCO/?missions-preview=1'});
    await waitFor("document.querySelectorAll('.stp-missions-list>li').length===10");
    await evaluate("document.fonts.ready");
    const r=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};const page=document.querySelector('.missions-page'),content=document.querySelector('.stp-missions'),list=document.querySelector('.stp-missions-list'),p=getComputedStyle(page);return {page:rect(page),content:rect(content),list:rect(list),note:rect(document.querySelector('.stp-missions-note')),expectedWidth:page.clientWidth-parseFloat(p.paddingLeft)-parseFloat(p.paddingRight),titleFont:parseFloat(getComputedStyle(document.querySelector('.stp-mission-text>b')).fontSize),hintFont:parseFloat(getComputedStyle(document.querySelector('.stp-mission-text>small')).fontSize),scrollHeight:list.scrollHeight,clientHeight:list.clientHeight}})()`);
    if(Math.abs(r.content.w-r.expectedWidth)>1)throw new Error('Mission content remains constrained '+JSON.stringify(r));
    if(r.titleFont<18||r.hintFont<14)throw new Error('Mission text is too small '+JSON.stringify(r));
    if(r.note.bottom>r.page.bottom+1||r.list.h<40||r.content.right>size.width+1)throw new Error('Mission layout is clipped '+JSON.stringify(r));
    await evaluate("document.querySelector('.stp-missions-list').scrollTop=9999;true");
    if(!await evaluate("document.querySelector('.stp-missions-list').scrollTop>0"))throw new Error('Mission list does not scroll');
    await evaluate("document.querySelector('.stp-missions-list').scrollTop=0;true");
    await evaluate("(async()=>{await Promise.all([...document.querySelectorAll('.grind-pack img')].map(async im=>{try{await im.decode()}catch{}}));return true})()");
    await writeFile(path.join(here,`missions-${size.width}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate("document.querySelector('.stp-mission-claim').click();true");
    await waitFor("document.querySelector('.stp-missions-list>li').classList.contains('is-claimed')");
    await evaluate("document.querySelectorAll('.missions-tabs button')[1].click();true");
    await waitFor("document.querySelector('.missions-tabs button:nth-child(2)').getAttribute('aria-selected')==='true'");
    if(await evaluate("document.querySelectorAll('.stp-missions-list>li').length")!==10)throw new Error('Weekly tab regression');
    await evaluate("document.querySelectorAll('.missions-tabs button')[2].click();true");
    await waitFor("document.querySelectorAll('.stp-missions-list>li').length===5");
    console.log(size.width+'×'+size.height+': full content width '+r.content.w.toFixed(1)+', title '+r.titleFont+'px, hint '+r.hintFont+'px; scroll and tabs passed.');
  }
  if(errors.length)throw new Error('Browser errors: '+errors.join(';'));
  console.log('PASS: mission center sizing, scrolling, tabs and local claim fixture. '+here);
}finally{if(ws)ws.close();proc.kill();}

import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-uniform-info-'));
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
  const measurements=[];
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
  for(const size of [259,160])for(const tier of (process.env.INFO_TIERS??'my,pxr,db,ts25,naruto,ch,tsubasa,el').split(',')){
    await send('Page.navigate',{url:`http://127.0.0.1:5174/FCO/?card-calibration=1&debug=0&size=${size}&tier=${tier}&level=11${process.env.INFO_PLAYER?'&player='+process.env.INFO_PLAYER:''}${process.env.INFO_MOTION?'&motion=1':''}`});
    await waitFor("!!document.querySelector('.card-uniform-info')");
    if(process.env.INFO_MOTION)await waitFor("!!document.querySelector('.itm-live')");
    await evaluate("(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.card-uniform-info img')].map(async im=>{try{await im.decode()}catch{}}));return true})()");
    if(tier==='db'){
      const layers=await evaluate("(()=>{const art=document.querySelector('.card-artwork');return ['.card-uniform-patch','.db-fx'].map(s=>Number(getComputedStyle(art.querySelector(s)).zIndex))})()");
      if(layers[0]>=layers[1])throw new Error('DB effects covered by restoration canvas');
    }
    if(tier==='naruto'){
      const layers=await evaluate("(()=>{const art=document.querySelector('.card-artwork');return ['.card-uniform-patch','.nar-fx','.nar-leaves'].map(s=>Number(getComputedStyle(art.querySelector(s)).zIndex))})()");
      if(layers[0]>=layers[1]||layers[0]>=layers[2])throw new Error('Naruto effects covered by restoration canvas: '+layers);
      if(process.env.NAR_SWEEP)await evaluate("(()=>{for(const a of document.getAnimations()){a.pause();a.currentTime=1000;}return true})()");
    }
    const info=await evaluate(`(()=>{const p=document.querySelector('.card-uniform-info'),outer=p.parentElement,art=outer.querySelector('.card-artwork'),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {outer:rect(outer),art:rect(art),info:rect(p),ovrFont:parseFloat(getComputedStyle(p.querySelector('.info-ovr')).fontSize),positionFont:parseFloat(getComputedStyle(p.querySelector('.info-position')).fontSize),levelWidth:rect(p.querySelector('.info-level')).w,positions:{ovr:rect(p.querySelector('.info-ovr')).x,role:rect(p.querySelector('.info-position')).x,wage:rect(p.querySelector('.info-wage')).x,level:rect(p.querySelector('.info-level')).x},wageWidth:rect(p.querySelector('.info-wage')).w,nameFont:parseFloat(getComputedStyle(p.querySelector('.info-name')).fontSize),badgeCount:p.querySelectorAll('.season-badge').length,nativeHidden:getComputedStyle(art.querySelector('.face-art-ovr')).visibility,tag:p.querySelector('.info-position').textContent,name:p.querySelector('.info-name').textContent}})()`);
    if(info.nativeHidden!=='hidden'||info.badgeCount!==1)throw new Error('Duplicate information '+JSON.stringify(info));
    if(Math.abs(info.ovrFont/size-.12)>.002||Math.abs(info.positionFont/size-.076)>.002||Math.abs(info.levelWidth/size-.1853)>.002||Math.abs(info.wageWidth/size-.108)>.002)throw new Error('Season-specific proportions remain '+JSON.stringify({tier,size,...info}));
    if(['pxr','db','naruto'].includes(tier)){
      const shift=-(tier==='pxr'?12:['naruto','db'].includes(tier)?10:8)*size/259;
      for(const [key,fraction] of [['ovr',.025],['role',.09],['wage',.09],['level',.015]]){
        const expected=info.info.x+fraction*info.info.w+shift;
        if(Math.abs(info.positions[key]-expected)>1)throw new Error('Incorrect left column alignment '+JSON.stringify({tier,key,expected,actual:info.positions[key]}));
      }
    }
    if(['naruto','db'].includes(tier)&&Math.abs(info.nameFont/size-.0874)>.002)throw new Error('Naruto name not enlarged');
    measurements.push({tier,size,...info});
    if(size===259){const r=info.art;await writeFile(path.join(here,'uniform-'+tier+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png',clip:{x:Math.max(0,Math.floor(r.x)-8),y:Math.max(0,Math.floor(r.y)-8),width:Math.ceil(r.w)+16,height:Math.ceil(r.h)+16,scale:2}})).data,'base64'));}
    console.log(tier+' '+size+': OVR '+info.ovrFont.toFixed(2)+'px, position '+info.positionFont.toFixed(2)+'px, level '+info.levelWidth.toFixed(2)+'px');
  }
  if(errors.length)throw new Error(errors.join(';'));
  await writeFile(path.join(here,'uniform-info.json'),JSON.stringify(measurements,null,2));
  console.log('PASS: selected seasons share component proportions at both sizes. '+here);
}finally{if(ws)ws.close();proc.kill();}

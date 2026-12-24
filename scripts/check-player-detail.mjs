import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const here = await mkdtemp(path.join(os.tmpdir(), 'fco-detail-check-'));
const previewUrl = process.env.FCO_DETAIL_URL || 'http://127.0.0.1:5174/FCO/';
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

  const waitFor=async expression=>{for(let i=0;i<120;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,150));}throw new Error('Timed out: '+expression);};
  const report=[];
  for(const size of [{width:1920,height:1005},{width:1366,height:768},{width:1024,height:768},{width:844,height:390},{width:390,height:844}]) {
    await send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:previewUrl+'?player-detail-preview=1'});
    await waitFor("!!document.querySelector('.pd-fco .pd-stats')");
    await evaluate("(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.pd img')].map(async im=>{try{await im.decode()}catch{}}));return true})()");
    const geometry=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {viewport:{w:innerWidth,h:innerHeight},panel:rect(document.querySelector('.modal-panel')),left:rect(document.querySelector('.pd-left')),right:rect(document.querySelector('.pd-right')),strip:rect(document.querySelector('.pd-sum')),stats:rect(document.querySelector('.pd-stats')),footer:rect(document.querySelector('.pd-side-footer')),info:rect(document.querySelector('.pd-info')),tabs:[...document.querySelectorAll('.pd-right>.pd-tabs button')].map(b=>b.textContent),name:document.querySelector('.pd-name').textContent,rows:document.querySelectorAll('.pd-stats li').length};})()`);
    report.push({size,...geometry});
    if(geometry.panel.x<-.5||geometry.panel.right>geometry.viewport.w+.5||geometry.panel.y<-.5||geometry.panel.bottom>geometry.viewport.h+.5)throw new Error('Sheet exceeds viewport '+JSON.stringify(geometry));
    if(geometry.rows!==34)throw new Error('Missing component stats');
    if(await evaluate("getComputedStyle(document.querySelector('.pd-name .squad-season')).display==='none'"))throw new Error('Season badge is hidden');
    if(size.width>620 && geometry.info.bottom>geometry.panel.bottom-5)throw new Error('Player info clipped '+JSON.stringify(geometry));
    await writeFile(path.join(here,`player-detail-${size.width}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    console.log(size.width+'×'+size.height+': '+JSON.stringify(geometry));
    if(size.width===1920){
      await evaluate("document.querySelector('.pd-favorite').click();true");
      await waitFor("document.querySelector('.pd-favorite').getAttribute('aria-pressed')==='true'");
      const common=await evaluate("Object.fromEntries([...document.querySelectorAll('.pd-stats li')].map(li=>[li.querySelector('span').textContent,li.querySelector('b').textContent]))");
      await evaluate("document.querySelector('.pd-right .pd-tabs button:nth-child(2)').click();true");
      await waitFor("document.querySelector('.pd-right .pd-tabs button:nth-child(2)').getAttribute('aria-selected')==='true'");
      const cf=await evaluate("[...document.querySelectorAll('.pd-stats li')].map(li=>[li.querySelector('span').textContent,li.querySelector('b').textContent])");
      if(cf.length!==13 || cf[0][0]!=='CF' || cf[1][0]!=='Tăng tốc' || cf[3][0]!=='Rê bóng')throw new Error('CF tab does not match the position reference');
      for(const [name,value] of cf.slice(1))if(common[name]!==value)throw new Error('Switching position changed the actual attribute '+name);
      const headingStyle=await evaluate("(()=>{const s=getComputedStyle(document.querySelector('.pd-position-total>span'));return {color:s.color,size:s.fontSize}})()");
      if(headingStyle.color!=='rgb(214, 40, 57)'||headingStyle.size!=='24px')throw new Error('Role heading styling incorrect '+JSON.stringify(headingStyle));
      await evaluate("new Promise(resolve=>setTimeout(resolve,250))");
      if(!await evaluate("getComputedStyle(document.querySelector('.pd-right .pd-tabs button[aria-selected=true]')).backgroundColor==='rgb(48, 50, 47)'"))throw new Error('Selected role tab highlight incorrect');
      await writeFile(path.join(here,'player-detail-CF.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
      await evaluate("[...document.querySelectorAll('.pd-right .pd-tabs button')].find(b=>b.textContent==='RW').click();true");
      await waitFor("document.querySelector('.pd-position-total>span')?.textContent==='RW'");
      const rw=await evaluate("[...document.querySelectorAll('.pd-stats li')].map(li=>[li.querySelector('span').textContent,li.querySelector('b').textContent])");
      if(JSON.stringify(cf.slice(1).map(s=>s[0]))===JSON.stringify(rw.slice(1).map(s=>s[0])))throw new Error('RW and CF have identical component lists');
      for(const [name,value] of rw.slice(1))if(common[name]!==value)throw new Error('RW tab recalculated '+name);
      console.log('CF reference order, role OVR heading, RW selection and invariant attribute values passed.');
      await evaluate("[...document.querySelectorAll('.pd-right .pd-tabs button')].find(b=>b.textContent==='Tất cả vị trí').click();true");
      await waitFor("document.querySelectorAll('.pd-role-spot').length===16");
      await evaluate("document.querySelector('.pd-compare-button').click();true");
      await waitFor("document.querySelectorAll('.pd-compare-stats li').length>=26");
      await evaluate("(()=>{const e=document.querySelector('#pd-compare-card');e.value=e.options[0].value;e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
      await waitFor("[...document.querySelectorAll('.pd-compare-stats li i')].every(e=>e.textContent==='0'||e.textContent==='—')");
      await writeFile(path.join(here,'player-detail-compare.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
      await evaluate("document.querySelector('.pd-compare-button').click();document.querySelector('.lvp-current').click();true");
      await waitFor("!!document.querySelector('.lvp-list')");
      const before=await evaluate("Number(document.querySelector('.pd-main b').textContent)");
      await evaluate("document.querySelector('.lvp-list button[aria-label=\"+5\"]').click();true");
      await waitFor("!document.querySelector('.lvp-list')");
      if((await evaluate("Number(document.querySelector('.pd-main b').textContent)"))<=before)throw new Error('Enhancement selector did not update stats');
      await evaluate("document.querySelector('.pd-stats').scrollTop=2000;true");
      if(!await evaluate("document.querySelector('.pd-stats').scrollTop>0"))throw new Error('Stats list cannot scroll');
      for(const tab of ['Giá','Sự nghiệp CLB','C.Số ẩn']){
        await evaluate(`[...document.querySelectorAll('.pd-left>.pd-tabs button')].find(b=>b.textContent===${JSON.stringify(tab)}).click();true`);
        await waitFor("!!document.querySelector('.pd-left [role=tabpanel]')");
      }
      await evaluate("document.querySelector('.pd-bar button').click();true");
      await waitFor("!document.querySelector('.pd')");
      console.log('Favorite, position tabs, all roles, comparison, enhancement, price, career and close passed.');
    }
  }
  for(const tier of ['eternal','prime','tsubasa','naruto','my','db','pxr']){
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1005,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:previewUrl+'?player-detail-preview=1&tier='+tier});
    await waitFor("!!document.querySelector('.pd-stats')");
    const frame=await evaluate("(()=>{const e=document.querySelector('.modal-panel'),r=e.getBoundingClientRect(),s=document.querySelector('.pd-stats').getBoundingClientRect(),f=document.querySelector('.pd-side-footer').getBoundingClientRect();return {w:r.width,h:r.height,bottom:r.bottom,statsBottom:s.bottom,footerBottom:f.bottom,standard:e.closest('.pd-modal').classList.contains('pd-fco')}})()");
    if(frame.standard||frame.w<100||frame.h<100)throw new Error('Season frame regression '+tier+JSON.stringify(frame));
    console.log('Season frame preserved: '+tier+' '+JSON.stringify(frame));
    if(tier==='eternal')await writeFile(path.join(here,'player-detail-eternal.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  await send('Page.navigate',{url:previewUrl+'?player-detail-preview=1&empty=1'});
  await waitFor("!!document.querySelector('.pd-compare-button')");
  if(!await evaluate("document.querySelector('.pd-compare-button').disabled"))throw new Error('Empty collection permits comparison');
  await send('Page.navigate',{url:previewUrl+'?game-layout-preview=1'});
  await waitFor("!!document.querySelector('.topbar-bar')");
  await evaluate("[...document.querySelectorAll('.topbar-bar button')].find(b=>b.textContent==='Quản lý cầu thủ').click();true");
  await waitFor("!!document.querySelector('.squad-row-bench')");
  const buttons=await evaluate("[...document.querySelector('.squad-row-bench').querySelectorAll('button')].map(b=>({cls:b.className,title:b.title,label:b.getAttribute('aria-label')}))");
  console.log('Actual roster actions: '+JSON.stringify(buttons));
  await writeFile(path.join(here,'roster-actions.json'),JSON.stringify(buttons));
  await evaluate("document.querySelector('.squad-row-bench button[title=\"Thông tin\"]').click();true");
  await waitFor("!!document.querySelector('.pd-compare-button')");
  await evaluate("document.querySelector('.pd-favorite').click();document.querySelector('.pd-compare-button').click();true");
  await waitFor("document.querySelector('.pd-favorite').getAttribute('aria-pressed')==='true' && document.querySelectorAll('.pd-compare-stats li').length===34");
  if((await evaluate("document.querySelector('#pd-compare-card').options.length"))!==42)throw new Error('Actual collection was not passed to player detail');
  console.log('Actual App: detail, favorite and comparison with all 42 inventory cards passed.');
  if(errors.length)throw new Error('Browser runtime errors: '+errors.join(';'));
  await writeFile(path.join(here,'report.json'),JSON.stringify(report,null,2));
  console.log('PASS. Screenshots: '+here);
} finally {if(ws)ws.close();proc.kill();}

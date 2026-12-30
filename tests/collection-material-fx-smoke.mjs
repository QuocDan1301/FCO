import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../tools/collection-3d');
const catalog=JSON.parse(fs.readFileSync(path.join(base,'collection-catalog.json'),'utf8'));
let now=0, frame, notify, draws=0;
const validate=args=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),'non-finite canvas argument');};
const gradient={addColorStop(...args){validate(args);}};
const ctx=new Proxy({}, {get(obj,prop){
  if(prop in obj)return obj[prop];
  if(prop==='createLinearGradient'||prop==='createRadialGradient')return (...args)=>{validate(args);return gradient;};
  return (...args)=>{validate(args);draws++;};
}});
const canvas=()=>({style:{},width:0,height:0,setAttribute(){},getContext:()=>ctx});
const faces=[false,true].map(isBack=>({clientWidth:320,clientHeight:403,classList:{contains:()=>isBack},appendChild(c){this.canvas=c;}}));
const root={dataset:{motion:'on',rarity:'common',cardIndex:'0',cardTheme:'WC',facing:'front',frontReady:'true'},classList:{add(){}}};
const document={documentElement:root,getElementById:()=>({}),querySelectorAll:()=>faces,createElement:canvas,hidden:false,addEventListener(){}};
const env={document,window:{devicePixelRatio:1,addEventListener(){}},performance:{now:()=>now},requestAnimationFrame(cb){frame=cb;return 1;},cancelAnimationFrame(){frame=null;},MutationObserver:class{constructor(cb){notify=cb;}observe(){}}};
vm.runInNewContext(fs.readFileSync(path.join(base,'../../public/collection-3d/material-fx.js'),'utf8'),env);
let count=0;
for(const theme of catalog.themes)for(const [index,card] of theme.cards.entries()){
  Object.assign(root.dataset,{cardTheme:theme.code,cardIndex:String(index),rarity:card.rarity,frontReady:String(card.artworkStatus==='complete')});
  for(const facing of ['front','back']){
    root.dataset.facing=facing;notify();now+=1000;
    assert.equal(typeof frame,'function');const paint=frame;frame=null;paint(now);
    assert.ok(faces.every(f=>f.canvas.width>f.clientWidth&&f.canvas.height>f.clientHeight),'optical padding missing');
    count++;
  }
}
root.dataset.motion='off';notify();assert.equal(frame,null);
assert.ok(draws>0);
console.log(`Material effects smoke test: ${count} face states, finite drawing arguments and optical padding.`);

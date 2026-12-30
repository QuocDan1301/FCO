import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../tools/collection-3d');
const catalog=JSON.parse(fs.readFileSync(path.join(base,'collection-catalog.json'),'utf8'));
class Element {
  constructor(tag='div') {
    this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.listeners={};
    this.style={setProperty(k,v){this[k]=v;}};
    this.classList={toggle(){},add(){},remove(){}};
  }
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,f){this.listeners[k]=f;}
  append(...items){this.children.push(...items);}
  appendChild(item){this.append(item);}
  replaceChildren(...items){this.children=items;}
  querySelectorAll(selector){return this.children.filter(e=>e.className===selector.slice(1));}
  click(){this.listeners.click?.();}
  set src(value){this._src=value;const u=new URL(value);u.search='';const f=fileURLToPath(u);assert.ok(fs.existsSync(f),f);const b=fs.readFileSync(f);assert.equal(b.toString('latin1',8,12),'WEBP',f);const x=b.toString('latin1',12,16)==='VP8X';this.naturalWidth=x?b.readUIntLE(24,3)+1:b.readUInt16LE(26)&0x3fff;this.naturalHeight=x?b.readUIntLE(27,3)+1:b.readUInt16LE(28)&0x3fff;this.complete=true;}
  get src(){return this._src;}
}
const nodes=new Map();const nav=new Element('nav');const root=new Element('html');
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
const url=pathToFileURL(path.join(base,'index.html')).href;
const document={baseURI:url,documentElement:root,getElementById:get,createElement:tag=>new Element(tag),createTextNode:text=>text,querySelector:s=>s==='.theme-switcher'?nav:null,querySelectorAll:s=>nav.querySelectorAll(s)};
const window={};const context=vm.createContext({window,document,URL,URLSearchParams,location:{search:''},localStorage:{getItem(){return null;},setItem(){}},matchMedia:()=>({matches:false,addEventListener(){}})});
for(const file of ['collection-preview-data.js','viewer.js'])vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),context,{filename:file});
const ready=catalog.themes;
assert.equal(nav.children.length,ready.length);
let count=0;
for(const [i,theme] of ready.entries()){
  nav.children[i].click();
  assert.equal(root.dataset.cardTheme,theme.code);
  assert.equal(get('thumbnails').children.length,theme.cards.length);
  assert.equal(nav.children[i].attributes['aria-pressed'],'true');
  for(const [index,card] of theme.cards.entries()){
    get('thumbnails').children[index].click();
    assert.equal(root.dataset.rarity,card.rarity);
    if(card.artworkStatus!=='complete'){
      assert.equal(root.dataset.frontReady,'false');
      assert.equal(get('front-placeholder').hidden,false);
    }else{
      assert.equal(root.dataset.frontReady,'true');
      assert.ok(get('card-front').src.includes(path.basename(card.webAsset??card.frontAsset).replace(/\.png$/,'.webp')));
      if(theme.order>=4){
        const factor=['legendary','secret'].includes(card.rarity)?2:1;
        assert.equal(get('card-front').naturalWidth,548*factor);
        assert.equal(get('card-front').naturalHeight,690*factor);
      }
    }
    assert.ok(get('card-back').src.endsWith(`tfc-${card.rarity}-back.webp`));
    get('flip').click();assert.equal(root.dataset.facing,'back');
    get('flip').click();assert.equal(root.dataset.facing,'front');
    count++;
  }
}
console.log(`Viewer logic smoke test: ${ready.length} themes, ${count} cards, artwork, ratios and flip verified (mock DOM).`);

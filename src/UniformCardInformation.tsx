import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import type { Card, Player } from './game';
import { CARD_CANVAS, frameFor, framePlacement } from './card-geometry';
import { SeasonBadge } from './badges';
import { Flag } from './flags';
import { emblemLogo } from './teamLogos';
import { asset } from './asset';
import './uniform-card-information.css';

type Box = readonly [number, number, number, number];
type Layout = { size: readonly [number, number]; content: Box; clear: readonly Box[]; frame?: string; blendFooter?: boolean; blendAll?: boolean; ink: string; nameInk?: string };
// Source coordinates come from the existing season importers. Only text and
// emblem areas are restored; frames, portraits and animation assets are kept.
const layouts: Record<string, Layout> = {
  my: { size:[427,572], content:[61,80,369,470], clear:[[74,175,150,267],[132,389,291,441]], frame:'my', ink:'#906651' },
  pxr: { size:[504,752], content:[134,150,386,620], clear:[[134,270,199,304],[139,306,194,362],[180,539,326,587]], frame:'pxr', ink:'#ffd880', nameInk:'#ffe2a6' },
  db: { size:[1052,1494], content:[175,268,880,1193], clear:[[192,522,302,730],[160,900,892,1166]], frame:'db-clean-v2', ink:'#ffe48f' },
  ts25: { size:[300,414], content:[42,38,268,384], clear:[[38,105,104,201],[96,337,218,379]], frame:'ts25', ink:'#fff' },
  naruto: { size:[555,684], content:[115,103,419,618], clear:[[111,210,173,248],[110,243,176,309],[109,397,186,449],[0,480,555,684]], frame:'naruto', ink:'#ffc25a', nameInk:'#fff' },
  ch: { size:[298,373], content:[44,45,254,345], clear:[[62,109,94,135],[61,146,94,184],[107,299,192,328]], ink:'#fff' },
  tsubasa: { size:[264,310], content:[44,37,220,297], clear:[[64,99,96,121],[63,125,97,157],[52,190,104,224],[95,256,176,279]], ink:'#1929c9' },
  el: { size:[273,293], content:[54,29,218,271], clear:[[63,82,96,105],[63,108,96,139],[53,173,103,206],[96,237,178,267]], ink:'#eedfb0', nameInk:'#373a40' },
};
const cache = new Map<string, Promise<HTMLImageElement>>();
function load(source: string) {
  let job = cache.get(source);
  if (!job) {
    job = new Promise<HTMLImageElement>((resolve,reject) => { const image = new Image(); image.onload=()=>resolve(image);image.onerror=reject;image.src=source; });
    if (cache.size > 128) cache.delete(cache.keys().next().value!);
    cache.set(source,job); job.catch(()=>cache.delete(source));
  }
  return job;
}

export default function UniformCardInformation({ player, card, source, rating, levelBadge }: { player: Player; card: Card; source?: string; rating: number; levelBadge: string }) {
  const layout = layouts[player.tier];
  const canvas = useRef<HTMLCanvasElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const [host,setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!layout || !source || !canvas.current) return;
    let live = true; setHost(null);
    const root = canvas.current.parentElement;
    const outer = root?.closest<HTMLElement>('.unified-card');
    if (!root || !outer) return;
    void (async () => {
      try {
        const [image, frame] = await Promise.all([load(source), layout.frame ? load(asset(player.tier==='naruto'&&player.id!==4346 ? `/assets/info-frames/naruto-${player.id}-v3.webp` : `/assets/info-frames/${layout.frame}${player.tier==='naruto'&&player.club==='Real Madrid'?'-sand':''}.${player.tier==='db'?'webp':'png'}`)) : Promise.resolve(null)]);
        if (!live || !canvas.current) return;
        const W=image.naturalWidth,H=image.naturalHeight;
        canvas.current.width=W;canvas.current.height=H;
        const context=canvas.current.getContext('2d',{willReadFrequently:true});
        if (!context) return;
        context.drawImage(image,0,0);
        const original=context.getImageData(0,0,W,H);
        const pxrMask=player.tier==='pxr'?new Uint8Array(W*H):null;
        if(pxrMask){
          const points=[[0,-23],[19.919,-11.5],[19.919,11.5],[0,23],[-19.919,11.5],[-19.919,-11.5]];
          for(let y=Math.floor(306/752*H);y<Math.ceil(362/752*H);y++)for(let x=Math.floor(139/504*W);x<Math.ceil(194/504*W);x++){
            const px=x/W*504-166,py=y/H*752-333;
            const ink=Math.abs(px)<=12&&Math.abs(py)<=10||points.some((a,i)=>{const b=points[(i+1)%6],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(px-a[0]-t*dx,py-a[1]-t*dy)<2.8;});
            pxrMask[y*W+x]=ink?1:0;
          }
        }
        if(pxrMask){
          // Chữ vị trí in sẵn canh giữa x = 166: hai chữ rộng nhất 145–186 (RW), ba chữ 138–194 (CDM). Nới 2px để xoá cả mép mờ và quầng,
          // không thì chữ mới đè lên phần chữ cũ còn sót (người dùng 2026-12-30: thẻ Cambiasso).
          const half=player.pos.length>2?31:24,grow=Math.max(1,Math.round(2*W/504));
          const tx0=Math.floor((166-half)/504*W),tx1=Math.ceil((166+half)/504*W),ty0=Math.floor(272/752*H),ty1=Math.ceil(303/752*H);
          for(let y=ty0;y<ty1;y++)for(let x=tx0;x<tx1;x++){
            const i=(y*W+x)*4,r=original.data[i],g=original.data[i+1],b=original.data[i+2];
            if(!(Math.abs(r-255)<80&&Math.abs(g-216)<80&&Math.abs(b-128)<90))continue;
            for(let dy=-grow;dy<=grow;dy++)for(let dx=-grow;dx<=grow;dx++)if(y+dy>=ty0&&y+dy<ty1&&x+dx>=tx0&&x+dx<tx1)pxrMask[(y+dy)*W+x+dx]=1;
          }
        }
        let blank: ImageData | null=null;
        if(frame){
          context.clearRect(0,0,W,H);
          if(player.tier==='naruto'&&player.id===4346){
            context.save();context.scale(W/555,H/684);
            const matrix=player.club==='Real Madrid'?[1.0506,.0062,-.0062,1.0506,-8.4313,-39.9321]:[1.1057,.0003,-.0003,1.1057,-19.6143,-58.0802];
            context.transform(matrix[0],matrix[1],matrix[2],matrix[3],matrix[4],matrix[5]);context.drawImage(frame,0,0);context.restore();
          }else context.drawImage(frame,0,0,W,H);
          blank=context.getImageData(0,0,W,H);
        }
        context.clearRect(0,0,W,H);
        for (const [index,box] of layout.clear.entries()) {
          const x0=Math.max(0,Math.floor(box[0]/layout.size[0]*W)),y0=Math.max(0,Math.floor(box[1]/layout.size[1]*H));
          const x1=Math.min(W,Math.ceil(box[2]/layout.size[0]*W)),y1=Math.min(H,Math.ceil(box[3]/layout.size[1]*H));
          const patch=context.createImageData(x1-x0,y1-y0);
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
            const out=((y-y0)*patch.width+x-x0)*4;
            if(player.tier==='pxr'&&(index===0||index===1)){
              // Remove only the original thin hexagon and digits, retaining
              // portrait/wing pixels inside and around the old wage badge.
              if(!pxrMask?.[y*W+x]){for(let c=0;c<4;c++)patch.data[out+c]=original.data[(y*W+x)*4+c];continue;}
              const totals=[0,0,0,0];let weight=0;
              const radius=Math.max(8,Math.round(16*W/504));
              for(let dy=-radius;dy<=radius;dy+=3)for(let dx=-radius;dx<=radius;dx+=3){const sx=Math.max(0,Math.min(W-1,x+dx)),sy=Math.max(0,Math.min(H-1,y+dy));if(pxrMask?.[sy*W+sx])continue;const a=1/(dx*dx+dy*dy+1);weight+=a;for(let c=0;c<4;c++)totals[c]+=original.data[(sy*W+sx)*4+c]*a;}
              for(let c=0;c<4;c++)patch.data[out+c]=weight?totals[c]/weight:original.data[(y*W+x)*4+c];
              continue;
            }
            const smooth=layout.blendAll||(layout.blendFooter&&index===layout.clear.length-1);
            if(blank&&!smooth){for(let c=0;c<4;c++)patch.data[out+c]=blank.data[(y*W+x)*4+c];continue;}
            // Two-dimensional edge interpolation avoids horizontal streaks on
            // painted/anime frames for which no clean source is available.
            const base=(blank??original).data;
            const left=(y*W+Math.max(0,x0-2))*4,right=(y*W+Math.min(W-1,x1+2))*4,top=(Math.max(0,y0-2)*W+x)*4,bottom=(Math.min(H-1,y1+1)*W+x)*4;
            if(!blank&&index===layout.clear.length-1){
              const t=(x-x0+1)/(x1-x0+1);
              for(let c=0;c<4;c++)patch.data[out+c]=base[left+c]*(1-t)+base[right+c]*t;
              continue;
            }
            const weights=[1/(x-x0+1)**2,1/(x1-x)**2,1/(y-y0+1)**2,1/(y1-y)**2],total=weights.reduce((a,b)=>a+b,0);
            for(let c=0;c<4;c++)patch.data[out+c]=(base[left+c]*weights[0]+base[right+c]*weights[1]+base[top+c]*weights[2]+base[bottom+c]*weights[3])/total;
          }
          context.putImageData(patch,x0,y0);
        }
        if(live)setHost(outer);
      } catch { /* Keep the existing season layout if restoration fails. */ }
    })();
    return ()=>{live=false;};
  },[player.id,source,layout]);
  useEffect(()=>{
    const box=name.current;if(!box||!host)return;
    const fit=()=>{const group=box.firstElementChild as HTMLElement|null;if(!group||box.clientWidth<1)return;box.style.setProperty('--name-fit','1');box.style.setProperty('--name-fit',String(Math.min(1,(box.clientWidth-2)/Math.max(1,group.scrollWidth))));};
    fit();const observer=new ResizeObserver(fit);observer.observe(box);
    let live=true;void document.fonts.ready.then(()=>{if(live)fit();});
    return()=>{live=false;observer.disconnect();};
  },[host,player.name]);
  if(!layout)return null;
  const placed=framePlacement(frameFor(player.tier)),scale=placed.width/layout.size[0];
  const [x0,y0,x1,y1]=layout.content;
  const style={left:`${(placed.left+x0*scale)/CARD_CANVAS.width*100}%`,top:`${(placed.top+y0*scale)/CARD_CANVAS.height*100}%`,width:`${(x1-x0)*scale/CARD_CANVAS.width*100}%`,height:`${(y1-y0)*scale/CARD_CANVAS.height*100}%`,'--info-ink':layout.ink,'--info-name-ink':layout.nameInk??layout.ink} as CSSProperties;
  const team=emblemLogo(player);
  return <>
    <canvas ref={canvas} className="card-uniform-patch" aria-hidden="true" hidden={!host}/>
    {host&&createPortal(<div className="card-uniform-info" style={style} aria-hidden="true">
      <strong className="info-ovr">{rating}</strong><span className="info-position">{player.pos}</span>
      <span className="info-wage"><svg viewBox="0 0 100 116"><path d="M50 3 95 29v58l-45 26L5 87V29Z"/><text x="50" y="76" textAnchor="middle">{player.wage??'—'}</text></svg></span>
      <img className="info-level" src={levelBadge} alt={`+${card.level}`}/>
      <span className="info-name" ref={name}><b><SeasonBadge tier={player.tier}/><span>{player.name}</span></b></span>
      <span className="info-emblems"><Flag code={player.flag}/><img className="info-brand" src={asset('/assets/tfc-vip-logo.webp')} alt=""/>{team&&<img className="info-team" src={team} alt=""/>}</span>
    </div>,host)}
  </>;
}

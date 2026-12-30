/* World Champions material renderer. The original artwork is never modified.
 * Each transparent canvas is attached to a 3D face, so the light follows
 * the surface when the card is tilted or flipped.
 */
(() => {
  "use strict";
  function mount(root, viewport, faces) {
  if (!viewport || !faces.length) return () => {};

  const TAU = Math.PI * 2;
  const WHITE = [255, 255, 248];
  const GOLD = [255, 189, 53];
  const PALE_GOLD = [255, 235, 151];
  const profiles = {
    common:    { color:[208,221,231], hot:[255,255,255], speed:.16, trails:1, tail:.115, width:1.15, gloss:.52, gem:[.36,.117] },
    uncommon:  { color:[39,232,151], hot:[202,255,221], speed:.23, trails:2, tail:.16, width:1.55, gloss:.63, gem:[.32,.12] },
    rare:      { color:[49,163,255], hot:[205,246,255], speed:.32, trails:2, tail:.20, width:2.0, gloss:.72, gem:[.396,.12] },
    epic:      { color:[165,75,255], hot:[249,222,255], speed:.36, trails:3, tail:.20, width:2.35, gloss:.78, gem:[.406,.12] },
    legendary: { color:[255,181,41], hot:[255,249,197], speed:.42, trails:3, tail:.23, width:2.7, gloss:.90, gem:[.318,.114] },
    secret:    { color:[116,217,255], hot:[255,255,255], speed:.44, trails:4, tail:.22, width:2.9, gloss:.96, gem:[.50,.63] }
  };

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const frac = n => n - Math.floor(n);
  const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a)})`;
  const smooth = n => { n = clamp(n); return n*n*(3-2*n); };
  const pulse = (t, speed, phase = 0) => Math.pow(.5 + .5*Math.sin(t*speed*TAU + phase), 4);
  const random = (n) => frac(Math.sin(n*78.233 + 17.71)*43758.5453);

  function makeRoute(w,h,inset) {
    const x = inset, y = inset, r = Math.max(3,w*.025);
    const points = [[x+r,y],[w-x-r,y],[w-x,y+r],[w-x,h-y-r],
      [w-x-r,h-y],[x+r,h-y],[x,h-y-r],[x,y+r]];
    const spans = points.map((a,i) => {
      const b = points[(i+1)%points.length];
      return {a,b,length: Math.hypot(b[0]-a[0], b[1]-a[1])};
    });
    const total=spans.reduce((sum,s)=>sum+s.length,0);
    return p => {
      let d=frac(p)*total;
      for (const s of spans) {
        if (d<=s.length) {
          const f=d/s.length;
          return [s.a[0]+(s.b[0]-s.a[0])*f,s.a[1]+(s.b[1]-s.a[1])*f];
        }
        d-=s.length;
      }
      return points[0];
    };
  }

  function glow(ctx,x,y,r,color,alpha) {
    if (alpha<=.002 || r<=0) return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,rgba(color,alpha));
    g.addColorStop(.25,rgba(color,alpha*.5));
    g.addColorStop(1,rgba(color,0));
    ctx.fillStyle=g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  // Fine, tapered four-point glints rather than large circular white blobs.
  function star(ctx,x,y,r,color,a,angle=0) {
    if (a<=.015) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    glow(ctx,0,0,r*1.8,color,a*.32);
    ctx.fillStyle=rgba(color,a*.8);
    ctx.beginPath();
    ctx.moveTo(0,-r); ctx.lineTo(r*.105,-r*.105);
    ctx.lineTo(r*.70,0); ctx.lineTo(r*.105,r*.105);
    ctx.lineTo(0,r); ctx.lineTo(-r*.105,r*.105);
    ctx.lineTo(-r*.7,0);ctx.lineTo(-r*.105,-r*.105);
    ctx.closePath(); ctx.fill();
    glow(ctx,0,0,r*.48,WHITE,a*.92);
    ctx.restore();
  }

  function strokeSegment(ctx,a,b,color,width,alpha) {
    ctx.strokeStyle=rgba(color,alpha);
    ctx.lineWidth=width;
    ctx.beginPath(); ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }

  function drawTrail(ctx,route,position,length,p,u,dir=1) {
    const steps=22;
    ctx.lineCap="round";
    for (let i=0;i<steps;i++) {
      const a=route(position-dir*length*(1-i/steps));
      const b=route(position-dir*length*(1-(i+1)/steps));
      const f=(i+1)/steps;
      const strength=f*f;
      strokeSegment(ctx,a,b,p.color,u*(5.2+2*p.width),strength*.18);
      strokeSegment(ctx,a,b,p.color,u*p.width*2.1,strength*.84);
      strokeSegment(ctx,a,b,p.hot,u*p.width*.85,strength*.96);
    }
    const [x,y]=route(position);
    star(ctx,x,y,u*(4.5+p.width*2.2),p.hot,.98,Math.PI/4);
  }

  function frameEnergy(ctx,w,h,t,p,rarity) {
    const u=w/320, route=makeRoute(w,h,Math.max(2,w*.012));
    const phase=(t*p.speed+.06);
    for(let i=0;i<p.trails;i++) {
      const direction=i===1 && rarity!=="common" ? -1 : 1;
      const position=phase*direction+i/p.trails;
      const palette=rarity==="secret" ? {...p,color:[[86,228,255],[203,120,255],[255,207,94],[127,255,211]][i],hot:WHITE}
        : rarity==="epic" && i===2
        ? {...p,color:[78,202,255],hot:[220,255,255]}
        : rarity==="legendary" && i===2
          ? {...p,color:[255,224,99],hot:WHITE}
          : p;
      drawTrail(ctx,route,position,p.tail,palette,u,direction);
    }
    if (["rare","epic","legendary","secret"].includes(rarity)) {
      const inner=makeRoute(w,h,w*.029);
      const [x,y]=inner(-phase*.72+.4);
      const size=rarity==="secret"?17:rarity==="legendary"?13:8;
      star(ctx,x,y,size*u,p.hot,.72+.28*pulse(t,.8),Math.PI/4);
    }
  }

  // A travelling metal/foil reflection restricted to the title, nameplate
  // and the outer frame. The face and jersey stay crisp.
  // Cache a feathered material mask per face. Its opacity changes gradually
  // at the border/portrait transition instead of clipping a moving highlight.
  function makePolishMask(w,h,isBack) {
    const mask=document.createElement("canvas");
    mask.width=Math.max(1,Math.ceil(w));mask.height=Math.max(1,Math.ceil(h));
    const m=mask.getContext("2d",{alpha:true});
    if(!m)return null;
    const mw=mask.width,mh=mask.height;
    const fill=(x1,y1,x2,y2,stops)=>{
      const g=m.createLinearGradient(x1,y1,x2,y2);
      for(const [pos,alpha] of stops)g.addColorStop(pos,rgba(WHITE,alpha));
      m.fillStyle=g;m.fillRect(0,0,mw,mh);
    };
    if(isBack){
      fill(0,0,mw,0,[[0,0],[.035,.16],[.065,1],[.935,1],[.965,.16],[1,0]]);
      m.globalCompositeOperation="destination-in";
      fill(0,0,0,mh,[[0,0],[.045,0],[.10,1],[.90,1],[.955,0],[1,0]]);
    }else{
      fill(0,0,0,mh,[[0,1],[.09,1],[.145,.65],[.195,.18],[.235,0],[1,0]]);
      fill(0,0,0,mh,[[0,0],[.69,0],[.75,.22],[.805,.85],[.85,1],[1,1]]);
      fill(0,0,mw,0,[[0,1],[.022,1],[.045,.65],[.085,.15],[.115,0],[1,0]]);
      fill(0,0,mw,0,[[0,0],[.885,0],[.915,.15],[.955,.65],[.978,1],[1,1]]);
    }
    return mask;
  }

  function polishedMetal(ctx,w,h,t,p,rarity,isBack,mask) {
    ctx.save();
    const phase=frac(t/(rarity==="common"?4.8:rarity==="uncommon"?3.8:3.1)+.27);
    const x=(phase*1.7-.35)*w;
    const band=w*(rarity==="legendary"?.28:rarity==="epic"?.24:.18);
    const g=ctx.createLinearGradient(x-band,h*.30,x+band,h*.54);
    g.addColorStop(0,rgba(p.color,0));
    g.addColorStop(.26,rgba(p.color,p.gloss*.14));
    g.addColorStop(.42,rgba(p.color,p.gloss*.42));
    g.addColorStop(.49,rgba(p.hot,p.gloss*.88));
    g.addColorStop(.52,rgba(WHITE,p.gloss*.96));
    g.addColorStop(.58,rgba(p.hot,p.gloss*.22));
    g.addColorStop(1,rgba(p.color,0));
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    if(rarity==="epic") {
      const prism=ctx.createLinearGradient(x-band*.8,0,x+band*.8,h*.11);
      prism.addColorStop(0,"transparent");
      prism.addColorStop(.34,"rgba(83,198,255,.20)");
      prism.addColorStop(.48,"rgba(226,166,255,.48)");
      prism.addColorStop(.62,"rgba(255,135,200,.28)");
      prism.addColorStop(1,"transparent");
      ctx.fillStyle=prism;ctx.fillRect(0,0,w,h);
    }
    // First pass on a cleared canvas; feather the reflection before adding
    // trails, so later glints are not attenuated by the material mask.
    if(mask){
      ctx.globalCompositeOperation="destination-in";
      ctx.drawImage(mask,0,0,w,h);
    }
    ctx.restore();
  }

  function gem(ctx,w,h,t,p,rarity,index) {
    const u=w/320;
    // Golden Ball has the jewel on the lower rarity band, unlike World Champions.
    const gbY={common:[1,2,3,4].includes(index)?.78:.824,uncommon:.778,rare:.736,epic:.720,legendary:.725};
    const keY={common:.752,uncommon:.777,rare:.967,epic:.967,legendary:.727};
    // Rivalry and stadium sheets each have their own calibrated jewel height.
    const erY={common:.639,uncommon:.614,rare:.751,epic:.766,legendary:.675};
    const ftY={common:.755,uncommon:.732,rare:.725,epic:.723,legendary:.724};
    const lwY={common:.701,uncommon:.715,rare:.812,epic:.813,legendary:.719};
    const idY={common:.727,uncommon:.743,rare:.812,epic:.813,legendary:.686};
    const extraY={MM:{common:.741,uncommon:.711,rare:.811,epic:.791,legendary:.713},GM:{common:.736,uncommon:.615,rare:.814,epic:.811,legendary:.698},FM:{common:.707,uncommon:.709,rare:.80,epic:.80,legendary:.72},SD:{common:.708,uncommon:.694,rare:.817,epic:.816,legendary:.696},FK:{common:.694,uncommon:.69,rare:.798,epic:.781,legendary:.687},CL:{common:.716,uncommon:.743,rare:.814,epic:.814,legendary:.698}};
    const laterY={OC:{common:.71,uncommon:.715,rare:.80,epic:.80,legendary:.675},DD:{common:.705,uncommon:.673,rare:.81,epic:.81,legendary:.707},IT:{common:.765,uncommon:.71,rare:.825,epic:.825,legendary:.71},HM:{common:.70,uncommon:.625,rare:.78,epic:.77,legendary:.667},MC:{common:.70,uncommon:.61},DL:{common:.737,uncommon:.735,rare:.80,epic:.80,legendary:.654},MD:{common:.72,uncommon:.69,rare:.81,epic:.81},IC:{common:.70,uncommon:.67,rare:.722,epic:.722,legendary:.69},FKT:{common:.70,uncommon:.635,rare:.76,epic:.76,legendary:.69},LN:{common:.73,uncommon:.705,rare:.82,epic:.80,legendary:.731},FH:{common:.735,uncommon:.745,rare:.81,epic:.81},BL:{secret:[.63,.63,.66,.63,.613][index]??.63}};
    const finalY={VP:{common:index<3 ? .773 : .759,uncommon:.734,rare:.804,epic:.804,legendary:.808},UW:{common:.71,uncommon:.73,rare:.80,epic:.80,legendary:.675},YP:{common:.72,uncommon:.735,rare:.80,epic:.80,legendary:.69},AK:{common:.73,uncommon:.733,rare:.80,epic:.80,legendary:.667},AH:{common:.75,uncommon:.73,rare:.80,epic:.80,legendary:.662},SA:{common:.73,uncommon:.73,rare:.80,epic:.80,legendary:.68},FI:{common:.66,uncommon:.73,rare:.80,epic:.80,legendary:.70},MC:{...laterY.MC,rare:.80,epic:.80,legendary:.69},MD:{...laterY.MD,legendary:.67},FH:{...laterY.FH,legendary:.68}};
    const gemHeights={GB:gbY,KE:keY,ER:erY,FT:ftY,LW:lwY,ID:idY,...extraY,...laterY,...finalY};
    const x=(gemHeights[cardTheme]?.[rarity]!==undefined?.5:p.gem[0])*w;
    const y=(gemHeights[cardTheme]?.[rarity]??(p.gem[1]-((index===8 || index===9) ? .0065 : 0)))*h;
    const beat=.25+.75*pulse(t,rarity==="common"?.52:.88,1.2);
    const r=(rarity==="secret"?24:rarity==="legendary"?16:rarity==="epic"?14:rarity==="common"?8:11)*u;
    glow(ctx,x,y,r*1.65,p.color,.34+beat*.42);
    star(ctx,x,y,r*(.6+beat*.7),p.hot,.38+beat*.62,t*.55);
    if(cardTheme==="KE" && (rarity==="rare" || rarity==="epic")){
      for(const [i,nx] of [.34,.66].entries()){
        star(ctx,w*nx,h*.146,7*u,p.hot,.35+.61*pulse(t,.65,i*Math.PI),Math.PI/4);
      }
    }
    if(cardTheme!=="WC" && cardTheme!=="GB" && rarity==="legendary")star(ctx,w*.5,h*(cardTheme==="VP"?.026:.05),8*u,PALE_GOLD,.5+.45*pulse(t,.52),Math.PI/4);
    // Vietnam Pride: gold glint stays on the Dong Son drum star, not the player.
    if(cardTheme==="VP"){
      const drumY={common:index<3 ? .711 : .686,uncommon:.665,rare:.739,epic:.739,legendary:.73}[rarity];
      if(drumY!==undefined){
        const size=rarity==="legendary"?14:rarity==="epic"?11:rarity==="rare"?9:6;
        const shimmer=.28+.72*pulse(t,.67,1.8);
        glow(ctx,w*.5,h*drumY,size*1.8*u,GOLD,.12+shimmer*.22);
        star(ctx,w*.5,h*drumY,size*u,PALE_GOLD,.22+shimmer*.54,Math.PI/4+t*.18);
      }
    }
    if(rarity!=="common") {
      for(let i=0;i<3;i++){
        const a=t*.95+i*TAU/3;
        star(ctx,x+Math.cos(a)*r*.65,y+Math.sin(a)*r*.65,2.5*u,p.hot,.40+.48*pulse(t,.64,i),a);
      }
    }
  }

  function cornerPrisms(ctx,w,h,t,p,rarity) {
    const u=w/320;
    const centers=[[.07,.055],[.93,.055],[.075,.948],[.925,.948]];
    const extent=rarity==="uncommon"?12:rarity==="rare"?18:22;
    centers.forEach(([nx,ny],i)=>{
      const x=nx*w,y=ny*h, s=extent*u;
      const beat=.24+.76*pulse(t,.57,i*1.4);
      glow(ctx,x,y,s*1.55,p.color,.28+beat*.22);
      for(let j=0;j<3;j++){
        const direction=i%2?-1:1;
        const k=j/3;
        ctx.lineWidth=u*.8;
        ctx.strokeStyle=rgba(p.hot,beat*(.68-k*.3));
        ctx.beginPath();
        ctx.moveTo(x+direction*(s*.2+s*k*.75),y-s*(.44-k*.3));
        ctx.lineTo(x+direction*(s*.3-s*k*.18),y+s*(.48-k*.11));
        ctx.lineTo(x-direction*s*.55,y+s*.06);
        ctx.stroke();
      }
      star(ctx,x,y,s*.38,p.hot,beat,Math.PI/4);
    });
  }

  function rareCrystals(ctx,w,h,t,p) {
    const u=w/320;
    for(let side=0;side<2;side++){
      const x=(side?.935:.065)*w;
      const y=(.24+.34*frac(t*.23+side*.5))*h;
      const g=ctx.createLinearGradient(x-(side?-1:1)*w*.04,y-h*.14,
        x+(side?-1:1)*w*.15,y+h*.18);
      g.addColorStop(0,"transparent");
      g.addColorStop(.42,rgba(p.color,.06));
      g.addColorStop(.5,rgba(p.hot,.50));
      g.addColorStop(.57,rgba(p.color,.18));
      g.addColorStop(1,"transparent");
      ctx.fillStyle=g;ctx.beginPath();
      ctx.moveTo(x,y-h*.13);ctx.lineTo(x+(side?-1:1)*w*.13,y);
      ctx.lineTo(x,y+h*.13);ctx.closePath();ctx.fill();
      star(ctx,x,y,10*u,p.hot,.80+.19*pulse(t,.7,side));
    }
  }

  function epicAurora(ctx,w,h,t,p) {
    const u=w/320;
    for(let side=0;side<2;side++){
      const sign=side?-1:1, edge=side?w:0;
      for(let lane=0;lane<3;lane++){
        const color=lane===0?[110,68,255]:lane===1?[228,126,255]:[79,201,255];
        const width=(lane===0?6:lane===1?2.1:1)*u;
        ctx.strokeStyle=rgba(color,lane===0?.30:.81);
        ctx.lineWidth=width;ctx.beginPath();
        for(let j=0;j<=64;j++){
          const f=j/64;
          const taper=Math.sin(Math.PI*f);
          const x=edge+sign*(w*.025+w*.033*taper*(1+Math.sin(f*TAU*1.4+t*1.9+lane*.8+side)*.8));
          const y=h*(.10+f*.79);
          if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
      for(let i=0;i<4;i++){
        const y=h*(.12+.78*frac(t*.16+i*.25+side*.13));
        const x=edge+sign*w*(.023+.038*random(i+side*4));
        star(ctx,x,y,(4+4*random(i+12))*u,p.hot,.65+.35*pulse(t,.95,i),t*.45);
      }
    }
  }

  function legendaryCrown(ctx,w,h,t,p) {
    const heights={VP:.808,GB:.415,KE:.31,ER:.505,FT:.40,LW:.719,ID:.686,MM:.713,GM:.698,FM:.72,SD:.696,FK:.687,CL:.698,OC:.675,DD:.707,IT:.71,HM:.667,DL:.654,IC:.69,FKT:.69,LN:.731,UW:.675,YP:.69,AK:.667,AH:.662,SA:.68,FI:.70,MC:.69,MD:.67,FH:.68};
    const u=w/320, x=w*(cardTheme==="GB"?.71:.50), y=h*(heights[cardTheme]??.185);
    const beat=.28+.72*pulse(t,.62,.85);
    ctx.save();
    if(cardTheme==="GB" || cardTheme==="WC"){
      ctx.beginPath();
      if(cardTheme==="GB")ctx.rect(w*.48,h*.19,w*.48,h*.43);
      else ctx.rect(w*.10,h*.152,w*.80,h*.185);
      ctx.clip();
    }
    // Gold coronation rays behind the trophy; clipped to the upper photograph.
    glow(ctx,x,y,w*.23,GOLD,.12+beat*.28);
    for(let i=0;i<10;i++){
      const angle=-Math.PI*.95+i*Math.PI*1.90/9+t*.13;
      const distance=w*(.10+random(i+75)*.11);
      const x2=x+Math.cos(angle)*distance,y2=y+Math.sin(angle)*distance;
      const g=ctx.createLinearGradient(x,y,x2,y2);
      g.addColorStop(0,rgba(PALE_GOLD,beat*.48));
      g.addColorStop(.62,rgba(GOLD,beat*.22));
      g.addColorStop(1,rgba(GOLD,0));
      ctx.strokeStyle=g;ctx.lineWidth=u*(2.4+random(i+4)*3.3);ctx.beginPath();
      ctx.moveTo(x+Math.cos(angle)*w*.025,y+Math.sin(angle)*w*.025);ctx.lineTo(x2,y2);ctx.stroke();
    }
    star(ctx,x+w*.027,y+h*.012,22*u,PALE_GOLD,.62+beat*.38,-.25+t*.12);
    ctx.restore();
    // Confetti has actual tumbling, depth-dependent size and alternating faces.
    ctx.save();ctx.beginPath();ctx.rect(w*.038,h*.152,w*.924,h*.595);ctx.clip();
    for(let i=0;i<27;i++){
      const f=frac(t*(.095+random(i+130)*.08)+random(i+450));
      const x0=.055+.89*random(i+290);
      const x1=w*(x0+Math.sin(t*1.2+i)*.024);
      const y1=h*(.12+f*.68);
      const alpha=smooth(f/.09)*smooth((1-f)/.16)*(.35+random(i+18)*.60);
      const width=u*(2.2+random(i+120)*3.8);
      const height=u*(1.3+random(i+220)*3.2);
      const spin=Math.cos(t*(1.7+random(i)*2.2)+i)*.9;
      ctx.save();ctx.translate(x1,y1);ctx.rotate(t*.75+i);
      ctx.scale(Math.max(.12,Math.abs(spin)),1);
      ctx.fillStyle=rgba(spin>0?PALE_GOLD:GOLD,alpha);
      ctx.fillRect(-width/2,-height/2,width,height);
      ctx.restore();
      if(i%7===0)star(ctx,x1,y1,4.0*u,PALE_GOLD,alpha*.9,i);
    }
    ctx.restore();
  }

  // Secret: prismatic fire travels around the frame, then gathers in the jewel.
  function secretPrism(ctx,w,h,t,index,isBack) {
    const u=w/320,y=h*(isBack?.54:([.63,.63,.66,.63,.613][index]??.63));
    const colors=[[111,226,255],[220,137,255],[255,231,158],[128,255,206],[255,145,206]];
    const beat=.35+.65*pulse(t,.54,.8);
    for(let i=0;i<colors.length;i++){
      const a=t*.9+i*TAU/colors.length;
      const x=w*.5+Math.cos(a)*w*.067, yy=y+Math.sin(a)*h*.047;
      glow(ctx,x,yy,21*u,colors[i],beat*.36);
      star(ctx,x,yy,(5+beat*4)*u,colors[i],.45+.5*pulse(t,.65,i),a);
    }
    star(ctx,w*.5,y,19*u,WHITE,.28+beat*.65,t*.35);
    star(ctx,w*.5,h*.045,11*u,WHITE,.35+.65*pulse(t,.46),Math.PI/4);
  }

  function backHighlights(ctx,w,h,t,p,rarity) {
    const u=w/320;
    if(rarity==="common") {
      star(ctx,w*.5,h*.29,8*u,p.hot,.45+.5*pulse(t,.45));
      return;
    }
    const points=[[.25,.34],[.50,.21],[.73,.34],[.5,.57],[.12,.78],[.88,.78]];
    const count=rarity==="legendary"?6:rarity==="epic"?5:rarity==="rare"?4:3;
    for(let i=0;i<count;i++){
      const [x,y]=points[i];
      const s=pulse(t,.52,i*1.35);
      star(ctx,w*x,h*y,(7+(rarity==="legendary"?12:6)*s)*u,p.hot,.30+.70*s,Math.PI/4+t*.2);
    }
  }

  const surfaces=faces.map(face=>{
    const canvas=document.createElement("canvas");
    canvas.className="material-fx";
    canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d",{alpha:true});
    return {face,canvas,ctx,w:0,h:0,pad:0,dpr:1,polishMask:null,isBack:face.classList.contains("back") || face.classList.contains("al-back")};
  });
  if(surfaces.some(s=>!s.ctx))return () => {};
  for(const s of surfaces)s.face.appendChild(s.canvas);
  root.classList.add("has-material-fx");

  let raf=0, start=performance.now(), identity="", inView=true;
  let rarity="common", currentIndex=0, cardTheme="WC", facing="front", bothUntil=0, lastPaint=0;
  const enabled=()=>root.dataset.motion==="on" && !document.hidden && inView;
  function resize(){
    const dpr=Math.min(1.75,window.devicePixelRatio||1);
    for(const s of surfaces){
      const w=s.face.clientWidth,h=s.face.clientHeight;
      if(!w||!h)continue;
      const changed=w!==s.w||h!==s.h;
      s.w=w;s.h=h;s.dpr=dpr;
      // Leave space for the optical bloom beyond the metal edge; the face
      // and all drawing coordinates still use the original w/h.
      s.pad=Math.ceil(Math.max(16,w*.13)+3);
      const dw=w+2*s.pad,dh=h+2*s.pad;
      s.canvas.style.left=(-s.pad)+"px";s.canvas.style.top=(-s.pad)+"px";
      s.canvas.style.width=dw+"px";s.canvas.style.height=dh+"px";
      const pw=Math.max(1,Math.ceil(dw*dpr)),ph=Math.max(1,Math.ceil(dh*dpr));
      if(s.canvas.width!==pw || s.canvas.height!==ph){s.canvas.width=pw;s.canvas.height=ph;}
      if(changed||!s.polishMask)s.polishMask=makePolishMask(w,h,s.isBack);
    }
  }
  function clear(){
    for(const s of surfaces){
      s.ctx.setTransform(1,0,0,1,0,0);s.ctx.clearRect(0,0,s.canvas.width,s.canvas.height);
    }
  }
  function paint(now){
    raf=0;
    if(!enabled()){clear();return;}
    // Keep a 60 Hz ceiling on high-refresh displays. Render both materials
    // during the flip transition, and only the visible one at rest.
    if(now-lastPaint<14){raf=requestAnimationFrame(paint);return;}
    lastPaint=now;
    const t=(now-start)/1000;
    const p=profiles[rarity]||profiles.common;
    for(const s of surfaces){
      const {ctx,w,h,pad,dpr}=s;if(!w||!h)continue;
      if(now>bothUntil && s.isBack!==(facing==="back"))continue;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,s.canvas.width,s.canvas.height);
      ctx.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr);
      ctx.globalCompositeOperation="source-over";
      polishedMetal(ctx,w,h,t,p,rarity,s.isBack,s.polishMask);
      frameEnergy(ctx,w,h,t,p,rarity);
      if(rarity!=="common")cornerPrisms(ctx,w,h,t,p,rarity);
      if(s.isBack){backHighlights(ctx,w,h,t,p,rarity);if(rarity==="secret")secretPrism(ctx,w,h,t,currentIndex,true);continue;}
      if(root.dataset.frontReady==="false")continue;
      gem(ctx,w,h,t,p,rarity,currentIndex);
      if(rarity==="rare")rareCrystals(ctx,w,h,t,p);
      if(rarity==="epic")epicAurora(ctx,w,h,t,p);
      if(rarity==="legendary")legendaryCrown(ctx,w,h,t,p);
      if(rarity==="secret")secretPrism(ctx,w,h,t,currentIndex,false);
    }
    raf=requestAnimationFrame(paint);
  }
  function sync(){
    const next=root.dataset.rarity||"common";
    const idx=Number(root.dataset.cardIndex)||0;
    const theme=root.dataset.cardTheme||"WC";
    const key=theme+":"+next+":"+idx;
    const nextFace=root.dataset.facing==="back"?"back":"front";
    if(nextFace!==facing){facing=nextFace;bothUntil=performance.now()+720;}
    if(key!==identity){rarity=next;currentIndex=idx;cardTheme=theme;identity=key;start=performance.now();bothUntil=start+720;resize();}
    if(enabled()){
      if(!raf)raf=requestAnimationFrame(paint);
    }else{
      if(raf)cancelAnimationFrame(raf);
      raf=0;clear();
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(root,{attributes:true,attributeFilter:["data-rarity","data-card-index","data-motion","data-facing","data-card-theme","data-front-ready"]});
  const resizer = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
  if(resizer)resizer.observe(viewport);
  else window.addEventListener("resize",resize);
  const intersection = "IntersectionObserver" in window ? new IntersectionObserver(entries=>{
    inView=entries[0].isIntersecting;sync();
  },{rootMargin:"20px"}) : null;
  intersection?.observe(viewport);
  document.addEventListener("visibilitychange",sync);
  resize();sync();
  return () => {
    observer.disconnect();resizer?.disconnect();intersection?.disconnect();
    if(!resizer)window.removeEventListener("resize",resize);
    document.removeEventListener("visibilitychange",sync);
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    for(const s of surfaces)s.canvas.remove();
    root.classList.remove("has-material-fx");
  };
  }
  window.TfcCollectionMaterialFx = { mount };
  const viewport = document.getElementById("card-viewport");
  const faces = [...document.querySelectorAll("#card3d .face")];
  if(viewport && faces.length === 2)mount(document.documentElement,viewport,faces);
})();

import layers from './layers.js'
const image=new Image()
image.src=new URL('./layers.webp',import.meta.url)
const surface=document.createElement('canvas')
const gl=surface.getContext('webgl',{antialias:false,depth:false})
const visible=new Set()
let program,clock,ready=false,request=0,previous=-100
function setup(){
 const p=gl.createProgram()
 function add(type,code){
  const s=gl.createShader(type)
  gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(p,s)
 }
 add(gl.VERTEX_SHADER,`
 attribute vec2 pos,uv;attribute float opacity;
 varying vec2 pixel,tex; varying float fade;
 void main(){
 pixel=pos;tex=uv/vec2(1088.,1248.);fade=opacity;
 gl_Position=vec4(pos/vec2(416.,-624.)+vec2(-1.,1.),0.,1.);
 }`)
 add(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 pixel,tex; varying float fade;
 uniform sampler2D atlas; uniform float t;
 float hash(float x){return fract(sin(x*43.3)*1829.35);}
 float noise(float x){float i=floor(x)+floor(t*16.)*97.;return mix(hash(i),hash(i+1.),fract(x))-.5;}
 float glow(vec2 p,float r){return exp(-dot(p,p)/(r*r));}
 // Nearest point and distance travelled along the cyan bevel.
 void segment(vec2 q,vec2 a,vec2 b,inout vec2 hit,inout float offset){
  vec2 v=b-a;
  float f=clamp(dot(q-a,v)/dot(v,v),0.,1.);
  float d=length(q-a-v*f);
  if(d<hit.x)hit=vec2(d,offset+f*length(v));
  offset+=length(v);
 }
 void main(){
 vec4 col=texture2D(atlas,tex);
 if(fade>=0.){
  if(tex.y>0.80 && tex.x>0.77){
   float preflash=smoothstep(3.18,3.86,t)*(1.-smoothstep(4.,4.16,t));
   col.rgb+=vec3(.11,.31,.43)*preflash*max(vec3(0.),vec3(col.a)-col.rgb);
  }
  gl_FragColor=col*fade;return;
 }
 float phase=t*.62831853;
 float charge=smoothstep(2.,3.95,t)-smoothstep(4.,4.42,t);
 float power=smoothstep(4.,4.68,t)-smoothstep(7.,8.65,t);
 float travel=t-4.38;
 vec2 q=vec2(abs(pixel.x-416.),pixel.y);
 float y=q.y-260.;
 float light=glow(vec2(q.x,y),48.)*(.12+.15*charge+.29*smoothstep(3.18,3.86,t)*(1.-smoothstep(4.,4.16,t))+.06*sin(phase*3.))
 +glow(q-vec2(0.,998.),58.)*(.16+power*(.69+.12*sin(t*17.))+.09*sin(phase*4.));
 // Start only after the lock has burst.
 float strength=.76+.45*power;
 if(travel>=0. && q.y>176. && q.y<1050. && (q.x>165. || q.y<350. || q.y>825.)){
  vec2 hit=vec2(2000.,0.);
  float total=0.;
  segment(q,vec2(0.,260.),vec2(61.,231.),hit,total);
  segment(q,vec2(61.,231.),vec2(117.,231.),hit,total);
  segment(q,vec2(117.,231.),vec2(248.,302.),hit,total);
  segment(q,vec2(248.,302.),vec2(232.,480.),hit,total);
  segment(q,vec2(232.,480.),vec2(219.,505.),hit,total);
  segment(q,vec2(219.,505.),vec2(214.,868.),hit,total);
  segment(q,vec2(214.,868.),vec2(0.,998.),hit,total);
  float lag=travel*total/2.65-hit.y;
  if(hit.x<48. && lag> -55. && lag<470.){
   float n=hit.y+step(416.,pixel.x)*721.;
   float jag=noise(n*.082)*12.+noise(n*.29)*5.;
   float d=abs(hit.x-abs(jag));
   float trail=smoothstep(-16.,0.,lag)*(1.-smoothstep(0.,440.,lag));
   light+=strength*(trail*(1.55*exp(-d*d*.55)+.48*exp(-hit.x*.125))
     +1.25*glow(vec2(hit.x,lag),17.)+.26*glow(vec2(hit.x,lag*.28),34.));
  }
 }
 light+=strength*glow(q-vec2(0.,998.),76.)*smoothstep(2.54,2.65,travel)*(1.-smoothstep(2.65,3.32,travel));
 if(t>=4. && t<4.65){
  float dt=t-4.;
  float radius=length(vec2(q.x,y));
  float ring=(radius-260.*dt)/3.;
  light+=(1.-smoothstep(.08,.65,dt))*(.83*exp(-ring*ring)+2.3*exp(-radius/58.));
 }
 if(q.x>125. && q.x<240. && y>110. && y<630.){
 vec2 a=vec2(q.x,y+t*104.);
 vec2 cell=floor(a/52.);
 vec2 v=mod(a,52.)-vec2(10.+32.*hash(cell.x+mod(cell.y,20.)*7.),26.);
 light+=glow(v,2.6)*(.3+power*.6)*sin((y-110.)*.0060415);
 }
 vec3 fx=vec3(.43,.9,1.5)*light;
 gl_FragColor=vec4(min(vec3(1.),col.rgb+fx),max(col.a,min(1.,fx.b)));
 }`)
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 gl.useProgram(p);program=p;clock=gl.getUniformLocation(p,'t')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 for(const [name,n,offset] of [['pos',2,0],['uv',2,8],['opacity',1,16]]){
  const id=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,20,offset)
 }
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
}
const vertices=new Float32Array(26*30)
function render(t){
 let index=0
 const {sin,cos,PI}=Math
 function quad(x,y,l,b,w,h,angle,scale,opacity){
  const cs=cos(angle),sn=sin(angle)
  for(const k of [0,1,2,2,1,3]){
   const i=k%2,j=k>>1,dx=(i-.5)*w*scale,dy=(j-.5)*h
   vertices[index++]=x+dx*cs-dy*sn;vertices[index++]=y+dx*sn+dy*cs
   vertices[index++]=l+i*w;vertices[index++]=b+j*h;vertices[index++]=opacity
  }
 }
 function smooth(a,b){const v=Math.min(1,Math.max(0,(t-a)/(b-a)));return v*v*(3-2*v)}
 const pop=smooth(4,4.32)-smooth(4.32,5.8),gap=smooth(4,4.24)-smooth(8,9.7)
 quad(416,624,0,0,832,1248,0,1,-1)
 // Shake as one lock, then release the five original metal segments.
 const shake=smooth(2.1,3.98)*(1-smooth(4,4.07))
 const split=1-Math.pow(1-smooth(4,4.46),3)
 const spread=split*(1-smooth(7.7,9.58))
 const twist=shake*.035*sin(19*t)
 for(let i=15;i<20;i++){
  const [x,y,l,b,w,h]=layers[i],dx=x-416,dy=y-260
  const angle=Math.atan2(dy,dx)+twist
  const dist=Math.hypot(dx,dy)+spread*(33+48*(1-smooth(4.19,5.38))+4*sin(t*4+i))
  quad(416+dist*cos(angle)+shake*1.5*sin(t*22),260+dist*sin(angle)+shake*.8*sin(t*25),
   l,b,w,h,twist+spread*(i%2?1:-1)*(.48+1.08*(1-smooth(4.3,5.6))),1,1)
 }
 for(let i=0;i<14;i++){
  const [x,y,l,b,w,h]=layers[i],s=Math.sign(x-416),z=t*PI*.4+i*1.9
  quad(x+s*(3*sin(z)+pop*(Math.abs(x-416)>300?14:23)),y+6*cos(z)+pop*(y-800)*.105,l,b,w,h,.16*sin(z)+pop*s*.45,.94+.06*cos(z),1)
 }
 const [,,l,b,w,h]=layers[14]
 for(const s of [-1,1])for(let j=0;j<3;j++){
  quad(416+s*(154-29*j+gap*(26-20*j)),363-24*j+gap*(j-1)*58,l,b,w,h,-(s<0?68:10)*PI/180-gap*1.48*(j-1),.91,1-gap)
 }
 gl.uniform1f(clock,t);gl.viewport(0,0,surface.width,surface.height)
 gl.clear(gl.COLOR_BUFFER_BIT);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW)
 gl.drawArrays(gl.TRIANGLES,0,index/5)
}
function schedule(){
 if(!request&&ready&&visible.size&&!document.hidden&&program)request=requestAnimationFrame(tick)
}
function tick(now){
 request=0
 if(document.hidden||!visible.size||!program)return
 const full=Array.from(visible).some(el=>el.mode==='full')
 if(now-previous>=1000/(full?60:30)-1){
  previous=now
  const width=full?832:416
  if(surface.width!==width){surface.width=width;surface.height=width*1.5}
  render(now*.001%10)
  for(const el of visible)el.copy(surface)
 }
 schedule()
}
const observer=new IntersectionObserver(entries=>{
 for(const e of entries){e.target.onScreen=e.isIntersecting;e.target.update()}
})
class BreakLimit extends HTMLElement{
 static observedAttributes=['mode']
 constructor(){
  super();this.canvas=document.createElement('canvas');this.ctx=this.canvas.getContext('2d')
  this.canvas.style.cssText='width:100%;height:100%;display:block'
  this.attachShadow({mode:'open'}).append(this.canvas)
  this.addEventListener('pointerenter',()=>{this.hover=true;this.update()})
  this.addEventListener('pointerleave',()=>{this.hover=false;this.update()})
 }
 get mode(){return this.getAttribute('mode')||'full'}
 connectedCallback(){observer.observe(this);this.update()}
 disconnectedCallback(){observer.unobserve(this);visible.delete(this);this.onScreen=false}
 attributeChangedCallback(){this.update()}
 update(){
  visible.delete(this)
  if(!ready||!this.isConnected||!this.onScreen)return
  if(program&&this.mode!=='static'&&(this.mode!=='hover'||this.hover)){visible.add(this);schedule()}
  else this.copy(image)
 }
 copy(source){
  const w=this.mode==='full'?832:416
  if(this.canvas.width!==w){this.canvas.width=w;this.canvas.height=w*1.5}
  this.ctx.globalCompositeOperation='copy'
  this.ctx.drawImage(source,0,0,source===image?832:source.width,source.height,0,0,w,w*1.5)
  if(source===image){
   this.ctx.save()
   this.ctx.globalCompositeOperation='source-over'
   this.ctx.scale(w/832,w/832)
   for(const [x,y,l,b,width,height] of layers.filter((_,i)=>i!==14)){
    this.ctx.drawImage(image,l,b,width,height,x-width/2,y-height/2,width,height)
   }
   this.ctx.restore()
  }
  const renderer=source===image?'static':'webgl'
  if(this.dataset.renderer!==renderer)this.dataset.renderer=renderer
 }
}
customElements.define('break-limit',BreakLimit)
document.addEventListener('visibilitychange',schedule)
surface.addEventListener('webglcontextlost',e=>{e.preventDefault();program=null;for(const el of visible)el.copy(image)})
surface.addEventListener('webglcontextrestored',()=>{setup();refresh()})
function refresh(){document.querySelectorAll('break-limit').forEach(el=>el.update())}
image.decode().then(()=>{
 try{if(gl)setup()}catch(error){program=null;console.error(error)}
 ready=true;refresh()
})



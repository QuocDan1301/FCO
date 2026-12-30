import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { asset } from './asset';
import { fitScale, isTouchPhone } from './device';
import { rarityName } from './album';
import type { AlbumCard } from './album';
import { COLS, PACK_H, PACK_W, TEAR_Y, bodyPositions, gridUv, nextWrap, queueSlot, smooth, stripPositions, tearProgress } from './album-pack-geometry';
import type { PackPose } from './album-pack-geometry';

// Cảnh mở pack 3D (người dùng 2026-12-29): xoay pack để xem → kéo ngang qua vạch trên đầu pack để xé, ánh sáng theo lá hiếm nhất
// → chạm để bóc vỏ → chồng lá úp, chạm để lật từng lá. Bài đã được máy chủ trả trước, cảnh chỉ trình diễn.
export type PackCard = { card: AlbumCard; isNew: boolean };
type Stage = 'pack' | 'torn' | 'unwrap' | 'cards';
// Mở nhiều pack: các pack xếp hàng, xé pack đầu thì các pack sau tự xé lần lượt, mỗi pack sáng theo lá hiếm nhất của nó;
// bóc vỏ xong là sang bảng gộp, không lật từng lá. Trong mỗi pack, bài xếp từ thường đến hiếm.
// Lá Legendary có hoạt cảnh vàng riêng; lá Secret gọi onSecret để chiếu phim, phim hết thì resume() cho cảnh chạy tiếp.
// Mở nhiều pack: bóc vỏ xong, các lá Legendary / Secret tìm được lần lượt có hoạt cảnh riêng rồi mới sang bảng gộp.
type Props = { packs: PackCard[][]; onSecret: (card: AlbumCard, resume: () => void) => void; onDone: () => void; onFail: () => void };

export const RARITY_LIGHT = ['#e6eef7', '#5dff86', '#3f9dff', '#c050ff', '#ffb52b', '#ff7be0'];
const bestOf = (pack: PackCard[]) => Math.max(...pack.map(c => c.card.rarity));
export const starsOf = (packs: PackCard[][]) => packs.length > 1 ? packs.flat().filter(c => c.card.rarity >= 5).sort((a, b) => a.card.rarity - b.card.rarity).slice(0, 10) : [];
const CHARGE = .95, REVEAL = 1.75, HOLD = 2.7; // hoạt cảnh lá Legendary / Secret: tụ sáng → xoay → bung (giây)
const CARD_W = 2, CARD_H = 2.518, CARD_T = .013;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => 1 - (1 - t) ** 3;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const RAYS = /* glsl */`
  uniform float uTime, uPower, uTip, uDir, uRainbow, uW; uniform vec3 uColor; varying vec2 vP;
  float hash(float n){return fract(sin(n)*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}
  vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
  void main(){
    float y=vP.y; if(y<0.) discard;
    float src=vP.x*1.5/(y+1.5);                       // điểm trên khe rách mà tia này bắt đầu
    float from=uDir*src/uW+.5;
    float mask=smoothstep(-.01,.05,from)*(1.-smoothstep(uTip-.06,uTip+.01,from));
    float a=src*6.;
    float r=.35+.65*pow(n1(a*2.3+uTime*.55)*.6+n1(a*5.7-uTime*.9)*.55,2.2);
    float fall=exp(-y*1.15)*(1.-smoothstep(2.2,3.4,y));
    float core=exp(-y*9.);
    vec3 c=mix(uColor,hue(src*.45+uTime*.12)*.9+.1,uRainbow);
    float k=mask*uPower;
    gl_FragColor=vec4(c*(r*fall*1.25+core*.9)*k+vec3(1.)*core*core*k*.8,1.);
  }`;
// Vầng tia xoay sau lưng lá Legendary / Secret.
const SUNBURST = /* glsl */`
  uniform float uTime,uPower,uRainbow; uniform vec3 uColor; varying vec2 vP;
  vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
  void main(){
    float r=length(vP),a=atan(vP.y,vP.x);
    float s=pow(.5+.5*sin(a*14.+uTime*.5),3.)*.7+pow(.5+.5*sin(a*9.-uTime*.34+1.),5.)*.8+pow(.5+.5*sin(a*23.+uTime*.2),8.)*.5;
    float f=smoothstep(.4,1.5,r)*exp(-max(r-1.1,0.)*.62)*(1.-smoothstep(4.2,5.6,r));
    vec3 c=mix(uColor,hue(a/6.283+uTime*.08),uRainbow);
    gl_FragColor=vec4((c*s+vec3(1.)*s*s*.12)*f*uPower,1.);
  }`;
const BACKDROP = /* glsl */`
  uniform float uPower,uRainbow,uTime,uAspect; uniform vec3 uColor; varying vec2 vUv;
  vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
  void main(){
    vec2 p=(vUv-vec2(.5,.54))*vec2(uAspect,1.); float d=length(p);
    vec3 c=mix(vec3(.045,.105,.115),vec3(.006,.014,.02),smoothstep(0.,.95,d));
    vec3 g=mix(uColor,hue(atan(p.y,p.x)/6.283+uTime*.06),uRainbow);
    c+=g*uPower*(exp(-d*d*5.)*.42+exp(-d*2.2)*.12);
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
    gl_FragColor=vec4(c,1.);
  }`;

export default function AlbumPackScene(props: Props) {
  const host = useRef<HTMLDivElement>(null), latest = useRef(props); latest.current = props;
  const advance = useRef(() => {});
  const [stage, setStage] = useState<Stage>('pack');
  const [wraps] = useState(() => props.packs.map(() => nextWrap()));
  const [allTorn, setAllTorn] = useState(false);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(-1); // lá đang ngửa trên chồng

  useEffect(() => {
    const el = host.current!, { packs } = latest.current, cards = packs[0], best = bestOf(cards), many = packs.length > 1, stars = starsOf(packs), dealt = many ? stars : cards.slice(0, 10);
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { latest.current.onFail(); return; }
    const phone = isTouchPhone(), ratio = Math.min(devicePixelRatio * fitScale(), phone ? 1.5 : 2);
    renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.NeutralToneMapping; renderer.autoClear = false;
    el.prepend(renderer.domElement);

    let alive = true, frame = 0, now: Stage = 'pack', stageAt = 0, time = 0;
    const trash: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(x: T) => { trash.push(x); return x; };
    const go = (s: Stage) => { now = s; stageAt = time; setStage(s); };

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 60);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    scene.environment = keep(pmrem.fromScene(room, .03)).texture; scene.environmentIntensity = .55; room.dispose(); pmrem.dispose();
    const key = new THREE.DirectionalLight('#fff4de', 1.25); key.position.set(-3, 4, 6); scene.add(key);
    const rim = new THREE.DirectionalLight('#9fd8ff', 1.1); rim.position.set(4, 1, -4); scene.add(rim);

    const color = new THREE.Color(RARITY_LIGHT[best - 1]), rainbow = best >= 6 ? 1 : 0;
    // Nền tối, ửng màu khi pack toả sáng.
    const backScene = new THREE.Scene(), backCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const backUni = { uPower: { value: 0 }, uRainbow: { value: rainbow }, uTime: { value: 0 }, uAspect: { value: 1 }, uColor: { value: color.clone() } };
    backScene.add(new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({ uniforms: backUni, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BACKDROP }))));

    // Ảnh qua canvas để thu nhỏ trên điện thoại (đỡ bộ nhớ đồ hoạ).
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const texture = (url: string, max: number, srgb = true) => new Promise<THREE.Texture>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / img.naturalWidth), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        const t = keep(new THREE.CanvasTexture(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
        if (!alive) t.dispose();
        resolve(t);
      };
      img.onerror = () => reject(new Error(url)); const src = asset(url); if (/^https?:/.test(src)) img.crossOrigin = 'anonymous'; img.src = src; // ảnh từ Supabase phải có CORS mới vẽ được lên WebGL
    });
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, '#fff'); r.addColorStop(.18, '#ffffff9c'); r.addColorStop(.5, '#ffffff22'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      return keep(new THREE.CanvasTexture(c));
    })();

    // ===== Vỏ pack =====
    const pack = new THREE.Group(); scene.add(pack); pack.visible = false;
    const pose: PackPose = { tear: 0, dir: 1, open: 0, peel: 0 };
    const BODY = phone ? 40 : 56, STRIP = 10, stripGroup = new THREE.Group(); pack.add(stripGroup);
    const foil = { metalness: .62, roughness: .3, normalScale: new THREE.Vector2(.75, .75) };
    const front = keep(new THREE.MeshPhysicalMaterial({ ...foil, clearcoat: .5, clearcoatRoughness: .22 })), rear = keep(front.clone());
    const inside = keep(new THREE.MeshStandardMaterial({ color: '#59656b', metalness: .75, roughness: .5, envMapIntensity: .7, side: THREE.BackSide }));
    const shell = (parent: THREE.Group, strip: THREE.Group, faces: THREE.Material[], cols: number, body: number, edge: number, p: PackPose) => {
      const sheets = ([1, -1] as const).flatMap(side => [false, true].map(isStrip => {
        const rows = isStrip ? edge : body, { uv, index } = gridUv(rows, isStrip, side, cols), geo = keep(new THREE.BufferGeometry()), pos = new Float32Array((cols + 1) * (rows + 1) * 3);
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(index);
        for (const m of [side > 0 ? faces[0] : faces[1], inside]) { const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; (isStrip ? strip : parent).add(mesh); }
        return { geo, pos, rows, side, isStrip };
      }));
      return (which?: boolean) => { for (const s of sheets) {
        if (which !== undefined && s.isStrip !== which) continue;
        (s.isStrip ? stripPositions : bodyPositions)(s.pos, s.rows, s.side, p, cols); s.geo.attributes.position.needsUpdate = true; s.geo.computeVertexNormals();
      } };
    };
    const shape = shell(pack, stripGroup, [front, rear], COLS, BODY, STRIP, pose);
    shape();

    // Vạch chấm gợi ý chỗ xé, ở cả hai mặt.
    const dashTex = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 16; const g = c.getContext('2d')!; g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([12, 17]); g.beginPath(); g.moveTo(8, 8); g.lineTo(504, 8); g.stroke();
      return keep(new THREE.CanvasTexture(c));
    })();
    const dashMat = keep(new THREE.MeshBasicMaterial({ map: dashTex, transparent: true, depthWrite: false, toneMapped: false }));
    const dashGeo = keep(new THREE.PlaneGeometry(PACK_W * .97, .055)), dashes = [1, -1].map(s => { const m = new THREE.Mesh(dashGeo, dashMat); m.position.set(0, TEAR_Y, s * .115); m.rotation.y = s > 0 ? 0 : Math.PI; pack.add(m); return m; });

    // Ánh sáng thoát ra từ khe rách.
    const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false } as const;
    const rayGeo = keep(new THREE.PlaneGeometry(9, 3.6)); rayGeo.translate(0, 1.75, 0);
    const makeRays = (parent: THREE.Group, rarity: number) => {
      const uni = { uTime: backUni.uTime, uPower: { value: 0 }, uTip: { value: 0 }, uDir: { value: 1 }, uRainbow: { value: rarity >= 6 ? 1 : 0 }, uW: { value: PACK_W }, uColor: { value: new THREE.Color(RARITY_LIGHT[rarity - 1]) } };
      const mesh = new THREE.Mesh(rayGeo, keep(new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: uni, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: RAYS })));
      mesh.position.y = TEAR_Y - .05; mesh.renderOrder = 3; parent.add(mesh); return uni;
    };
    const rayUni = makeRays(pack, best);
    const mouthLight = new THREE.PointLight(color, 0, 7, 1.4); mouthLight.position.set(0, TEAR_Y + .3, .75); pack.add(mouthLight);
    const sprite = (parent: THREE.Object3D, order: number) => { const m = keep(new THREE.SpriteMaterial({ ...add, map: glowTex, color, opacity: 0 })), s = new THREE.Sprite(m); s.renderOrder = order; parent.add(s); return s; };
    const halo = sprite(scene, -1); halo.position.z = -1.4; const tipGlow = sprite(pack, 4); tipGlow.position.set(0, TEAR_Y, .2);

    // Hạt sáng: bay lên từ khe rách, bung ra khi lật lá hiếm.
    const DOTS = phone ? 110 : 220, dots = Array.from({ length: DOTS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, c: new THREE.Color() }));
    const dotPos = new Float32Array(DOTS * 3), dotCol = new Float32Array(DOTS * 3), dotGeo = keep(new THREE.BufferGeometry());
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3)); dotGeo.setAttribute('color', new THREE.BufferAttribute(dotCol, 3));
    const points = new THREE.Points(dotGeo, keep(new THREE.PointsMaterial({ ...add, map: glowTex, size: .13, vertexColors: true, sizeAttenuation: true }))); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
    let nextDot = 0;
    const emit = (at: THREE.Vector3, v: THREE.Vector3, life: number, r: number) => {
      const d = dots[nextDot++ % DOTS]; d.p.copy(at); d.v.copy(v); d.life = d.max = life;
      if (r >= 6) d.c.setHSL(Math.random(), 1, .62); else d.c.set(RARITY_LIGHT[r - 1]).lerp(new THREE.Color('#fff'), Math.random() * .45);
    };

    // ===== Chồng lá bài =====
    const deck = new THREE.Group(); scene.add(deck); deck.visible = false;
    const outline = new THREE.Shape(), hw = CARD_W / 2, hh = CARD_H / 2, rr = .045;
    outline.moveTo(-hw + rr, -hh); outline.lineTo(hw - rr, -hh); outline.quadraticCurveTo(hw, -hh, hw, -hh + rr); outline.lineTo(hw, hh - rr); outline.quadraticCurveTo(hw, hh, hw - rr, hh); outline.lineTo(-hw + rr, hh); outline.quadraticCurveTo(-hw, hh, -hw, hh - rr); outline.lineTo(-hw, -hh + rr); outline.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const faceGeo = keep(new THREE.ShapeGeometry(outline, 6)), uvs = faceGeo.attributes.uv as THREE.BufferAttribute, pts = faceGeo.attributes.position;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, pts.getX(i) / CARD_W + .5, pts.getY(i) / CARD_H + .5);
    const edgeGeo = keep(new THREE.ExtrudeGeometry(outline, { depth: CARD_T * .8, bevelEnabled: false, curveSegments: 6 })); edgeGeo.translate(0, 0, -CARD_T * .4);
    const edgeMat = keep(new THREE.MeshStandardMaterial({ color: '#d8d2c2', roughness: .6 }));
    const faceMat = (r: number) => keep(new THREE.MeshPhysicalMaterial({ roughness: .6, metalness: r >= 4 ? .2 : .05, clearcoat: .12, clearcoatRoughness: .3, specularIntensity: .35, envMapIntensity: .45, iridescence: r >= 6 ? 1 : r >= 4 ? .55 : r === 3 ? .3 : 0, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 520], emissive: '#fff', emissiveIntensity: .42 }));
    const wear = (m: THREE.MeshPhysicalMaterial, t: THREE.Texture) => { m.map = m.emissiveMap = t; m.needsUpdate = true; };
    const list = dealt.map(({ card }, i) => {
      const g = new THREE.Group(), face = faceMat(card.rarity), back = faceMat(1);
      const f = new THREE.Mesh(faceGeo, face), b = new THREE.Mesh(faceGeo, back); f.position.z = CARD_T * .45; b.position.z = -CARD_T * .45; b.rotation.y = Math.PI;
      g.add(new THREE.Mesh(edgeGeo, edgeMat), f, b); deck.add(g);
      const rest = new THREE.Vector3(Math.sin(i * 12.9) * .022, Math.cos(i * 7.3) * .02, -i * CARD_T * 1.15);
      g.position.copy(rest); g.rotation.set(0, Math.PI, Math.sin(i * 5.1) * .012);
      return { g, face, back, rest, tilt: g.rotation.z, rarity: card.rarity as number, from: new THREE.Vector3(), flipAt: -1, trayAt: -1, burst: false, film: false };
    });
    const cardsOf = dealt;
    const cardGlow = sprite(deck, -1); cardGlow.position.z = -.6;
    const cardLight = new THREE.PointLight('#fff', 0, 9, 1.3); cardLight.position.set(0, .4, 2.6); deck.add(cardLight);

    // Đồ diễn của lá Legendary / Secret: vầng tia, hai vòng kim loại, vòng sóng và mưa giấy vàng.
    const sunUni = { uTime: backUni.uTime, uPower: { value: 0 }, uRainbow: { value: 0 }, uColor: { value: new THREE.Color(RARITY_LIGHT[4]) } };
    const sun = new THREE.Mesh(keep(new THREE.PlaneGeometry(12, 12)), keep(new THREE.ShaderMaterial({ ...add, uniforms: sunUni, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SUNBURST }))); sun.position.z = -.9; sun.renderOrder = -1; deck.add(sun);
    const metal = keep(new THREE.MeshStandardMaterial({ color: '#ffc24a', metalness: 1, roughness: .2, emissive: '#c87a10', emissiveIntensity: .5 }));
    const ringGeo = keep(new THREE.TorusGeometry(1.95, .024, 10, 120)), rings = [0, 1].map(() => { const m = new THREE.Mesh(ringGeo, metal); m.visible = false; deck.add(m); return m; });
    const waveMat = keep(new THREE.MeshBasicMaterial({ ...add, color: '#ffe2a0', opacity: 0, side: THREE.DoubleSide })), wave = new THREE.Mesh(keep(new THREE.RingGeometry(.93, 1, 96)), waveMat); wave.position.z = .2; wave.renderOrder = 4; deck.add(wave);
    const CONFETTI = phone ? 90 : 170, foilBits = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(.085, .16)), keep(new THREE.MeshStandardMaterial({ metalness: .75, roughness: .28, side: THREE.DoubleSide, emissive: '#7a4a08', emissiveIntensity: .6 })), CONFETTI);
    foilBits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); foilBits.frustumCulled = false; foilBits.visible = false; scene.add(foilBits); keep(foilBits);
    const bits = Array.from({ length: CONFETTI }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3() })), dummy = new THREE.Object3D(), tint = new THREE.Color();
    let bitsUntil = 0;
    const popBits = (secret: boolean) => {
      bits.forEach((q, i) => { const g = Math.random() * 6.283, v = 2.4 + Math.random() * 4.6; q.p.set(Math.cos(g) * .7, Math.sin(g) * .9, .4); q.v.set(Math.cos(g) * v, Math.sin(g) * v * .8 + 2.4, (Math.random() - .3) * 3); q.r.set(Math.random() * 6, Math.random() * 6, 0); q.w.set((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 5); foilBits.setColorAt(i, secret ? tint.setHSL(Math.random(), .9, .65) : tint.set(['#ffcf5c', '#ffe9ad', '#e79a1f'][i % 3])); });
      foilBits.instanceColor!.needsUpdate = true; foilBits.visible = true; bitsUntil = time + 6;
    };
    // Mở nhiều pack: chồng bài nằm trong pack đầu (chồng thật "deck" chỉ dành cho các lá Legendary / Secret).
    const firstStack = new THREE.Group(), firstFace = faceMat(1);
    if (many) { const e = new THREE.Mesh(edgeGeo, edgeMat), f = new THREE.Mesh(faceGeo, firstFace); e.scale.z = 9; f.position.z = CARD_T * 4; firstStack.add(e, f); firstStack.scale.set(.93, .93, .5); firstStack.position.y = -.075; firstStack.visible = false; scene.add(firstStack); }

    // ===== Các pack xếp hàng phía sau (mở nhiều pack): lưới thưa hơn, không có đèn riêng để nhẹ máy =====
    const queue = packs.slice(1).map((own, n) => {
      const i = n + 1, rarity = bestOf(own), group = new THREE.Group(), body = new THREE.Group(), strip = new THREE.Group(), p: PackPose = { tear: 0, dir: i % 2 ? -1 : 1, open: 0, peel: 0 };
      const skin = keep(front.clone()), draw = shell(body, strip, [skin, skin], 48, 20, 5, p); draw(); body.add(strip);
      const uni = makeRays(body, rarity); uni.uDir.value = p.dir;
      const halo = sprite(group, -1); halo.position.z = -.5; halo.scale.setScalar(5.4); (halo.material as THREE.SpriteMaterial).color.set(RARITY_LIGHT[rarity - 1]);
      const stack = new THREE.Group(), edge = new THREE.Mesh(edgeGeo, edgeMat), back = faceMat(1), face = new THREE.Mesh(faceGeo, back); edge.scale.z = 9; face.position.z = CARD_T * 4; stack.add(edge, face); stack.scale.set(.93, .93, .5); stack.position.y = -.075; stack.visible = false;
      group.add(body, stack); group.visible = false; scene.add(group);
      return { i, rarity, low: own[0].card.rarity as number, group, body, strip, p, draw, uni, halo, skin, back, stack, at: new THREE.Vector3(), start: Infinity, done: false, drawn: 0, flash: 0, power: 0 };
    });

    // ===== Nạp ảnh =====
    const url = (n: string) => `/collection-3d/assets/${n}`;
    const rarities = [...new Set([...list.map(c => c.rarity), ...queue.map(q => q.low), cards[0].card.rarity as number])];
    const skins = [...new Set(queue.map(q => wraps[q.i]))];
    void Promise.all([texture(url(`tfc-pack-front-${wraps[0]}.webp`), phone ? 768 : 1024), texture(url(`tfc-pack-back-${wraps[0]}.webp`), phone ? 768 : 1024), texture(url('tfc-pack-normal.webp'), 512, false),
      ...rarities.map(r => texture(url(`tfc-${rarityName(r as AlbumCard['rarity']).toLowerCase()}-back.webp`), 512))]).then(async ([f, b, n, ...backs]) => {
      const maps = await Promise.all(skins.map(w => texture(url(`tfc-pack-front-${w}.webp`), 512)));
      if (!alive) return;
      queue.forEach(q => { q.skin.map = maps[skins.indexOf(wraps[q.i])]; q.skin.normalMap = n; q.skin.needsUpdate = true; wear(q.back, backs[rarities.indexOf(q.low)]); });
      front.map = f; rear.map = b; front.normalMap = rear.normalMap = inside.normalMap = n; [front, rear, inside].forEach(m => { m.needsUpdate = true; });
      list.forEach(c => wear(c.back, backs[rarities.indexOf(c.rarity)]));
      if (many) wear(firstFace, backs[rarities.indexOf(cards[0].card.rarity)]);
      pack.visible = true; enteredAt = time; setReady(true);
    }).catch(() => { if (alive) latest.current.onFail(); });
    dealt.forEach(({ card }, i) => { if (card.image) texture(card.image, phone ? 548 : 1024).then(t => { if (alive) wear(list[i].face, t); }).catch(() => {}); });

    // ===== Kích thước =====
    let aspect = 1, portrait = false, deckScale = 1;
    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false); aspect = camera.aspect = w / h; portrait = aspect < 1.15; backUni.uAspect.value = aspect;
      // Pack cao ~66% màn; màn hẹp thì lùi máy cho vừa bề ngang.
      const tan = Math.tan(camera.fov * Math.PI / 360); camera.position.set(0, 0, Math.max(PACK_H / .66 / 2 / tan, PACK_W / .72 / 2 / tan / aspect)); camera.updateProjectionMatrix();
      const viewH = 2 * tan * camera.position.z; deckScale = Math.min(viewH * (portrait ? .5 : .66) / CARD_H, viewH * aspect * (portrait ? .7 : .34) / CARD_W);
      queue.forEach(q => { const o = queueSlot(q.i, z => (camera.position.z - z) * tan * aspect); q.at.set(o.x, o.y, o.z); });
    };
    const watch = new ResizeObserver(resize); watch.observe(el); resize();
    // Chỗ xếp các lá đã lật: hai bên chồng bài, màn dọc thì một hàng dưới.
    const tray = (i: number, out: THREE.Vector3) => {
      const viewW = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.z * aspect / deckScale;
      if (portrait) return { p: out.set((i % 5 - 2) * viewW * .19, -CARD_H * (.72 + .38 * Math.floor(i / 5)), .1), s: viewW * .17 / CARD_W };
      const left = i < 5, k = i % 5, col = k < 3 ? 0 : 1, row = k < 3 ? k - 1 : k - 3.5, s = .335, inner = CARD_W * .5 + (viewW / 2 - CARD_W * .5) * (col ? .72 : .33);
      return { p: out.set((left ? -1 : 1) * inner, -row * CARD_H * (s + .035), .1), s };
    };

    // ===== Tương tác =====
    let enteredAt = Infinity, yaw = -1.1, pitch = .1, vYaw = 0, vPitch = 0, touched = false, target = 0, current = -1, finished = false, autoTear = false;
    let drag: { id: number; mode: 'spin' | 'tear'; x: number; y: number; px: number; py: number; from: number | null; before: number; moved: boolean } | null = null;
    const faceYaw = () => Math.round(yaw / Math.PI) * Math.PI;
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), hover = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
    const point = (e: PointerEvent, out: THREE.Vector2) => { const r = renderer.domElement.getBoundingClientRect(); return out.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
    // Toạ độ con trỏ theo mặt pack khi nó quay chính diện (đang xé thì pack luôn tự quay về chính diện), x lật dấu khi xem mặt sau.
    const onPack = (e: PointerEvent) => { ray.setFromCamera(point(e, mouse), camera); const p = ray.ray.intersectPlane(plane, hit); if (p) { p.y -= pack.position.y; p.x *= Math.sign(Math.cos(faceYaw())); } return p; };
    const canTear = (e: PointerEvent) => { if (now !== 'pack' || Math.abs(Math.cos(yaw)) < .3) return null; const p = onPack(e); return p && Math.abs(p.x) < PACK_W / 2 + .7 && p.y > TEAR_Y - .3 && p.y < PACK_H / 2 + .45 ? p.x : null; };
    const settled = () => time - enteredAt > .45;

    const flipNext = () => {
      if (current >= 0) { const c = list[current]; if (time - c.flipAt < (c.rarity >= 5 ? HOLD : .32)) return; c.trayAt = time; c.from.copy(c.g.position); }
      if (current + 1 >= list.length) { finish(.5); return; }
      current++; const c = list[current]; c.flipAt = time; setShown(current);
    };
    let finishAt = Infinity, paused = false, away = 0, shake = 0, dealAt = Infinity;
    const filmed = new Set<number>();
    const finish = (after: number) => { if (finishAt === Infinity) finishAt = time + after; };
    const tap = () => {
      if (now === 'pack') { if (settled() && !touched) { vYaw += 5; touched = true; } }
      else if (now === 'torn') {
        // Còn pack đang chờ tự xé: chạm là xé hết luôn.
        if (queue.some(q => !q.done)) queue.forEach(q => { q.start = Math.min(q.start, time + .04 * q.i); });
        else if (time - stageAt > .35) go('unwrap');
      }
      else if (now === 'cards' && time - Math.max(stageAt, many ? dealAt : 0) > (many ? .7 : .25)) flipNext();
    };
    advance.current = () => { if (now === 'pack') { if (settled()) { autoTear = true; touched = true; } } else tap(); };

    const down = (e: PointerEvent) => {
      if (e.button > 0 || !e.isPrimary || drag || !settled()) return;
      const x = canTear(e); canvas.setPointerCapture(e.pointerId); vYaw = vPitch = 0;
      drag = { id: e.pointerId, mode: x === null ? 'spin' : 'tear', x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, from: x, before: target, moved: false };
    };
    const move = (e: PointerEvent) => {
      point(e, hover);
      // Đã đặt tay vuốt từ lúc pack còn đang bay vào: pack vào chỗ là nhận tiếp, không bỏ mất cú vuốt.
      if (!drag && e.buttons & 1 && now === 'pack') down(e);
      if (!drag) { canvas.style.cursor = now === 'cards' || now === 'torn' ? 'pointer' : canTear(e) !== null ? 'ew-resize' : 'grab'; return; }
      if (drag.id !== e.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      touched = true;
      if (drag.mode === 'tear' && now === 'pack') {
        const p = onPack(e); if (!p) return;
        if (target < .02 && Math.abs(p.x - drag.from!) > .05) { pose.dir = p.x > drag.from! ? 1 : -1; rayUni.uDir.value = pose.dir; }
        target = Math.max(target, tearProgress(drag.from!, p.x, pose.dir, drag.before));
      } else if (now === 'pack' || now === 'torn') {
        canvas.style.cursor = 'grabbing';
        const k = 6.5 / Math.max(320, canvas.clientHeight * fitScale()); vYaw = (e.clientX - drag.px) * k * 60 * .5; vPitch = 0;
        yaw += (e.clientX - drag.px) * k; pitch = clamp(pitch + (e.clientY - drag.py) * k, -.9, .9);
      }
      drag.px = e.clientX; drag.py = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag; drag = null;
      if (e.type === 'pointerup' && !d.moved) tap();
    };
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    const lost = (e: Event) => { e.preventDefault(); if (alive) latest.current.onFail(); }; canvas.addEventListener('webglcontextlost', lost);

    // ===== Vòng vẽ =====
    const a = new THREE.Vector3(), b = new THREE.Vector3(), b2 = new THREE.Color();
    let last = performance.now(), power = 0, drawn = -1, spill = 0, stripAt = Infinity, flash = 0;
    const tick = (t: number) => {
      if (!alive) return;
      frame = requestAnimationFrame(tick);
      if (paused) { last = t; return; } // đang chiếu phim lá Secret
      const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; time += dt; backUni.uTime.value = time;
      const age = time - stageAt, k = (rate: number) => 1 - Math.exp(-rate * dt);

      if (now === 'pack' || now === 'torn') {
        const enter = ease(clamp((time - enteredAt) / .9, 0, 1));
        if (autoTear) target = Math.min(1, target + dt * 1.3);
        const tearing = drag?.mode === 'tear' || autoTear || now === 'torn' && !drag;
        if (tearing) { yaw += (faceYaw() - yaw) * k(9); pitch += (0 - pitch) * k(9); vYaw = 0; }
        else if (!drag) { yaw += vYaw * dt; vYaw *= Math.exp(-2.6 * dt); if (Math.abs(vYaw) < .7) { yaw += (faceYaw() + Math.sin(time * .8) * .22 - yaw) * k(4); pitch += (Math.sin(time * .6) * .05 - pitch) * k(2.2); } }
        pack.rotation.set(pitch, yaw - (1 - enter) * 4.2, 0); pack.position.set(0, (1 - enter) * -4.5 + Math.sin(time * 1.3) * .035, 0); pack.scale.setScalar(.6 + .4 * enter);
        pose.tear += (target - pose.tear) * k(18); pose.open = smooth(0, .3, pose.tear);
        if (now === 'pack' && target > .93) target = 1;
        if (now === 'pack' && pose.tear > .985) { pose.tear = 1; stripAt = time; flash = 1; go('torn'); queue.forEach(q => { q.start = time + .2 + (q.i - 1) * .3; }); for (let i = 0; i < DOTS * .5; i++) { a.set((Math.random() - .5) * PACK_W, TEAR_Y, 0); pack.localToWorld(a); emit(a, b.set((Math.random() - .5) * 2.6, 1.2 + Math.random() * 3, (Math.random() - .3) * 2), 1 + Math.random() * 1.4, best); } }
        // Rung nhẹ khi đang xé.
        if (now === 'pack' && target - pose.tear > .01) pack.rotation.z = Math.sin(time * 70) * .006;
        if (Math.abs(pose.tear - drawn) > .0004) { shape(); drawn = pose.tear; }
        spill += dt * pose.tear * (now === 'torn' ? 26 : 46);
        while (spill > 1) { spill--; const u = Math.random() * pose.tear; a.set(pose.dir * (u - .5) * PACK_W, TEAR_Y, 0); pack.localToWorld(a); emit(a, b.set((Math.random() - .5) * .7, .6 + Math.random() * 1.3, (Math.random() - .5) * .7), .8 + Math.random(), best); }
        const on = now === 'torn' ? 1.15 + Math.sin(time * 3.2) * .12 : smooth(0, .5, pose.tear) * .9;
        power += (on - power) * k(8);
      } else if (now === 'unwrap') {
        const s = clamp(age / 1.25, 0, 1); pose.peel = smooth(0, .8, s); pose.open = 1; shape(false);
        yaw += (faceYaw() - yaw) * k(14); pitch += -pitch * k(14); const fall = smooth(.5, 1, s) ** 2;
        pack.rotation.set(pitch, yaw, 0); pack.position.set(0, -fall * 7.5, fall * .4); power += (.55 - power) * k(3);
        if (s >= 1) { pack.visible = false; go('cards'); if (many) { if (stars.length) dealAt = time + .3 + queue.length * .07; else finish(.3 + queue.length * .07); } }
      } else power += ((finished ? .3 : .16) - power) * k(3);

      // Hàng pack phía sau: bay vào so le → lần lượt tự xé → bóc vỏ cùng pack đầu.
      let lit = 0, hue = pose.tear > .02 ? best : 0;
      for (const q of queue) {
        const inn = ease(clamp((time - enteredAt - .12 - q.i * .06) / .8, 0, 1)), s = clamp((time - q.start) / .5, 0, 1), was = q.p.tear;
        q.group.visible = inn > 0; q.p.tear = s * s * (3 - 2 * s); q.p.open = smooth(0, .3, q.p.tear);
        q.group.position.set(q.at.x, q.at.y - (1 - inn) * 5 + Math.sin(time * 1.2 + q.i * .9) * .03, q.at.z); q.group.rotation.set(0, -Math.sign(q.at.x) * .16 + (1 - inn) * 2 + Math.sin(time * .7 + q.i) * .03, 0);
        if (q.p.tear > was && s < 1) q.group.rotation.z = Math.sin(time * 70) * .008;
        if (s >= 1 && !q.done) { q.done = true; q.flash = 1; q.stack.visible = true; for (let n = 0; n < DOTS / 14; n++) { q.group.localToWorld(a.set((Math.random() - .5) * PACK_W, TEAR_Y, 0)); emit(a, b.set((Math.random() - .5) * 2, 1 + Math.random() * 2.4, Math.random()), .8 + Math.random(), q.rarity); } if (queue.every(x => x.done)) setAllTorn(true); }
        q.flash *= Math.exp(-2.6 * dt);
        const u = now === 'unwrap' || now === 'cards' ? clamp((now === 'cards' ? 1.25 + age : age) - q.i * .07, 0, 1.25) / 1.25 : 0, fall = smooth(.5, 1, u) ** 2;
        q.p.peel = smooth(0, .8, u); q.body.visible = u < 1; q.body.position.set(0, -fall * 7.5, fall * .4);
        const key = q.p.tear + q.p.peel; if (Math.abs(key - q.drawn) > .0004) { q.draw(q.p.peel > 0 ? false : undefined); q.drawn = key; }
        q.power += ((s >= 1 ? 1.05 + Math.sin(time * 3 + q.i) * .12 : smooth(0, .5, q.p.tear) * .9) - q.power) * k(9);
        const mouth = 1 - smooth(0, .25, u); q.uni.uPower.value = (q.power + q.flash) * mouth; q.uni.uTip.value = q.p.tear * 1.03;
        const hm = q.halo.material as THREE.SpriteMaterial; hm.opacity = Math.min(.75, q.power * .24 + q.flash * .4) * (1 - u * .6); if (q.rarity >= 6) hm.color.setHSL(time * .13 % 1, 1, .62);
        if (q.done) { const f = time - q.start - .5; q.strip.visible = f < 1.6; q.strip.position.set(q.p.dir * f * 2.4, f * 1.8 - f * f * 3.4, f * 1.1); q.strip.rotation.set(f * 1.6, 0, -q.p.dir * f * 2.2); }
        if (q.p.tear > .3 && q.rarity > hue) hue = q.rarity;
        lit = Math.max(lit, q.flash);
      }
      // Nền ửng theo pack hiếm nhất đã xé tới lúc này.
      if (many && hue) { backUni.uColor.value.lerp(b2.set(RARITY_LIGHT[hue - 1]), k(5)); backUni.uRainbow.value += ((hue >= 6 ? 1 : 0) - backUni.uRainbow.value) * k(5); }

      // Dải xé rời ra rồi rơi.
      if (stripAt < Infinity) { const s = time - stripAt; stripGroup.position.set(pose.dir * s * 2.6, s * 1.9 - s * s * 3.4, s * 1.2); stripGroup.rotation.set(s * 1.6, 0, -pose.dir * s * 2.2); stripGroup.visible = s < 1.6; }
      dashMat.opacity = Math.max(0, .55 + Math.sin(time * 3.5) * .35) * (1 - smooth(0, .1, pose.tear)) * smooth(.7, 1.1, time - enteredAt); dashes.forEach(m => { m.visible = dashMat.opacity > .01 && now === 'pack'; });
      flash *= Math.exp(-2.6 * dt);
      const mouth = now === 'unwrap' ? 1 - smooth(0, .3, age) : now === 'cards' ? 0 : 1;
      rayUni.uPower.value = (power + flash * 1.1) * mouth; rayUni.uTip.value = pose.tear * 1.03; mouthLight.intensity = (power * 9 + flash * 16) * mouth; mouthLight.position.x = pose.dir * (pose.tear - 1) * PACK_W * .5;
      const tipOn = now === 'pack' && pose.tear > .01 ? 1 : 0; tipGlow.position.x = pose.dir * (pose.tear - .5) * PACK_W; (tipGlow.material as THREE.SpriteMaterial).opacity = tipOn * (.7 + Math.random() * .2); tipGlow.scale.setScalar(.75);
      if (rainbow) { color.setHSL(time * .13 % 1, 1, .62); mouthLight.color.copy(color); (halo.material as THREE.SpriteMaterial).color.copy(color); (tipGlow.material as THREE.SpriteMaterial).color.copy(color); }
      (halo.material as THREE.SpriteMaterial).opacity = Math.min(.9, power * .32 + flash * .5) * (many ? .55 : 1); halo.scale.setScalar(6.4 + flash * 3);

      // Chồng bài: nằm trong vỏ lúc xé, rồi phóng lên giữa màn.
      deck.visible = many ? time >= dealAt : now !== 'pack';
      if (many) {
        const gone = clamp((time - dealAt) / .5, 0, 1); firstStack.visible = (now === 'torn' || now === 'unwrap' || now === 'cards') && gone < 1; firstStack.position.set(0, -.075 - gone * gone * 6, 0);
        if (now === 'torn') { firstStack.position.add(pack.position); firstStack.quaternion.copy(pack.quaternion); } else firstStack.quaternion.identity();
        queue.forEach(q => { q.stack.position.y = -.075 - gone * gone * 6; if (gone >= 1) q.stack.visible = false; }); if (time > dealAt) queue.forEach(q => { (q.halo.material as THREE.SpriteMaterial).opacity *= 1 - gone; });
      }
      if (now === 'cards' || now === 'unwrap') {
        const s = now === 'cards' ? 1 : smooth(.45, 1.2, age), n = 1 + (deckScale - 1) * s, rise = many ? 1 - ease(clamp((time - dealAt) / .7, 0, 1)) : 0; deck.scale.setScalar(.93 * (1 - s) + n * s);
        deck.scale.z = .45 * (1 - s) + n * s; deck.position.set(0, -.075 * (1 - s) + (portrait ? .75 * s : .12 * s) - rise * 5.5, .03 * (1 - s)); deck.rotation.set(-hover.y * .16 * s, hover.x * .22 * s, 0);
      } else { deck.position.copy(pack.position).add(a.set(0, -.075, .03).applyQuaternion(pack.quaternion).multiplyScalar(pack.scale.x)); deck.quaternion.copy(pack.quaternion); deck.scale.setScalar(.93 * pack.scale.x); deck.scale.z *= .48; }
      let shine = 0, big = 0, bigAge = 0, secret = false;
      const star = current >= 0 && list[current].rarity >= 5 && list[current].trayAt < 0 ? list[current] : null;
      away += ((star ? 1 : 0) - away) * k(star ? 6 : 8);
      list.forEach((c, i) => {
        if (c.flipAt < 0) { const lift = Math.max(0, current) * CARD_T * 1.15; c.g.position.set(c.rest.x, c.rest.y - away * 5.5, c.rest.z + lift - away); return; }
        const slow = c.rarity >= 5 ? 1.15 : c.rarity === 4 ? .85 : .55, s = clamp((time - c.flipAt) / slow, 0, 1), q = smooth(0, 1, s);
        if (c.trayAt < 0 && c.rarity >= 5) {
          // Legendary / Secret: lá rung và hút sáng → xoay tít lại gần → bung vầng tia, vòng sóng, mưa giấy.
          const e = time - c.flipAt, q = clamp((e - CHARGE) / (REVEAL - CHARGE), 0, 1), turn = q * q * (3 - 2 * q), power = smooth(0, CHARGE, e), jolt = (1 - turn) * power * .022;
          c.g.position.set((Math.random() - .5) * jolt, (Math.random() - .5) * jolt, .3 + power * .25 + Math.sin(Math.PI * turn) * .9); c.g.rotation.set(0, Math.PI + turn * Math.PI * 5, 0); c.g.scale.setScalar(1 + Math.sin(Math.PI * clamp((e - REVEAL) / .45, 0, 1)) * .07);
          secret = c.rarity >= 6; bigAge = e; big = power; shine = power * (e > REVEAL ? 1 : .75); shake = Math.max(shake, (1 - turn) * power * .012);
          if (e < CHARGE + .3) for (let n = 0; n < 2; n++) { const g = Math.random() * 6.283, d = 2.3 + Math.random() * 1.3; deck.localToWorld(a.set(Math.cos(g) * d, Math.sin(g) * d, .3)); emit(a, b.set(-Math.cos(g) * d * 2.3, -Math.sin(g) * d * 2.3, 0), .62, c.rarity); }
          if (e > REVEAL && secret && !c.film) {
            c.film = true;
            if (!filmed.has(cardsOf[i].card.id)) { filmed.add(cardsOf[i].card.id); paused = true; latest.current.onSecret(cardsOf[i].card, () => { paused = false; }); }
          }
          if (e > REVEAL && !c.burst && !paused) { c.burst = true; flash = 1; shake = .09; popBits(secret); for (let n = 0; n < DOTS * .6; n++) { const g = Math.random() * 6.283, v = 1.6 + Math.random() * 4; deck.localToWorld(a.set(Math.cos(g) * .8, Math.sin(g) * 1.1, .1)); emit(a, b.set(Math.cos(g) * v, Math.sin(g) * v, Math.random()), .8 + Math.random() * 1.2, c.rarity); } }
          const m = cardGlow.material as THREE.SpriteMaterial; if (secret) m.color.setHSL(time * .15 % 1, 1, .62); else m.color.set(RARITY_LIGHT[4]); cardLight.color.copy(m.color);
        } else if (c.trayAt < 0) {
          const hop = Math.sin(Math.PI * s);
          c.g.position.set(c.rest.x * (1 - q), c.rest.y * (1 - q) + hop * .1, hop * .55 + q * .3); c.g.rotation.set(0, Math.PI * (1 - q), c.tilt * (1 - q)); c.g.scale.setScalar(1);
          shine = c.rarity >= 3 ? smooth(.1, .75, s) * (c.rarity - 1) / 4 : 0;
          if (s > .55 && !c.burst) { c.burst = true; if (c.rarity >= 3) for (let n = 0; n < (c.rarity - 2) * DOTS * .24; n++) { const g = Math.random() * 6.28, v = 1.6 + Math.random() * 3; deck.localToWorld(a.set(Math.cos(g) * .8, Math.sin(g) * 1.1, .1)); emit(a, b.set(Math.cos(g) * v, Math.sin(g) * v, Math.random()), .7 + Math.random() * .9, c.rarity); } if (c.rarity >= 4) flash = .5; }
          const m = cardGlow.material as THREE.SpriteMaterial; if (c.rarity >= 6) m.color.setHSL(time * .15 % 1, 1, .62); else m.color.set(RARITY_LIGHT[c.rarity - 1]); cardLight.color.copy(m.color);
        } else { const s2 = ease(clamp((time - c.trayAt) / .42, 0, 1)), to = tray(i, a); c.g.position.lerpVectors(c.from, to.p, s2); c.g.position.z += Math.sin(Math.PI * s2) * .3; c.g.rotation.set(0, 0, 0); c.g.scale.setScalar(1 + (to.s - 1) * s2); }
      });
      // Đồ diễn quanh lá lớn.
      const shown = big && bigAge > REVEAL ? smooth(REVEAL, REVEAL + .3, bigAge) : 0; sunUni.uPower.value += ((shown ? .95 : big * .28) - sunUni.uPower.value) * k(shown ? 9 : 5); sunUni.uRainbow.value = secret ? 1 : big ? 0 : sunUni.uRainbow.value; sun.visible = sunUni.uPower.value > .01;
      if (rings[0].visible = rings[1].visible = big > .01 || rings[0].scale.x > .05 && rings[0].visible) rings.forEach((m, i) => { const w = big ? .55 + .55 * ease(big) + shown * .22 : 0; m.scale.setScalar(Math.max(.04, m.scale.x + (w - m.scale.x) * k(7))); const spin = (i ? -1 : 1) * (.45 + time * 1.7); m.position.z = -shown * .75; // bung sáng rồi thì vòng lùi ra sau, thành vành quanh lá, không cắt ngang mặt cầu thủ
        m.rotation.set((1.25 + Math.sin(time * .7 + i) * .22) * (1 - shown) + shown * Math.sin(time * .9 + i * 2) * .32, Math.sin(spin) * (1 - shown) * 1.3 + shown * Math.cos(time * .8 + i * 2.4) * .32, 0); });
      if (secret) metal.color.setHSL(time * .1 % 1, .55, .7); else if (big) metal.color.set('#ffc24a');
      const wv = c01((bigAge - REVEAL) / .7); waveMat.opacity = big && wv > 0 ? (1 - wv) * .9 : 0; wave.visible = waveMat.opacity > .01; wave.scale.setScalar(.9 + ease(wv) * 4.4);
      if (foilBits.visible) {
        bits.forEach((q, i) => { q.v.y -= 3.1 * dt; q.v.multiplyScalar(Math.exp(-1.25 * dt)); q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; dummy.position.copy(q.p); dummy.rotation.copy(q.r); dummy.updateMatrix(); foilBits.setMatrixAt(i, dummy.matrix); });
        foilBits.instanceMatrix.needsUpdate = true; if (time > bitsUntil) foilBits.visible = false;
      }
      shake *= Math.exp(-5 * dt); camera.position.x = (Math.random() - .5) * shake; camera.position.y = (Math.random() - .5) * shake;
      if (now === 'cards' && current >= 0) backUni.uRainbow.value += ((list[current].rarity >= 6 ? 1 : 0) - backUni.uRainbow.value) * k(5);

      const gm = cardGlow.material as THREE.SpriteMaterial; gm.opacity += (shine * .95 - gm.opacity) * k(9); cardGlow.scale.set(5.2, 6, 1); cardLight.intensity = gm.opacity * (big && bigAge > REVEAL ? .9 : 5);
      if (current >= 0) backUni.uColor.value.lerp(gm.color, k(5));
      backUni.uPower.value = power * .75 + flash * .8 + lit * .3 + gm.opacity * .55;

      for (let i = 0; i < DOTS; i++) { const d = dots[i]; if (d.life > 0) { d.life -= dt; d.v.y -= dt * .5; d.v.multiplyScalar(Math.exp(-1.1 * dt)); d.p.addScaledVector(d.v, dt); } const l = Math.max(0, d.life / d.max); d.p.toArray(dotPos, i * 3); dotCol[i * 3] = d.c.r * l; dotCol[i * 3 + 1] = d.c.g * l; dotCol[i * 3 + 2] = d.c.b * l; }
      dotGeo.attributes.position.needsUpdate = dotGeo.attributes.color.needsUpdate = true;

      renderer.clear(); renderer.render(backScene, backCam); renderer.render(scene, camera);
      if (time >= finishAt && !finished) { finished = true; latest.current.onDone(); }
    };
    frame = requestAnimationFrame(tick);

    return () => {
      alive = false; cancelAnimationFrame(frame); watch.disconnect(); advance.current = () => {};
      canvas.removeEventListener('webglcontextlost', lost); trash.forEach(x => x.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [wraps]);

  const flip = props.packs.length === 1, cards = flip ? props.packs[0] : starsOf(props.packs), now = cards[shown], star = stage === 'cards' && now && now.card.rarity >= 5;
  const hint = !ready ? 'Đang lấy pack…' : stage === 'pack' ? 'Kéo để xoay pack. Kéo ngang qua vạch chấm để xé' : stage === 'torn' ? flip || allTorn ? 'Chạm để bóc vỏ' : 'Các pack phía sau đang tự xé' : stage === 'cards' && cards.length ? shown < 0 ? flip ? 'Chạm để lật từng lá' : `Có ${cards.length} lá đặc biệt. Chạm để lật` : shown < cards.length - 1 ? 'Chạm để lật lá tiếp theo' : flip ? 'Chạm để xem cả 10 lá' : 'Chạm để xem tất cả' : '';
  const onKey = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); advance.current(); } };
  return <div ref={host} className="al-stage" data-wrap={wraps[0]} data-torn={stage !== 'pack' && (flip || allTorn)} data-stage={stage} data-shown={shown} data-ready={ready} tabIndex={0} role="button" aria-label={hint} onKeyDown={onKey}>
    {star && <p key={shown} className={`al-stage-star is-r${now.card.rarity}`} aria-hidden="true">{rarityName(now.card.rarity)}</p>}
    {!!cards.length && stage === 'cards' && !star && <p className="al-stage-count">{shown + 1}/{cards.length}</p>}
    <div className="al-stage-foot" role="status">
      {now && stage === 'cards' && <p key={shown} className={`al-stage-name is-r${now.card.rarity}${star ? ' is-star' : ''}`}><b>{now.card.name}</b><span>{rarityName(now.card.rarity)}</span>{now.isNew && <i>Mới</i>}</p>}
      {hint && <p className="al-stage-hint">{hint}</p>}
    </div>
  </div>;
}

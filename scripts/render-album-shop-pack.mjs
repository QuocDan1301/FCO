// Ảnh ba pack trong tab Shop của Sổ sưu tầm: kết xuất vỏ pack 3D của cảnh mở pack (src/album-pack-geometry.ts, cùng vật liệu + đèn với AlbumPackScene.tsx), nền trong suốt.
// Cần npm run dev đang chạy. Chạy: node scripts/render-album-shop-pack.mjs <file png ra> [thư mục hồ sơ Chrome tạm]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const [out, profile = 'D:/FCOvv-tmp/shop-pack-prof'] = process.argv.slice(2), port = 9397, base = 'http://127.0.0.1:5173/FCO';
mkdirSync(profile, { recursive: true });
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const stop = code => { chrome.kill(); process.exit(code); }, wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('quá giờ'); stop(1); }, 60000);
let tab; for (let i = 0; i < 40 && !tab; i++) { await wait(300); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* chờ Chrome */ } }
const ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
await new Promise(r => { ws.onopen = r; });
ws.onmessage = e => { const d = JSON.parse(e.data); waiting.get(d.id)?.(d.result ?? d); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Page.navigate', { url: `${base}/tsconfig.json` }); await wait(1500);
const code = async () => {
  const src = await (await fetch('/FCO/src/AlbumPackScene.tsx')).text(), find = n => src.match(new RegExp('from "([^"]*' + n + '[^"]*)"'))[1];
  const THREE = await import(find('deps/three[.]js')), { RoomEnvironment } = await import(find('RoomEnvironment')), G = await import('/FCO/src/album-pack-geometry.ts');
  const W = 1200, H = 1200, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, .5, 60), pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight('#fff4de', 1.25); key.position.set(-3, 4, 6); scene.add(key);
  const rim = new THREE.DirectionalLight('#9fd8ff', 1.1); rim.position.set(4, 1, -4); scene.add(rim);
  const tex = async (n, srgb = true) => { const t = await new THREE.TextureLoader().loadAsync('/FCO/collection-3d/assets/' + n); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const normalMap = await tex('tfc-pack-normal.webp', false), pose = { tear: 0, dir: 1, open: 0, peel: 0 };
  for (const [wrap, x, y, z, ry, rz] of [['sapphire', -.92, -.1, -.6, .22, .2], ['violet', .92, -.1, -.6, -.22, -.2], ['onyx', 0, 0, .2, -.14, 0]]) {
    const pack = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ metalness: .62, roughness: .3, normalScale: new THREE.Vector2(.75, .75), clearcoat: .5, clearcoatRoughness: .22, map: await tex(`tfc-pack-front-${wrap}.webp`), normalMap });
    for (const side of [1, -1]) for (const strip of [false, true]) {
      const rows = strip ? 10 : 56, { uv, index } = G.gridUv(rows, strip, side), geo = new THREE.BufferGeometry(), pos = new Float32Array((G.COLS + 1) * (rows + 1) * 3);
      (strip ? G.stripPositions : G.bodyPositions)(pos, rows, side, pose);
      // Thân thu ngang theo độ phồng, dải xé thì không: thu dải xé y như thân để vạch xé khép kín.
      if (strip) for (let i = 0; i < pos.length / 3; i++) pos[i * 3] *= 1 - .05 * G.puff(uv[i * 2], uv[i * 2 + 1]) / .17;
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(index); geo.computeVertexNormals(); pack.add(new THREE.Mesh(geo, mat));
    }
    pack.position.set(x, y, z); pack.rotation.set(0, ry, rz); scene.add(pack);
  }
  cam.position.z = 11.6; r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
const res = await send('Runtime.evaluate', { expression: `(${code})()`, awaitPromise: true, returnByValue: true });
if (!String(res.result?.value).startsWith('data:image/png')) { console.log(JSON.stringify(res).slice(0, 900)); stop(1); }
writeFileSync(out, Buffer.from(res.result.value.split(',')[1], 'base64')); console.log('xong', out); stop(0);

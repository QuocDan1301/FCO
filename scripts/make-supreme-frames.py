# Khung avatar + biểu tượng tên của hạng SUPREME (người dùng 2026-12-10: "đặc quyền Supreme có hiệu ứng đẹp hơn Royal và mang phong cách giống như ảnh"
# — ảnh mẫu là khung tròn vàng có đôi cánh vàng kim xếp lớp lông tím / lam, chóp nhọn trên đầu và mặt dây đá quý phía dưới).
# Vẽ mới hoàn toàn bằng SVG (không dùng lại ảnh mẫu), mỗi hiệu ứng Supreme một bảng màu. Có hoạt ảnh SMIL (vệt sáng quét, cánh vỗ nhẹ, lông phát sáng,
# sao lấp lánh, vệt sáng dưới đá quý) — chạy được khi SVG dùng làm background-image.
# Hình học khung (viewBox 0 0 200 170): tâm vòng (100, 78), avatar bán kính 40 → CSS: rộng 250 %, cao 212,5 %, left −75 %, top −47,5 % (src/name-effects.css).
# Chạy: python scripts/make-supreme-frames.py  → public/assets/supreme/frame-<id>.svg (khung avatar), bar-<id>.svg (khung avatar thanh trên cùng),
# mini-<id>.svg (biểu tượng trước tên). Sửa ảnh đã lên host thì đổi tên file (-v2).
import os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
OUT = os.path.join(ROOT, 'public', 'assets', 'supreme')

PALETTES = {
  # Thiên dực: đúng tinh thần ảnh mẫu — vàng kim, lông tím → lam, viền dưới hồng tím.
  'seraph':  dict(gold=('#fff6cf', '#f4cd62', '#b07a1e', '#5c3a0a'), edge='#ffe9a3', f1=('#d6a8ff', '#7a5cff', '#3fb4ff'), f2=('#ff6fae', '#8a2be2', '#3a1670'),
                  gem=('#e6fbff', '#59b8ff', '#1f4fd6'), glow='#a98bff', spark='#ffffff', trail='#6fc3ff'),
  # Tinh hà: bạc trắng, lông lam băng → ngọc.
  'astral':  dict(gold=('#ffffff', '#dfeaf7', '#93a7c2', '#46566e'), edge='#ffffff', f1=('#c8fbff', '#4fd6ff', '#2f6bff'), f2=('#8affdf', '#22a3c4', '#123a6b'),
                  gem=('#f2fffc', '#5ff0d2', '#138a9a'), glow='#7fe8ff', spark='#ffffff', trail='#8ff3ff'),
  # Viêm đế: vàng đỏ, lông lửa cam → đỏ thẫm.
  'inferno': dict(gold=('#fff2b8', '#ffbf45', '#c2410c', '#5a1408'), edge='#ffe08a', f1=('#ffe066', '#ff7a1a', '#e8261c'), f2=('#ff3d7f', '#a3122f', '#4a0716'),
                  gem=('#fff6d6', '#ffb02e', '#e8261c'), glow='#ff7a1a', spark='#fff2b0', trail='#ff9a3c'),
  # Hư không: hắc kim viền vàng, lông tím than → hồng.
  'abyss':   dict(gold=('#5a4a66', '#2a2233', '#16121c', '#08060b'), edge='#f0c75a', f1=('#c58bff', '#6a2bd6', '#24104f'), f2=('#ff5fd8', '#7a1690', '#2a0838'),
                  gem=('#ffe3ff', '#c45cff', '#5a14a8'), glow='#c06bff', spark='#ffe9a0', trail='#c58bff'),
}

def grad(id_, stops, x1=0, y1=0, x2=0, y2=1):
  n = len(stops) - 1
  s = ''.join(f'<stop offset="{i / n:.2f}" stop-color="{c}"/>' for i, c in enumerate(stops))
  return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'

# Nửa trái (nửa phải lật gương bằng <use>).
GOLD_BLADE = 'M60 100C42 94 28 80 24 62C20 44 30 26 52 8C48 20 46 30 47 38L40 45L50 48C50 56 52 62 57 67C55 78 56 90 60 100Z'
GOLD_ACCENT = 'M66 112C50 112 38 106 30 96C40 101 52 103 63 103Z'
# Lớp lông xếp tầng dưới cánh vàng, mũi nhọn chĩa ra ngoài (trên → dưới); màu lấy theo f1 → f2 của bảng màu.
BLADES = [
  ('M62 96C40 86 20 66 8 38C24 58 42 72 64 82Z', 0),
  ('M64 106C40 102 18 86 5 60C22 78 42 88 66 93Z', 1),
  ('M68 116C44 117 22 105 7 85C26 98 46 104 70 104Z', 2),
  ('M76 126C52 131 30 123 15 108C34 116 54 118 80 114Z', 3),
  ('M90 130C70 141 50 141 33 133C52 134 70 130 92 121Z', 4),
]
HORN = 'M100 31C109 25 121 24 131 31C121 30 111 33 104 38Z'
HORN2 = 'M95 34C88 26 81 22 72 22C80 27 86 32 89 38Z'
SPARKS = [(10, 42, 0), (6, 66, .6), (40, 20, 1.2), (20, 110, 1.8), (190, 42, .3), (194, 66, .9), (160, 20, 1.5), (180, 110, 2.1)]

def star(x, y, r):
  return f'M{x} {y - r}L{x + r * .28:.2f} {y - r * .28:.2f}L{x + r} {y}L{x + r * .28:.2f} {y + r * .28:.2f}L{x} {y + r}L{x - r * .28:.2f} {y + r * .28:.2f}L{x - r} {y}L{x - r * .28:.2f} {y - r * .28:.2f}Z'

# compact: bản cho avatar thanh trên cùng (sát mép màn hình) — cánh ép thấp 72% quanh y 112, bỏ chóp giữa, sừng thu 55% quanh (100, 35)
# để không gì nhô quá đỉnh vòng nhiều; vòng + avatar giữ nguyên vị trí nên dùng chung CSS.
def frame(p, compact=False):
  d = ''.join([
    grad('g', p['gold'][:3] + (p['gold'][3],)), grad('gem', p['gem']),
    *(grad(f'b{i}', c, 0, 0, 1, 0) for i, c in enumerate([(p['f1'][0], p['f1'][1]), (p['f1'][0], p['f1'][2]), (p['f1'][1], p['f2'][1]), (p['f2'][0], p['f2'][1]), (p['f2'][1], p['f2'][2])])),
    grad('ring', (p['gold'][0], p['gold'][1], p['gold'][2], p['gold'][1], p['gold'][0]), 0, 0, 1, 1),
    f'<linearGradient id="tr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{p["trail"]}" stop-opacity=".95"/><stop offset="1" stop-color="{p["trail"]}" stop-opacity="0"/></linearGradient>',
    # Vệt sáng quét chéo qua phần vàng.
    '<linearGradient id="sh" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="70" y2="70"><stop offset=".35" stop-color="#fff" stop-opacity="0"/>'
    '<stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/>'
    '<animateTransform attributeName="gradientTransform" type="translate" values="-160 -160;200 200;200 200" keyTimes="0;.6;1" dur="3.2s" repeatCount="indefinite"/></linearGradient>',
    f'<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="b"/><feFlood flood-color="{p["glow"]}" flood-opacity=".9"/>'
    '<feComposite in2="b" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
    '<filter id="blur"><feGaussianBlur stdDeviation="3"/></filter>',
    # Lông cánh không lấn vào trong vòng avatar.
    '<mask id="hole" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="170"><rect width="200" height="170" fill="#fff"/><circle cx="100" cy="78" r="44" fill="#000"/></mask>',
  ])
  blades = ''.join(f'<path d="{d_}" fill="url(#b{i})" stroke="{p["f1"][0] if i < 3 else p["f2"][0]}" stroke-width=".5" stroke-opacity=".7"/>' for d_, i in reversed(BLADES))
  glow = ''.join(f'<path d="{d_}"/>' for d_, _ in BLADES)
  wing = (f'<g id="wl"><animateTransform attributeName="transform" type="rotate" values="0 64 106;-3.5 64 106;0 64 106" dur="3s" repeatCount="indefinite"/>'
          f'{blades}'
          f'<g fill="{p["glow"]}" opacity=".1" filter="url(#blur)"><animate attributeName="opacity" values=".1;.5;.1" dur="2.4s" repeatCount="indefinite"/>{glow}</g>'
          f'<path d="{GOLD_ACCENT}" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".7"/>'
          f'<path d="{GOLD_BLADE}" fill="url(#g)" stroke="{p["edge"]}" stroke-width="1.1" stroke-linejoin="round"/>'
          f'<path d="M51 13C45 26 43 36 44 42" fill="none" stroke="{p["gold"][0]}" stroke-width="1.2" opacity=".8"/>'
          f'<path d="{GOLD_BLADE}" fill="url(#sh)"/></g>')
  crest = (f'<g id="hl"{" transform=\"translate(45 15.75) scale(.55)\"" if compact else ""}><path d="{HORN}" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".6"/><path d="{HORN2}" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".6"/></g>'
           f'<use href="#hl" transform="translate(200 0) scale(-1 1)"/>'
           + ('' if compact else f'<path d="M100 14L106.5 33L100 30L93.5 33Z" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".7"/>'
           f'<path d="M100 14L106.5 33L100 30L93.5 33Z" fill="url(#sh)"/>'))
  bottom = (f'<ellipse cx="100" cy="152" rx="7" ry="18" fill="url(#tr)" filter="url(#blur)"><animate attributeName="opacity" values=".55;1;.55" dur="2s" repeatCount="indefinite"/></ellipse>'
            f'<path d="M100 150L89 128C81 127 74 123 69 116C79 119 87 121 94 122L100 118L106 122C113 121 121 119 131 116C126 123 119 127 111 128Z" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".8" stroke-linejoin="round"/>'
            f'<path d="M100 124L106 133L100 146L94 133Z" fill="url(#gem)" stroke="{p["gem"][0]}" stroke-width=".6"><animate attributeName="opacity" values=".8;1;.8" dur="1.6s" repeatCount="indefinite"/></path>'
            f'<path d="M100 126L102.5 133L100 139Z" fill="#fff" opacity=".75"/>')
  ring = (f'<circle cx="100" cy="78" r="42.6" fill="none" stroke="url(#ring)" stroke-width="5.2"/>'
          f'<circle cx="100" cy="78" r="42.6" fill="none" stroke="url(#sh)" stroke-width="5.2"/>'
          f'<circle cx="100" cy="78" r="45.4" fill="none" stroke="{p["edge"]}" stroke-width=".7" opacity=".9"/>'
          f'<circle cx="100" cy="78" r="40.1" fill="none" stroke="{p["gold"][3]}" stroke-width=".9"/>')
  sparks = ''.join(f'<path d="{star(x, y, 3.6)}" fill="{p["spark"]}" opacity="0"><animate attributeName="opacity" values="0;1;0" dur="2.4s" begin="{b}s" repeatCount="indefinite"/></path>' for x, y, b in SPARKS)
  return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 170"><defs>{d}</defs>'
          f'<g filter="url(#glow)"><g mask="url(#hole)"><g{" transform=\"translate(0 31.36) scale(1 .72)\"" if compact else ""}>{wing}<use href="#wl" transform="translate(200 0) scale(-1 1)"/></g></g>{bottom}{crest}{ring}</g><g{" transform=\"translate(0 31.36) scale(1 .72)\"" if compact else ""}>{sparks}</g></svg>')

def mini(p):
  d = grad('g', p['gold'][:3]) + grad('f', p['f1'], 1, 0, 0, 1) + grad('gem', p['gem'])
  wing = (f'<g id="w"><path d="M18 16C11 17 5 13 2 10C7 12 12 13 18 13Z" fill="url(#f)"/>'
          f'<path d="M18 13C12 12 6 8 4 2C9 6 13 8 18 9Z" fill="url(#g)" stroke="{p["edge"]}" stroke-width=".5"/></g>')
  return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 22"><defs>{d}</defs>{wing}<use href="#w" transform="translate(40 0) scale(-1 1)"/>'
          f'<path d="M20 3L24 11L20 20L16 11Z" fill="url(#gem)" stroke="{p["edge"]}" stroke-width=".6"><animate attributeName="opacity" values=".75;1;.75" dur="1.6s" repeatCount="indefinite"/></path></svg>')

os.makedirs(OUT, exist_ok=True)
for name, p in PALETTES.items():
  for kind, fn in (('frame', frame), ('bar', lambda p: frame(p, True)), ('mini', mini)):
    with open(os.path.join(OUT, f'{kind}-{name}.svg'), 'w', encoding='utf-8', newline='\n') as f: f.write(fn(p))
print('ok', sorted(os.listdir(OUT)))

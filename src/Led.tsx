// Màn LED của bảng thay người (trọng tài thứ tư): số vẽ bằng từng chấm đèn, nét dày 2 chấm như bảng thật.
type Color = 'amber' | 'green' | 'red' | 'dim';
const DIGIT_W = 7, DIGIT_H = 12, PAD = 2;
// Các thanh của số: trên, giữa, dưới, trái trên, trái dưới, phải trên, phải dưới.
const BARS: Record<string, [x: number, y: number, w: number, h: number]> = {
  a: [1, 0, 5, 2], g: [1, 5, 5, 2], d: [1, 10, 5, 2], f: [0, 1, 2, 5], e: [0, 6, 2, 5], b: [5, 1, 2, 5], c: [5, 6, 2, 5],
};
const SHAPE: Record<string, string> = { 0: 'abcdef', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };

function dots(text: string, left: number) {
  const on = new Set<string>();
  [...text].forEach((ch, i) => {
    const x0 = left + i * (DIGIT_W + 1);
    const bars = ch === '1' ? [[3, 0, 2, 12], [2, 1, 1, 2], [1, 2, 1, 1]] : [...(SHAPE[ch] ?? '')].map(k => BARS[k]);
    for (const [x, y, w, h] of bars) for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) on.add(`${x0 + x + c},${PAD + y + r}`);
  });
  return [...on].map(k => k.split(',').map(Number));
}
const width = (text: string) => text.length * (DIGIT_W + 1) - 1;

/** parts: 1 số thì nằm giữa; 2 số thì mỗi số giữa một nửa bảng. */
export default function Led({ parts, cols = 56, className = '' }: { parts: { text: string; color: Color }[]; cols?: number; className?: string }) {
  const rows = DIGIT_H + PAD * 2, span = cols / parts.length;
  return <svg className={`led ${className}`} viewBox={`0 0 ${cols} ${rows}`} aria-hidden="true">
    <defs><pattern id="led-off" width="1" height="1" patternUnits="userSpaceOnUse"><circle cx=".5" cy=".5" r=".3"/></pattern></defs>
    <rect className="led-off" width={cols} height={rows} fill="url(#led-off)"/>
    {parts.map((p, i) => <g key={i} className={`led-${p.color}`}>
      {dots(p.text, Math.round(i * span + (span - width(p.text)) / 2)).map(([x, y]) => <circle key={`${x}-${y}`} cx={x + .5} cy={y + .5} r=".43"/>)}
    </g>)}
  </svg>;
}

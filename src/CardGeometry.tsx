import type { CSSProperties, ReactNode } from 'react';
import { CARD_CANVAS, CARD_PANEL, frameFor, framePlacement, geometryStyle, panelPoint } from './card-geometry';
import { asset } from './asset';

type Props = { tier: string; className?: string; compact?: boolean; label: string; children: ReactNode; native?: boolean; debug?: boolean };

/** Stable layout slot; every layer of the original card lives in one calibrated plane. */
export default function CardGeometry({ tier, className = '', compact, label, children, native = true, debug = false }: Props) {
  const f = frameFor(tier), p = framePlacement(f);
  // The CSS fallback has a different native aspect from face art; retain that
  // aspect and fit it to the same structural panel without stretching it.
  const fallbackHeight = CARD_PANEL.width * 326 / 230;
  const fallback = { ...geometryStyle(tier), '--art-ratio': '230 / 326', '--art-w': `${CARD_PANEL.width / CARD_CANVAS.width * 100}%`, '--art-x': `${CARD_PANEL.x / CARD_CANVAS.width * 100}%`, '--art-y': `${(CARD_PANEL.y + CARD_PANEL.height - fallbackHeight) / CARD_CANVAS.height * 100}%` };
  const box = (r: { x: number; y: number; width: number; height: number }): CSSProperties => ({ left: `${r.x / CARD_CANVAS.width * 100}%`, top: `${r.y / CARD_CANVAS.height * 100}%`, width: `${r.width / CARD_CANVAS.width * 100}%`, height: `${r.height / CARD_CANVAS.height * 100}%` });
  return <div className={`player-card unified-card season-${tier}${compact ? ' compact' : ''} ${className}`} style={(native ? geometryStyle(tier) : fallback) as CSSProperties} role="img" aria-label={label} data-card-season={tier} data-card-debug={debug || undefined}>
    {children}
    {debug && <span className="card-geometry-debug" aria-hidden="true">
      <i className="geometry-logical"/><i className="geometry-body" style={box(p.body)}/><i className="geometry-overflow" style={box(p.visual)}/><i className="geometry-axis"/>
      {Object.entries(f.anchors).map(([key, value]) => { const a = panelPoint(value); return <i key={key} className="geometry-anchor" data-anchor={key} title={`${key}: reference anchor; baked artwork retains season exception`} style={{ left: `${a.x / CARD_CANVAS.width * 100}%`, top: `${a.y / CARD_CANVAS.height * 100}%` }}>{key}</i>; })}
    </span>}
  </div>;
}

/** Static full-card thumbnails use the same geometry, without animation hooks. */
export function CardFaceImage({ player, className = '' }: { player: { tier: string; name: string; cardFace?: string; image?: string }; className?: string }) {
  return <CardGeometry tier={player.tier} compact className={`card-face-image ${className}`} label={player.name}>
    <div className={`player-card card-artwork face-art season-${player.tier}`}>
      <img className="face-art-img" src={player.cardFace || player.image || asset('/assets/silhouette.svg')} alt="" loading="lazy" draggable={false}/>
    </div>
  </CardGeometry>;
}

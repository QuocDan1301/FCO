import type { RankedBoard } from './ranked';

export default function RankedModes({ board, onBoard, disabled }: {
  board: RankedBoard; onBoard: (board: RankedBoard) => void; disabled?: boolean;
}) {
  return <div className="rk-modes" role="group" aria-label="Chế độ GLXH">
    <button type="button" disabled={disabled} aria-pressed={board === 'ranked'} onClick={() => onBoard('ranked')}>Thường</button>
    <button type="button" disabled={disabled} aria-pressed={board === 'weekly'} onClick={() => onBoard('weekly')}>GLXH 2.0</button>
  </div>;
}

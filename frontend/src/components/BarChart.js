import React, { useState } from 'react';
import { niceTicks, useWidth } from './StepChart';

const HEIGHT = 180;
const PAD = { top: 12, right: 0, bottom: 24, left: 58 };

/** One value per day. @param rows [{ label, value }] */
export default function BarChart({ rows, format, title }) {
  const [ref, width] = useWidth();
  const [hovered, setHovered] = useState(null);
  const ticks = niceTicks(0, Math.max(...rows.map((row) => row.value), 1));
  const top = ticks[ticks.length - 1];
  const slot = (width - PAD.left - PAD.right) / rows.length;
  const bar = Math.min(26, slot - 4);
  const y = (value) => PAD.top + (1 - value / top) * (HEIGHT - PAD.top - PAD.bottom);
  const base = y(0);
  const centre = (i) => PAD.left + slot * (i + 0.5);
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(width / 90)));

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg height={HEIGHT} role="img" aria-label={`${title}: ${rows.map((row) => `${row.label} ${format(row.value)}`).join(', ')}`} onPointerLeave={() => setHovered(null)}>
          {ticks.map((tick) => (
            <g key={tick}><line className="chart__grid" x1={PAD.left} x2={width} y1={y(tick)} y2={y(tick)} /><text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">{format(tick)}</text></g>
          ))}
          {rows.map((row, i) => {
            const height = base - y(row.value);
            const round = Math.min(4, height);
            const left = centre(i) - bar / 2;
            return (
              <g key={row.label} onPointerEnter={() => setHovered(i)}>
                {height > 0 && <path className={`chart__bar ${hovered !== null && hovered !== i ? 'chart__bar--dim' : ''}`} d={`M${left} ${base}v${-(height - round)}q0 ${-round} ${round} ${-round}h${bar - 2 * round}q${round} 0 ${round} ${round}v${height - round}z`} />}
                {i % every === 0 && <text x={centre(i)} y={HEIGHT - 5} textAnchor="middle">{row.label}</text>}
                <rect x={centre(i) - slot / 2} y={0} width={slot} height={base} fill="transparent" />
              </g>
            );
          })}
        </svg>
      )}
      {hovered !== null && <div className="chart__tip" style={{ left: Math.min(Math.max(centre(hovered), 70), width - 70), top: Math.max(y(rows[hovered].value) - 6, 34) }}><b>{format(rows[hovered].value)}</b> {rows[hovered].label}</div>}
    </div>
  );
}

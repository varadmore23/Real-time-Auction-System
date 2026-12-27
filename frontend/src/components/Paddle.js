import React from 'react';
import { paddleNumber } from '../utils/paddle';

const TONES = {
  plain: { face: '#f2f7f1', ink: '#0a2e23', handle: '#b98a55' },
  leader: { face: '#ffb81c', ink: '#241a00', handle: '#d9a566' },
  baize: { face: '#0f4a38', ink: '#f2f7f1', handle: '#b98a55' },
};

/**
 * A numbered bidding paddle: how a person is recognised in the room.
 * @param reach extra handle length, for paddles that are held up from below the edge
 */
export default function Paddle({ id, tone = 'plain', size = 32, handle = true, reach = 0, label }) {
  const { face, ink, handle: wood } = TONES[tone];
  return (
    <svg
      width={size}
      height={handle ? (size * (112 + reach)) / 64 : size}
      viewBox={`0 0 64 ${handle ? 112 + reach : 64}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ flex: 'none', display: 'block' }}
    >
      {handle && <rect x="26" y="52" width="12" height={58 + reach} rx="5" fill={wood} />}
      <rect x="2" y="2" width="60" height="60" rx="19" fill={face} stroke={ink} strokeOpacity="0.22" strokeWidth="1.5" />
      <text x="32" y="41" textAnchor="middle" fill={ink} style={{ fontSize: 25, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
        {paddleNumber(id)}
      </text>
    </svg>
  );
}

export function Person({ id, name, you, leader, size = 28 }) {
  return (
    <span className="person">
      <Paddle id={id} size={size} handle={false} tone={leader ? 'leader' : 'baize'} />
      <span className="person__name">{you ? 'You' : name}</span>
    </span>
  );
}

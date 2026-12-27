import React, { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { money, timeOf } from '../utils/format';

const HEIGHT = 200;
const PAD = { top: 16, right: 8, bottom: 26, left: 62 };

export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/** A few round values covering low to high. */
export function niceTicks(low, high, wanted = 3) {
  const span = Math.max(high - low, 1);
  const power = 10 ** Math.floor(Math.log10(span / wanted));
  const step = [1, 2, 5, 10].map((n) => n * power).find((candidate) => span / candidate <= wanted) || power * 10;
  const ticks = [];
  for (let tick = Math.floor(low / step) * step; tick < high + step; tick += step) ticks.push(tick);
  return ticks;
}

/** The price over time: it stays put between bids, so the line moves in steps. */
export default function StepChart({ auction, bids }) {
  const [ref, width] = useWidth();
  const [hovered, setHovered] = useState(null);

  const points = [
    { time: Date.parse(auction.createdAt), amount: Number(auction.startingPrice), who: 'Starting price' },
    ...[...bids].reverse().map((bid) => ({ time: Date.parse(bid.timestamp), amount: Number(bid.amount), who: bid.bidderName })),
  ];
  // A lot can be listed long before anyone bids; begin just ahead of the first bid instead
  const first = points[1].time;
  const last = points[points.length - 1].time;
  const start = Math.max(points[0].time, first - Math.max(60000, (last - first) * 0.08));
  points[0].time = start;

  const end = Math.max(last, start + 60000);
  const ticks = niceTicks(points[0].amount, points[points.length - 1].amount);
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const x = (time) => PAD.left + ((time - start) / (end - start)) * (width - PAD.left - PAD.right);
  const y = (amount) => PAD.top + (1 - (amount - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);

  const line = points.map((point, i) => (i ? `H${x(point.time)}V${y(point.amount)}` : `M${x(point.time)} ${y(point.amount)}`)).join('');
  const base = HEIGHT - PAD.bottom;
  const format = end - start > 86400000 ? 'D MMM' : 'h:mm a';
  const selected = points[hovered];

  const move = (event) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((point, i) => {
      if (x(point.time) <= at + 4) nearest = i;
    });
    setHovered(nearest);
  };

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg
          height={HEIGHT} role="img" onPointerMove={move} onPointerLeave={() => setHovered(null)}
          aria-label={`Price from ${money(points[0].amount)} to ${money(points[points.length - 1].amount)} over ${bids.length} bids, listed below`}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
              <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">{money(tick)}</text>
            </g>
          ))}
          <text x={PAD.left} y={HEIGHT - 6}>{dayjs(start).format(format)}</text>
          <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end">{dayjs(end).format(format)}</text>
          <path className="chart__area" d={`${line}V${base}H${x(start)}Z`} />
          <path className="chart__line" d={line} />
          {selected && <line className="chart__cursor" x1={x(selected.time)} x2={x(selected.time)} y1={PAD.top} y2={base} />}
          <circle className="chart__dot" r="5" cx={x((selected || points[points.length - 1]).time)} cy={y((selected || points[points.length - 1]).amount)} />
          <rect width={width} height={HEIGHT} fill="transparent" />
        </svg>
      )}
      {selected && (
        <div className="chart__tip" style={{ left: Math.min(Math.max(x(selected.time), 90), width - 90) }}>
          <b>{money(selected.amount)}</b> {selected.who}{hovered > 0 && <div>{timeOf(selected.time)}</div>}
        </div>
      )}
    </div>
  );
}

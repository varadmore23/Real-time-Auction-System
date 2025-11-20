import React, { useEffect, useState, useRef } from "react";
import "./countdown.css";

/**
 * Flip-style Countdown Timer
 * Props:
 * - endTime: ISO string or timestamp (ms) or Date object — the end time for the auction
 * - onComplete: optional callback when reaches zero
 * - size: 'small' | 'large' (for compatibility with old props)
 *
 * This component only changes presentation. Time calculation is local here so it
 * can replace simple timers easily.
 */
export default function CountdownTimer({ endTime, onComplete = () => {}, size = 'small' }) {
  const parseEnd = (t) => {
    if (!t) return Date.now();
    if (typeof t === "number") return t;
    if (typeof t === "string") return new Date(t).getTime();
    if (t instanceof Date) return t.getTime();
    return Date.now();
  };

  const endMs = parseEnd(endTime);
  const [timeLeft, setTimeLeft] = useState(Math.max(0, endMs - Date.now()));
  const prevDigits = useRef({ dd: "00", hh: "00", mm: "00", ss: "00" });

  useEffect(() => {
    const tick = () => {
      const remain = Math.max(0, endMs - Date.now());
      setTimeLeft(remain);
      if (remain === 0) onComplete();
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [endMs, onComplete]);

  const toParts = (ms) => {
    const total = Math.floor(ms / 1000);
    const ss = total % 60;
    const mm = Math.floor(total / 60) % 60;
    const hh = Math.floor(total / 3600) % 24;
    const dd = Math.floor(total / 86400);
    const fmt = (n) => n.toString().padStart(2, "0");
    return { dd: fmt(dd), hh: fmt(hh), mm: fmt(mm), ss: fmt(ss) };
  };

  const parts = toParts(timeLeft);

  // Check if auction ended
  if (timeLeft === 0) {
    return (
      <div style={{ 
        color: '#FF4D4D', 
        fontWeight: 'bold',
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: size === 'large' ? '18px' : '14px'
      }}>
        🔥 <span>Auction Ended</span>
      </div>
    );
  }

  // For each digit group (dd, hh, mm, ss), compute animation classes if changed
  const renderFlipGroup = (label, value) => {
    const prev = prevDigits.current[label];
    const changed = prev !== value;
    if (changed) prevDigits.current[label] = value;
    return (
      <div className="flip-group" aria-label={label}>
        <div className={`flip-card ${changed ? "flip" : ""}`}>
          <div className="card-face upper">{prev}</div>
          <div className="card-face lower">{value}</div>
          <div className="card-fold fold-up" />
          <div className="card-fold fold-down" />
        </div>
        <div className="flip-label">{label.toUpperCase()}</div>
      </div>
    );
  };

  return (
    <div className={`flip-clock ${size === 'large' ? 'flip-clock-large' : ''}`}>
      {parts.dd !== '00' && renderFlipGroup("dd", parts.dd)}
      {parts.dd !== '00' && <div className="divider">:</div>}
      {renderFlipGroup("hh", parts.hh)}
      <div className="divider">:</div>
      {renderFlipGroup("mm", parts.mm)}
      <div className="divider">:</div>
      {renderFlipGroup("ss", parts.ss)}
    </div>
  );
}



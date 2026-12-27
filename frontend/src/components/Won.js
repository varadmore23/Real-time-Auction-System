import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/Auth';
import { money } from '../utils/format';
import Paddle from './Paddle';

const COLOURS = ['#ffb81c', '#f2f7f1', '#55c39a', '#d9361b'];

function Paper() {
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: `${Math.random() * 100}%`, colour: COLOURS[i % COLOURS.length], delay: 0.25 + Math.random() * 0.9,
    duration: 2.4 + Math.random() * 1.8, drift: (Math.random() - 0.5) * 220, spin: 360 + Math.random() * 720,
  })), []);
  return pieces.map((piece, i) => (
    <motion.i
      key={i} aria-hidden className="won__piece" style={{ left: piece.left, background: piece.colour }}
      animate={{ y: '110vh', x: piece.drift, rotate: piece.spin }}
      transition={{ duration: piece.duration, delay: piece.delay, ease: [0.2, 0.4, 0.6, 1] }}
    />
  ));
}

function Announcement({ event, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const still = useReducedMotion();
  const button = useRef(null);

  useEffect(() => {
    const before = document.activeElement;
    button.current?.focus();
    const onKey = (press) => press.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [onClose]);

  return (
    <motion.div
      className="won baize" role="dialog" aria-modal="true" aria-labelledby="won-title" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      {!still && <Paper />}
      <div className="won__body" onClick={(click) => click.stopPropagation()}>
        <motion.div initial={{ y: 80, rotate: -20 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 12, delay: 0.15 }}>
          <Paddle id={user?.id} tone="leader" size={92} />
        </motion.div>
        <motion.div className="won__sold" initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }}>
          Sold!
        </motion.div>
        <h2 id="won-title">{event.auctionTitle} is yours for {money(event.finalBidAmount)}</h2>
        <div className="won__buttons">
          <button ref={button} type="button" className="cta" onClick={() => { onClose(); navigate('/dashboard?tab=won'); }}>See what you've won</button>
          <button type="button" className="ghost" onClick={onClose}>Back to the room</button>
        </div>
      </div>
    </motion.div>
  );
}

/** Shown once, wherever you are, when the gavel falls in your favour. */
export default function Won({ event, onClose }) {
  return createPortal(
    <AnimatePresence>{event && <Announcement key={event.auctionId} event={event} onClose={onClose} />}</AnimatePresence>,
    document.body,
  );
}

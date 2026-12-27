import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { callFor, useTimeLeft } from '../utils/clock';
import { duration } from '../utils/format';

const Gavel = () => (
  <svg className="gavel" width="34" height="34" viewBox="0 0 34 34" aria-hidden>
    <g fill="currentColor">
      <rect x="13" y="13.5" width="21" height="4.6" rx="2.3" transform="rotate(45 13 13.5)" />
      <rect x="3" y="7" width="18" height="9.5" rx="1.6" transform="rotate(-45 12 11.7)" />
    </g>
  </svg>
);

const WORDS = { once: 'Going once', twice: 'Going twice', sold: 'Sold' };

/** The auctioneer: counts down, calls the last half minute, and declares the lot sold. */
export default function Call({ auction, onTimeUp }) {
  const timeLeft = useTimeLeft(auction.endTime, auction.status === 'ACTIVE');
  const call = callFor(auction, timeLeft);

  // The server settles the sale and announces it; ask again in case that message got lost
  useEffect(() => {
    if (call !== 'settling' || !onTimeUp) return undefined;
    const timer = setInterval(onTimeUp, 3000);
    return () => clearInterval(timer);
  }, [call, onTimeUp]);

  return (
    <div className={`call call--${call}`}>
      {WORDS[call] && (
        <>
          <Gavel />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={call}
              className="call__words"
              role="status"
              initial={{ scale: 1.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            >
              {WORDS[call]}
            </motion.span>
          </AnimatePresence>
        </>
      )}
      {(call === 'once' || call === 'twice') && <span className="call__time">{duration(timeLeft)}</span>}
      {call === 'open' && <span>Closes in <span className="call__time">{duration(timeLeft)}</span></span>}
      {call === 'settling' && 'Bidding is closed. Confirming the sale…'}
      {call === 'unsold' && (auction.bidCount ? 'Closed' : 'Closed without a bid')}
      {call === 'waiting' && (auction.status === 'PENDING' ? 'Under review. Bidding opens once it is approved.' : 'Withdrawn from sale')}
    </div>
  );
}

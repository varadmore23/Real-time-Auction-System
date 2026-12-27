import React, { useEffect, useMemo, useRef } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { useAuth } from '../context/Auth';
import { money } from '../utils/format';
import Paddle from './Paddle';

const SEATS = 9;
const RAISED = -48;

function Seat({ bidder, leader, you }) {
  const controls = useAnimationControls();
  const bidsSeen = useRef(null);
  const rest = leader ? RAISED : 0;

  useEffect(() => {
    const justBid = bidsSeen.current !== null && bidder.bids > bidsSeen.current;
    bidsSeen.current = bidder.bids;
    // Up fast past the resting height, then settle; everyone else lowers their paddle
    controls.start(justBid
      ? { y: [null, RAISED - 14, rest], rotate: [0, -9, 0], transition: { duration: 0.6, times: [0, 0.35, 1] } }
      : { y: rest, rotate: 0, transition: { type: 'spring', stiffness: 160, damping: 18 } });
  }, [bidder.bids, rest, controls]);

  return (
    <motion.li
      layout="position"
      className={`room__seat ${leader ? 'room__seat--leader' : ''}`}
      title={`${bidder.name}: ${money(bidder.highest)}`}
    >
      <motion.div className="room__paddle" initial={{ y: 100 }} animate={controls}>
        <Paddle id={bidder.id} tone={leader ? 'leader' : 'plain'} size={64} reach={50} />
      </motion.div>
      <div className="room__name">
        {you ? 'You' : bidder.name}
        <span className="visually-hidden">{leader ? ' in front with ' : ' bid '}{money(bidder.highest)}</span>
      </div>
    </motion.li>
  );
}

/** Everyone who has bid on the lot. A paddle goes up with each bid; the highest one stays up. */
export default function Room({ bids, open }) {
  const { user } = useAuth();
  const bidders = useMemo(() => {
    const byId = new Map();
    [...(bids || [])].reverse().forEach((bid) => { // lowest first, so seats fill in order of arrival
      const known = byId.get(bid.bidderId);
      byId.set(bid.bidderId, {
        id: bid.bidderId, name: bid.bidderName, highest: bid.amount, bids: (known?.bids || 0) + 1, last: bid.amount,
      });
    });
    const everyone = [...byId.values()];
    if (everyone.length <= SEATS) return everyone;
    const recent = new Set([...everyone].sort((a, b) => b.last - a.last).slice(0, SEATS));
    return everyone.filter((bidder) => recent.has(bidder));
  }, [bids]);

  return (
    <div className="room">
      {bids && !bidders.length && (
        <p className="room__empty">{open ? 'No paddles up yet. The first bid sets the pace.' : 'Nobody has bid on this lot.'}</p>
      )}
      <ul className="room__row" aria-label="People bidding on this lot">
        {bidders.map((bidder) => (
          <Seat key={bidder.id} bidder={bidder} leader={bidder.id === bids[0].bidderId} you={bidder.id === user?.id} />
        ))}
      </ul>
    </div>
  );
}

import React from 'react';
import { motion } from 'framer-motion';
import Paddle from './Paddle';

const CROWD = [['a1', 0], ['k7', 60], ['m3', -20], ['q9', 120], ['r2', 30]];

/** The frame around signing in and signing up. */
export default function Door({ heading, text, children }) {
  return (
    <div className="door">
      <div className="door__room baize">
        <div><h1>{heading}</h1><p>{text}</p></div>
        <div className="door__paddles" aria-hidden>
          {CROWD.map(([id, up], i) => (
            <motion.div key={id} initial={{ y: 380 }} animate={{ y: 200 - up }} transition={{ type: 'spring', stiffness: 130, damping: 13, delay: 0.15 + i * 0.09 }}>
              <Paddle id={id} size={92} tone={i === 3 ? 'leader' : 'plain'} reach={110} />
            </motion.div>
          ))}
        </div>
      </div>
      <div className="door__form"><div className="door__box">{children}</div></div>
    </div>
  );
}

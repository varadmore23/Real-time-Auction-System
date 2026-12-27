import React from 'react';
import Paddle from './Paddle';

/** Nothing here yet, and what to do about it. */
export default function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <Paddle id="empty" tone="baize" size={52} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Problem({ error, onRetry }) {
  return (
    <div className="empty" role="alert">
      <h3>This didn't load</h3>
      <p>{error.message}</p>
      <button type="button" className="cta" onClick={onRetry}>Try again</button>
    </div>
  );
}

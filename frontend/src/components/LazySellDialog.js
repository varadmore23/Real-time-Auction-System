import React, { lazy, Suspense, useRef } from 'react';

const SellDialog = lazy(() => import('./SellDialog'));

/** Downloaded the first time it opens, then kept so a half-filled form survives closing it. */
export default function LazySellDialog(props) {
  const wanted = useRef(false);
  wanted.current = wanted.current || props.open;
  return wanted.current ? <Suspense fallback={null}><SellDialog {...props} /></Suspense> : null;
}

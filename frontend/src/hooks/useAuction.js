import { useCallback, useEffect, useState } from 'react';
import { auctions as api } from '../services/api';
import { connectionStatus, subscribe } from '../services/realtime';
import { useAuctions } from '../context/Auctions';

const addBid = (bids, bid) => (bids.some((known) => known.id === bid.id)
  ? bids
  : [bid, ...bids].sort((a, b) => Number(b.amount) - Number(a.amount)));

/**
 * One auction with its bids (highest first), live.
 * Starts from what the catalogue already knows, so the page has something to show at once.
 */
export function useAuction(id) {
  const known = useAuctions().auctions.find((auction) => auction.id === id);
  const [state, setState] = useState({ id, auction: null, bids: null, error: null, deleted: false });

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [auction, bids] = await Promise.all([api.one(id), api.bids(id)]);
      setState((now) => (now.id === id
        ? { id, auction, bids: (now.bids || []).reduce(addBid, bids), error: null, deleted: false } : now));
    } catch (error) {
      setState((now) => (now.id === id ? { ...now, error } : now));
    }
  }, [id]);

  useEffect(() => {
    if (!id) return undefined;
    setState({ id, auction: null, bids: null, error: null, deleted: false });
    const stopEvents = subscribe(`/topic/auction/${id}`, (event) => setState((now) => {
      if (now.id !== id) return now;
      if (event.type === 'AUCTION_DELETED') return { ...now, deleted: true };
      if (event.type === 'AUCTION_UPDATE' && event.auction) return { ...now, auction: { ...now.auction, ...event.auction } };
      if (event.type === 'BID_UPDATE') return { ...now, bids: addBid(now.bids || [], event.bid) };
      return now;
    }));
    load();
    let dropped = false;
    const stopStatus = connectionStatus.subscribe((status) => {
      if (status === 'offline') dropped = true;
      else if (dropped) load();
    });
    return () => {
      stopEvents();
      stopStatus();
    };
  }, [id, load]);

  const fresh = state.id === id ? state : { bids: null };
  const base = fresh.auction || known || null;
  const bids = fresh.bids;
  const auction = base && {
    ...base,
    currentPrice: Math.max(Number(base.currentPrice), Number(bids?.[0]?.amount || 0)),
    bidCount: bids ? bids.length : base.bidCount,
  };
  return { auction, bids, error: fresh.error, deleted: fresh.deleted, reload: load };
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auctions as api } from '../services/api';
import { connectionStatus, subscribe } from '../services/realtime';

const AuctionsContext = createContext();
/** Every auction, kept up to date by live events: { auctions, loading, error, reload } */
export const useAuctions = () => useContext(AuctionsContext);

export function AuctionsProvider({ children }) {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setAuctions(await api.all());
      setError(null);
    } catch (failure) {
      setError(failure);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    // Whatever happened while the connection was down was missed
    let dropped = false;
    return connectionStatus.subscribe((status) => {
      if (status === 'offline') dropped = true;
      if (status === 'live' && dropped) {
        dropped = false;
        reload();
      }
    });
  }, [reload]);

  useEffect(() => subscribe('/topic/auctions', (event) => {
    setAuctions((list) => {
      if (event.type === 'AUCTION_DELETED') return list.filter((auction) => auction.id !== event.auctionId);
      const index = list.findIndex((auction) => auction.id === event.auctionId);
      if (event.type === 'AUCTION_UPDATE' && event.auction) {
        if (index < 0) return [event.auction, ...list];
        return list.map((auction, i) => (i === index ? { ...auction, ...event.auction } : auction));
      }
      if (event.type === 'BID_UPDATE' && index >= 0) {
        const current = list[index];
        // Events can overtake each other; prices only go up
        if (Number(event.currentPrice) <= Number(current.currentPrice)) return list;
        const next = [...list];
        next[index] = { ...current, currentPrice: event.currentPrice, bidCount: (current.bidCount || 0) + 1, lastBid: event.bid };
        return next;
      }
      return list;
    });
  }), []);

  const value = useMemo(() => ({ auctions, loading, error, reload }), [auctions, loading, error, reload]);
  return <AuctionsContext.Provider value={value}>{children}</AuctionsContext.Provider>;
}

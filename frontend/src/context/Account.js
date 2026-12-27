import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { users, wallet } from '../services/api';
import { subscribe } from '../services/realtime';
import { money } from '../utils/format';
import { useAuth } from './Auth';
import Won from '../components/Won';

const EMPTY = { balance: 0, bids: [], messages: [], loaded: false };
const AccountContext = createContext();
/** What belongs to the signed-in person: { balance, held, bids, messages, unread, loaded, refresh } */
export const useAccount = () => useContext(AccountContext);

/** Money behind bids that are currently in front, which cannot back another bid. */
const heldBy = (bids) => bids
  .filter((bid) => bid.leading && bid.auctionStatus === 'ACTIVE')
  .reduce((sum, bid) => sum + Number(bid.amount), 0);

export function AccountProvider({ children }) {
  const { user, reload: reloadUser } = useAuth();
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const [data, setData] = useState(EMPTY);
  const [won, setWon] = useState(null);
  const userId = user?.id;
  const current = useRef(userId);
  current.current = userId;

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const [{ balance }, bids, messages] = await Promise.all([wallet.balance(userId), users.bids(userId), users.messages(userId)]);
      if (current.current === userId) setData({ balance: Number(balance), bids, messages, loaded: true });
    } catch {
      // Keep showing what we had; the pages report their own errors
    }
  }, [userId]);

  useEffect(() => {
    setData(EMPTY);
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!userId) return undefined;
    return subscribe('/user/queue/notifications', (event) => {
      refresh();
      const open = () => {
        notification.destroy(event.auctionId);
        navigate(`/auctions/${event.auctionId}`);
      };
      if (event.type === 'OUTBID') {
        // Whoever is looking at the lot can see it happen
        if (window.location.pathname === `/auctions/${event.auctionId}`) return;
        notification.open({
          key: event.auctionId,
          message: "You've been outbid",
          description: `${event.auctionTitle} is now at ${money(event.currentPrice)}.`,
          btn: <Button type="primary" onClick={open}>Bid again</Button>,
          duration: 8,
        });
      } else if (event.type === 'AUCTION_WON') {
        setWon(event);
      } else if (event.type.startsWith('VERIFICATION_')) {
        notification.open({ message: event.message, duration: 8 });
        reloadUser();
      }
    });
  }, [userId, refresh, reloadUser, notification, navigate]);

  const value = useMemo(() => ({
    ...data,
    held: heldBy(data.bids),
    unread: data.messages.filter((message) => !message.read).length,
    refresh,
  }), [data, refresh]);

  return (
    <AccountContext.Provider value={value}>
      {children}
      <Won event={won} onClose={() => setWon(null)} />
    </AccountContext.Provider>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { App } from 'antd';
import { wallet } from '../services/api';
import { useAccount } from '../context/Account';
import { useAuth } from '../context/Auth';
import { money } from '../utils/format';
import { Problem } from '../components/Empty';
import Price from '../components/Price';
import Transactions from '../components/Transactions';

const AMOUNTS = [1000, 5000, 10000, 25000];
const MAX = 1000000;

export default function Wallet() {
  const { user } = useAuth();
  const { balance, held, refresh } = useAccount();
  const { message } = App.useApp();
  const [amount, setAmount] = useState('5000');
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => wallet.transactions(user.id).then((found) => {
    setRows(found);
    setError(null);
  }).catch(setError), [user.id]);
  useEffect(() => { load(); }, [load, balance]);

  const value = Number(amount);
  const valid = value >= 1 && value <= MAX;
  const add = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await wallet.addFunds(user.id, value);
      message.success(`Added ${money(value)}`);
      await refresh();
    } catch (failure) {
      message.error(failure.message);
    }
    setBusy(false);
  };

  return (
    <div className="page stack">
      <section className="purse baize">
        <div>
          <h1 style={{ fontSize: '1.375rem' }}>Wallet</h1>
          <Price className="purse__balance" value={balance} />
          <p className="purse__held">
            {held > 0 ? <><b>{money(held)}</b> is behind bids where you're in front, which leaves <b>{money(Math.max(0, balance - held))}</b> free. It is only taken if you win.</> : 'You pay from here when you win, and get paid here when you sell.'}
          </p>
        </div>
        <form className="bid" onSubmit={add}>
          <div className="bid__chips">
            {AMOUNTS.map((preset) => <button key={preset} type="button" className="bid__chip" aria-pressed={value === preset} onClick={() => setAmount(String(preset))}>{money(preset)}</button>)}
          </div>
          <label className="bid__amount"><span aria-hidden>₹</span><input aria-label="Amount to add in rupees" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ''))} /></label>
          <button className="cta" type="submit" disabled={!valid || busy}>{busy ? 'Adding…' : valid ? `Add ${money(value)}` : `Enter ₹1 to ${money(MAX)}`}</button>
        </form>
      </section>
      <section className="sheet">
        <h2>Transactions</h2>
        {error && !rows ? <Problem error={error} onRetry={load} /> : <Transactions rows={rows || []} loading={!rows} />}
      </section>
    </div>
  );
}

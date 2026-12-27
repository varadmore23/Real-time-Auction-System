import React, { useSyncExternalStore } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge, Dropdown } from 'antd';
import {
  AppstoreOutlined, DashboardOutlined, LogoutOutlined, MoonOutlined, SafetyOutlined, SunOutlined, UserOutlined, WalletOutlined,
} from '@ant-design/icons';
import { useAccount } from '../context/Account';
import { useAuth } from '../context/Auth';
import { useTheme } from '../context/Theme';
import { DEMO } from '../services/config';
import { connectionStatus } from '../services/realtime';
import { PERSONAS } from '../demo/data';
import Paddle from './Paddle';
import Price from './Price';

function DemoNote() {
  const { user, become } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const switchTo = async (persona) => {
    await become(persona.id);
    if (persona.role === 'ADMIN') navigate('/admin');
    else if (pathname === '/admin' || pathname === '/login') navigate('/auctions');
  };
  return (
    <div className="demo-note">
      <div className="demo-note__inner">
        <span><b>Demo.</b> Simulated bidders and play money, running in your browser.</span>
        <div className="demo-note__roles" role="group" aria-label="Look around as">
          {PERSONAS.map((persona) => (
            <button key={persona.id} type="button" aria-pressed={user?.id === persona.id} title={persona.about} onClick={() => switchTo(persona)}>
              {persona.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Connection() {
  const status = useSyncExternalStore(connectionStatus.subscribe, connectionStatus.get);
  return (
    <AnimatePresence>
      {status === 'offline' && (
        <motion.div className="offline" role="status" style={{ x: '-50%' }} initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 120 }}>
          Live updates paused. Reconnecting…
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Shell({ children }) {
  const { user, ready, isAdmin, signOut } = useAuth();
  const { balance, unread, loaded } = useAccount();
  const { mode, toggle } = useTheme();
  const navigate = useNavigate();

  const links = [
    { to: '/auctions', label: 'Auctions', icon: <AppstoreOutlined /> },
    ...(user && !isAdmin ? [{ to: '/dashboard', label: 'My bids', icon: <Badge dot={unread > 0} color="#ffb81c" style={{ boxShadow: 'none' }}><DashboardOutlined className="tabbar__icon" /></Badge>, dot: unread > 0 }] : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: <SafetyOutlined /> }] : []),
    ...(user ? [{ to: '/wallet', label: 'Wallet', icon: <WalletOutlined /> }, { to: '/profile', label: 'Profile', icon: <UserOutlined />, compact: true }] : []),
  ];

  const leave = async () => {
    await signOut();
    navigate('/auctions');
  };

  return (
    <>
      <header className="bar baize">
        <div className="bar__inner">
          <Link to="/auctions" className="wordmark" aria-label="Real-Time Auction, home">
            <Paddle id="house" tone="leader" size={22} />
            Real-Time Auction
          </Link>
          <nav className="bar__nav" aria-label="Main">
            {links.filter((link) => !link.compact).map((link) => (
              <NavLink key={link.to} to={link.to} className="bar__link">
                {({ isActive }) => (
                  <>
                    <Badge dot={link.dot} color="#ffb81c" offset={[4, 0]}><span style={{ color: isActive ? 'var(--chalk)' : 'var(--chalk-muted)', fontSize: 15 }}>{link.label}</span></Badge>
                    {isActive && <motion.span layoutId="bar-marker" className="bar__marker" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="bar__tools">
            {user && loaded && (
              <Link to="/wallet" className="bar__button bar__balance" title="Your wallet"><Price value={balance} /></Link>
            )}
            <button type="button" className="bar__button" onClick={toggle} aria-label={mode === 'dark' ? 'Use light colours' : 'Use dark colours'}>
              {mode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
            </button>
            {user && (
              <Dropdown
                trigger={['click']}
                menu={{ items: [
                  { key: 'who', type: 'group', label: user.username },
                  { key: 'profile', icon: <UserOutlined />, label: 'Profile', onClick: () => navigate('/profile') },
                  { key: 'leave', icon: <LogoutOutlined />, label: 'Sign out', onClick: leave },
                ] }}
              >
                <button type="button" className="bar__button" aria-label="Your account"><Paddle id={user.id} size={32} handle={false} /></button>
              </Dropdown>
            )}
            {!user && ready && <Link to="/login" className="bar__button bar__signin">Sign in</Link>}
          </div>
        </div>
      </header>
      {DEMO && <DemoNote />}
      <main>{children}</main>
      <nav className="tabbar baize" aria-label="Main">
        {(user ? links : [...links, { to: '/login', label: 'Sign in', icon: <UserOutlined /> }]).map((link) => (
          <NavLink key={link.to} to={link.to}>{link.icon}{link.label}</NavLink>
        ))}
      </nav>
      <Connection />
    </>
  );
}

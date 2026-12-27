import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Spin } from 'antd';
import { AccountProvider } from './context/Account';
import { AuctionsProvider } from './context/Auctions';
import { AuthProvider, useAuth } from './context/Auth';
import { ThemeProvider } from './context/Theme';
import Shell from './components/Shell';
import AuctionList from './pages/AuctionList';
import { Admin, AuctionDetail, Dashboard, Profile, Register, SignIn, Wallet } from './pages';

const Loading = () => <div className="page" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}><Spin size="large" /></div>;

/** Pages that need an account send guests to sign in, and bring them back afterwards. */
function Private({ children, admin }) {
  const { user, ready, isAdmin } = useAuth();
  const { pathname } = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (admin && !isAdmin) return <Navigate to="/auctions" replace />;
  return children;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

/** The old separate dashboards for admins now live on one page. */
const DashboardFor = () => (useAuth().isAdmin ? <Navigate to="/admin" replace /> : <Dashboard />);

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter future={{ v7_startTransition: false, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <AuctionsProvider>
            <AccountProvider>
              <ScrollToTop />
              <Shell>
                <Suspense fallback={<Loading />}>
                  <Routes>
                    <Route path="/auctions" element={<AuctionList />} />
                    <Route path="/auctions/:id" element={<AuctionDetail />} />
                    <Route path="/login" element={<SignIn />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/dashboard" element={<Private><DashboardFor /></Private>} />
                    <Route path="/wallet" element={<Private><Wallet /></Private>} />
                    <Route path="/profile" element={<Private><Profile /></Private>} />
                    <Route path="/admin" element={<Private admin><Admin /></Private>} />
                    <Route path="/admin/wallet-management" element={<Navigate to="/admin?tab=money" replace />} />
                    <Route path="*" element={<Navigate to="/auctions" replace />} />
                  </Routes>
                </Suspense>
              </Shell>
            </AccountProvider>
          </AuctionsProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

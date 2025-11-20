import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Dropdown, Avatar } from 'antd';
import {
  DashboardOutlined,
  ShoppingCartOutlined,
  BarChartOutlined,
  UserOutlined,
  LogoutOutlined,
  WalletOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined
} from '@ant-design/icons';
import AuctionList from './pages/AuctionList';
import AdminDashboard from './pages/AdminDashboard';
import EnhancedAdminDashboard from './pages/EnhancedAdminDashboard';
import UserDashboard from './pages/UserDashboard';
import AuctionDetail from './pages/AuctionDetail';
import Profile from './pages/Profile';
import Login from './pages/Login';
import Register from './pages/Register';
import Wallet from './pages/Wallet';
import AdminWalletManagement from './pages/AdminWalletManagement';
import './App.css';

const { Header, Sider, Content } = Layout;

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedKey, setSelectedKey] = useState('dashboard');
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const savedRole = localStorage.getItem('userRole');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
      setUserRole(savedRole);
    }
  }, []);

  useEffect(() => {
    const path = location.pathname;
    if (path === '/' || path === '/dashboard') {
      setSelectedKey('dashboard');
    } else if (path.startsWith('/auctions')) {
      setSelectedKey('auctions');
    } else if (path === '/admin/wallet-management') {
      setSelectedKey('admin-wallet');
    } else if (path === '/admin') {
      setSelectedKey('admin');
    } else if (path === '/profile') {
      setSelectedKey('profile');
    } else if (path === '/wallet') {
      setSelectedKey('wallet');
    }
  }, [location]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('userRole');
    setUser(null);
    setUserRole(null);
  };

  const handleMenuClick = ({ key }) => {
    setSelectedKey(key);
    if (key === 'dashboard') {
      navigate('/dashboard');
    } else if (key === 'auctions') {
      navigate('/auctions');
    } else if (key === 'admin') {
      navigate('/admin');
    } else if (key === 'admin-wallet') {
      navigate('/admin/wallet-management');
    } else if (key === 'profile') {
      navigate('/profile');
    } else if (key === 'wallet') {
      navigate('/wallet');
    }
  };

  const menuItems = [
    {
      key: 'dashboard',
      icon: <DashboardOutlined />,
      label: userRole === 'ADMIN' ? 'System Dashboard' : 'My Dashboard',
    },
    {
      key: 'auctions',
      icon: <ShoppingCartOutlined />,
      label: 'Auctions',
    },
    {
      key: 'wallet',
      icon: <WalletOutlined />,
      label: 'Wallet',
    },
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
    },
  ];

  if (userRole === 'ADMIN') {
    menuItems.push({
      key: 'admin',
      icon: <BarChartOutlined />,
      label: 'Admin Panel',
    });
    menuItems.push({
      key: 'admin-wallet',
      icon: <WalletOutlined />,
      label: 'Wallet Management',
    });
  }

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
      onClick: handleLogout,
    },
  ];

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '0 24px',
        position: 'sticky',
        top: 0,
        zIndex: 1000
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {React.createElement(collapsed ? MenuUnfoldOutlined : MenuFoldOutlined, {
            className: 'trigger',
            onClick: () => setCollapsed(!collapsed),
            style: { color: '#fff', fontSize: '18px', cursor: 'pointer' }
          })}
          <div className="header-logo">
            Real-Time Auction System
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span className="user-welcome">
            Welcome, {user.username} ({userRole})
          </span>
          <Dropdown
            menu={{ items: userMenuItems }}
            placement="bottomRight"
          >
            <Avatar 
              src={user.profileImageUrl} 
              icon={!user.profileImageUrl && <UserOutlined />}
              style={{ cursor: 'pointer' }} 
            />
          </Dropdown>
        </div>
      </Header>
      <Layout>
        <Sider 
          width={220} 
          collapsible
          collapsed={collapsed}
          trigger={null}
          style={{
            overflow: 'auto',
            height: 'calc(100vh - 64px)',
            position: 'sticky',
            top: 64,
            left: 0
          }}
        >
          <Menu
            mode="inline"
            selectedKeys={[selectedKey]}
            style={{ height: '100%', borderRight: 0 }}
            items={menuItems}
            onClick={handleMenuClick}
          />
        </Sider>
        <Layout style={{ padding: '24px' }}>
          <Content
            className="content-wrapper"
          >
            <Routes>
              <Route path="/" element={userRole === 'ADMIN' ? <EnhancedAdminDashboard /> : <UserDashboard />} />
              <Route path="/dashboard" element={userRole === 'ADMIN' ? <EnhancedAdminDashboard /> : <UserDashboard />} />
              <Route path="/auctions" element={<AuctionList />} />
              <Route path="/auctions/:id" element={<AuctionDetail />} />
              <Route path="/admin" element={userRole === 'ADMIN' ? <AdminDashboard /> : <Navigate to="/" replace />} />
              <Route path="/admin/wallet-management" element={userRole === 'ADMIN' ? <AdminWalletManagement /> : <Navigate to="/" replace />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/wallet" element={<Wallet />} />
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="/register" element={<Navigate to="/" replace />} />
            </Routes>
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;

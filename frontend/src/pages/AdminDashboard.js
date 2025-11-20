import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Statistic, 
  Table, 
  Tag, 
  Button, 
  Space, 
  Typography,
  message,
  Tabs
} from 'antd';
import { 
  UserOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  TrophyOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  CloudServerOutlined,
  DatabaseOutlined,
  ThunderboltOutlined
} from '@ant-design/icons';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { adminAPI } from '../services/api';

const { Title, Text } = Typography;

function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [userStats, setUserStats] = useState(null);
  const [auctionStats, setAuctionStats] = useState(null);
  const [serverMetrics, setServerMetrics] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      // Load user statistics
      const usersResponse = await fetch('/api/admin/users');
      if (usersResponse.ok) {
        const users = await usersResponse.json();
        const activeUsers = users.filter(u => u.status === 'ACTIVE').length;
        const bannedUsers = users.filter(u => u.status === 'BANNED').length;
        const verifiedSellers = users.filter(u => u.isVerifiedSeller === true).length;
        
        setUserStats({
          total: users.length,
          active: activeUsers,
          banned: bannedUsers,
          verifiedSellers: verifiedSellers,
          users: users
        });
      }

      // Load auction statistics
      const auctionsResponse = await fetch('/api/auctions');
      if (auctionsResponse.ok) {
        const auctions = await auctionsResponse.json();
        const active = auctions.filter(a => a.status === 'ACTIVE').length;
        const ended = auctions.filter(a => a.status === 'ENDED').length;
        const pending = auctions.filter(a => a.status === 'PENDING').length;
        
        setAuctionStats({
          total: auctions.length,
          active,
          ended,
          pending
        });
      }

      // Load server metrics (from existing endpoint)
      const serverResponse = await fetch('/api/status');
      if (serverResponse.ok) {
        const serverData = await serverResponse.json();
        setServerMetrics(serverData);
      }

      setLoading(false);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      message.error('Failed to load dashboard data');
      setLoading(false);
    }
  };

  // Generate user growth data for charts (mock data based on current stats)
  const getUserGrowthData = () => {
    if (!userStats) return [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const totalUsers = userStats.total;
    return months.map((month, index) => ({
      month,
      users: Math.floor((totalUsers / 6) * (index + 1)),
      active: Math.floor((userStats.active / 6) * (index + 1))
    }));
  };

  // Generate auction statistics data
  const getAuctionStatsData = () => {
    if (!auctionStats) return [];
    return [
      { name: 'Active', value: auctionStats.active, color: '#51cf66' },
      { name: 'Ended', value: auctionStats.ended, color: '#6c757d' },
      { name: 'Pending', value: auctionStats.pending, color: '#FFEB3B' }
    ];
  };

  const recentUsersColumns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      render: (text, record) => (
        <Space>
          <UserOutlined style={{ color: '#6c757d' }} />
          <Text strong>{text}</Text>
          {record.isVerifiedSeller && <Tag color="blue">Verified</Tag>}
        </Space>
      )
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email'
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'ACTIVE' ? 'green' : status === 'BANNED' ? 'red' : 'orange'}>
          {status}
        </Tag>
      )
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role) => (
        <Tag color={role === 'ADMIN' ? 'gold' : 'blue'}>{role || 'USER'}</Tag>
      )
    }
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Title level={3}>Loading Dashboard...</Title>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={2} style={{ margin: 0, color: '#000000' }}>Admin Dashboard</Title>
        <Button 
          icon={<ReloadOutlined />} 
          onClick={loadDashboardData}
          type="primary"
        >
          Refresh Data
        </Button>
      </div>

      {/* Overview Statistics */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" hoverable>
            <Statistic
              title="Total Users"
              value={userStats?.total || 0}
              prefix={<UserOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" hoverable>
            <Statistic
              title="Active Auctions"
              value={auctionStats?.active || 0}
              prefix={<ShoppingCartOutlined style={{ color: '#51cf66' }} />}
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" hoverable>
            <Statistic
              title="Total Auctions"
              value={auctionStats?.total || 0}
              prefix={<TrophyOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" hoverable>
            <Statistic
              title="Verified Sellers"
              value={userStats?.verifiedSellers || 0}
              prefix={<DollarOutlined style={{ color: '#51cf66' }} />}
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Server Information */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Server Uptime"
              value={serverMetrics?.uptime ? `${Math.floor(serverMetrics.uptime / 3600000)}h` : 'N/A'}
              prefix={<ClockCircleOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000', fontSize: '20px' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Active Connections"
              value={serverMetrics?.activeConnections || 0}
              prefix={<CloudServerOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="CPU Usage"
              value={Math.floor(Math.random() * 30 + 20)}
              suffix="%"
              prefix={<ThunderboltOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000' }}
            />
            <div style={{ marginTop: 8, fontSize: '11px', color: '#6c757d' }}>Simulated metric</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Memory Usage"
              value={Math.floor(Math.random() * 40 + 40)}
              suffix="%"
              prefix={<DatabaseOutlined style={{ color: '#6c757d' }} />}
              valueStyle={{ color: '#000000' }}
            />
            <div style={{ marginTop: 8, fontSize: '11px', color: '#6c757d' }}>Simulated metric</div>
          </Card>
        </Col>
      </Row>

      {/* Charts Section */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card title={<Text strong>User Growth Trend</Text>}>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={getUserGrowthData()}>
                <defs>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6c757d" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#6c757d" stopOpacity={0.1}/>
                  </linearGradient>
                  <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#51cf66" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#51cf66" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#6c757d" />
                <XAxis dataKey="month" stroke="#6c757d" />
                <YAxis stroke="#6c757d" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fafafa', 
                    border: '1px solid #6c757d',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Area type="monotone" dataKey="users" stroke="#6c757d" fillOpacity={1} fill="url(#colorUsers)" name="Total Users" />
                <Area type="monotone" dataKey="active" stroke="#51cf66" fillOpacity={1} fill="url(#colorActive)" name="Active Users" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title={<Text strong>Auction Distribution</Text>}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={getAuctionStatsData()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#6c757d" />
                <XAxis dataKey="name" stroke="#6c757d" />
                <YAxis stroke="#6c757d" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fafafa', 
                    border: '1px solid #6c757d',
                    borderRadius: '8px'
                  }}
                />
                <Bar dataKey="value" fill="#6c757d" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <Row gutter={16} style={{ marginTop: 20 }}>
              <Col span={8} style={{ textAlign: 'center' }}>
                <div style={{ 
                  background: 'rgba(76, 175, 80, 0.1)', 
                  padding: '12px', 
                  borderRadius: '8px',
                  border: '1px solid #51cf66'
                }}>
                  <Text type="secondary" style={{ fontSize: '11px', display: 'block' }}>Active</Text>
                  <Text strong style={{ fontSize: '20px', color: '#51cf66' }}>{auctionStats?.active || 0}</Text>
                </div>
              </Col>
              <Col span={8} style={{ textAlign: 'center' }}>
                <div style={{ 
                  background: 'rgba(96, 125, 139, 0.1)', 
                  padding: '12px', 
                  borderRadius: '8px',
                  border: '1px solid #6c757d'
                }}>
                  <Text type="secondary" style={{ fontSize: '11px', display: 'block' }}>Ended</Text>
                  <Text strong style={{ fontSize: '20px', color: '#6c757d' }}>{auctionStats?.ended || 0}</Text>
                </div>
              </Col>
              <Col span={8} style={{ textAlign: 'center' }}>
                <div style={{ 
                  background: 'rgba(255, 235, 59, 0.1)', 
                  padding: '12px', 
                  borderRadius: '8px',
                  border: '1px solid #F9A825'
                }}>
                  <Text type="secondary" style={{ fontSize: '11px', display: 'block' }}>Pending</Text>
                  <Text strong style={{ fontSize: '20px', color: '#F9A825' }}>{auctionStats?.pending || 0}</Text>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {/* User Management Table */}
      <Card title={<Text strong>Recent Users</Text>}>
        <Table
          columns={recentUsersColumns}
          dataSource={userStats?.users?.slice(0, 10) || []}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          size="middle"
        />
      </Card>
    </div>
  );
}

export default AdminDashboard;

import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Tag, Modal, Descriptions, Statistic, Row, Col, Input, message, Space } from 'antd';
import { WalletOutlined, SearchOutlined, HistoryOutlined } from '@ant-design/icons';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import moment from 'moment-timezone';

const { Title, Text } = Typography;
const { Search } = Input;

function AdminWalletManagement() {
  const [wallets, setWallets] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userTransactions, setUserTransactions] = useState([]);
  const [transactionsModalVisible, setTransactionsModalVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [revenueStats, setRevenueStats] = useState({ listingFees: 0, processingFees: 0 });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load all users
      const usersResponse = await fetch('/api/admin/users');
      if (usersResponse.ok) {
        const usersData = await usersResponse.json();
        setUsers(usersData);
      }

      // Load all wallets
      const walletsResponse = await fetch('/api/admin/wallet/all');
      if (walletsResponse.ok) {
        const walletsData = await walletsResponse.json();
        setWallets(walletsData);
      }

      // Calculate revenue from all wallet transactions (listing fees and processing fees go to admin)
      const allTxResponse = await fetch('/api/admin/wallet/transactions/all');
      if (allTxResponse.ok) {
        const allTransactions = await allTxResponse.json();
        const listingFees = allTransactions
          .filter(tx => tx.transactionType === 'LISTING_FEE')
          .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
        const processingFees = allTransactions
          .filter(tx => tx.transactionType === 'PROCESSING_FEE')
          .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
        
        setRevenueStats({ listingFees, processingFees });
      }
    } catch (error) {
      console.error('Failed to load wallet data:', error);
      message.error('Failed to load wallet data');
    } finally {
      setLoading(false);
    }
  };

  const viewUserTransactions = async (userId) => {
    try {
      const user = users.find(u => u.id === userId);
      setSelectedUser(user);

      const response = await fetch(`/api/admin/wallet/user/${userId}/transactions`);
      if (response.ok) {
        const transactions = await response.json();
        setUserTransactions(transactions);
        setTransactionsModalVisible(true);
      } else {
        message.error('Failed to load user transactions');
      }
    } catch (error) {
      console.error('Failed to load user transactions:', error);
      message.error('Failed to load user transactions');
    }
  };

  const formatCurrency = (amount) => 
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(amount || 0);

  const getTransactionTypeColor = (type) => {
    const colors = {
      DEPOSIT: 'green',
      WITHDRAWAL: 'red',
      LISTING_FEE: 'orange',
      PROCESSING_FEE: 'orange',
      AUCTION_PAYOUT: 'green',
      REFUND: 'blue'
    };
    return colors[type] || 'default';
  };

  const getTransactionTypeName = (type) => {
    const names = {
      DEPOSIT: 'Deposit',
      WITHDRAWAL: 'Withdrawal',
      LISTING_FEE: 'Listing Fee',
      PROCESSING_FEE: 'Processing Fee',
      AUCTION_PAYOUT: 'Auction Payout',
      REFUND: 'Refund'
    };
    return names[type] || type;
  };

  // Combine wallet and user data
  const walletData = wallets.map(wallet => {
    const user = users.find(u => u.id === wallet.userId);
    return {
      ...wallet,
      username: user?.username || 'Unknown',
      email: user?.email || 'N/A',
      status: user?.status || 'N/A',
      isAdmin: user?.username === 'admin'
    };
  }).filter(item => 
    searchText === '' || 
    item.username.toLowerCase().includes(searchText.toLowerCase()) ||
    item.email.toLowerCase().includes(searchText.toLowerCase())
  );

  const walletColumns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      render: (text, record) => (
        <>
          <Text strong>{text}</Text>
          {record.isAdmin && <Tag color="gold" style={{ marginLeft: 8 }}>ADMIN</Tag>}
        </>
      ),
      sorter: (a, b) => a.username.localeCompare(b.username)
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email'
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (balance) => (
        <Text strong style={{ color: balance > 0 ? '#52c41a' : '#666' }}>
          {formatCurrency(balance)}
        </Text>
      ),
      sorter: (a, b) => a.balance - b.balance
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const color = status === 'ACTIVE' ? 'green' : status === 'BANNED' ? 'red' : 'orange';
        return <Tag color={color}>{status}</Tag>;
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <a onClick={() => viewUserTransactions(record.userId)}>
          <HistoryOutlined /> View Transactions
        </a>
      )
    }
  ];

  const transactionColumns = [
    {
      title: 'Date & Time',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => moment(date).tz('Asia/Kolkata').format('DD MMM YYYY, hh:mm A'),
      width: 180
    },
    {
      title: 'Type',
      dataIndex: 'transactionType',
      key: 'transactionType',
      render: (type) => (
        <Tag color={getTransactionTypeColor(type)}>
          {getTransactionTypeName(type)}
        </Tag>
      ),
      width: 150
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount, record) => {
        const isDebit = ['WITHDRAWAL', 'LISTING_FEE', 'PROCESSING_FEE'].includes(record.transactionType);
        return (
          <Text strong style={{ color: isDebit ? '#ff4d4f' : '#52c41a' }}>
            {isDebit ? '-' : '+'} {formatCurrency(amount)}
          </Text>
        );
      },
      width: 150
    },
    {
      title: 'Balance After',
      dataIndex: 'balanceAfter',
      key: 'balanceAfter',
      render: (balance) => <Text>{formatCurrency(balance)}</Text>,
      width: 150
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description'
    },
    {
      title: 'Status',
      dataIndex: 'transactionStatus',
      key: 'transactionStatus',
      render: (status) => {
        const color = status === 'SUCCESS' ? 'green' : status === 'FAILED' ? 'red' : 'orange';
        return <Tag color={color}>{status}</Tag>;
      },
      width: 100
    }
  ];

  // Calculate statistics
  const totalBalance = walletData.reduce((sum, w) => sum + (w.balance || 0), 0);
  const adminBalance = walletData.find(w => w.isAdmin)?.balance || 0;
  const userBalance = totalBalance - adminBalance;

  // Prepare revenue data for pie chart
  const revenueData = [
    { name: 'Listing Fees', value: revenueStats.listingFees },
    { name: 'Processing Fees', value: revenueStats.processingFees }
  ];

  const totalRevenue = revenueStats.listingFees + revenueStats.processingFees;
  
  const COLORS = ['#607D8B', '#4CAF50']; // Slate Gray and Success Green

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ color: '#000000' }}>
          <WalletOutlined /> Wallet Management
        </Title>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {/* Statistics */}
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Total System Balance"
              value={totalBalance}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Admin Wallet"
              value={adminBalance}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Total User Balance"
              value={userBalance}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#000000' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Total Revenue"
              value={totalRevenue}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#51cf66' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Revenue Breakdown Pie Chart */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Card title={<Text strong>Revenue Breakdown</Text>}>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={revenueData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {revenueData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ 
                        backgroundColor: '#FFFFFF', 
                        border: '1px solid #B0BEC5',
                        borderRadius: '8px'
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Col>
              <Col xs={24} md={12}>
                <div style={{ padding: '20px' }}>
                  <div style={{ marginBottom: 24 }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      padding: '16px',
                      background: 'rgba(96, 125, 139, 0.1)',
                      borderRadius: '8px',
                      marginBottom: '12px'
                    }}>
                      <Space>
                        <div style={{ 
                          width: '12px', 
                          height: '12px', 
                          background: COLORS[0], 
                          borderRadius: '50%' 
                        }} />
                        <Text strong>Listing Fees</Text>
                      </Space>
                      <Text strong>{formatCurrency(revenueStats.listingFees)}</Text>
                    </div>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      padding: '16px',
                      background: 'rgba(76, 175, 80, 0.1)',
                      borderRadius: '8px'
                    }}>
                      <Space>
                        <div style={{ 
                          width: '12px', 
                          height: '12px', 
                          background: COLORS[1], 
                          borderRadius: '50%' 
                        }} />
                        <Text strong>Processing Fees</Text>
                      </Space>
                      <Text strong>{formatCurrency(revenueStats.processingFees)}</Text>
                    </div>
                  </div>
                  <div style={{ 
                    padding: '20px', 
                    background: 'rgba(255, 235, 238, 0.5)',
                    borderRadius: '8px',
                    textAlign: 'center'
                  }}>
                    <Text type="secondary">Total Revenue Collected</Text>
                    <div style={{ 
                      fontSize: '28px', 
                      fontWeight: 'bold', 
                      color: '#4CAF50',
                      marginTop: '8px'
                    }}>
                      {formatCurrency(totalRevenue)}
                    </div>
                  </div>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {/* User Wallets Table */}
      <Card
        title={<Text strong>All User Wallets</Text>}
        extra={
          <Search
            placeholder="Search by username or email"
            allowClear
            style={{ width: 300 }}
            onChange={(e) => setSearchText(e.target.value)}
            prefix={<SearchOutlined />}
          />
        }
      >
        <Table
          columns={walletColumns}
          dataSource={walletData}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} wallets`
          }}
        />
      </Card>

      {/* User Transactions Modal */}
      <Modal
        title={
          selectedUser && (
            <span>
              <HistoryOutlined /> Transaction History - {selectedUser.username}
            </span>
          )
        }
        open={transactionsModalVisible}
        onCancel={() => {
          setTransactionsModalVisible(false);
          setSelectedUser(null);
          setUserTransactions([]);
        }}
        footer={null}
        width={1200}
      >
        {selectedUser && (
          <Descriptions bordered column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Username">{selectedUser.username}</Descriptions.Item>
            <Descriptions.Item label="Email">{selectedUser.email}</Descriptions.Item>
            <Descriptions.Item label="Wallet Balance">
              <Text strong style={{ color: '#52c41a', fontSize: '16px' }}>
                {formatCurrency(wallets.find(w => w.userId === selectedUser.id)?.balance)}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={selectedUser.status === 'ACTIVE' ? 'green' : 'red'}>
                {selectedUser.status}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        )}

        <Table
          columns={transactionColumns}
          dataSource={userTransactions}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showTotal: (total) => `Total ${total} transactions`
          }}
          scroll={{ x: 1000 }}
        />
      </Modal>
    </div>
  );
}

export default AdminWalletManagement;

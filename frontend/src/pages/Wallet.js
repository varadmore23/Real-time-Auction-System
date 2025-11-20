import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Statistic, Button, Input, message, Table, Tag, Modal } from 'antd';
import { WalletOutlined, PlusOutlined, HistoryOutlined, DollarOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import moment from 'moment-timezone';
import { burstConfetti } from '../components/Confetti';

const { Title, Text } = Typography;
const { TextArea } = Input;

function Wallet() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addFundsModalVisible, setAddFundsModalVisible] = useState(false);
  const [amount, setAmount] = useState('');

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (user) {
      loadWalletData();
    }
  }, [user]);

  const loadWalletData = async () => {
    try {
      setLoading(true);
      
      // Load wallet balance
      const balanceResponse = await fetch(`/api/wallet/balance/${user.id}`);
      if (balanceResponse.ok) {
        const walletData = await balanceResponse.json();
        setWallet(walletData);
      }

      // Load recent transactions
      const transactionsResponse = await fetch(`/api/wallet/transactions/${user.id}`);
      if (transactionsResponse.ok) {
        const transactionsData = await transactionsResponse.json();
        setTransactions(transactionsData);
      }
    } catch (error) {
      console.error('Failed to load wallet data:', error);
      message.error('Failed to load wallet data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddFunds = async () => {
    const numAmount = parseFloat(amount);
    
    if (!amount || numAmount <= 0) {
      message.error('Please enter a valid amount');
      return;
    }

    if (numAmount > 1000000) {
      message.error('Maximum amount is ₹10,00,000');
      return;
    }

    try {
      const response = await fetch(`/api/wallet/add-funds/${user.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: numAmount }),
      });

      if (response.ok) {
        message.success(`₹${numAmount.toLocaleString('en-IN')} added successfully`);
        // Trigger confetti animation
        burstConfetti(document.body, 60);
        setAmount('');
        setAddFundsModalVisible(false);
        loadWalletData();
      } else {
        const error = await response.text();
        message.error(error || 'Failed to add funds');
      }
    } catch (error) {
      console.error('Failed to add funds:', error);
      message.error('Failed to add funds');
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(value || 0);
  };

  const getTransactionTypeColor = (type) => {
    const colors = {
      DEPOSIT: 'green',
      WITHDRAWAL: 'red',
      LISTING_FEE: 'orange',
      PROCESSING_FEE: 'orange',
      AUCTION_PAYOUT: 'green',
      REFUND: 'blue',
    };
    return colors[type] || 'default';
  };

  const getTransactionTypeLabel = (type) => {
    const labels = {
      DEPOSIT: 'Deposit',
      WITHDRAWAL: 'Withdrawal',
      LISTING_FEE: 'Listing Fee',
      PROCESSING_FEE: 'Processing Fee',
      AUCTION_PAYOUT: 'Auction Payout',
      REFUND: 'Refund',
    };
    return labels[type] || type;
  };

  const columns = [
    {
      title: 'Date & Time',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => moment(date).tz('Asia/Kolkata').format('DD MMM YYYY, hh:mm A'),
      width: 180,
    },
    {
      title: 'Type',
      dataIndex: 'transactionType',
      key: 'transactionType',
      render: (type) => (
        <Tag color={getTransactionTypeColor(type)}>
          {getTransactionTypeLabel(type)}
        </Tag>
      ),
      width: 150,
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
      width: 150,
    },
    {
      title: 'Balance After',
      dataIndex: 'balanceAfter',
      key: 'balanceAfter',
      render: (balance) => <Text>{formatCurrency(balance)}</Text>,
      width: 150,
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Status',
      dataIndex: 'transactionStatus',
      key: 'transactionStatus',
      render: (status) => {
        const color = status === 'SUCCESS' ? 'green' : status === 'FAILED' ? 'red' : 'orange';
        return <Tag color={color}>{status}</Tag>;
      },
      width: 100,
    },
  ];

  if (!user) {
    return null;
  }

  return (
    <div style={{ padding: '24px', background: '#f0f2f5', minHeight: '100vh' }}>
      <Row gutter={[24, 24]}>
        <Col span={24}>
          <Title level={2}>
            <WalletOutlined /> My Wallet
          </Title>
        </Col>

        {/* Wallet Balance Card */}
        <Col xs={24} sm={24} md={12} lg={8}>
          <Card>
            <Statistic
              title="Current Balance"
              value={wallet?.balance || 0}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#3f8600', fontSize: '32px' }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              size="large"
              style={{ marginTop: 16 }}
              block
              onClick={() => setAddFundsModalVisible(true)}
            >
              Add Funds
            </Button>
          </Card>
        </Col>

        {/* Transaction Summary Cards */}
        <Col xs={24} sm={12} md={12} lg={8}>
          <Card>
            <Statistic
              title="Total Deposits"
              value={transactions.filter(t => t.transactionType === 'DEPOSIT').reduce((sum, t) => sum + t.amount, 0)}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} md={12} lg={8}>
          <Card>
            <Statistic
              title="Total Fees Paid"
              value={transactions.filter(t => ['LISTING_FEE', 'PROCESSING_FEE'].includes(t.transactionType)).reduce((sum, t) => sum + t.amount, 0)}
              precision={2}
              prefix="₹"
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>

        {/* Transactions Table */}
        <Col span={24}>
          <Card
            title={
              <span>
                <HistoryOutlined /> Transaction History
              </span>
            }
            extra={
              <Text type="secondary">
                {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
              </Text>
            }
          >
            <Table
              columns={columns}
              dataSource={transactions}
              rowKey="id"
              loading={loading}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total) => `Total ${total} transactions`,
              }}
              scroll={{ x: 1000 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Add Funds Modal */}
      <Modal
        title="Add Funds to Wallet"
        open={addFundsModalVisible}
        onOk={handleAddFunds}
        onCancel={() => {
          setAddFundsModalVisible(false);
          setAmount('');
        }}
        okText="Add Funds"
      >
        <div style={{ marginTop: 16 }}>
          <Text strong>Enter Amount (₹)</Text>
          <Input
            type="number"
            placeholder="Enter amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            prefix="₹"
            size="large"
            style={{ marginTop: 8 }}
            min={1}
            max={1000000}
          />
          <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
            Minimum: ₹1 | Maximum: ₹10,00,000
          </Text>
          <Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
            Funds will be instantly added to your wallet.
          </Text>
        </div>
      </Modal>
    </div>
  );
}

export default Wallet;

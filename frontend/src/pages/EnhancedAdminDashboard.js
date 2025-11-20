import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Typography, 
  Statistic, 
  Table, 
  Tag, 
  Button, 
  Space,
  Progress,
  Tabs,
  List,
  message,
  Modal,
  Descriptions,
  Input,
  Select,
  Badge,
  Tooltip,
  InputNumber,
  Alert,
  Image
} from 'antd';
import { 
  CloudServerOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  ReloadOutlined,
  PlayCircleOutlined,
  UserOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  FireOutlined,
  StopOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  CheckOutlined,
  UnlockOutlined,
  BellOutlined,
  IdcardOutlined,
  EyeOutlined,
  FlagOutlined,
  DeleteOutlined,
  PictureOutlined
} from '@ant-design/icons';
import { adminAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import moment from 'moment';
import VerifiedBadge from '../components/VerifiedBadge';
import WebSocketService from '../services/websocket';
import GradientCard from "../components/GradientCard"; 
import { gradientThemes } from "../constants/gradientThemes";


const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { confirm } = Modal;
const { Option } = Select;
const { TextArea } = Input;

// Wallet Transactions Tab Component
function WalletTransactionsTab() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadTransactions();
  }, []);

  const loadTransactions = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/wallet/transactions/all');
      if (response.ok) {
        const data = await response.json();
        setTransactions(data);
      }
    } catch (error) {
      console.error('Failed to load wallet transactions:', error);
    } finally {
      setLoading(false);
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

  const columns = [
    {
      title: 'Date & Time (IST)',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date) => moment(date).tz('Asia/Kolkata').format('DD MMM YYYY, hh:mm:ss A'),
      sorter: (a, b) => moment(a.createdAt).unix() - moment(b.createdAt).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Type',
      dataIndex: 'transactionType',
      key: 'transactionType',
      render: (type) => <Tag color={getTransactionTypeColor(type)}>{type}</Tag>,
      filters: [
        { text: 'Deposit', value: 'DEPOSIT' },
        { text: 'Withdrawal', value: 'WITHDRAWAL' },
        { text: 'Listing Fee', value: 'LISTING_FEE' },
        { text: 'Processing Fee', value: 'PROCESSING_FEE' },
        { text: 'Auction Payout', value: 'AUCTION_PAYOUT' },
        { text: 'Refund', value: 'REFUND' },
      ],
      onFilter: (value, record) => record.transactionType === value,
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
      sorter: (a, b) => a.amount - b.amount,
    },
    {
      title: 'Balance After',
      dataIndex: 'balanceAfter',
      key: 'balanceAfter',
      render: (balance) => formatCurrency(balance),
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
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={transactions}
      rowKey="id"
      loading={loading}
      pagination={{
        pageSize: 20,
        showSizeChanger: true,
        showTotal: (total) => `Total ${total} transactions`,
      }}
      scroll={{ x: 1200 }}
    />
  );
}

function EnhancedAdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState(null);
  const [auctions, setAuctions] = useState([]);
  const [users, setUsers] = useState([]);
  const [recentBids, setRecentBids] = useState([]);
  const [activeTab, setActiveTab] = useState('1');
  const [refreshInterval, setRefreshInterval] = useState(10000); // 10 seconds default
  const [userStatusFilter, setUserStatusFilter] = useState(null);
  const [suspensionModalVisible, setSuspensionModalVisible] = useState(false);
  const [banModalVisible, setBanModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [suspensionHours, setSuspensionHours] = useState(24);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [banReason, setBanReason] = useState('');
  const [verifications, setVerifications] = useState([]);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState(null);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifyAction, setVerifyAction] = useState(null); // 'verified' or 'rejected'
  const [reports, setReports] = useState([]);
  const [reportStatusFilter, setReportStatusFilter] = useState(null);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewAction, setReviewAction] = useState(null); // 'reviewed' or 'rejected'
  const [sellerInfoMap, setSellerInfoMap] = useState({}); // Map of sellerId -> seller info
  const [imageVerifications, setImageVerifications] = useState([]);
  const [imageVerifyModalVisible, setImageVerifyModalVisible] = useState(false);
  const [selectedImageVerification, setSelectedImageVerification] = useState(null);
  const [imageVerifyNotes, setImageVerifyNotes] = useState('');
  const [imageVerifyAction, setImageVerifyAction] = useState(null); // 'approve' or 'reject'

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, refreshInterval);
    connectWebSocket();
    return () => {
      clearInterval(interval);
      WebSocketService.disconnect();
    };
  }, [refreshInterval]);

  const connectWebSocket = async () => {
    try {
      await WebSocketService.connect();
      
      // Subscribe to auction updates for real-time refresh
      WebSocketService.subscribeToAllAuctions((update) => {
        if (update.type === 'BID_UPDATE' || update.type === 'AUCTION_UPDATE' || update.type === 'AUCTION_DELETED') {
          loadDashboardData(); // Refresh dashboard data
        }
      });
      
      // Subscribe to server status updates
      WebSocketService.subscribeToServerStatus((status) => {
        setSystemStatus(status);
      });
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
    }
  };

  const loadDashboardData = async () => {
    try {
      // Load system status (priority)
      const statusResponse = await fetch('/api/admin/status');
      if (statusResponse.ok) {
        const status = await statusResponse.json();
        setSystemStatus(status);
      }

      // Load auctions (priority)
      const auctionsResponse = await fetch('/api/auctions');
      if (auctionsResponse.ok) {
        const auctionsData = await auctionsResponse.json();
        setAuctions(auctionsData);
        
        // Load seller verification info for auctions
        const sellerIds = [...new Set(auctionsData.map(a => a.sellerId))];
        const sellerInfoPromises = sellerIds.map(async (sellerId) => {
          try {
            const response = await fetch(`/api/users/?{sellerId}`);
            if (response.ok) {
              const seller = await response.json();
              return { sellerId, seller };
            }
          } catch (error) {
            console.error(`Failed to load seller info for ?{sellerId}:`, error);
          }
          return null;
        });
        
        const sellerInfos = await Promise.all(sellerInfoPromises);
        const infoMap = {};
        sellerInfos.forEach(info => {
          if (info) {
            infoMap[info.sellerId] = info.seller;
          }
        });
        setSellerInfoMap(infoMap);

        // Load recent bids from all auctions
        const bidsPromises = auctionsData.slice(0, 5).map(auction =>
          fetch(`/api/auctions/?{auction.id}/bids`)
            .then(res => res.ok ? res.json() : [])
            .catch(() => [])
        );
        const bidsArrays = await Promise.all(bidsPromises);
        const allBids = bidsArrays.flat();
        setRecentBids(allBids.sort((a, b) => 
          new Date(b.timestamp) - new Date(a.timestamp)
        ).slice(0, 10));
      }

      // Load users (always load for statistics, but refresh when tab is active)
      try {
        const usersData = await adminAPI.getUsers(userStatusFilter);
        setUsers(usersData);
      } catch (error) {
        console.error('Failed to load users:', error);
        // Fallback to /api/users if admin endpoint fails
        try {
          const fallbackResponse = await fetch('/api/users');
          if (fallbackResponse.ok) {
            const fallbackUsers = await fallbackResponse.json();
            setUsers(fallbackUsers.map(u => ({
              id: u.id,
              username: u.username,
              email: u.email,
              status: u.status || 'ACTIVE',
              createdAt: u.createdAt
            })));
          }
        } catch (fallbackError) {
          console.error('Failed to load users from fallback endpoint:', fallbackError);
        }
      }

      // Load verifications (only if on verification tab)
      if (activeTab === '5') {
        try {
          const verificationsData = await adminAPI.getVerifications();
          setVerifications(verificationsData);
        } catch (error) {
          console.error('Failed to load verifications:', error);
        }
      }

      // Load reports (only if on reports tab)
      if (activeTab === '8') {
        try {
          const reportsData = await adminAPI.getReports(reportStatusFilter);
          setReports(reportsData);
        } catch (error) {
          console.error('Failed to load reports:', error);
        }
      }

      // Load image verifications (only if on image verifications tab)
      if (activeTab === '9') {
        try {
          const imageVerificationsData = await adminAPI.getImageVerifications();
          setImageVerifications(imageVerificationsData);
        } catch (error) {
          console.error('Failed to load image verifications:', error);
        }
      }

      setLoading(false);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setLoading(false);
    }
  };

  const handleEndAuction = (auctionId, auctionTitle) => {
    confirm({
      title: 'End Auction Early?',
      icon: <ExclamationCircleOutlined />,
      content: `Are you sure you want to end "?{auctionTitle}" before its scheduled end time?`,
      okText: 'Yes, End Auction',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const response = await fetch(`/api/admin/auctions/?{auctionId}/end`, {
            method: 'POST',
          });
          
          if (response.ok) {
            message.success('Auction ended successfully');
            loadDashboardData();
          } else {
            message.error('Failed to end auction');
          }
        } catch (error) {
          console.error('Error ending auction:', error);
          message.error('Failed to end auction');
        }
      },
    });
  };

  const handleConfirmAuctionEnd = async (auctionId, auctionTitle) => {
    confirm({
      title: 'Confirm Auction End?',
      icon: <CheckCircleOutlined />,
      content: `Confirm that "?{auctionTitle}" has ended and declare the winner?`,
      okText: 'Yes, Confirm',
      okType: 'primary',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await adminAPI.confirmAuctionEnd(auctionId);
          if (result.success) {
            message.success('Auction end confirmed');
            loadDashboardData();
          } else {
            message.error(result.message || 'Failed to confirm auction end');
          }
        } catch (error) {
          console.error('Error confirming auction end:', error);
          message.error('Failed to confirm auction end');
        }
      },
    });
  };

  const handleForceDeleteAuction = (auctionId, auctionTitle) => {
    confirm({
      title: 'Force Delete Flagged Auction?',
      icon: <DeleteOutlined />,
      content: `Permanently delete flagged auction "?{auctionTitle}"? This action cannot be undone.`,
      okText: 'Yes, Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await adminAPI.forceDeleteAuction(auctionId);
          if (result.success) {
            message.success('Flagged auction deleted successfully');
            loadDashboardData();
          } else {
            message.error(result.message || 'Failed to delete auction');
          }
        } catch (error) {
          console.error('Error force deleting auction:', error);
          message.error('Failed to delete auction');
        }
      },
    });
  };

  const handleSuspendUser = () => {
    if (!selectedUser) return;
    
    confirm({
      title: 'Suspend User?',
      icon: <WarningOutlined />,
      content: `Suspend "?{selectedUser.username}" for ?{suspensionHours} hours?`,
      okText: 'Yes, Suspend',
      okType: 'warning',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await adminAPI.suspendUser(selectedUser.id, suspensionHours, suspensionReason);
          if (result.success) {
            message.success(`User suspended for ?{suspensionHours} hours`);
            setSuspensionModalVisible(false);
            setSelectedUser(null);
            setSuspensionHours(24);
            setSuspensionReason('');
            loadDashboardData();
          } else {
            message.error(result.message || 'Failed to suspend user');
          }
        } catch (error) {
          console.error('Error suspending user:', error);
          message.error('Failed to suspend user');
        }
      },
    });
  };

  const handleBanUser = () => {
    if (!selectedUser || !banReason.trim()) {
      message.warning('Please enter a ban reason');
      return;
    }
    
    confirm({
      title: 'Ban User?',
      icon: <CloseCircleOutlined />,
      content: `Permanently ban "?{selectedUser.username}"?`,
      okText: 'Yes, Ban',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await adminAPI.banUser(selectedUser.id, banReason);
          if (result.success) {
            message.success('User banned');
            setBanModalVisible(false);
            setSelectedUser(null);
            setBanReason('');
            loadDashboardData();
          } else {
            message.error(result.message || 'Failed to ban user');
          }
        } catch (error) {
          console.error('Error banning user:', error);
          message.error('Failed to ban user');
        }
      },
    });
  };

  const handleUnbanUser = async (userId, username) => {
    confirm({
      title: 'Unban User?',
      icon: <UnlockOutlined />,
      content: `Unban "?{username}"?`,
      okText: 'Yes, Unban',
      okType: 'primary',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await adminAPI.unbanUser(userId);
          if (result.success) {
            message.success('User unbanned');
            loadDashboardData();
          } else {
            message.error(result.message || 'Failed to unban user');
          }
        } catch (error) {
          console.error('Error unbanning user:', error);
          message.error('Failed to unban user');
        }
      },
    });
  };

  const handleVerifyUser = (verification, action) => {
    setSelectedVerification(verification);
    setVerifyAction(action);
    setVerifyNotes('');
    setVerifyModalVisible(true);
  };

  const confirmVerifyUser = async () => {
    if (!selectedVerification || !verifyAction) return;
    
    const adminUser = JSON.parse(localStorage.getItem('user'));
    if (!adminUser || !adminUser.id) {
      message.error('Admin user not found');
      return;
    }

    try {
      const result = await adminAPI.verifyUser(
        selectedVerification.id,
        adminUser.id,
        verifyAction,
        verifyNotes
      );
      
      if (result.success) {
        message.success(`Verification ?{verifyAction} successfully`);
        setVerifyModalVisible(false);
        setSelectedVerification(null);
        setVerifyNotes('');
        setVerifyAction(null);
        loadDashboardData();
      } else {
        message.error(result.message || 'Failed to verify user');
      }
    } catch (error) {
      console.error('Error verifying user:', error);
      message.error(error.response?.data?.message || 'Failed to verify user');
    }
  };

  const handleReviewReport = (report, action) => {
    setSelectedReport(report);
    setReviewAction(action);
    setReviewNotes('');
    setReviewModalVisible(true);
  };

  const confirmReviewReport = async () => {
    if (!selectedReport || !reviewAction) return;
    
    const adminUser = JSON.parse(localStorage.getItem('user'));
    if (!adminUser || !adminUser.id) {
      message.error('Admin user not found');
      return;
    }

    try {
      const result = await adminAPI.reviewReport(
        selectedReport.id,
        adminUser.id,
        reviewAction,
        reviewNotes
      );
      
      if (result.success) {
        message.success(`Report ?{reviewAction} successfully`);
        setReviewModalVisible(false);
        setSelectedReport(null);
        setReviewNotes('');
        setReviewAction(null);
        loadDashboardData();
      } else {
        message.error(result.message || 'Failed to review report');
      }
    } catch (error) {
      console.error('Error reviewing report:', error);
      message.error(error.response?.data?.message || 'Failed to review report');
    }
  };

  const handleImageVerification = async () => {
    if (!selectedImageVerification || !imageVerifyAction) return;
    
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const adminId = user.id;
      
      if (imageVerifyAction === 'approve') {
        await adminAPI.approveImageVerification(
          selectedImageVerification.auctionId,
          adminId,
          imageVerifyNotes
        );
        message.success('Image verification approved and listing fee charged');
      } else {
        await adminAPI.rejectImageVerification(
          selectedImageVerification.auctionId,
          adminId,
          imageVerifyNotes || 'Image rejected by admin'
        );
        message.success('Image verification rejected');
      }
      
      setImageVerifyModalVisible(false);
      setSelectedImageVerification(null);
      setImageVerifyNotes('');
      setImageVerifyAction(null);
      loadDashboardData();
    } catch (error) {
      console.error('Failed to process image verification:', error);
      
      // Handle specific error for insufficient funds
      const errorData = error.response?.data;
      if (errorData?.error === 'INSUFFICIENT_FUNDS_FOR_LISTING_FEE') {
        Modal.error({
          title: 'Insufficient User Balance',
          content: 'User does not have enough balance to pay the listing fee. The auction will remain pending until the user adds funds to their wallet.',
        });
      } else {
        message.error(errorData?.message || 'Failed to process image verification');
      }
    }
  };

  const handleTriggerElection = async () => {
    try {
      const response = await fetch('/api/admin/election/trigger', {
        method: 'POST',
      });
      
      if (response.ok) {
        message.success('Coordinator election triggered');
        setTimeout(loadDashboardData, 2000);
      } else {
        message.error('Failed to trigger election');
      }
    } catch (error) {
      console.error('Error triggering election:', error);
      message.error('Failed to trigger election');
    }
  };

  const serverColumns = [
    {
      title: 'Server ID',
      dataIndex: 'serverId',
      key: 'serverId',
      render: (id, record) => {
        const isCoordinator = record.isCoordinator !== undefined ? record.isCoordinator : record.coordinator;
        return (
          <Space>
            <CloudServerOutlined />
            <Text strong>Server {id}</Text>
            {isCoordinator && <Tag color="gold">COORDINATOR</Tag>}
          </Space>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'isHealthy',
      key: 'status',
      render: (healthy, record) => {
        const isHealthy = record.isHealthy !== undefined ? record.isHealthy : record.healthy;
        return (
          <Tag color={isHealthy ? 'green' : 'red'} icon={isHealthy ? <CheckCircleOutlined /> : <StopOutlined />}>
            {isHealthy ? 'HEALTHY' : 'OFFLINE'}
          </Tag>
        );
      },
    },
    {
      title: 'Logical Clock',
      dataIndex: 'logicalClock',
      key: 'logicalClock',
      render: (clock) => <Tag color="blue">{clock}</Tag>,
    },
    {
      title: 'Uptime',
      dataIndex: 'uptime',
      key: 'uptime',
      render: (uptime) => {
        const hours = Math.floor(uptime / 3600000);
        const minutes = Math.floor((uptime % 3600000) / 60000);
        return <Text>{hours}h {minutes}m</Text>;
      },
    },
    {
      title: 'Active Connections',
      dataIndex: 'activeConnections',
      key: 'activeConnections',
      render: (connections) => <Tag>{connections}</Tag>,
    },
  ];

  const auctionColumns = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      render: (title, record) => (
        <Space direction="vertical" size="small">
          <Space>
            <Text strong>{title}</Text>
            {sellerInfoMap[record.sellerId] && (
              <VerifiedBadge 
                isVerified={sellerInfoMap[record.sellerId].isVerifiedSeller || false}
                verificationStatus={sellerInfoMap[record.sellerId].verificationStatus || 'pending'}
              />
            )}
          </Space>
          <Text type="secondary" style={{ fontSize: '12px' }}>{record.description}</Text>
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        const colors = { 'ACTIVE': 'green', 'ENDED': 'red', 'PENDING': 'orange' };
        const isExpired = status === 'ACTIVE' && moment().isAfter(moment(record.endTime));
        return (
          <Space>
            {record.isFlagged && <Tag color="red" icon={<FlagOutlined />}>Flagged</Tag>}
            <Tag color={colors[status]}>{status}</Tag>
            {isExpired && <Tag color="orange">Needs Confirmation</Tag>}
          </Space>
        );
      },
    },
    {
      title: 'Current Price',
      dataIndex: 'currentPrice',
      key: 'currentPrice',
      render: (price) => <Text strong style={{ color: '#1890ff' }}>₹{price}</Text>,
    },
    {
      title: 'Time Remaining',
      dataIndex: 'endTime',
      key: 'endTime',
      render: (endTime, record) => {
        if (record.status === 'ENDED') return <Tag color="red">Ended</Tag>;
        
        const now = moment();
        const end = moment(endTime);
        const duration = moment.duration(end.diff(now));
        
        if (duration.asMilliseconds() <= 0) {
          return <Tag color="red">Expired</Tag>;
        }
        
        const hours = Math.floor(duration.asHours());
        const minutes = duration.minutes();
        return <Tag color="blue">{hours}h {minutes}m</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => {
        const isExpired = record.status === 'ACTIVE' && moment().isAfter(moment(record.endTime));
        return (
        <Space>
          <Button 
            type="link" 
            size="small"
            onClick={() => navigate(`/auctions/${record.id}`)}
          >
            View
          </Button>
            {record.status === 'ACTIVE' && !isExpired && (
            <Button 
              type="link" 
              danger 
              size="small"
              icon={<StopOutlined />}
              onClick={() => handleEndAuction(record.id, record.title)}
            >
              End Now
            </Button>
            )}
            {isExpired && (
              <Button 
                type="link" 
                size="small"
                icon={<CheckOutlined />}
                onClick={() => handleConfirmAuctionEnd(record.id, record.title)}
              >
                Confirm End
              </Button>
            )}
            {record.isFlagged && (
              <Button 
                type="link" 
                danger
                size="small"
                icon={<DeleteOutlined />}
                onClick={() => handleForceDeleteAuction(record.id, record.title)}
              >
                Force Delete
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  const userColumns = [
    {
      title: 'Username',
      dataIndex: 'username',
      key: 'username',
      sorter: (a, b) => a.username.localeCompare(b.username),
      render: (username, record) => (
        <Space>
          <UserOutlined />
          <Text strong>{username}</Text>
          <VerifiedBadge 
            isVerified={record.isVerifiedSeller} 
            verificationStatus={record.verificationStatus}
          />
          {record.status === 'BANNED' && <Tag color="red" icon={<StopOutlined />}>BANNED</Tag>}
          {record.suspendedUntil && moment(record.suspendedUntil).isAfter(moment()) && (
            <Tag color="orange">SUSPENDED</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      filters: [
        { text: 'ACTIVE', value: 'ACTIVE' },
        { text: 'INACTIVE', value: 'INACTIVE' },
        { text: 'BANNED', value: 'BANNED' },
      ],
      onFilter: (value, record) => record.status === value,
      render: (status) => {
        const colors = { 'ACTIVE': 'green', 'INACTIVE': 'orange', 'BANNED': 'red' };
        return <Tag color={colors[status]}>{status}</Tag>;
      },
    },
    {
      title: 'Suspension Info',
      key: 'suspension',
      render: (_, record) => {
        if (record.suspendedUntil && moment(record.suspendedUntil).isAfter(moment())) {
          return (
            <Space direction="vertical" size="small">
              <Text type="secondary" style={{ fontSize: '12px' }}>
                Until: {moment(record.suspendedUntil).format('MMM DD, YYYY HH:mm')}
              </Text>
              {record.suspensionReason && (
                <Text type="secondary" style={{ fontSize: '11px' }}>
                  {record.suspensionReason}
                </Text>
              )}
            </Space>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: 'Joined',
      dataIndex: 'createdAt',
      key: 'createdAt',
      sorter: (a, b) => moment(a.createdAt) - moment(b.createdAt),
      render: (date) => moment(date).format('MMM DD, YYYY'),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => {
        const isSuspended = record.suspendedUntil && moment(record.suspendedUntil).isAfter(moment());
        const isBanned = record.status === 'BANNED';
        
        return (
          <Space>
            {!isBanned && (
              <>
                <Button 
                  type="link" 
                  size="small"
                  danger={isSuspended}
                  onClick={() => {
                    setSelectedUser(record);
                    setSuspensionModalVisible(true);
                  }}
                >
                  {isSuspended ? 'Extend Suspension' : 'Suspend'}
                </Button>
                <Button 
                  type="link" 
                  size="small"
                  danger
                  onClick={() => {
                    setSelectedUser(record);
                    setBanModalVisible(true);
                  }}
                >
                  Ban
                </Button>
              </>
            )}
            {isBanned && (
              <Button 
                type="link" 
                size="small"
                onClick={() => handleUnbanUser(record.id, record.username)}
              >
                Unban
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  const getHealthPercentage = () => {
    if (!systemStatus?.servers) return 0;
    const healthy = systemStatus.servers.filter(s => s.isHealthy !== undefined ? s.isHealthy : s.healthy).length;
    return (healthy / systemStatus.servers.length) * 100;
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <Title level={2}>
          <CloudServerOutlined style={{ marginRight: '12px' }} />
          Admin Dashboard
        </Title>
        <Space>
          <Select
            value={refreshInterval}
            onChange={setRefreshInterval}
            style={{ width: 120 }}
            size="small"
          >
            <Option value={1000}>1s</Option>
            <Option value={5000}>5s</Option>
            <Option value={10000}>10s</Option>
            <Option value={30000}>30s</Option>
          </Select>
          <Button 
            icon={<ReloadOutlined />} 
            onClick={loadDashboardData}
            loading={loading}
          >
            Refresh
          </Button>
        </Space>
      </div>

      {/* System Health Overview */}
      {/* <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <Title level={2}>
          <CloudServerOutlined style={{ marginRight: '12px' }} />
          Admin Dashboard
        </Title>
        <Space>
          <Select
            value={refreshInterval}
            onChange={setRefreshInterval}
            style={{ width: 120 }}
            size="small"
          >
            <Option value={1000}>1s</Option>
            <Option value={5000}>5s</Option>
            <Option value={10000}>10s</Option>
            <Option value={30000}>30s</Option>
          </Select>
          <Button 
            icon={<ReloadOutlined />} 
            onClick={loadDashboardData}
            loading={loading}
          >
            Refresh
          </Button>
        </Space>
      </div> */}

      {/* System Health Overview */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <GradientCard
            icon={ShoppingCartOutlined}
            title="Total Auctions"
            value={auctions.length}
            badge="ALL TIME"
            {...gradientThemes.purple}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <GradientCard
            icon={FireOutlined}
            title="Active Auctions"
            value={auctions.filter(a => a.status === 'ACTIVE').length}
            badge="LIVE NOW"
            {...gradientThemes.pink}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <GradientCard
            icon={UserOutlined}
            title="Total Users"
            value={users.length}
            badge="REGISTERED"
            {...gradientThemes.blue}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <GradientCard
            icon={DollarOutlined}
            title="Platform Revenue"
            value={`₹${(auctions.filter(a => a.status === 'ENDED').length * 50).toLocaleString()}`}
            badge="REVENUE"
            {...gradientThemes.orange}
          />
        </Col>
      </Row>

      {/* Detailed Views */}
      <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="Server Status" key="1">
            <Table
              columns={serverColumns}
              dataSource={systemStatus?.servers || []}
              loading={loading}
              rowKey="serverId"
              pagination={false}
            />
          </TabPane>

          <TabPane tab="Auction Management" key="2">
            <Table
              columns={auctionColumns}
              dataSource={auctions}
              loading={loading}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </TabPane>

          <TabPane tab="Recent Bids" key="3">
            <List
              loading={loading}
              dataSource={recentBids}
              locale={{ emptyText: 'No recent bids' }}
              renderItem={bid => (
                <List.Item>
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>Bid: ₹{bid.amount}</Text>
                        <Tag color="blue">Server {bid.serverId}</Tag>
                        <Tag>Clock: {bid.logicalTimestamp}</Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Space>
                          <Text type="secondary">Auction:</Text>
                          <Text code>{bid.auctionId}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Bidder:</Text>
                          <Text code>{bid.bidderId}</Text>
                          {bid.bidderName && <Text>({bid.bidderName})</Text>}
                        </Space>
                        <Text type="secondary">
                          {moment(bid.timestamp).format('MMM DD, YYYY HH:mm:ss')}
                        </Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane 
            tab={
              <span>
                Users
                {userStatusFilter && (
                  <Tag color="blue" style={{ marginLeft: 8 }}>{userStatusFilter}</Tag>
                )}
              </span>
            } 
            key="4"
          >
            <Space style={{ marginBottom: 16 }}>
              <Text strong>Filter by Status:</Text>
              <Select
                style={{ width: 150 }}
                placeholder="All Statuses"
                allowClear
                value={userStatusFilter}
                onChange={(value) => {
                  setUserStatusFilter(value);
                  loadDashboardData();
                }}
              >
                <Option value="ACTIVE">ACTIVE</Option>
                <Option value="INACTIVE">INACTIVE</Option>
                <Option value="BANNED">BANNED</Option>
              </Select>
            </Space>
            <Table
              columns={userColumns}
              dataSource={users}
              loading={loading}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </TabPane>

          <TabPane 
            tab={
              <span>
                <IdcardOutlined /> Seller Verification
                {verifications.filter(v => v.verificationStatus === 'pending').length > 0 && (
                  <Badge 
                    count={verifications.filter(v => v.verificationStatus === 'pending').length} 
                    overflowCount={99} 
                    style={{ marginLeft: 8 }} 
                  />
                )}
              </span>
            } 
            key="5"
          >
            <List
              loading={loading}
              dataSource={verifications}
              locale={{ emptyText: 'No verification requests' }}
              renderItem={verification => (
                <List.Item
                  actions={[
                    verification.verificationStatus === 'pending' && (
                    <Space>
                        <Button 
                          type="primary"
                          icon={<CheckOutlined />}
                          onClick={() => handleVerifyUser(verification, 'verified')}
                        >
                          Verify
                        </Button>
                        <Button 
                          danger
                          icon={<CloseCircleOutlined />}
                          onClick={() => handleVerifyUser(verification, 'rejected')}
                        >
                          Reject
                        </Button>
                    </Space>
                  ),
                    verification.verificationStatus === 'verified' && (
                      <Tag color="green">Verified</Tag>
                    ),
                    verification.verificationStatus === 'rejected' && (
                      <Tag color="red">Rejected</Tag>
                    )
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{verification.username}</Text>
                        <Tag color={
                          verification.verificationStatus === 'verified' ? 'green' :
                          verification.verificationStatus === 'rejected' ? 'red' : 'orange'
                        }>
                          {verification.verificationStatus?.toUpperCase() || 'PENDING'}
                        </Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        <Space>
                          <Text type="secondary">Email:</Text>
                          <Text>{verification.email}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Submitted:</Text>
                          <Text>{moment(verification.createdAt).format('MMM DD, YYYY HH:mm')}</Text>
                        </Space>
                        {verification.verificationNotes && (
                          <Space>
                            <Text type="secondary">Notes:</Text>
                            <Text>{verification.verificationNotes}</Text>
                          </Space>
                        )}
                        <Space wrap>
                          {verification.idFrontUrl && (
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => {
                                Modal.info({
                                  title: 'ID Front',
                                  width: 800,
                                  content: <Image src={verification.idFrontUrl} alt="ID Front" style={{ width: '100%' }} />
                                });
                              }}
                            >
                              View ID Front
                            </Button>
                          )}
                          {verification.idBackUrl && (
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => {
                                Modal.info({
                                  title: 'ID Back',
                                  width: 800,
                                  content: <Image src={verification.idBackUrl} alt="ID Back" style={{ width: '100%' }} />
                                });
                              }}
                            >
                              View ID Back
                            </Button>
                          )}
                          {verification.selfieWithIdUrl && (
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => {
                                Modal.info({
                                  title: 'Selfie with ID',
                                  width: 800,
                                  content: <Image src={verification.selfieWithIdUrl} alt="Selfie" style={{ width: '100%' }} />
                                });
                              }}
                            >
                              View Selfie
                            </Button>
                          )}
                        </Space>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane 
            tab={
              <span>
                <FlagOutlined /> Reported Auctions
                {reports.filter(r => r.status === 'pending').length > 0 && (
                  <Badge 
                    count={reports.filter(r => r.status === 'pending').length} 
                    overflowCount={99} 
                    style={{ marginLeft: 8 }} 
                  />
                )}
              </span>
            } 
            key="8"
          >
            <Space style={{ marginBottom: 16 }}>
              <Text strong>Filter by Status:</Text>
              <Select
                style={{ width: 150 }}
                placeholder="All Statuses"
                allowClear
                value={reportStatusFilter}
                onChange={(value) => {
                  setReportStatusFilter(value);
                  loadDashboardData();
                }}
              >
                <Option value="pending">Pending</Option>
                <Option value="reviewed">Reviewed</Option>
                <Option value="rejected">Rejected</Option>
              </Select>
            </Space>
            <List
              loading={loading}
              dataSource={reports}
              locale={{ emptyText: 'No reports' }}
              renderItem={report => (
                <List.Item
                  actions={[
                    report.status === 'pending' && (
                      <Space>
                        <Button 
                          type="primary"
                          icon={<CheckOutlined />}
                          onClick={() => handleReviewReport(report, 'reviewed')}
                        >
                          Review
                        </Button>
                        <Button 
                          danger
                          icon={<CloseCircleOutlined />}
                          onClick={() => handleReviewReport(report, 'rejected')}
                        >
                          Reject
                        </Button>
                      </Space>
                    ),
                    report.status === 'reviewed' && (
                      <Tag color="green">Reviewed</Tag>
                    ),
                    report.status === 'rejected' && (
                      <Tag color="red">Rejected</Tag>
                    )
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{report.auctionTitle || 'Unknown Auction'}</Text>
                        <Tag color={
                          report.status === 'reviewed' ? 'green' :
                          report.status === 'rejected' ? 'red' : 'orange'
                        }>
                          {report.status?.toUpperCase() || 'PENDING'}
                        </Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        <Space>
                          <Text type="secondary">Reported by:</Text>
                          <Text>{report.reporterUsername || 'Unknown'}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Seller:</Text>
                          <Text>{report.sellerUsername || 'Unknown'}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Reason:</Text>
                          <Text>{report.reason}</Text>
                        </Space>
                        {report.evidenceUrl && (
                          <Space>
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => {
                                Modal.info({
                                  title: 'Evidence',
                                  width: 800,
                                  content: <Image src={report.evidenceUrl} alt="Evidence" style={{ width: '100%' }} />
                                });
                              }}
                            >
                              View Evidence
                            </Button>
                          </Space>
                        )}
                        <Space>
                          <Text type="secondary">Reported:</Text>
                          <Text>{moment(report.createdAt).format('MMM DD, YYYY HH:mm')}</Text>
                        </Space>
                        {report.adminNotes && (
                          <Space>
                            <Text type="secondary">Admin Notes:</Text>
                            <Text>{report.adminNotes}</Text>
                          </Space>
                        )}
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane 
            tab={
              <span>
                <PictureOutlined /> Image Verifications
                {imageVerifications.filter(v => v.imageValidationStatus === 'pending').length > 0 && (
                  <Badge count={imageVerifications.filter(v => v.imageValidationStatus === 'pending').length} overflowCount={99} style={{ marginLeft: 8 }} />
                )}
              </span>
            } 
            key="9"
          >
            <List
              loading={loading}
              dataSource={imageVerifications}
              locale={{ emptyText: 'No image verifications' }}
              renderItem={verification => (
                <List.Item
                  actions={[
                    verification.imageValidationStatus === 'pending' && (
                      <>
                        <Button 
                          size="small" 
                          type="primary"
                          icon={<CheckOutlined />}
                          onClick={() => {
                            setSelectedImageVerification(verification);
                            setImageVerifyAction('approve');
                            setImageVerifyModalVisible(true);
                          }}
                        >
                          Approve
                        </Button>
                        <Button 
                          size="small" 
                          danger
                          icon={<CloseCircleOutlined />}
                          onClick={() => {
                            setSelectedImageVerification(verification);
                            setImageVerifyAction('reject');
                            setImageVerifyModalVisible(true);
                          }}
                        >
                          Reject
                        </Button>
                      </>
                    ),
                    verification.imageValidationStatus === 'approved' && (
                      <Tag color="green">Approved</Tag>
                    ),
                    verification.imageValidationStatus === 'rejected' && (
                      <Tag color="red">Rejected</Tag>
                    ),
                    verification.imageValidationStatus === 'flagged' && (
                      <Tag color="orange">Flagged</Tag>
                    )
                  ]}
                >
                  <List.Item.Meta
                    avatar={
                      <Image
                        width={80}
                        height={80}
                        src={verification.imageUrl}
                        fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgeHANwDrkl1AuO+pmgAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAwqADAAQAAAABAAAAwwAAAAD9b/HnAAAHlklEQVR4Ae3dP3Ik1RnG4W+FgYxN"
                        style={{ objectFit: 'cover', borderRadius: 4 }}
                      />
                    }
                    title={
                      <Space>
                        <Text strong>{verification.title}</Text>
                        {verification.isStockImage && <Tag color="blue">Stock Image</Tag>}
                        {verification.isDuplicate && <Tag color="red">Duplicate</Tag>}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Space>
                          <Text type="secondary">Auction ID:</Text>
                          <Text code>{verification.auctionId?.substring(0, 8)}...</Text>
                          <Text type="secondary">Seller:</Text>
                          <Text>{verification.sellerUsername || verification.sellerId?.substring(0, 8)}</Text>
                        </Space>
                        {verification.reverseMatches && verification.reverseMatches.length > 0 && (
                          <Text type="secondary">
                            Found {verification.reverseMatches.length} similar image(s)
                          </Text>
                        )}
                        {verification.imageValidationNotes && (
                          <Text type="secondary">Notes: {verification.imageValidationNotes}</Text>
                        )}
                        {verification.validatedAt && (
                          <Text type="secondary">
                            Validated: {moment(verification.validatedAt).format('MMM DD, YYYY HH:mm:ss')}
                          </Text>
                        )}
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>
          
          <TabPane tab="Wallet Transactions" key="10">
            <WalletTransactionsTab />
          </TabPane>
        </Tabs>
      </Card>

      {/* Suspension Modal */}
      <Modal
        title={`Suspend User: ?{selectedUser?.username}`}
        open={suspensionModalVisible}
        onOk={handleSuspendUser}
        onCancel={() => {
          setSuspensionModalVisible(false);
          setSelectedUser(null);
          setSuspensionHours(24);
          setSuspensionReason('');
        }}
        okText="Suspend"
        okType="warning"
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <Text strong>Suspension Duration:</Text>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              value={suspensionHours}
              onChange={setSuspensionHours}
            >
              <Option value={24}>24 Hours</Option>
              <Option value={168}>1 Week (168 Hours)</Option>
              <Option value={720}>1 Month (720 Hours)</Option>
            </Select>
            <InputNumber
              style={{ width: '100%', marginTop: 8 }}
              placeholder="Or enter custom hours"
              min={1}
              max={8760}
              value={suspensionHours}
              onChange={setSuspensionHours}
            />
          </div>
          <div>
            <Text strong>Reason:</Text>
            <TextArea
              style={{ marginTop: 8 }}
              rows={3}
              placeholder="Enter suspension reason..."
              value={suspensionReason}
              onChange={(e) => setSuspensionReason(e.target.value)}
            />
          </div>
        </Space>
      </Modal>

      {/* Ban Modal */}
      <Modal
        title={`Ban User: ?{selectedUser?.username}`}
        open={banModalVisible}
        onOk={handleBanUser}
        onCancel={() => {
          setBanModalVisible(false);
          setSelectedUser(null);
          setBanReason('');
        }}
        okText="Ban User"
        okType="danger"
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <Text strong>Ban Reason:</Text>
            <TextArea
              style={{ marginTop: 8 }}
              rows={3}
              placeholder="Enter ban reason..."
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
            />
          </div>
        </Space>
      </Modal>

      {/* Verification Modal */}
      <Modal
        title={
          verifyAction === 'verified' 
            ? `Verify Seller: ?{selectedVerification?.username}` 
            : `Reject Verification: ?{selectedVerification?.username}`
        }
        open={verifyModalVisible}
        onOk={confirmVerifyUser}
        onCancel={() => {
          setVerifyModalVisible(false);
          setSelectedVerification(null);
          setVerifyNotes('');
          setVerifyAction(null);
        }}
        okText={verifyAction === 'verified' ? 'Verify' : 'Reject'}
        okType={verifyAction === 'verified' ? 'primary' : 'danger'}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          {verifyAction === 'rejected' && (
            <div>
              <Text strong>Rejection Reason:</Text>
              <TextArea
                style={{ marginTop: 8 }}
                rows={3}
                placeholder="Enter reason for rejection..."
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
              />
            </div>
          )}
          {verifyAction === 'verified' && (
            <div>
              <Text strong>Notes (Optional):</Text>
              <TextArea
                style={{ marginTop: 8 }}
                rows={3}
                placeholder="Add any notes..."
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
              />
            </div>
          )}
          {selectedVerification && (
            <div>
              <Text strong>Documents:</Text>
              <Space wrap style={{ marginTop: 8 }}>
                {selectedVerification.idFrontUrl && (
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => {
                      Modal.info({
                        title: 'ID Front',
                        width: 800,
                        content: <Image src={selectedVerification.idFrontUrl} alt="ID Front" style={{ width: '100%' }} />
                      });
                    }}
                  >
                    View ID Front
                  </Button>
                )}
                {selectedVerification.idBackUrl && (
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => {
                      Modal.info({
                        title: 'ID Back',
                        width: 800,
                        content: <Image src={selectedVerification.idBackUrl} alt="ID Back" style={{ width: '100%' }} />
                      });
                    }}
                  >
                    View ID Back
                  </Button>
                )}
                {selectedVerification.selfieWithIdUrl && (
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => {
                      Modal.info({
                        title: 'Selfie with ID',
                        width: 800,
                        content: <Image src={selectedVerification.selfieWithIdUrl} alt="Selfie" style={{ width: '100%' }} />
                      });
                    }}
                  >
                    View Selfie
                  </Button>
                )}
              </Space>
            </div>
          )}
        </Space>
      </Modal>

      {/* Review Report Modal */}
      <Modal
        title={
          reviewAction === 'reviewed' 
            ? `Review Report: ?{selectedReport?.auctionTitle}` 
            : `Reject Report: ?{selectedReport?.auctionTitle}`
        }
        open={reviewModalVisible}
        onOk={confirmReviewReport}
        onCancel={() => {
          setReviewModalVisible(false);
          setSelectedReport(null);
          setReviewNotes('');
          setReviewAction(null);
        }}
        okText={reviewAction === 'reviewed' ? 'Mark as Reviewed' : 'Reject Report'}
        okType={reviewAction === 'reviewed' ? 'primary' : 'danger'}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          {selectedReport && (
            <>
              <div>
                <Text strong>Reported by:</Text>
                <Text style={{ marginLeft: 8 }}>{selectedReport.reporterUsername}</Text>
              </div>
              <div>
                <Text strong>Seller:</Text>
                <Text style={{ marginLeft: 8 }}>{selectedReport.sellerUsername}</Text>
              </div>
              <div>
                <Text strong>Reason:</Text>
                <Text style={{ marginLeft: 8, display: 'block', marginTop: 4 }}>
                  {selectedReport.reason}
                </Text>
              </div>
              {selectedReport.evidenceUrl && (
                <div>
                  <Text strong>Evidence:</Text>
                  <Image
                    src={selectedReport.evidenceUrl}
                    alt="Evidence"
                    style={{ width: '100%', marginTop: 8 }}
                    preview
                  />
                </div>
              )}
            </>
          )}
          <div>
            <Text strong>Admin Notes:</Text>
            <TextArea
              style={{ marginTop: 8 }}
              rows={3}
              placeholder="Enter admin notes..."
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
            />
          </div>
        </Space>
      </Modal>

      {/* Image Verification Modal */}
      <Modal
        title={
          imageVerifyAction === 'approve' 
            ? `Approve Image: ${selectedImageVerification?.title}` 
            : `Reject Image: ${selectedImageVerification?.title}`
        }
        open={imageVerifyModalVisible}
        onOk={handleImageVerification}
        onCancel={() => {
          setImageVerifyModalVisible(false);
          setSelectedImageVerification(null);
          setImageVerifyNotes('');
          setImageVerifyAction(null);
        }}
        okText={imageVerifyAction === 'approve' ? 'Approve' : 'Reject'}
        okType={imageVerifyAction === 'approve' ? 'primary' : 'danger'}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          {selectedImageVerification && (
            <>
              {imageVerifyAction === 'approve' && (
                <Alert
                  message="Listing Fee Information"
                  description={
                    <div>
                      <p><strong>Listing Fee:</strong> {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
                        selectedImageVerification.startingPrice < 5000 ? 25 : 100
                      )}</p>
                      <p style={{ marginTop: 8, fontSize: '12px', color: '#666' }}>
                        This fee will be deducted from the seller's wallet upon approval.
                        Items under ₹5,000 = ₹25 | Items ₹5,000+ = ₹100
                      </p>
                    </div>
                  }
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}
              <div>
                <Text strong>Image:</Text>
                <Image
                  src={selectedImageVerification.imageUrl}
                  alt={selectedImageVerification.title}
                  style={{ width: '100%', marginTop: 8, borderRadius: 4 }}
                />
              </div>
              {selectedImageVerification.reverseMatches && selectedImageVerification.reverseMatches.length > 0 && (
                <div>
                  <Text strong>Reverse Search Matches:</Text>
                  <Text style={{ marginLeft: 8 }}>{selectedImageVerification.reverseMatches.length} found</Text>
                </div>
              )}
              <div>
                <Text strong>Notes:</Text>
                <TextArea
                  style={{ marginTop: 8 }}
                  rows={3}
                  placeholder={imageVerifyAction === 'approve' ? 'Add approval notes (optional)...' : 'Enter rejection reason...'}
                  value={imageVerifyNotes}
                  onChange={(e) => setImageVerifyNotes(e.target.value)}
                />
              </div>
            </>
          )}
        </Space>
      </Modal>
    </div>
  );
}

export default EnhancedAdminDashboard;


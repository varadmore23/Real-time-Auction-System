import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Statistic, List, Tag, Button, Tabs, Space, message, notification, Badge } from 'antd';
import { 
  TrophyOutlined, 
  DollarOutlined, 
  FireOutlined, 
  ClockCircleOutlined,
  ShoppingCartOutlined,
  CheckCircleOutlined,
  UserOutlined,
  MessageOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { auctionAPI, userAPI } from '../services/api';
import websocketService from '../services/websocket';
import moment from 'moment';

const { Title, Text } = Typography;
const { TabPane } = Tabs;

function UserDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [myAuctions, setMyAuctions] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [wonAuctions, setWonAuctions] = useState([]);
  const [userMessages, setUserMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState('1');

  useEffect(() => {
    loadUserData();
    
    // Connect to WebSocket and listen for winner notifications
    const user = JSON.parse(localStorage.getItem('user'));
    if (user && user.id) {
      websocketService.connect().then(() => {
        // Subscribe to user-specific notifications
        websocketService.subscribe(`/user/${user.id}/queue/notifications`, (data) => {
          if (data.type === 'AUCTION_WON') {
            // Show notification
            notification.success({
              message: 'Congratulations! You Won an Auction!',
              description: data.message || `You won the auction: ${data.auctionTitle}`,
              duration: 10,
              placement: 'topRight',
            });
            
            // Reload won auctions
            loadWonAuctions();
          } else if (data.type === 'REPORT_ACCEPTED' || data.type === 'REPORT_REJECTED') {
            // Reload messages when report is reviewed
            loadUserMessages();
            notification.info({
              message: 'Report Update',
              description: data.message,
              duration: 5,
              placement: 'topRight',
            });
          }
        });
        
        // Also subscribe to general notifications topic
        websocketService.subscribe(`/topic/user/${user.id}/notifications`, (data) => {
          if (data.type === 'AUCTION_WON') {
            notification.success({
              message: 'Congratulations! You Won an Auction!',
              description: data.message || `You won the auction: ${data.auctionTitle}`,
              duration: 10,
              placement: 'topRight',
            });
            
            loadWonAuctions();
          }
        });
      }).catch(error => {
        console.error('Failed to connect to WebSocket:', error);
      });
    }
    
    return () => {
      // Cleanup subscriptions on unmount
      const user = JSON.parse(localStorage.getItem('user'));
      if (user) {
        websocketService.unsubscribe(`/user/${user.id}/queue/notifications`);
        websocketService.unsubscribe(`/topic/user/${user.id}/notifications`);
      }
    };
  }, []);
  
  const loadWonAuctions = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) return;
      
      const wonAuctionsResponse = await fetch(`/api/users/${user.id}/won-auctions`);
      if (wonAuctionsResponse.ok) {
        const wonAuctions = await wonAuctionsResponse.json();
        setWonAuctions(wonAuctions);
      }
    } catch (error) {
      console.error('Failed to load won auctions:', error);
    }
  };

  const loadUserData = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) return;

      // Load user's auctions
      const userAuctionsResponse = await fetch(`/api/auctions/seller/${user.id}`);
      if (userAuctionsResponse.ok) {
        const userAuctions = await userAuctionsResponse.json();
        setMyAuctions(userAuctions);
      }

      // Load user's bids
      const userBidsResponse = await fetch(`/api/users/${user.id}/bids`);
      if (userBidsResponse.ok) {
        const userBids = await userBidsResponse.json();
        setMyBids(userBids);
      }

      // Load won auctions using dedicated endpoint
      await loadWonAuctions();

      // Load user messages
      await loadUserMessages();

      setLoading(false);
    } catch (error) {
      console.error('Failed to load user data:', error);
      message.error('Failed to load dashboard data');
      setLoading(false);
    }
  };

  const loadUserMessages = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) return;
      
      const messages = await userAPI.getMessages(user.id);
      setUserMessages(messages);
      
      const unreadData = await userAPI.getUnreadCount(user.id);
      setUnreadCount(unreadData.unreadCount || 0);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const handleMarkAsRead = async (messageId) => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) return;
      
      await userAPI.markMessageAsRead(user.id, messageId);
      await loadUserMessages(); // Reload messages
      message.success('Message marked as read');
    } catch (error) {
      console.error('Failed to mark message as read:', error);
      message.error('Failed to mark message as read');
    }
  };

  const getStatusTag = (status) => {
    const statusColors = {
      'ACTIVE': 'green',
      'ENDED': 'red',
      'PENDING': 'orange',
    };
    return <Tag color={statusColors[status] || 'default'}>{status}</Tag>;
  };

  const getTimeRemaining = (endTime) => {
    const now = moment();
    const end = moment(endTime);
    const duration = moment.duration(end.diff(now));

    if (duration.asMilliseconds() <= 0) {
      return <Tag color="red">Ended</Tag>;
    }

    const hours = Math.floor(duration.asHours());
    const minutes = duration.minutes();

    return (
      <Tag icon={<ClockCircleOutlined />} color="blue">
        {hours}h {minutes}m left
      </Tag>
    );
  };

  const totalBidAmount = myBids.reduce((sum, bid) => sum + parseFloat(bid.amount || 0), 0);
  const activeBids = myBids.filter(bid => {
    // This is simplified - in production you'd check if auction is still active
    return true;
  }).length;

  return (
    <div>
      <Title level={2}>
        <UserOutlined style={{ marginRight: '12px' }} />
        My Dashboard
      </Title>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="My Auctions"
              value={myAuctions.length}
              prefix={<ShoppingCartOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Bids Placed"
              value={myBids.length}
              prefix={<FireOutlined />}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Auctions Won"
              value={wonAuctions.length}
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Bid Amount"
              value={totalBidAmount.toFixed(2)}
              prefix={<DollarOutlined />}
              precision={2}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Tabs for different views */}
      <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="My Auctions" key="1">
            <List
              loading={loading}
              dataSource={myAuctions}
              locale={{ emptyText: 'You haven\'t created any auctions yet' }}
              renderItem={auction => (
                <List.Item
                  actions={[
                    <Button 
                      type="link" 
                      onClick={() => navigate(`/auctions/${auction.id}`)}
                    >
                      View Details
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{auction.title}</Text>
                        {getStatusTag(auction.status)}
                        {auction.status === 'ACTIVE' && getTimeRemaining(auction.endTime)}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Text>{auction.description}</Text>
                        <Space>
                          <Text type="secondary">Starting Price:</Text>
                          <Text strong>₹{auction.startingPrice}</Text>
                          <Text type="secondary">Current Price:</Text>
                          <Text strong style={{ color: '#1890ff' }}>₹{auction.currentPrice}</Text>
                        </Space>
                        <Text type="secondary">
                          Created: {moment(auction.createdAt).format('MMM DD, YYYY HH:mm')}
                        </Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane tab="My Bids" key="2">
            <List
              loading={loading}
              dataSource={myBids}
              locale={{ emptyText: 'You haven\'t placed any bids yet' }}
              renderItem={bid => (
                <List.Item
                  actions={[
                    <Button 
                      type="link" 
                      onClick={() => navigate(`/auctions/${bid.auctionId}`)}
                    >
                      View Auction
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>Bid Amount: ₹{bid.amount}</Text>
                        <Tag color="blue">Server {bid.serverId}</Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Space>
                          <Text type="secondary">Auction ID:</Text>
                          <Text code>{bid.auctionId}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Placed:</Text>
                          <Text>{moment(bid.timestamp).format('MMM DD, YYYY HH:mm:ss')}</Text>
                        </Space>
                        <Space>
                          <Text type="secondary">Logical Clock:</Text>
                          <Tag>{bid.logicalTimestamp}</Tag>
                        </Space>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane tab="Won Auctions" key="3">
            <List
              loading={loading}
              dataSource={wonAuctions}
              locale={{ emptyText: 'You haven\'t won any auctions yet' }}
              renderItem={auction => (
                <List.Item
                  actions={[
                    <Button 
                      type="primary" 
                      icon={<CheckCircleOutlined />}
                      onClick={() => navigate(`/auctions/${auction.id}`)}
                    >
                      View Details
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    avatar={<TrophyOutlined style={{ fontSize: '32px', color: '#faad14' }} />}
                    title={
                      <Space>
                        <Text strong>{auction.title}</Text>
                        <Tag color="gold">WON</Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Text>{auction.description}</Text>
                        <Space>
                          <Text type="secondary">Winning Bid:</Text>
                          <Text strong style={{ color: '#52c41a', fontSize: '16px' }}>
                            ?{auction.winningBid?.amount}
                          </Text>
                        </Space>
                        <Text type="secondary">
                          Won on: {moment(auction.endTime).format('MMM DD, YYYY HH:mm')}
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
                <MessageOutlined />
                Messages
                {unreadCount > 0 && (
                  <Badge count={unreadCount} overflowCount={99} style={{ marginLeft: 8 }} />
                )}
              </span>
            } 
            key="4"
          >
            <List
              loading={loading}
              dataSource={userMessages}
              locale={{ emptyText: 'No messages' }}
              renderItem={msg => (
                <List.Item
                  style={{
                    backgroundColor: msg.read ? '#fafafa' : '#f0f7ff',
                    padding: '16px',
                    marginBottom: '8px',
                    borderRadius: '8px',
                    border: msg.read ? '1px solid #e8e8e8' : '1px solid #6c757d'
                  }}
                  actions={[
                    !msg.read && (
                      <Button 
                        type="link" 
                        size="small"
                        onClick={() => handleMarkAsRead(msg.id)}
                      >
                        Mark as Read
                      </Button>
                    ),
                    msg.auctionId && (
                      <Button 
                        type="link" 
                        size="small"
                        onClick={() => navigate(`/auctions/${msg.auctionId}`)}
                      >
                        View Auction
                      </Button>
                    )
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{msg.subject}</Text>
                        <Tag color={
                          msg.status === 'REVIEWED' || msg.status === 'ACCEPTED' ? 'green' :
                          msg.status === 'REJECTED' ? 'red' : 'orange'
                        }>
                          {msg.status}
                        </Tag>
                        {!msg.read && <Badge dot />}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        <Text>{msg.content}</Text>
                        <Space>
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            {moment(msg.createdAt).format('MMM DD, YYYY HH:mm')}
                          </Text>
                        </Space>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
}

export default UserDashboard;



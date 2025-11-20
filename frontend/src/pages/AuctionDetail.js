import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Card, 
  Button, 
  InputNumber, 
  List, 
  Typography, 
  Tag, 
  Space, 
  Statistic, 
  Row, 
  Col, 
  message,
  Descriptions,
  Avatar,
  Image,
  Modal,
  Input,
  Upload,
  Alert
} from 'antd';
import { UserOutlined, ClockCircleOutlined, DollarOutlined, PictureOutlined, FlagOutlined, UploadOutlined } from '@ant-design/icons';
import { auctionAPI } from '../services/api';
import WebSocketService from '../services/websocket';
import moment from 'moment';
import CountdownTimer from '../components/CountdownTimer';
import StatusBadge from '../components/StatusBadge';
import VerifiedBadge from '../components/VerifiedBadge';

const { Title, Text } = Typography;

function AuctionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState(0);
  const [placingBid, setPlacingBid] = useState(false);
  const [logicalTimestamp, setLogicalTimestamp] = useState(0);
  const [connected, setConnected] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportEvidence, setReportEvidence] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [sellerInfo, setSellerInfo] = useState(null);

  // Currency formatter
  const formatCurrency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);

  useEffect(() => {
    if (id) {
      loadAuction();
      loadBids();
      connectWebSocket();

      // Refresh auction data every 5 seconds
      const interval = setInterval(() => {
        loadAuction();
        loadBids();
      }, 5000);

      return () => {
        clearInterval(interval);
        WebSocketService.unsubscribeFromAuction(id);
      };
    }
  }, [id]);

  const loadAuction = async () => {
    try {
      const data = await auctionAPI.getAuction(id);
      if (data) {
        setAuction(data);
        // Set initial bid amount to minimum (current price + 1)
        setBidAmount(parseFloat(data.currentPrice) + 1);
        
        // Load seller info for verification badge
        if (data.sellerId) {
          try {
            const sellerResponse = await fetch(`/api/users/${data.sellerId}`);
            if (sellerResponse.ok) {
              const seller = await sellerResponse.json();
              setSellerInfo(seller);
            }
          } catch (error) {
            console.error('Failed to load seller info:', error);
          }
        }
        
        setLoading(false);
      } else {
        message.error('Auction not found');
        setLoading(false);
      }
    } catch (error) {
      console.error('Failed to load auction:', error);
      message.error('Failed to load auction');
      setLoading(false);
    }
  };

  const loadBids = async () => {
    try {
      const data = await auctionAPI.getBids(id);
      setBids(data);
    } catch (error) {
      console.error('Failed to load bids:', error);
    }
  };

  const connectWebSocket = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) {
        console.log('No user found, skipping WebSocket connection');
        return;
      }

      await WebSocketService.connect();
      setConnected(true);
      
      // Subscribe to auction updates for real-time notifications
      WebSocketService.subscribeToAuction(id, (update) => {
        console.log('Received auction update:', update);
        
        if (update.type === 'BID_UPDATE') {
          setBids(prev => [update.bid, ...prev]);
          setAuction(prev => ({...prev, currentPrice: update.bid.amount}));
          setLogicalTimestamp(update.logicalTimestamp);
          message.info(`New bid placed: $?{update.bid.amount}`);
        } else if (update.type === 'AUCTION_UPDATE') {
          setAuction(update.auction);
          setLogicalTimestamp(update.logicalTimestamp);
        }
      });

      // Subscribe to personal bid responses
      WebSocketService.subscribeToAuctionUpdates(id, user.id, (response) => {
        console.log('Bid response:', response);
        if (response.type === 'BID_PLACED') {
          setLogicalTimestamp(response.logicalTimestamp);
        } else if (response.type === 'BID_ERROR') {
          message.error(response.error);
        }
      });
      
      // Subscribe to user notifications
      WebSocketService.subscribeToUserNotifications(user.id, (notification) => {
        console.log('Received notification:', notification);
        if (notification.type === 'REPORT_ACCEPTED' || notification.type === 'REPORT_REJECTED') {
          message.info(notification.message);
        }
      });

    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      setConnected(false);
    }
  };

  const isAuctionEnded = () => {
    if (auction.status !== 'ACTIVE') return true;
    return moment().isAfter(moment(auction.endTime));
  };

  const handlePlaceBid = async () => {
    // Check if auction has ended
    if (isAuctionEnded()) {
      message.error('This auction has ended. No more bids can be placed.');
      return;
    }

    // Get current user from localStorage
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
      message.error('Please login to place a bid');
      return;
    }

    // Prevent admin from bidding
    if (user.username === 'admin' || user.role === 'ADMIN') {
      message.error('Admin cannot place bids on auctions');
      return;
    }

    // Validate bidder is not the auction creator
    // Convert both to strings for comparison since UUIDs might be serialized differently
    const userIdStr = String(user.id);
    const sellerIdStr = String(auction.sellerId);
    
    if (userIdStr === sellerIdStr) {
      message.error('You cannot bid on your own auction');
      return;
    }

    // Validate bid amount
    const currentPrice = parseFloat(auction.currentPrice);
    const maxBid = currentPrice + 1000;
    
    if (bidAmount <= currentPrice) {
      message.error(`Bid amount must be higher than current price (${formatCurrency(currentPrice)})`);
      return;
    }

    if (bidAmount > maxBid) {
      message.error(`Bid amount cannot exceed ${formatCurrency(maxBid)} (maximum increment of ₹1000)`);
      return;
    }

    setPlacingBid(true);
    
    try {
      // Always use REST API for reliability
      const bidData = {
        bidderId: user.id,
        amount: bidAmount
      };
      
      const response = await auctionAPI.placeBid(id, bidData);
      
      if (response) {
        setBids(prev => [response, ...prev]);
        setAuction(prev => ({...prev, currentPrice: bidAmount}));
        setLogicalTimestamp(response.logicalTimestamp || logicalTimestamp + 1);
        // Set next minimum bid to new current price + 1
        setBidAmount(bidAmount + 1);
        message.success('Bid placed successfully!');
      }
      setPlacingBid(false);
    } catch (error) {
      console.error('Failed to place bid:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to place bid. Please try again.';
      message.error(errorMessage);
      
      // If it's a safety lock error, reload auction to update UI state
      if (errorMessage.includes('flagged and the seller is unverified')) {
        loadAuction();
      }
      
      setPlacingBid(false);
    }
  };

  const handleReportAuction = async () => {
    if (!reportReason.trim()) {
      message.error('Please provide a reason for reporting this auction');
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user.id) {
      message.error('Please login to report an auction');
      return;
    }

    setSubmittingReport(true);
    try {
      await auctionAPI.reportAuction(id, user.id, reportReason, reportEvidence);
      message.success('Auction reported successfully. Admin will review your report.');
      setReportModalVisible(false);
      setReportReason('');
      setReportEvidence(null);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to report auction';
      message.error(errorMessage);
    } finally {
      setSubmittingReport(false);
    }
  };

  // Removed old getTimeRemaining function - now using CountdownTimer component

  // Check if auction is unsafe (flagged AND seller unverified)
  const isAuctionUnsafe = () => {
    if (!auction || !sellerInfo) return false;
    return auction.isFlagged === true && 
           (sellerInfo.isVerifiedSeller === false || sellerInfo.isVerifiedSeller === null);
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!auction) {
    return <div>Auction not found</div>;
  }

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card>
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <Title level={2} style={{ margin: 0, color: '#333333' }}>{auction.title}</Title>
                <Space>
                  {auction.isFlagged && (
                    <Tag color="red" icon={<FlagOutlined />}>Flagged</Tag>
                  )}
                  <StatusBadge status={auction.status} />
                </Space>
              </div>
              
              {sellerInfo && (
                <div>
                  <Space>
                    <Text type="secondary">Seller:</Text>
                    <VerifiedBadge 
                      isVerified={sellerInfo.isVerifiedSeller || false}
                      verificationStatus={sellerInfo.verificationStatus || 'pending'}
                      showText={true}
                    />
                  </Space>
                </div>
              )}
              
              <div style={{ 
                padding: '16px',
                background: '#FFEBEE',
                borderRadius: '12px',
                border: '1px solid #B0BEC5'
              }}>
                <CountdownTimer endTime={auction.endTime} size="large" />
              </div>

              {auction.imageUrl ? (
                <div style={{ 
                  textAlign: 'center',
                  background: '#f5f5f5',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '1px solid #B0BEC5'
                }}>
                  <Image
                    src={auction.imageUrl}
                    alt={auction.title}
                    style={{ maxWidth: '100%', maxHeight: '500px', objectFit: 'contain' }}
                    fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23B0BEC5' width='100' height='100'/%3E%3Ctext fill='%23fff' x='50%25' y='50%25' text-anchor='middle' dy='.3em' font-family='sans-serif' font-size='14'%3EImage Not Available%3C/text%3E%3C/svg%3E"
                  />
                </div>
              ) : (
                <div style={{ 
                  height: '300px', 
                  background: 'linear-gradient(135deg, #607D8B 0%, #B0BEC5 100%)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #B0BEC5'
                }}>
                  <PictureOutlined style={{ fontSize: '64px', color: 'rgba(255,255,255,0.7)' }} />
                </div>
              )}
              
              <div style={{ 
                padding: '16px',
                background: '#FFFFFF',
                borderRadius: '8px',
                border: '1px solid #B0BEC5'
              }}>
                <Text style={{ color: '#607D8B', fontSize: '14px' }}>{auction.description}</Text>
              </div>
              
              <Descriptions column={2} bordered>
                <Descriptions.Item label="Starting Price">
                  {formatCurrency(auction.startingPrice)}
                </Descriptions.Item>
                <Descriptions.Item label="Current Price">
                  <Text strong style={{ fontSize: '18px', color: '#333333' }}>
                    {formatCurrency(auction.currentPrice)}
                  </Text>
                </Descriptions.Item>
                <Descriptions.Item label="End Time">
                  {moment(auction.endTime).format('MMM DD, YYYY HH:mm')}
                </Descriptions.Item>
                <Descriptions.Item label="Status">
                  <Tag color={auction.status === 'ACTIVE' ? 'green' : 'red'}>
                    {auction.status}
                  </Tag>
                </Descriptions.Item>
                {auction.status === 'ENDED' && auction.winnerName && (
                  <Descriptions.Item label="Winner" span={2}>
                    <Space>
                      <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#4CAF50' }} />
                      <Text strong style={{ fontSize: '16px', color: '#4CAF50' }}>
                        {auction.winnerName}
                      </Text>
                      <Tag color="gold">WINNER</Tag>
                    </Space>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Space>
          </Card>

          <Card title="Place Bid" style={{ marginTop: 16 }}>
            {isAuctionUnsafe() && (
              <Alert
                message="🚫 This auction is marked unsafe. You cannot bid until verification is complete."
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}
            
            {(() => {
              const user = JSON.parse(localStorage.getItem('user') || '{}');
              const userIdStr = String(user.id || '');
              const sellerIdStr = String(auction.sellerId || '');
              const isCreator = userIdStr === sellerIdStr;
              const isAdmin = user.username === 'admin' || user.role === 'ADMIN';
              const unsafe = isAuctionUnsafe();
              
              if (isCreator) {
                return (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '40px',
                    background: '#FFEBEE',
                    borderRadius: '8px'
                  }}>
                    <Text type="secondary" style={{ fontSize: '16px' }}>
                      You cannot bid on your own auction
                    </Text>
                  </div>
                );
              }
              
              if (isAdmin) {
                return (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '40px',
                    background: '#FFEBEE',
                    borderRadius: '8px'
                  }}>
                    <Text type="secondary" style={{ fontSize: '16px' }}>
                      Admin cannot place bids on auctions
                    </Text>
                  </div>
                );
              }
              
              return (
                <Row gutter={16} align="middle">
                  <Col xs={24} sm={8}>
                    <div style={{ marginBottom: '8px' }}>
                      <Text strong>Your Bid Amount</Text>
                    </div>
                    <InputNumber
                      style={{ width: '100%' }}
                      min={parseFloat(auction.currentPrice) + 1}
                      max={parseFloat(auction.currentPrice) + 1000}
                      step={1}
                      value={bidAmount}
                      onChange={setBidAmount}
                      prefix="₹"
                      size="large"
                      disabled={unsafe}
                    />
                  </Col>
                  <Col xs={24} sm={8}>
                    <div style={{ marginBottom: '8px' }}>
                      <Text strong>&nbsp;</Text>
                    </div>
                    <Button
                      type="primary"
                      size="large"
                      onClick={handlePlaceBid}
                      loading={placingBid}
                      disabled={isAuctionEnded() || unsafe}
                      block
                    >
                      {isAuctionEnded() ? 'Auction Ended' : unsafe ? 'Bidding Disabled' : 'Place Bid'}
                    </Button>
                  </Col>
                  <Col xs={24} sm={8}>
                    <div style={{ 
                      padding: '12px',
                      background: '#FFEBEE',
                      borderRadius: '8px',
                      border: '1px solid #B0BEC5'
                    }}>
                      <Text type="secondary" style={{ fontSize: '12px' }}>
                        Min: {formatCurrency(parseFloat(auction.currentPrice) + 1)}<br />
                        Max: {formatCurrency(parseFloat(auction.currentPrice) + 1000)}
                      </Text>
                    </div>
                  </Col>
                </Row>
              );
            })()}
          </Card>

          {(() => {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            const userIdStr = String(user.id || '');
            const sellerIdStr = String(auction.sellerId || '');
            const isCreator = userIdStr === sellerIdStr;
            const isAdmin = user.username === 'admin' || user.role === 'ADMIN';
            
            if (!isCreator && !isAdmin && user.id) {
              return (
                <Card style={{ marginTop: 16 }}>
                  <Button
                    type="default"
                    danger
                    icon={<FlagOutlined />}
                    onClick={() => setReportModalVisible(true)}
                    block
                    size="large"
                  >
                    Report Auction
                  </Button>
                </Card>
              );
            }
            return null;
          })()}
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Bid History" className="bid-history">
            <List
              dataSource={bids}
              renderItem={(bid, index) => (
                <List.Item style={{ padding: '12px 0' }}>
                  <List.Item.Meta
                    avatar={
                      <Avatar icon={<UserOutlined />} style={{ 
                        backgroundColor: index === 0 ? '#4CAF50' : '#607D8B' 
                      }} />
                    }
                    title={
                      <Space>
                        <Text strong style={{ color: '#333333' }}>{formatCurrency(bid.amount)}</Text>
                        {index === 0 && <Tag color="gold">Highest</Tag>}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size="small">
                        <Text strong style={{ color: '#607D8B' }}>
                          {bid.bidderName || 'Anonymous'}
                        </Text>
                        <Text type="secondary" style={{ fontSize: '12px' }}>
                          {moment(bid.timestamp).format('MMM DD, HH:mm:ss')}
                        </Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title="Report Auction"
        open={reportModalVisible}
        onOk={handleReportAuction}
        onCancel={() => {
          setReportModalVisible(false);
          setReportReason('');
          setReportEvidence(null);
        }}
        okText="Submit Report"
        cancelText="Cancel"
        okButtonProps={{ loading: submittingReport, danger: true }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <Text strong>Auction: {auction?.title}</Text>
          </div>
          
          <div>
            <Text strong>Reason for Reporting *</Text>
            <Input.TextArea
              rows={4}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Please describe why you are reporting this auction..."
              maxLength={1000}
              showCount
            />
          </div>
          
          <div>
            <Text strong>Evidence (Optional)</Text>
            <Upload
              beforeUpload={(file) => {
                setReportEvidence(file);
                return false;
              }}
              onRemove={() => setReportEvidence(null)}
              maxCount={1}
              accept="image/*,.pdf"
            >
              <Button icon={<UploadOutlined />}>Upload Evidence</Button>
            </Upload>
            <Text type="secondary" style={{ fontSize: '12px', display: 'block', marginTop: 8 }}>
              Upload screenshots or documents as evidence (JPG, PNG, PDF, Max 5MB)
            </Text>
          </div>
        </Space>
      </Modal>
    </div>
  );
}

export default AuctionDetail;

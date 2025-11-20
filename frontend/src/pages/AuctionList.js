import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, List, Button, Tag, Typography, Statistic, Row, Col, Space, message, Spin, Modal, Form, Input, InputNumber, DatePicker, Upload, Image, Radio, Alert } from 'antd';
import { PlusOutlined, ClockCircleOutlined, FireOutlined, ReloadOutlined, UploadOutlined, PictureOutlined, FlagOutlined } from '@ant-design/icons';
import { auctionAPI } from '../services/api';
import WebSocketService from '../services/websocket';
import moment from 'moment';
import CountdownTimer from '../components/CountdownTimer';
import EmptyState from '../components/EmptyState';
import AuctionSkeleton from '../components/AuctionSkeleton';
import StatusBadge from '../components/StatusBadge';
import VerifiedBadge from '../components/VerifiedBadge';

const { Title, Text } = Typography;

function AuctionList() {
  const navigate = useNavigate();
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverStatus, setServerStatus] = useState({});
  const [logicalTimestamp, setLogicalTimestamp] = useState(0);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [useUrlInstead, setUseUrlInstead] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [listingFee, setListingFee] = useState(null);
  const [form] = Form.useForm();
  const [sellerInfoMap, setSellerInfoMap] = useState({}); // Map of sellerId -> seller info

  useEffect(() => {
    loadAuctions();
    loadServerStatus();
    connectWebSocket();
    
    // Refresh data periodically
    const interval = setInterval(() => {
      loadAuctions();
      loadServerStatus();
    }, 10000);

    return () => {
      clearInterval(interval);
      WebSocketService.disconnect();
    };
  }, []);

  const loadAuctions = async () => {
    try {
      const data = await auctionAPI.getActiveAuctions();
      // Filter out ended auctions - only show ACTIVE status
      const activeAuctions = data.filter(auction => 
        auction.status === 'ACTIVE' && 
        moment(auction.endTime).isAfter(moment())
      );
      setAuctions(activeAuctions);
      
      // Load seller verification info for each auction
      const sellerIds = [...new Set(activeAuctions.map(a => a.sellerId))];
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
      
      setLoading(false);
    } catch (error) {
      console.error('Failed to load auctions:', error);
      message.error('Failed to load auctions. Please try again.');
      setLoading(false);
    }
  };

  const loadServerStatus = async () => {
    try {
      const status = await auctionAPI.getServerStatus();
      setServerStatus(status);
      setLogicalTimestamp(status.logicalTimestamp || 0);
    } catch (error) {
      console.error('Failed to load server status:', error);
    }
  };

  const connectWebSocket = async () => {
    try {
      await WebSocketService.connect();
      
      // Subscribe to auction updates
      WebSocketService.subscribeToAllAuctions((update) => {
        console.log('Received auction update:', update);
        if (update.type === 'BID_UPDATE' || update.type === 'AUCTION_UPDATE') {
          loadAuctions(); // Refresh auctions list
          setLogicalTimestamp(update.logicalTimestamp);
        }
      });

      // Subscribe to server status updates
      WebSocketService.subscribeToServerStatus((status) => {
        console.log('Received server status:', status);
        setServerStatus(status);
        setLogicalTimestamp(status.logicalClock);
      });

    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
    }
  };

  const getTimeRemaining = (endTime) => {
    const now = moment();
    const end = moment(endTime);
    const duration = moment.duration(end.diff(now));
    
    if (duration.asMilliseconds() <= 0) {
      return <Tag color="red">Ended</Tag>;
    }
    
    const days = Math.floor(duration.asDays());
    const hours = duration.hours();
    const minutes = duration.minutes();
    
    if (days > 0) {
      return <Tag color="green">{days}d {hours}h left</Tag>;
    } else if (hours > 0) {
      return <Tag color="orange">{hours}h {minutes}m left</Tag>;
    } else {
      return <Tag color="red">{minutes}m left</Tag>;
    }
  };

  const handleCreateAuction = async () => {
    // Load user's wallet balance when opening modal
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) {
      try {
        const balanceResponse = await fetch(`/api/wallet/balance/${user.id}`);
        if (balanceResponse.ok) {
          const walletData = await balanceResponse.json();
          setWalletBalance(walletData.balance);
        }
      } catch (error) {
        console.error('Failed to load wallet balance:', error);
      }
    }
    
    setCreateModalVisible(true);
    setUploadedImageUrl(null);
    form.resetFields();
  };

  const handleImageUpload = async (file) => {
    setUploading(true);
    try {
      const result = await auctionAPI.uploadFile(file);
      setUploadedImageUrl(result.fileUrl);
      message.success('Image uploaded successfully!');
      return false; // Prevent default upload behavior
    } catch (error) {
      console.error('Failed to upload image:', error);
      message.error('Failed to upload image. Please try again.');
      return false;
    } finally {
      setUploading(false);
    }
  };

  const calculateListingFee = (startingPrice) => {
    if (!startingPrice) return 0;
    return startingPrice < 5000 ? 25.00 : 100.00;
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(value || 0);
  };

  const handleCreateSubmit = async (values) => {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
      message.error('Please login to create an auction');
      return;
    }

    // Prevent admin from creating auctions
    if (user.username === 'admin' || user.role === 'ADMIN') {
      message.error('Admin cannot create auctions');
      return;
    }

    // Calculate listing fee for validation only
    const fee = calculateListingFee(values.startingPrice);
    
    // Check wallet balance - user must have sufficient funds for approval
    if (walletBalance === null || walletBalance < fee) {
      Modal.warning({
        title: 'Low Wallet Balance',
        content: (
          <div>
            <p>Your wallet balance is insufficient for the listing fee that will be charged upon approval.</p>
            <p><strong>Required Fee:</strong> {formatCurrency(fee)}</p>
            <p><strong>Your Balance:</strong> {formatCurrency(walletBalance || 0)}</p>
            <p style={{ marginTop: 16, color: '#fa8c16' }}>
              You can still create the auction, but you must add ₹{(fee - (walletBalance || 0)).toFixed(2)} to your wallet before admin approval.
            </p>
            <p style={{ marginTop: 8, fontSize: '12px' }}>
              If your balance is insufficient when admin approves, the approval will fail and your auction will remain pending.
            </p>
          </div>
        ),
        okText: 'Understood, Create Anyway',
        onOk: () => {
          proceedWithAuctionCreation(values, user);
        },
        onCancel: () => navigate('/wallet'),
        cancelText: 'Add Funds First',
      });
      return;
    }

    // Proceed directly to creation (no fee charged yet)
    await proceedWithAuctionCreation(values, user);
  };

  const proceedWithAuctionCreation = async (values, user) => {
    setCreating(true);
    try {

      // Use URL input if provided, otherwise use uploaded image
      const finalImageUrl = useUrlInstead && imageUrlInput ? imageUrlInput : uploadedImageUrl;
      
      if (!finalImageUrl) {
        message.error('Please upload an image or provide an image URL');
        setCreating(false);
        return;
      }

      const auctionData = {
        title: values.title,
        description: values.description,
        startingPrice: values.startingPrice,
        endTime: values.endTime.format('YYYY-MM-DDTHH:mm:ss'),
        sellerId: user.id,
        imageUrl: finalImageUrl
      };

      await auctionAPI.createAuction(auctionData);
      
      // Show detailed success message about pending approval
      Modal.success({
        title: 'Auction Created Successfully!',
        content: (
          <div>
            <p><strong>Status:</strong> Pending Admin Approval</p>
            <p style={{ marginTop: 12 }}>Your auction has been submitted for review. The listing fee will be charged from your wallet once an admin approves your auction:</p>
            <p style={{ fontSize: '16px', fontWeight: 'bold', color: '#1890ff', margin: '12px 0' }}>
              Listing Fee: {formatCurrency(calculateListingFee(values.startingPrice))}
            </p>
            <p style={{ marginTop: 12, fontSize: '12px', color: '#666' }}>
              • Image verification in progress<br />
              • Fee charged only after approval<br />
              • You'll be notified once approved
            </p>
          </div>
        ),
      });
      
      setCreateModalVisible(false);
      setUploadedImageUrl(null);
      setImageUrlInput('');
      setUseUrlInstead(false);
      loadAuctions(); // Refresh the auction list
      
      // No need to reload wallet balance since no deduction happened yet
    } catch (error) {
      console.error('Failed to create auction:', error);
      
      // Handle specific error types
      const errorData = error.response?.data;
      if (errorData?.error === 'INSUFFICIENT_FUNDS') {
        Modal.error({
          title: 'Insufficient Funds',
          content: 'You do not have enough wallet balance to pay the listing fee. Please add funds to your wallet.',
          onOk: () => navigate('/wallet'),
        });
      } else if (errorData?.error === 'WALLET_NOT_FOUND') {
        message.error('Wallet not found. Please contact support.');
      } else if (errorData?.message && errorData.message.includes('listing fee')) {
        message.error(errorData.message);
      } else {
        const errorMessage = errorData?.message || errorData?.error || 'Failed to create auction. Please try again.';
        message.error(errorMessage);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCreateCancel = () => {
    setCreateModalVisible(false);
    setUploadedImageUrl(null);
    setImageUrlInput('');
    setUseUrlInstead(false);
    form.resetFields();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAuctions();
      await loadServerStatus();
      message.success('Data refreshed successfully!');
    } catch (error) {
      message.error('Failed to refresh data');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col span={24}>
            <Title level={2}>Active Auctions</Title>
          </Col>
        </Row>
        <AuctionSkeleton count={6} />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={8}>
          <Card className="stat-card">
            <Statistic
              title="Active Auctions"
              value={auctions.length}
              prefix={<FireOutlined style={{ color: '#607D8B' }} />}
              valueStyle={{ color: '#333333' }}
            />
          </Card>
        </Col>
        {(() => {
          const user = JSON.parse(localStorage.getItem('user') || '{}');
          const isAdmin = user.username === 'admin' || user.role === 'ADMIN';
          
          if (isAdmin) {
            return null;
          }
          
          return (
            <Col xs={24} sm={12} lg={8}>
              <Card className="stat-card">
                <Button 
                  type="primary" 
                  icon={<PlusOutlined />}
                  onClick={handleCreateAuction}
                  block
                  size="large"
                  style={{ height: '70px', fontSize: '16px' }}
                >
                  Create New Auction
                </Button>
              </Card>
            </Col>
          );
        })()}
      </Row>

      <Card>
        {auctions.length === 0 ? (
          <EmptyState
            type="auctions"
            description="There are no active auctions at the moment. Check back soon!"
          />
        ) : (
        <List
          grid={{ gutter: 16, xs: 1, sm: 2, md: 2, lg: 3, xl: 3, xxl: 4 }}
          dataSource={auctions}
          renderItem={(auction) => (
            <List.Item>
              <Card
                className="auction-card"
                hoverable
                cover={
                  auction.imageUrl ? (
                    <div style={{ height: '200px', overflow: 'hidden', background: '#f5f5f5' }}>
                      <Image
                        alt={auction.title}
                        src={auction.imageUrl}
                        style={{ width: '100%', height: '200px', objectFit: 'cover' }}
                        preview={false}
                        fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23B0BEC5' width='100' height='100'/%3E%3Ctext fill='%23fff' x='50%25' y='50%25' text-anchor='middle' dy='.3em' font-family='sans-serif' font-size='14'%3ENo Image%3C/text%3E%3C/svg%3E"
                      />
                    </div>
                  ) : (
                    <div style={{ 
                      height: '200px', 
                      background: 'linear-gradient(135deg, #607D8B 0%, #B0BEC5 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <PictureOutlined style={{ fontSize: '48px', color: 'rgba(255,255,255,0.7)' }} />
                    </div>
                  )
                }
                onClick={() => navigate(`/auctions/${auction.id}`)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <Title level={5} style={{ margin: 0, color: '#333333', flex: 1 }}>{auction.title}</Title>
                  <Space size={4} wrap>
                    {auction.isFlagged && (
                      <Tag color="red" icon={<FlagOutlined />}>Flagged</Tag>
                    )}
                    {auction.imageValidationStatus === 'pending' && (
                      <Tag color="orange">Under Review</Tag>
                    )}
                    {auction.imageValidationStatus === 'approved' && (
                      <Tag color="green">Verified</Tag>
                    )}
                    {auction.imageValidationStatus === 'rejected' && (
                      <Tag color="red">Rejected</Tag>
                    )}
                  </Space>
                </div>
                
                <div style={{ marginBottom: 12, minHeight: '40px' }}>
                  <Text type="secondary" style={{ fontSize: '13px' }}>
                    {auction.description.length > 80 
                      ? `${auction.description.substring(0, 80)}...` 
                      : auction.description}
                  </Text>
                </div>
                
                <Row gutter={12} style={{ marginBottom: 12 }}>
                  <Col span={12}>
                    <div style={{ 
                      background: '#FFEBEE', 
                      padding: '12px', 
                      borderRadius: '8px',
                      border: '1px solid #B0BEC5'
                    }}>
                      <Text type="secondary" style={{ fontSize: '11px', display: 'block' }}>Current Bid</Text>
                      <Text strong style={{ fontSize: '18px', color: '#333333' }}>₹{auction.currentPrice.toLocaleString()}</Text>
                    </div>
                  </Col>
                  <Col span={12}>
                    <div style={{ 
                      background: '#FFFFFF', 
                      padding: '12px', 
                      borderRadius: '8px',
                      border: '1px solid #B0BEC5'
                    }}>
                      <Text type="secondary" style={{ fontSize: '11px', display: 'block' }}>Starting</Text>
                      <Text style={{ fontSize: '16px', color: '#607D8B' }}>₹{auction.startingPrice.toLocaleString()}</Text>
                    </div>
                  </Col>
                </Row>
                
                <div style={{ 
                  padding: '12px', 
                  background: '#FFEBEE', 
                  borderRadius: '8px',
                  marginBottom: 12,
                  border: '1px solid #B0BEC5'
                }}>
                  <CountdownTimer endTime={auction.endTime} size="small" />
                </div>
                
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #B0BEC5' }}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text type="secondary" style={{ fontSize: '11px' }}>
                      Ends: {moment(auction.endTime).format('MMM DD, YYYY HH:mm')}
                    </Text>
                    {sellerInfoMap[auction.sellerId] && (
                      <VerifiedBadge 
                        isVerified={sellerInfoMap[auction.sellerId].isVerifiedSeller || false}
                        verificationStatus={sellerInfoMap[auction.sellerId].verificationStatus || 'pending'}
                        showText={true}
                      />
                    )}
                  </Space>
                </div>
                
                <Button 
                  type="primary" 
                  block 
                  style={{ marginTop: 12 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/auctions/${auction.id}`);
                  }}
                >
                  View Details
                </Button>
              </Card>
            </List.Item>
          )}
        />
        )}
      </Card>

      <Modal
        title="Create New Auction"
        open={createModalVisible}
        onOk={() => form.submit()}
        onCancel={handleCreateCancel}
        okText="Create Auction"
        okButtonProps={{ loading: creating }}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateSubmit}
        >
          <Form.Item
            name="title"
            label="Auction Title"
            rules={[
              { required: true, message: 'Please input the auction title!' },
              { min: 3, message: 'Title must be at least 3 characters!' }
            ]}
          >
            <Input placeholder="Enter auction title" />
          </Form.Item>

          <Form.Item
            name="description"
            label="Description"
            rules={[
              { required: true, message: 'Please input the auction description!' },
              { min: 10, message: 'Description must be at least 10 characters!' }
            ]}
          >
            <Input.TextArea 
              rows={4} 
              placeholder="Describe your auction item" 
            />
          </Form.Item>

          <Form.Item
            name="startingPrice"
            label="Starting Price (₹)"
            rules={[
              { required: true, message: 'Please input the starting price!' },
              { type: 'number', min: 0.01, message: 'Price must be greater than 0!' }
            ]}
          >
            <InputNumber
              style={{ width: '100%' }}
              placeholder="0.00"
              min={0.01}
              step={0.01}
              precision={2}
              prefix="₹"
              onChange={(value) => {
                if (value) {
                  setListingFee(calculateListingFee(value));
                } else {
                  setListingFee(null);
                }
              }}
            />
          </Form.Item>

          {listingFee !== null && (
            <Alert
              message="Listing Fee Information"
              description={
                <div>
                  <p><strong>Listing Fee:</strong> {formatCurrency(listingFee)}</p>
                  <p><strong>Your Wallet Balance:</strong> {walletBalance !== null ? formatCurrency(walletBalance) : 'Loading...'}</p>
                  {walletBalance !== null && walletBalance >= listingFee && (
                    <p style={{ color: '#52c41a' }}><strong>You have sufficient balance</strong></p>
                  )}
                  {walletBalance !== null && walletBalance < listingFee && (
                    <p style={{ color: '#ff4d4f' }}><strong>Insufficient balance!</strong> You need {formatCurrency(listingFee - walletBalance)} more.</p>
                  )}
                  <p style={{ fontSize: '12px', color: '#666', marginTop: 8 }}>
                    Listing fees: Items under ₹5,000 = ₹25 | Items ₹5,000+ = ₹100
                  </p>
                  <p style={{ fontSize: '12px', color: '#1890ff', marginTop: 4, fontWeight: 500 }}>
                    ⓘ Fee will be charged from your wallet when admin approves your auction
                  </p>
                </div>
              }
              type={walletBalance !== null && walletBalance >= listingFee ? 'info' : 'warning'}
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}

          <Form.Item
            name="endTime"
            label="End Time"
            rules={[
              { required: true, message: 'Please select the auction end time!' }
            ]}
          >
            <DatePicker
              showTime
              style={{ width: '100%' }}
              placeholder="Select end date and time"
              disabledDate={(current) => current && current < moment().startOf('day')}
              disabledTime={(current) => {
                if (current && current.isSame(moment(), 'day')) {
                  return {
                    disabledHours: () => {
                      const hours = [];
                      for (let i = 0; i < moment().hour(); i++) {
                        hours.push(i);
                      }
                      return hours;
                    },
                    disabledMinutes: (selectedHour) => {
                      if (selectedHour === moment().hour()) {
                        const minutes = [];
                        for (let i = 0; i <= moment().minute(); i++) {
                          minutes.push(i);
                        }
                        return minutes;
                      }
                      return [];
                    }
                  };
                }
                return {};
              }}
            />
          </Form.Item>

          <Form.Item
            label="Auction Image"
            extra="Upload an image or paste an image URL. Image will be verified before auction goes live."
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Radio.Group 
                value={useUrlInstead ? 'url' : 'upload'} 
                onChange={(e) => {
                  setUseUrlInstead(e.target.value === 'url');
                  if (e.target.value === 'upload') {
                    setImageUrlInput('');
                  } else {
                    setUploadedImageUrl(null);
                  }
                }}
              >
                <Radio value="upload">Upload Image</Radio>
                <Radio value="url">Paste Image URL</Radio>
              </Radio.Group>
              
              {useUrlInstead ? (
                <div>
                  <Input
                    placeholder="Paste image URL here (e.g., https://unsplash.com/photos/...)"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    style={{ marginTop: 8 }}
                  />
                  {imageUrlInput && (
                    <div style={{ marginTop: 16, textAlign: 'center' }}>
                      <Image
                        src={imageUrlInput}
                        alt="Preview"
                        style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px', marginBottom: 8 }}
                        fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23f0f0f0' width='100' height='100'/%3E%3Ctext fill='%23999' x='50%25' y='50%25' text-anchor='middle' dy='.3em' font-family='sans-serif' font-size='12'%3EInvalid URL%3C/text%3E%3C/svg%3E"
                      />
                      <Button 
                        size="small" 
                        danger 
                        onClick={() => setImageUrlInput('')}
                      >
                        Clear URL
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <Upload
                    beforeUpload={handleImageUpload}
                    maxCount={1}
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    showUploadList={false}
                  >
                    <Button icon={<UploadOutlined />} loading={uploading} block>
                      {uploading ? 'Uploading...' : 'Select Image (JPEG, PNG, GIF, WEBP, max 10MB)'}
                    </Button>
                  </Upload>
                  {uploadedImageUrl && (
                    <div style={{ marginTop: 16, textAlign: 'center' }}>
                      <Image
                        src={uploadedImageUrl}
                        alt="Auction preview"
                        style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px' }}
                      />
                      <div style={{ marginTop: 8 }}>
                        <Button 
                          size="small" 
                          danger 
                          onClick={() => setUploadedImageUrl(null)}
                        >
                          Remove Image
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default AuctionList;

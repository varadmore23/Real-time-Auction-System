import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Avatar, Typography, Space, message, Divider, Row, Col, Statistic, Upload, Image, Alert, Modal } from 'antd';
import { 
  UserOutlined, 
  MailOutlined, 
  EditOutlined, 
  SaveOutlined, 
  LockOutlined,
  ShoppingOutlined,
  DollarOutlined,
  TrophyOutlined,
  CameraOutlined,
  IdcardOutlined,
  UploadOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { auctionAPI, verificationAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import VerifiedBadge from '../components/VerifiedBadge';

const { Title, Text } = Typography;

function Profile() {
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [idFrontPreview, setIdFrontPreview] = useState(null);
  const [idBackPreview, setIdBackPreview] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState(null);
  const [idFrontFile, setIdFrontFile] = useState(null);
  const [idBackFile, setIdBackFile] = useState(null);
  const [selfieFile, setSelfieFile] = useState(null);
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [stats, setStats] = useState({ auctions: 0, bids: 0, wonAuctions: 0 });
  const [form] = Form.useForm();
  const navigate = useNavigate();

  useEffect(() => {
    loadUserData();
    loadUserStats();
  }, []); // Empty dependency array - only run on mount

  const loadUserData = async () => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      const userData = JSON.parse(savedUser);
      
      // Fetch fresh user data from backend
      try {
        const response = await fetch(`/api/users/${userData.id}`);
        if (response.ok) {
          const freshUserData = await response.json();
          // Ensure verification fields exist with defaults
          const userWithDefaults = {
            ...freshUserData,
            isVerifiedSeller: freshUserData.isVerifiedSeller || false,
            verificationStatus: freshUserData.verificationStatus || null,
            idFrontUrl: freshUserData.idFrontUrl || null,
            idBackUrl: freshUserData.idBackUrl || null,
            selfieWithIdUrl: freshUserData.selfieWithIdUrl || null,
            verificationNotes: freshUserData.verificationNotes || null,
            verifiedAt: freshUserData.verifiedAt || null,
            verifiedByAdminId: freshUserData.verifiedByAdminId || null
          };
          setUser(userWithDefaults);
          localStorage.setItem('user', JSON.stringify(userWithDefaults));
          // Set preview images if they exist
          if (userWithDefaults.idFrontUrl) setIdFrontPreview(userWithDefaults.idFrontUrl);
          if (userWithDefaults.idBackUrl) setIdBackPreview(userWithDefaults.idBackUrl);
          if (userWithDefaults.selfieWithIdUrl) setSelfiePreview(userWithDefaults.selfieWithIdUrl);
          form.setFieldsValue({
            username: userWithDefaults.username,
            email: userWithDefaults.email
          });
        } else {
          // Fallback to localStorage data if API fails
          setUser(userData);
          form.setFieldsValue({
            username: userData.username,
            email: userData.email
          });
        }
      } catch (error) {
        console.error('Failed to fetch user data:', error);
        // Fallback to localStorage data
        setUser(userData);
        form.setFieldsValue({
          username: userData.username,
          email: userData.email
        });
      }
    } else {
      navigate('/login');
    }
  };

  const loadUserStats = async () => {
    try {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        const userData = JSON.parse(savedUser);
        
        // Fetch user's auctions
        const auctionsResponse = await fetch(`/api/users/${userData.id}/auctions`);
        const auctions = auctionsResponse.ok ? await auctionsResponse.json() : [];
        
        // Fetch user's bids
        const bidsResponse = await fetch(`/api/users/${userData.id}/bids`);
        const bids = bidsResponse.ok ? await bidsResponse.json() : [];
        
        // Fetch user's won auctions
        const wonResponse = await fetch(`/api/users/${userData.id}/won-auctions`);
        const wonAuctions = wonResponse.ok ? await wonResponse.json() : [];
        
        setStats({
          auctions: auctions.length,
          bids: bids.length,
          wonAuctions: wonAuctions.length
        });
      }
    } catch (error) {
      console.error('Failed to load user stats:', error);
    }
  };

  const handleEdit = () => {
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    form.setFieldsValue({
      username: user.username,
      email: user.email
    });
  };

  const handleProfileImageUpload = async (file) => {
    setUploading(true);
    try {
      // Upload the image
      const uploadResult = await auctionAPI.uploadFile(file);
      
      // Update the user's profile image URL
      const updatedUser = await auctionAPI.updateProfileImage(user.id, uploadResult.fileUrl);
      
      // Update local storage and state
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      
      message.success('Profile image updated successfully!');
      
      // Force page reload to update avatar in header
      setTimeout(() => {
        window.location.reload();
      }, 500);
      
      return false; // Prevent default upload behavior
    } catch (error) {
      console.error('Failed to upload profile image:', error);
      message.error('Failed to upload profile image. Please try again.');
      return false;
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (values) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: values.username,
          email: values.email,
        }),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setUser(updatedUser);
        setEditing(false);
        message.success('Profile updated successfully!');
      } else {
        message.error('Failed to update profile');
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
      message.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentUpload = async () => {
    if (!idFrontFile || !selfieFile) {
      message.error('ID Front and Selfie files are required');
      return;
    }

    setUploadingDocs(true);
    try {
      await verificationAPI.uploadDocuments(user.id, idFrontFile, idBackFile, selfieFile);
      message.success('Documents uploaded successfully! Verification pending.');
      // Reload user data
      await loadUserData();
      // Clear file states
      setIdFrontFile(null);
      setIdBackFile(null);
      setSelfieFile(null);
    } catch (error) {
      console.error('Failed to upload documents:', error);
      message.error(error.response?.data?.message || 'Failed to upload documents');
    } finally {
      setUploadingDocs(false);
    }
  };

  const beforeUpload = (file, type) => {
    const isValidType = ['image/jpeg', 'image/jpeg', 'image/png', 'application/pdf'].includes(file.type);
    if (!isValidType) {
      message.error('You can only upload JPG, PNG, or PDF files!');
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error('File must be smaller than 5MB!');
      return false;
    }
    
    // Set file and preview
    if (type === 'idFront') {
      setIdFrontFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => setIdFrontPreview(e.target.result);
        reader.readAsDataURL(file);
      }
    } else if (type === 'idBack') {
      setIdBackFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => setIdBackPreview(e.target.result);
        reader.readAsDataURL(file);
      }
    } else if (type === 'selfie') {
      setSelfieFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => setSelfiePreview(e.target.result);
        reader.readAsDataURL(file);
      }
    }
    
    return false; // Prevent auto upload
  };

  const showPreview = (imageUrl) => {
    setPreviewImage(imageUrl);
    setPreviewModalVisible(true);
  };

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Text>Loading...</Text>
      </div>
    );
  }

  return (
    <div>
      <Title level={2}>My Profile</Title>
      
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card>
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ position: 'relative', display: 'inline-block', marginBottom: '16px' }}>
                <div className="avatar-gradient-border">
                  <Avatar 
                    size={120}
                    src={user.profileImageUrl}
                    icon={!user.profileImageUrl && <UserOutlined />}
                    style={{ 
                      background: user.profileImageUrl ? 'transparent' : 'linear-gradient(135deg, #6c757d 0%, #000000 100%)',
                    }}
                  />
                </div>
                <Upload
                  beforeUpload={handleProfileImageUpload}
                  maxCount={1}
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  showUploadList={false}
                >
                  <Button
                    shape="circle"
                    icon={<CameraOutlined />}
                    loading={uploading}
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      right: 0,
                      background: '#0077b6',
                      color: 'white',
                      border: '2px solid white',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                    }}
                    title="Upload profile picture"
                  />
                </Upload>
              </div>
              <Title level={3} style={{ marginBottom: '8px' }}>{user.username}</Title>
              <Text type="secondary">{user.email}</Text>
              <Divider />
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Text type="secondary">Member since</Text>
                <Text strong>{new Date(user.createdAt).toLocaleDateString('en-US', { 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}</Text>
              </Space>
            </div>
          </Card>

          <Card style={{ marginTop: '16px' }} title="Activity Statistics">
            <Row gutter={[16, 16]}>
              <Col span={24}>
                <div className="stat-card">
                  <div className="stat-card-icon">
                    <ShoppingOutlined />
                  </div>
                  <Statistic 
                    title="Auctions Created" 
                    value={stats.auctions}
                    valueStyle={{ color: '#0077b6', fontWeight: 'bold' }}
                  />
                </div>
              </Col>
              <Col span={24}>
                <div className="stat-card">
                  <div className="stat-card-icon">
                    <DollarOutlined />
                  </div>
                  <Statistic 
                    title="Total Bids Placed" 
                    value={stats.bids}
                    valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
                  />
                </div>
              </Col>
              <Col span={24}>
                <div className="stat-card">
                  <div className="stat-card-icon">
                    <TrophyOutlined />
                  </div>
                  <Statistic 
                    title="Auctions Won" 
                    value={stats.wonAuctions}
                    valueStyle={{ color: '#faad14', fontWeight: 'bold' }}
                  />
                </div>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card 
            title="Profile Information"
            extra={
              !editing ? (
                <Button 
                  type="primary" 
                  icon={<EditOutlined />}
                  onClick={handleEdit}
                >
                  Edit Profile
                </Button>
              ) : null
            }
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSave}
              disabled={!editing}
            >
              <Form.Item
                name="username"
                label="Username"
                rules={[
                  { required: true, message: 'Please input your username!' },
                  { min: 3, message: 'Username must be at least 3 characters!' }
                ]}
              >
                <Input 
                  prefix={<UserOutlined />}
                  placeholder="Username"
                  size="large"
                />
              </Form.Item>

              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { required: true, message: 'Please input your email!' },
                  { type: 'email', message: 'Please enter a valid email!' }
                ]}
              >
                <Input 
                  prefix={<MailOutlined />}
                  placeholder="Email"
                  size="large"
                />
              </Form.Item>

              {editing && (
                <Form.Item>
                  <Space>
                    <Button 
                      type="primary" 
                      htmlType="submit" 
                      icon={<SaveOutlined />}
                      loading={loading}
                    >
                      Save Changes
                    </Button>
                    <Button onClick={handleCancel}>
                      Cancel
                    </Button>
                  </Space>
                </Form.Item>
              )}
            </Form>

            <Divider />

            <Title level={4}>Account Information</Title>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <div>
                <Text type="secondary">User ID</Text>
                <br />
                <Text code>{user?.id || 'N/A'}</Text>
              </div>
              <div>
                <Text type="secondary">Account Created</Text>
                <br />
                <Text>{user?.createdAt ? new Date(user.createdAt).toLocaleString() : 'N/A'}</Text>
              </div>
              {user?.updatedAt && (
                <div>
                  <Text type="secondary">Last Updated</Text>
                  <br />
                  <Text>{new Date(user.updatedAt).toLocaleString()}</Text>
                </div>
              )}
            </Space>
          </Card>

          {/* Seller Identity Verification Section - Always Visible */}
          <Card 
            style={{ marginTop: '16px' }} 
            title={
              <Space>
                <IdcardOutlined />
                <span>Seller Identity Verification</span>
                <VerifiedBadge 
                  isVerified={user?.isVerifiedSeller || false} 
                  verificationStatus={user?.verificationStatus || null}
                />
              </Space>
            }
          >
            {(user?.verificationStatus === 'pending') && (
              <Alert
                message="Verification Pending"
                description="Your documents are under review. You will be notified once the verification is complete."
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}
            
            {(!user?.verificationStatus && !user?.idFrontUrl && !user?.selfieWithIdUrl) && (
              <Alert
                message="Not Submitted"
                description="You haven't submitted your verification documents yet. Upload your ID and selfie to become a verified seller."
                type="info"
                showIcon
                style={{ marginBottom: 16, background: '#ff6b6b', border: '1px solid #6c757d' }}
              />
            )}
            
            {user?.verificationStatus === 'rejected' && (
              <Alert
                message="Unverified Seller ✖"
                description={user.verificationNotes || 'Your verification was rejected. Please re-upload your documents.'}
                type="error"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}

            {user.verificationStatus === 'verified' && (
              <Alert
                message="Verified Seller"
                description="Your identity has been verified. You are now a verified seller!"
                type="success"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}

            {(!user?.verificationStatus || user?.verificationStatus !== 'verified') && (
              <>
                <Space direction="vertical" size="large" style={{ width: '100%' }}>
                  <div>
                    <Text strong>ID Front (Aadhaar/PAN) *</Text>
                    <Upload
                      beforeUpload={(file) => beforeUpload(file, 'idFront')}
                      accept=".jpg,.jpeg,.png,.pdf"
                      maxCount={1}
                      showUploadList={false}
                    >
                      <Button icon={<UploadOutlined />} block style={{ marginTop: 8 }}>
                        {(idFrontPreview || user.idFrontUrl) ? 'Change File' : 'Upload ID Front'}
                      </Button>
                    </Upload>
                    {(idFrontPreview || user.idFrontUrl) && (
                      <div style={{ marginTop: 8 }}>
                        <Image
                          src={idFrontPreview || user.idFrontUrl}
                          alt="ID Front"
                          height={100}
                          preview={false}
                          style={{ cursor: 'pointer' }}
                          onClick={() => showPreview(idFrontPreview || user.idFrontUrl)}
                        />
                        <Button 
                          type="link" 
                          icon={<EyeOutlined />}
                          onClick={() => showPreview(idFrontPreview || user.idFrontUrl)}
                        >
                          View
                        </Button>
                      </div>
                    )}
                  </div>

                  <div>
                    <Text strong>ID Back (Optional - Required for Aadhaar)</Text>
                    <Upload
                      beforeUpload={(file) => beforeUpload(file, 'idBack')}
                      accept=".jpg,.jpeg,.png,.pdf"
                      maxCount={1}
                      showUploadList={false}
                    >
                      <Button icon={<UploadOutlined />} block style={{ marginTop: 8 }}>
                        {(idBackPreview || user.idBackUrl) ? 'Change File' : 'Upload ID Back'}
                      </Button>
                    </Upload>
                    {(idBackPreview || user.idBackUrl) && (
                      <div style={{ marginTop: 8 }}>
                        <Image
                          src={idBackPreview || user.idBackUrl}
                          alt="ID Back"
                          height={100}
                          preview={false}
                          style={{ cursor: 'pointer' }}
                          onClick={() => showPreview(idBackPreview || user.idBackUrl)}
                        />
                        <Button 
                          type="link" 
                          icon={<EyeOutlined />}
                          onClick={() => showPreview(idBackPreview || user.idBackUrl)}
                        >
                          View
                        </Button>
                      </div>
                    )}
                  </div>

                  <div>
                    <Text strong>Selfie Holding ID *</Text>
                    <Upload
                      beforeUpload={(file) => beforeUpload(file, 'selfie')}
                      accept=".jpg,.jpeg,.png,.pdf"
                      maxCount={1}
                      showUploadList={false}
                    >
                      <Button icon={<UploadOutlined />} block style={{ marginTop: 8 }}>
                        {(selfiePreview || user.selfieWithIdUrl) ? 'Change File' : 'Upload Selfie'}
                      </Button>
                    </Upload>
                    {(selfiePreview || user.selfieWithIdUrl) && (
                      <div style={{ marginTop: 8 }}>
                        <Image
                          src={selfiePreview || user.selfieWithIdUrl}
                          alt="Selfie"
                          height={100}
                          preview={false}
                          style={{ cursor: 'pointer' }}
                          onClick={() => showPreview(selfiePreview || user.selfieWithIdUrl)}
                        />
                        <Button 
                          type="link" 
                          icon={<EyeOutlined />}
                          onClick={() => showPreview(selfiePreview || user.selfieWithIdUrl)}
                        >
                          View
                        </Button>
                      </div>
                    )}
                  </div>

                  <Button
                    type="primary"
                    block
                    size="large"
                    loading={uploadingDocs}
                    onClick={handleDocumentUpload}
                    disabled={!idFrontFile || !selfieFile}
                  >
                    {user?.verificationStatus === 'rejected' ? 'Re-upload Documents' : 'Submit Documents for Verification'}
                  </Button>

                  <Text type="secondary" style={{ fontSize: '12px' }}>
                    * Allowed formats: JPG, PNG, PDF | Max file size: 5MB
                  </Text>
                </Space>
              </>
            )}

            {user?.verificationStatus === 'verified' && (
              <Space direction="vertical" style={{ width: '100%' }}>
                {user?.idFrontUrl && (
                  <div>
                    <Text strong>ID Front:</Text>
                    <div style={{ marginTop: 8 }}>
                      <Image
                        src={user.idFrontUrl}
                        alt="ID Front"
                        height={100}
                        preview={false}
                        style={{ cursor: 'pointer' }}
                        onClick={() => showPreview(user.idFrontUrl)}
                      />
                      <Button 
                        type="link" 
                        icon={<EyeOutlined />}
                        onClick={() => showPreview(user.idFrontUrl)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                )}
                {user?.idBackUrl && (
                  <div>
                    <Text strong>ID Back:</Text>
                    <div style={{ marginTop: 8 }}>
                      <Image
                        src={user.idBackUrl}
                        alt="ID Back"
                        height={100}
                        preview={false}
                        style={{ cursor: 'pointer' }}
                        onClick={() => showPreview(user.idBackUrl)}
                      />
                      <Button 
                        type="link" 
                        icon={<EyeOutlined />}
                        onClick={() => showPreview(user.idBackUrl)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                )}
                {user?.selfieWithIdUrl && (
                  <div>
                    <Text strong>Selfie:</Text>
                    <div style={{ marginTop: 8 }}>
                      <Image
                        src={user.selfieWithIdUrl}
                        alt="Selfie"
                        height={100}
                        preview={false}
                        style={{ cursor: 'pointer' }}
                        onClick={() => showPreview(user.selfieWithIdUrl)}
                      />
                      <Button 
                        type="link" 
                        icon={<EyeOutlined />}
                        onClick={() => showPreview(user.selfieWithIdUrl)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                )}
                {user?.verifiedAt && (
                  <Text type="secondary">
                    Verified on: {new Date(user.verifiedAt).toLocaleString()}
                  </Text>
                )}
              </Space>
            )}
          </Card>
        </Col>
      </Row>

      {/* Image Preview Modal */}
      <Modal
        title="Document Preview"
        open={previewModalVisible}
        onCancel={() => setPreviewModalVisible(false)}
        footer={null}
        width={800}
      >
        {previewImage && (
          <Image src={previewImage} alt="Preview" style={{ width: '100%' }} />
        )}
      </Modal>
    </div>
  );
}

export default Profile;


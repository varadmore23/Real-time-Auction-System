import React from 'react';
import { Badge, Tooltip } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined, ClockCircleOutlined } from '@ant-design/icons';

function VerifiedBadge({ isVerified, verificationStatus, showText = false }) {
  // Handle null/undefined status
  const status = verificationStatus || 'pending';
  
  if (status === 'verified' && isVerified) {
    return (
      <Tooltip title="Verified Seller">
        <Badge 
          count={<CheckCircleOutlined style={{ color: '#1890ff' }} />}
          style={{ backgroundColor: '#1890ff' }}
        >
          {showText && <span style={{ color: '#1890ff', marginLeft: 8 }}>Verified Seller ✅</span>}
        </Badge>
      </Tooltip>
    );
  }
  
  if (verificationStatus === 'pending') {
    return (
      <Tooltip title="Verification Pending">
        <Badge 
          count={<ClockCircleOutlined style={{ color: '#faad14' }} />}
          style={{ backgroundColor: '#faad14' }}
        >
          {showText && <span style={{ color: '#faad14', marginLeft: 8 }}>Verification Pending</span>}
        </Badge>
      </Tooltip>
    );
  }
  
  if (verificationStatus === 'rejected') {
    return (
      <Tooltip title="Unverified Seller">
        <Badge 
          count={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
          style={{ backgroundColor: '#ff4d4f' }}
        >
          {showText && <span style={{ color: '#ff4d4f', marginLeft: 8 }}>Unverified Seller ✖</span>}
        </Badge>
      </Tooltip>
    );
  }
  
  // Not verified (default)
  return (
    <Tooltip title="Not Verified">
      <Badge 
        count={<CloseCircleOutlined style={{ color: '#d9d9d9' }} />}
        style={{ backgroundColor: '#d9d9d9' }}
      >
        {showText && <span style={{ color: '#d9d9d9', marginLeft: 8 }}>Not Verified</span>}
      </Badge>
    </Tooltip>
  );
}

export default VerifiedBadge;


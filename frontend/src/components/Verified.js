import React from 'react';
import { CheckCircleFilled } from '@ant-design/icons';

export default function Verified() {
  return <span className="tag tag--good"><CheckCircleFilled style={{ color: 'var(--gain)' }} />Verified seller</span>;
}

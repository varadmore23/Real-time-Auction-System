import React, { useEffect, useState } from 'react';
import { PictureOutlined } from '@ant-design/icons';
import { assetUrl } from '../services/config';

/** A lot's photo, or a plain stand-in when there is none or it does not load. */
export default function Picture({ src, alt, eager }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return <div className="picture-missing"><PictureOutlined style={{ fontSize: 28 }} />No photo</div>;
  }
  return <img src={assetUrl(src)} alt={alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />;
}

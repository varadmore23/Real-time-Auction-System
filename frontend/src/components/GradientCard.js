import React from 'react';
import { Card, Typography } from 'antd';

const { Text } = Typography;

const GradientCard = ({
  icon: Icon,
  title,
  value,
  badge,
  gradient = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  shadowColor = 'rgba(102, 126, 234, 0.25)',
  iconColor = '#fff',
  children,
  onClick,
  ...props
}) => {
  return (
    <Card
      bordered={false}
      onClick={onClick}
      style={{
        borderRadius: 12,
        background: gradient,
        boxShadow: `0 8px 20px ${shadowColor}`,
        overflow: 'hidden',
        position: 'relative',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        ...props.style
      }}
      onMouseEnter={(e) => {
        if (onClick) {
          e.currentTarget.style.transform = 'translateY(-4px)';
          e.currentTarget.style.boxShadow = `0 12px 28px ${shadowColor}`;
        }
      }}
      onMouseLeave={(e) => {
        if (onClick) {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = `0 8px 20px ${shadowColor}`;
        }
      }}
      {...props}
    >
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16
          }}
        >
          {Icon && (
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Icon style={{ fontSize: 24, color: iconColor }} />
            </div>
          )}
          {badge && (
            <div
              style={{
                padding: '4px 12px',
                borderRadius: 20,
                background: 'rgba(255, 255, 255, 0.2)',
                backdropFilter: 'blur(10px)'
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: 600 }}>
                {badge}
              </Text>
            </div>
          )}
        </div>
        <div>
          {title && (
            <Text
              style={{
                color: 'rgba(255,255,255,0.8)',
                fontSize: 13,
                display: 'block',
                marginBottom: 4
              }}
            >
              {title}
            </Text>
          )}
          {value !== undefined && (
            <Text
              style={{
                color: '#fff',
                fontSize: 32,
                fontWeight: 700,
                display: 'block'
              }}
            >
              {value}
            </Text>
          )}
          {children}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          right: -20,
          bottom: -20,
          width: 120,
          height: 120,
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.1)',
          filter: 'blur(40px)'
        }}
      />
    </Card>
  );
};

// Predefined gradient themes
export const gradientThemes = {
  purple: {
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    shadowColor: 'rgba(102, 126, 234, 0.25)'
  },
  pink: {
    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    shadowColor: 'rgba(240, 147, 251, 0.25)'
  },
  blue: {
    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    shadowColor: 'rgba(79, 172, 254, 0.25)'
  },
  orange: {
    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    shadowColor: 'rgba(250, 112, 154, 0.25)'
  },
  green: {
    gradient: 'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
    shadowColor: 'rgba(132, 250, 176, 0.25)'
  },
  red: {
    gradient: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%)',
    shadowColor: 'rgba(255, 107, 107, 0.25)'
  },
  indigo: {
    gradient: 'linear-gradient(135deg, #5f72bd 0%, #9b23ea 100%)',
    shadowColor: 'rgba(95, 114, 189, 0.25)'
  },
  teal: {
    gradient: 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)',
    shadowColor: 'rgba(11, 163, 96, 0.25)'
  }
};

export default GradientCard;
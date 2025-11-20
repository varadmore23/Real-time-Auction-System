import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Alert, Divider, Progress } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, UserAddOutlined, CheckCircleOutlined, WarningOutlined, GoogleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { registerWithEmail, signInWithGoogle } from '../services/firebaseAuth';
import { validatePassword, getPasswordStrength, getPasswordStrengthColor } from '../utils/passwordValidation';

const { Title, Text } = Typography;

const Register = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState('');
  const [passwordErrors, setPasswordErrors] = useState([]);
  const navigate = useNavigate();

  const handlePasswordChange = (e) => {
    const password = e.target.value;
    if (password) {
      const strength = getPasswordStrength(password);
      setPasswordStrength(strength);
      
      const validation = validatePassword(password);
      setPasswordErrors(validation.errors);
    } else {
      setPasswordStrength('');
      setPasswordErrors([]);
    }
  };

  const onFinish = async (values) => {
    setLoading(true);
    setError('');

    try {
      // Validate password
      const validation = validatePassword(values.password);
      if (!validation.isValid) {
        setError(validation.errors.join('. '));
        setLoading(false);
        return;
      }

      // TEMPORARY: Check if this is admin registration
      const isAdminRegistration = values.username === 'admin' && values.email === 'varadmore7337@gmail.com';

      // Step 1: Create Firebase user
      const userCredential = await registerWithEmail(values.email, values.password);
      const firebaseUser = userCredential.user;

      // Step 2: Register user in backend PostgreSQL (or update if admin)
      const endpoint = isAdminRegistration ? '/api/users/admin/sync-firebase' : '/api/users/firebase/register';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firebaseUid: firebaseUser.uid,
          email: values.email,
          username: values.username,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // Rollback: Delete Firebase user if backend registration fails
        if (!isAdminRegistration) {
          await firebaseUser.delete();
        }
        throw new Error(errorData.message || 'Registration failed');
      }

      setSuccess(true);
      
    } catch (err) {
      console.error('Registration error:', err);
      
      // Handle specific Firebase errors
      if (err.code === 'auth/email-already-in-use') {
        setError('Email is already registered. Please use a different email or login.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password is too weak. Please choose a stronger password.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else {
        setError(err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    navigate('/login');
  };

  const handleGoogleSignUp = async () => {
    setLoading(true);
    setError('');

    try {
      const userCredential = await signInWithGoogle();
      const firebaseUser = userCredential.user;

      // Register user in backend PostgreSQL
      const response = await fetch('/api/users/firebase/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firebaseUid: firebaseUser.uid,
          email: firebaseUser.email,
          username: firebaseUser.email.split('@')[0], // Use email prefix as username
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Registration failed');
      }

      // Auto-login after successful registration
      const userData = await response.json();
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('userRole', userData.role);
      navigate('/dashboard');
    } catch (err) {
      console.error('Google sign-up error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-up cancelled.');
      } else {
        setError(err.message || 'Google sign-up failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(-45deg, #333333, #607D8B, #B0BEC5, #607D8B)',
        backgroundSize: '400% 400%',
        animation: 'gradientShift 15s ease infinite',
        padding: '20px'
      }}>
        <Card 
          style={{ 
            width: 500,
            textAlign: 'center',
            borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(51, 51, 51, 0.3)',
            background: '#FFFFFF'
          }}
          bodyStyle={{ padding: '60px 40px' }}
        >
          <CheckCircleOutlined style={{ fontSize: '80px', color: '#4CAF50', marginBottom: '24px' }} />
          <Title level={2} style={{ color: '#4CAF50', marginBottom: '16px' }}>
            Registration Successful!
          </Title>
          <Alert
            message="Email Verification Required"
            description="A verification email has been sent to your email address. Please verify your email before logging in."
            type="info"
            showIcon
            style={{ marginBottom: '24px', textAlign: 'left' }}
          />
          <Button
            type="primary"
            size="large"
            onClick={() => navigate('/login')}
            style={{ 
              height: '50px',
              borderRadius: '8px',
              fontWeight: 500
            }}
          >
            Go to Login
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(-45deg, #333333, #607D8B, #B0BEC5, #607D8B)',
      backgroundSize: '400% 400%',
      animation: 'gradientShift 15s ease infinite',
      padding: '20px'
    }}>
      <Card 
        style={{ 
          width: 450, 
          boxShadow: '0 20px 60px rgba(51, 51, 51, 0.3)',
          borderRadius: '16px',
          border: 'none',
          background: '#FFFFFF'
        }}
        bodyStyle={{ padding: '40px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '80px',
            height: '80px',
            margin: '0 auto 16px',
            background: 'linear-gradient(135deg, #607D8B 0%, #333333 100%)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(96, 125, 139, 0.4)'
          }}>
            <UserAddOutlined style={{ fontSize: '40px', color: 'white' }} />
          </div>
          <Title level={2} style={{ 
            marginBottom: '8px',
            color: '#333333',
            fontWeight: 'bold'
          }}>
            Create Account
          </Title>
          <Text type="secondary" style={{ fontSize: '15px', color: '#607D8B' }}>
            Join Real-Time Auction System today
          </Text>
        </div>

        {error && (
          <Alert
            message={error}
            type="error"
            style={{ marginBottom: '24px', borderRadius: '8px' }}
            showIcon
          />
        )}

        <Form
          name="register"
          onFinish={onFinish}
          layout="vertical"
          size="large"
        >
          <Form.Item
            name="email"
            label={<span style={{ fontWeight: 500, color: '#333333' }}>Email</span>}
            rules={[
              { required: true, message: 'Please input your email!' },
              { type: 'email', message: 'Please enter a valid email!' },
            ]}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#B0BEC5' }} />}
              placeholder="Enter your email"
              style={{ borderRadius: '8px', height: '48px' }}
            />
          </Form.Item>

          <Form.Item
            name="username"
            label={<span style={{ fontWeight: 500, color: '#333333' }}>Username</span>}
            rules={[
              { required: true, message: 'Please input your username!' },
              { min: 3, message: 'Username must be at least 3 characters!' },
            ]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#B0BEC5' }} />}
              placeholder="Choose a username"
              style={{ borderRadius: '8px', height: '48px' }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={<span style={{ fontWeight: 500, color: '#333333' }}>Password</span>}
            rules={[
              { required: true, message: 'Please input your password!' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#B0BEC5' }} />}
              placeholder="Create a password"
              onChange={handlePasswordChange}
              style={{ borderRadius: '8px', height: '48px' }}
            />
          </Form.Item>

          {passwordStrength && (
            <div style={{ marginTop: '-16px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <Text type="secondary" style={{ fontSize: '13px' }}>Password Strength:</Text>
                <Text strong style={{ fontSize: '13px', color: getPasswordStrengthColor(passwordStrength) }}>
                  {passwordStrength}
                </Text>
              </div>
              <Progress
                percent={passwordStrength === 'Weak' ? 33 : passwordStrength === 'Medium' ? 66 : 100}
                strokeColor={getPasswordStrengthColor(passwordStrength)}
                showInfo={false}
                size="small"
              />
            </div>
          )}

          {passwordErrors.length > 0 && (
            <Alert
              message="Password Requirements:"
              description={
                <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
                  <li>Minimum 8 characters</li>
                  <li>At least 1 uppercase letter</li>
                  <li>At least 1 number</li>
                  <li>At least 1 special character (!@#$%^&*)</li>
                </ul>
              }
              type="warning"
              showIcon
              icon={<WarningOutlined />}
              style={{ marginBottom: '16px', fontSize: '13px' }}
            />
          )}

          <Form.Item
            name="confirmPassword"
            label={<span style={{ fontWeight: 500, color: '#333333' }}>Confirm Password</span>}
            dependencies={['password']}
            rules={[
              { required: true, message: 'Please confirm your password!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Passwords do not match!'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#B0BEC5' }} />}
              placeholder="Confirm your password"
              style={{ borderRadius: '8px', height: '48px' }}
            />
          </Form.Item>

          <Form.Item style={{ marginTop: '32px' }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              icon={<UserAddOutlined />}
              style={{ 
                height: '50px', 
                fontSize: '16px',
                borderRadius: '8px',
                fontWeight: 500
              }}
            >
              Create Account
            </Button>
          </Form.Item>
        </Form>

        <Divider style={{ margin: '24px 0' }}>or</Divider>

        <Button
          onClick={handleGoogleSignUp}
          loading={loading}
          block
          icon={<GoogleOutlined />}
          size="large"
          style={{ 
            height: '50px', 
            fontSize: '16px',
            borderRadius: '8px',
            fontWeight: 500,
            border: '2px solid #B0BEC5',
            marginBottom: '24px'
          }}
        >
          Sign up with Google
        </Button>

        <div style={{ textAlign: 'center' }}>
          <Text type="secondary">Already have an account? </Text>
          <Button 
            type="link" 
            onClick={handleLogin} 
            style={{ 
              padding: 0,
              fontWeight: 500,
              fontSize: '15px'
            }}
          >
            Sign in here
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default Register;

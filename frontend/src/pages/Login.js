import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Alert, Divider } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined, ShoppingOutlined, GoogleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { signInWithEmail, signInWithGoogle, getIdToken, resendVerificationEmail } from '../services/firebaseAuth';

const { Title, Text } = Typography;

const Login = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values) => {
    setLoading(true);
    setError('');
    setNeedsVerification(false);

    try {
      const identifier = values.identifier; // Can be email or username
      const password = values.password;
      let email = identifier;

      // Check if identifier is an email or username
      const isEmail = identifier.includes('@');
      
      if (!isEmail) {
        // Username provided - get email from backend
        const response = await fetch('/api/users/username/email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username: identifier }),
        });

        if (!response.ok) {
          setError('Invalid username or password');
          setLoading(false);
          return;
        }

        const data = await response.json();
        email = data.email;
      }

      // Sign in with Firebase using email
      const userCredential = await signInWithEmail(email, password);
      const firebaseUser = userCredential.user;

      // Check email verification
      if (!firebaseUser.emailVerified) {
        setNeedsVerification(true);
        setError('Please verify your email before logging in. Check your inbox for the verification link.');
        setLoading(false);
        return;
      }

      // Get Firebase ID token
      const idToken = await getIdToken();

      // Verify with backend and get user data from PostgreSQL
      const backendResponse = await fetch('/api/users/firebase/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken }),
      });

      if (!backendResponse.ok) {
        const errorData = await backendResponse.json();
        setError(errorData.message || 'Login failed');
        setLoading(false);
        return;
      }

      const user = await backendResponse.json();
      
      // Store user data and Firebase token
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('firebaseToken', idToken);
      
      // Set role based on username (admin gets ADMIN role, others get USER role)
      const userRole = user.username === 'admin' ? 'ADMIN' : 'USER';
      localStorage.setItem('userRole', userRole);
      
      // Redirect based on role
      if (userRole === 'ADMIN') {
        window.location.href = '/admin';
      } else {
        window.location.href = '/dashboard';
      }
      
    } catch (err) {
      console.error('Login error:', err);
      console.error('Error details:', {
        code: err.code,
        message: err.message,
        stack: err.stack
      });
      
      // Handle specific Firebase errors
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid email/username or password');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed login attempts. Please try again later.');
      } else if (err.code) {
        // Firebase error with code
        setError(`Authentication error: ${err.code} - ${err.message}`);
      } else {
        // Generic or network error
        setError(err.message || 'An error occurred during login. Please check console for details.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      setError('Verification email sent! Please check your inbox.');
    } catch (err) {
      setError('Failed to resend verification email. Please try again.');
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');

    try {
      // Sign in with Google
      const userCredential = await signInWithGoogle();
      const firebaseUser = userCredential.user;

      // Get Firebase ID token
      const idToken = await getIdToken();

      // Check if user exists in backend
      const loginResponse = await fetch('/api/users/firebase/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken }),
      });

      let user;

      if (loginResponse.status === 404) {
        // New Google user - register in backend
        const displayName = firebaseUser.displayName || `user_${firebaseUser.uid.substring(0, 8)}`;
        
        const registerResponse = await fetch('/api/users/firebase/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            firebaseUid: firebaseUser.uid,
            email: firebaseUser.email,
            username: displayName,
          }),
        });

        if (!registerResponse.ok) {
          const errorData = await registerResponse.json();
          setError(errorData.message || 'Registration failed');
          setLoading(false);
          return;
        }

        user = await registerResponse.json();
      } else if (loginResponse.ok) {
        // Existing user
        user = await loginResponse.json();
      } else {
        const errorData = await loginResponse.json();
        setError(errorData.message || 'Login failed');
        setLoading(false);
        return;
      }

      // Store user data and Firebase token
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('firebaseToken', idToken);
      
      // Set role based on username (admin gets ADMIN role, others get USER role)
      const userRole = user.username === 'admin' ? 'ADMIN' : 'USER';
      localStorage.setItem('userRole', userRole);
      
      // Redirect based on role
      if (userRole === 'ADMIN') {
        window.location.href = '/admin';
      } else {
        window.location.href = '/dashboard';
      }
      
    } catch (err) {
      console.error('Google sign-in error:', err);
      
      // Handle specific Firebase errors
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled. Please try again.');
      } else if (err.code === 'auth/popup-blocked') {
        setError('Pop-up blocked. Please allow pop-ups for this site.');
      } else {
        setError(err.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = () => {
    navigate('/register');
  };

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
            <ShoppingOutlined style={{ fontSize: '40px', color: 'white' }} />
          </div>
          <Title level={2} style={{ 
            marginBottom: '8px',
            color: '#333333',
            fontWeight: 'bold'
          }}>
            Welcome Back
          </Title>
          <Text type="secondary" style={{ fontSize: '15px', color: '#607D8B' }}>
            Sign in to continue to Real-Time Auction System
          </Text>
        </div>

        {error && (
          <Alert
            message={error}
            type="error"
            style={{ marginBottom: '24px', borderRadius: '8px' }}
            showIcon
            action={needsVerification && (
              <Button size="small" type="link" onClick={handleResendVerification}>
                Resend Email
              </Button>
            )}
          />
        )}

        <Form
          name="login"
          onFinish={onFinish}
          layout="vertical"
          size="large"
        >
          <Form.Item
            name="identifier"
            label={<span style={{ fontWeight: 500, color: '#333333' }}>Email or Username</span>}
            rules={[
              { required: true, message: 'Please input your email or username!' },
            ]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#B0BEC5' }} />}
              placeholder="Enter your email or username"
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
              placeholder="Enter your password"
              style={{ borderRadius: '8px', height: '48px' }}
            />
          </Form.Item>

          <Form.Item style={{ marginTop: '32px' }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              icon={<LoginOutlined />}
              style={{ 
                height: '50px', 
                fontSize: '16px',
                borderRadius: '8px',
                fontWeight: 500
              }}
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>

        <Divider style={{ margin: '24px 0' }}>or</Divider>

        <Button
          onClick={handleGoogleSignIn}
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
          Sign in with Google
        </Button>

        <div style={{ textAlign: 'center' }}>
          <Text type="secondary">Don't have an account? </Text>
          <Button 
            type="link" 
            onClick={handleRegister} 
            style={{ 
              padding: 0,
              fontWeight: 500,
              fontSize: '15px'
            }}
          >
            Create account
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default Login;

import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input } from 'antd';
import { GoogleOutlined } from '@ant-design/icons';
import { UnverifiedEmail, useAuth } from '../context/Auth';
import { DEMO } from '../services/config';
import { firebase } from '../services/identity';
import { PERSONAS } from '../demo/data';
import Door from '../components/Door';
import Paddle from '../components/Paddle';

export const describe = async (error) => (await firebase()).describeError(error);

function Personas() {
  const { become } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const enter = async (persona) => {
    await become(persona.id);
    navigate(persona.role === 'ADMIN' ? '/admin' : location.state?.from || '/auctions');
  };
  return (
    <Door heading="Pick up a paddle" text="This demo needs no account. Choose who to be; you can switch at any time.">
      <h2>Look around as</h2>
      <p>Everything stays in this browser tab.</p>
      <div className="door__personas">
        {PERSONAS.map((persona) => (
          <button key={persona.id} type="button" className="persona" onClick={() => enter(persona)}>
            <Paddle id={persona.id} tone="baize" size={44} handle={false} />
            <div><b>{persona.label}</b><span>{persona.about}</span></div>
          </button>
        ))}
      </div>
    </Door>
  );
}

function SignInForm() {
  const { user, isAdmin, signIn, signInWithGoogle } = useAuth();
  const location = useLocation();
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ? { type: 'success', text: location.state.notice } : null);
  const [unverified, setUnverified] = useState(false);

  if (user) return <Navigate to={location.state?.from || (isAdmin ? '/admin' : '/auctions')} replace />;

  const attempt = async (kind, action) => {
    setBusy(kind);
    setNotice(null);
    setUnverified(false);
    try {
      await action();
    } catch (error) {
      if (error instanceof UnverifiedEmail) {
        setUnverified(true);
        setNotice({ type: 'warning', text: 'Confirm your email first: open the link we sent you, then sign in.' });
      } else {
        const text = await describe(error);
        if (text) setNotice({ type: 'error', text });
      }
    }
    setBusy(null);
  };

  const resend = () => attempt('resend', async () => {
    await (await firebase()).resendVerification();
    setNotice({ type: 'success', text: 'Sent again. It can take a minute to arrive.' });
  });

  return (
    <Door heading="Take your seat in the room" text="Bid live against everyone else, and see every paddle go up as it happens.">
      <h2>Sign in</h2>
      <p>You can browse without an account. Bidding and selling need one.</p>
      {notice && (
        <Alert type={notice.type} message={notice.text} showIcon style={{ marginBottom: 20 }}
          action={unverified && <Button size="small" onClick={resend} loading={busy === 'resend'}>Send again</Button>} />
      )}
      <Form layout="vertical" requiredMark={false} onFinish={(values) => attempt('password', () => signIn(values.identifier.trim(), values.password))}>
        <Form.Item name="identifier" label="Email or username" rules={[{ required: true, whitespace: true, message: 'Enter your email or username.' }]}><Input size="large" autoComplete="username" /></Form.Item>
        <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Enter your password.' }]}><Input.Password size="large" autoComplete="current-password" /></Form.Item>
        <Button type="primary" size="large" htmlType="submit" block loading={busy === 'password'}>Sign in</Button>
      </Form>
      <div className="door__or">or</div>
      <Button size="large" block icon={<GoogleOutlined />} loading={busy === 'google'} onClick={() => attempt('google', signInWithGoogle)}>Continue with Google</Button>
      <p className="door__swap">New here? <Link to="/register">Create an account</Link></p>
    </Door>
  );
}

export default function SignIn() {
  return DEMO ? <Personas /> : <SignInForm />;
}

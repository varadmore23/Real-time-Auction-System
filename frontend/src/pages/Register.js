import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input } from 'antd';
import { GoogleOutlined } from '@ant-design/icons';
import { useAuth } from '../context/Auth';
import { DEMO } from '../services/config';
import Door from '../components/Door';
import { describe } from './SignIn';

const RULES = [
  [/.{8,}/, '8 characters'],
  [/[A-Z]/, 'a capital letter'],
  [/[0-9]/, 'a number'],
  [/[^A-Za-z0-9\s]/, 'a symbol'],
];
const missingFrom = (password = '') => RULES.filter(([rule]) => !rule.test(password)).map(([, name]) => name);

export default function Register() {
  const { user, register, signInWithGoogle } = useAuth();
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);
  const password = Form.useWatch('password', form);
  const met = RULES.length - missingFrom(password).length;

  if (DEMO) return <Navigate to="/login" replace />;
  if (user) return <Navigate to="/auctions" replace />;

  const attempt = async (kind, action) => {
    setBusy(kind);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(await describe(error));
    }
    setBusy(null);
  };

  const submit = (values) => attempt('email', async () => {
    const email = values.email.trim();
    await register({ email, password: values.password, username: values.username.trim() });
    navigate('/login', { state: { notice: `Almost there. Open the link we sent to ${email}, then sign in.` } });
  });

  return (
    <Door heading="Get your own paddle" text="One account for bidding and selling. Your paddle number stays with you.">
      <h2>Create an account</h2>
      <p>We'll send a link to confirm your email.</p>
      {problem && <Alert type="error" message={problem} showIcon style={{ marginBottom: 20 }} />}
      <Form form={form} layout="vertical" requiredMark={false} onFinish={submit}>
        <Form.Item name="username" label="Username" extra="Other bidders see this." rules={[{ required: true, whitespace: true, message: 'Choose a username.' }, { pattern: /^\s*[A-Za-z0-9_. -]{3,50}\s*$/, message: 'Use 3 to 50 letters, numbers, spaces, dots, dashes or underscores.' }]}><Input size="large" autoComplete="username" /></Form.Item>
        <Form.Item name="email" label="Email" rules={[{ required: true, message: 'Enter your email.' }, { type: 'email', message: 'Enter a valid email address.' }]}><Input size="large" type="email" autoComplete="email" /></Form.Item>
        <Form.Item name="password" label="Password" validateTrigger="onBlur" rules={[{ validator: (_, value) => { const missing = missingFrom(value); return missing.length ? Promise.reject(new Error(`Still needs ${missing.join(', ')}.`)) : Promise.resolve(); } }]}><Input.Password size="large" autoComplete="new-password" /></Form.Item>
        <div className="strength" aria-hidden>{RULES.map(([, name], i) => <i key={name} className={i < met ? 'on' : ''} />)}</div>
        <Button type="primary" size="large" htmlType="submit" block loading={busy === 'email'}>Create account</Button>
      </Form>
      <div className="door__or">or</div>
      <Button size="large" block icon={<GoogleOutlined />} loading={busy === 'google'} onClick={() => attempt('google', signInWithGoogle)}>Continue with Google</Button>
      <p className="door__swap">Already have one? <Link to="/login">Sign in</Link></p>
    </Door>
  );
}

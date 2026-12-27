import React, { useState } from 'react';
import { Alert, App, Button, Form, Input, Upload } from 'antd';
import { IdcardOutlined, SmileOutlined } from '@ant-design/icons';
import { upload, users } from '../services/api';
import { assetUrl } from '../services/config';
import { useAuth } from '../context/Auth';
import { paddleNumber } from '../utils/paddle';
import { dateTime } from '../utils/format';
import Paddle from '../components/Paddle';
import Verified from '../components/Verified';

const PHOTOS = 'image/jpeg,image/png,image/webp';
const MAX_FILE = 10 * 1024 * 1024;

function Verification() {
  const { user, reload } = useAuth();
  const { message } = App.useApp();
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const status = user.verificationStatus;

  if (user.isVerifiedSeller) return <Alert type="success" showIcon message={`Verified${user.verifiedAt ? ` on ${dateTime(user.verifiedAt)}` : ''}. Buyers see a badge next to your name.`} />;
  if (status === 'pending') return <Alert type="info" showIcon message="Your documents are being checked. We'll send you a message when it's done." />;

  const slot = (name, label, icon) => (
    <Upload.Dragger
      key={name} accept={PHOTOS} showUploadList={false}
      beforeUpload={(file) => {
        if (file.size > MAX_FILE) message.error('Choose a photo under 10 MB.');
        else setFiles((now) => ({ ...now, [name]: { raw: file, preview: URL.createObjectURL(file) } }));
        return false;
      }}
    >
      {files[name] ? <img src={files[name].preview} alt={label} /> : <><span style={{ fontSize: 24, color: 'var(--muted)' }}>{icon}</span><div>{label}</div></>}
    </Upload.Dragger>
  );
  const submit = async () => {
    setBusy(true);
    try {
      await users.submitDocuments(files.front.raw, files.back?.raw, files.selfie.raw);
      message.success('Documents sent');
      setFiles({});
      await reload();
    } catch (error) {
      message.error(error.message);
    }
    setBusy(false);
  };

  return (
    <>
      {status === 'rejected' && <Alert type="error" showIcon message={`Not accepted: ${user.verificationNotes || 'no reason given'}. You can send new photos.`} />}
      <p className="muted" style={{ marginTop: 8, maxWidth: '62ch' }}>Buyers trust verified sellers more, and bidding on your lots continues even while a report is looked into. Send photos of your ID and of yourself holding it. Only admins review them.</p>
      <div className="documents">
        {slot('front', 'Front of your ID', <IdcardOutlined />)}
        {slot('back', 'Back (if it has one)', <IdcardOutlined />)}
        {slot('selfie', 'You, holding it', <SmileOutlined />)}
      </div>
      <Button type="primary" disabled={!files.front || !files.selfie} loading={busy} onClick={submit}>Send for verification</Button>
    </>
  );
}

export default function Profile() {
  const { user, isAdmin, reload, signOut } = useAuth();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const username = Form.useWatch('username', form);

  const changePicture = async (file) => {
    if (file.size > MAX_FILE) {
      message.error('Choose a photo under 10 MB.');
      return;
    }
    try {
      await users.setPicture(user.id, await upload(file));
      await reload();
      message.success('Photo changed');
    } catch (error) {
      message.error(error.message);
    }
  };

  const save = async (values) => {
    setBusy(true);
    try {
      await users.rename(user.id, values.username.trim());
      await reload();
      message.success('Username changed');
    } catch (error) {
      form.setFields([{ name: 'username', errors: [error.message] }]);
    }
    setBusy(false);
  };

  return (
    <div className="page profile">
      <div className="profile__card">
        {user.profileImageUrl ? <img className="profile__picture" src={assetUrl(user.profileImageUrl)} alt="" /> : <Paddle id={user.id} tone="baize" size={120} />}
        <div><h1 style={{ fontSize: '1.5rem', overflowWrap: 'anywhere' }}>{user.username}</h1><p className="muted">Paddle {paddleNumber(user.id)}</p></div>
        {user.isVerifiedSeller && <Verified />}
        <Upload accept={PHOTOS} showUploadList={false} beforeUpload={(file) => { changePicture(file); return false; }}><Button>{user.profileImageUrl ? 'Change photo' : 'Add a photo'}</Button></Upload>
        <Button type="text" onClick={signOut}>Sign out</Button>
      </div>
      <div className="stack">
        <section className="sheet">
          <h2 style={{ marginBottom: 18 }}>Your details</h2>
          <Form key={user.id} form={form} layout="vertical" requiredMark={false} initialValues={{ username: user.username }} onFinish={save} style={{ maxWidth: 420 }}>
            <Form.Item name="username" label="Username" extra={isAdmin ? 'The admin account keeps its name.' : 'Other bidders see this.'} rules={[{ required: true, whitespace: true, message: 'Enter a username.' }, { pattern: /^\s*[A-Za-z0-9_. -]{3,50}\s*$/, message: 'Use 3 to 50 letters, numbers, spaces, dots, dashes or underscores.' }]}><Input disabled={isAdmin} /></Form.Item>
            <Form.Item label="Email" extra="This is how you sign in, so it can't be changed here."><Input value={user.email} readOnly variant="filled" /></Form.Item>
            {!isAdmin && <Button type="primary" htmlType="submit" loading={busy} disabled={!username || username.trim() === user.username}>Save changes</Button>}
          </Form>
        </section>
        {!isAdmin && <section className="sheet"><h2 style={{ marginBottom: 14 }}>Seller verification</h2><Verification /></section>}
      </div>
    </div>
  );
}

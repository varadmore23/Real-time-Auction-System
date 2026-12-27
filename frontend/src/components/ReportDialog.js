import React, { useState } from 'react';
import { App, Button, Form, Input, Modal, Upload } from 'antd';
import { PaperClipOutlined } from '@ant-design/icons';
import { auctions as api } from '../services/api';

export default function ReportDialog({ auction, open, onClose }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);

  const submit = async ({ reason }) => {
    setBusy(true);
    try {
      await api.report(auction.id, reason.trim(), files[0]);
      message.success('Report sent. You will hear back in your messages.');
      form.resetFields();
      setFiles([]);
      onClose();
    } catch (error) {
      message.error(error.message);
    }
    setBusy(false);
  };

  return (
    <Modal title="Report this lot" open={open} onCancel={onClose} okText="Send report" onOk={form.submit} confirmLoading={busy}>
      <Form form={form} layout="vertical" onFinish={submit} requiredMark={false} style={{ marginTop: 16 }}>
        <Form.Item name="reason" label="What's wrong with it?" rules={[{ required: true, whitespace: true, message: 'Describe the problem.' }]}>
          <Input.TextArea rows={4} placeholder="The photo comes from another website, the item is not as described…" />
        </Form.Item>
        <Upload accept="image/jpeg,image/png,image/webp,application/pdf" maxCount={1} fileList={files} beforeUpload={(file) => { setFiles([file]); return false; }} onRemove={() => setFiles([])}>
          <Button icon={<PaperClipOutlined />}>Attach a screenshot</Button>
        </Upload>
      </Form>
    </Modal>
  );
}

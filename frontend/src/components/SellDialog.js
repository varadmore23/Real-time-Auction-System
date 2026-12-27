import React, { useState } from 'react';
import { App, DatePicker, Form, Input, InputNumber, Modal, Segmented, Upload } from 'antd';
import { CameraOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { auctions as api, upload } from '../services/api';
import { useAccount } from '../context/Account';
import { useAuctions } from '../context/Auctions';
import { money } from '../utils/format';

const LENGTHS = [
  { label: '1 hour', value: 1 }, { label: '6 hours', value: 6 }, { label: '1 day', value: 24 }, { label: '3 days', value: 72 }, { label: 'Pick a time', value: 'custom' },
];
const MAX_FILE = 10 * 1024 * 1024;
const listingFee = (price) => (price < 5000 ? 25 : 100);

export default function SellDialog({ open, onClose }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const { reload } = useAuctions();
  const { balance, loaded, refresh } = useAccount();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const length = Form.useWatch('length', form);
  const price = Form.useWatch('startingPrice', form);
  const fee = listingFee(price || 0);

  const pick = (chosen) => {
    if (!chosen.type.startsWith('image/') || chosen.type === 'image/svg+xml') message.error('Choose a JPG, PNG, GIF or WebP photo.');
    else if (chosen.size > MAX_FILE) message.error('Choose a photo under 10 MB.');
    else setFile({ raw: chosen, preview: URL.createObjectURL(chosen) });
    return false; // sent with the form, not on its own
  };

  const submit = async (values) => {
    setBusy(true);
    try {
      const imageUrl = file ? await upload(file.raw) : undefined;
      const endTime = values.length === 'custom' ? values.endTime : dayjs().add(values.length, 'hour');
      await api.create({
        title: values.title.trim(), description: values.description?.trim() || '', startingPrice: values.startingPrice, endTime: endTime.toISOString(), imageUrl,
      });
      message.success('Sent for review. It goes live once the photo is approved.');
      form.resetFields();
      setFile(null);
      reload();
      refresh();
      onClose();
    } catch (error) {
      message.error(error.message);
    }
    setBusy(false);
  };

  return (
    <Modal title="Sell something" open={open} onCancel={onClose} okText="Send for review" onOk={form.submit} confirmLoading={busy} width={560} destroyOnHidden={false}>
      <Form form={form} layout="vertical" onFinish={submit} initialValues={{ length: 24 }} requiredMark={false} style={{ marginTop: 16 }}>
        <Form.Item label="Photo" extra="Your own photo, up to 10 MB. Without one, an admin has to approve the lot by hand.">
          <Upload.Dragger accept="image/jpeg,image/png,image/gif,image/webp" beforeUpload={pick} showUploadList={false}>
            {file ? <img src={file.preview} alt="Your lot" style={{ maxHeight: 180, margin: '0 auto', borderRadius: 6 }} /> : (
              <><CameraOutlined style={{ fontSize: 28, color: 'var(--muted)' }} /><p style={{ marginTop: 8 }}>Drop a photo here, or click to choose one</p></>
            )}
          </Upload.Dragger>
        </Form.Item>
        <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true, message: 'Give the lot a title.' }, { max: 200, message: 'Keep the title under 200 characters.' }]}>
          <Input placeholder="Brass-horn gramophone, 1930s" />
        </Form.Item>
        <Form.Item name="description" label="Description">
          <Input.TextArea rows={4} placeholder="Condition, age, measurements, anything repaired" />
        </Form.Item>
        <Form.Item
          name="startingPrice" label="Starting price"
          extra={`Listing fee: ${money(fee)}, taken from your wallet when the lot goes live. We keep 2.5% of the sale.`}
          rules={[{ required: true, message: 'Set a starting price.' }]}
        >
          <InputNumber prefix="₹" min={1} max={99999999} precision={2} controls={false} style={{ width: '100%' }} />
        </Form.Item>
        {loaded && balance < fee && <p style={{ color: 'var(--alarm)', margin: '-12px 0 20px' }}>Your wallet has {money(balance)}. Add at least {money(fee - balance)} before the review, or the lot can't go live.</p>}
        <Form.Item name="length" label="Open for bids for">
          <Segmented options={LENGTHS} block />
        </Form.Item>
        {length === 'custom' && (
          <Form.Item
            name="endTime" label="Closes on"
            rules={[{ required: true, message: 'Choose when bidding closes.' }, { validator: (_, value) => (!value || value.isAfter(dayjs().add(5, 'minute')) ? Promise.resolve() : Promise.reject(new Error('Choose a time at least 5 minutes from now.'))) }]}
          >
            <DatePicker showTime={{ format: 'h:mm a', use12Hours: true }} format="D MMM YYYY, h:mm a" disabledDate={(day) => day.isBefore(dayjs().startOf('day'))} style={{ width: '100%' }} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

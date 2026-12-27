import { http } from './http';

const get = (path) => http('GET', path);
const post = (path, body) => http('POST', path, body);
const put = (path, body) => http('PUT', path, body);

const formData = (fields) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => value && form.append(key, value));
  return form;
};

export const auctions = {
  all: () => get('/api/auctions'),
  one: (id) => get(`/api/auctions/${id}`),
  bids: (id) => get(`/api/auctions/${id}/bids`),
  create: (auction) => post('/api/auctions', auction),
  bid: (id, amount) => post(`/api/auctions/${id}/bids`, { amount }),
  report: (id, reason, evidence) => post(`/api/auctions/${id}/report`, formData({ reason, evidence })),
};

export const users = {
  login: (idToken) => post('/api/users/firebase/login', { idToken }),
  register: (idToken, username, autoRename = false) =>
    post('/api/users/firebase/register', { idToken, username, autoRename }),
  emailFor: (username) => post('/api/users/username/email', { username }),
  one: (id) => get(`/api/users/${id}`),
  rename: (id, username) => put(`/api/users/${id}`, { username }),
  setPicture: (id, imageUrl) => put(`/api/users/${id}/profile-image`, { imageUrl }),
  auctions: (id) => get(`/api/users/${id}/auctions`),
  bids: (id) => get(`/api/users/${id}/bids`),
  won: (id) => get(`/api/users/${id}/won-auctions`),
  messages: (id) => get(`/api/users/${id}/messages`),
  readMessage: (id, messageId) => put(`/api/users/${id}/messages/${messageId}/read`),
  submitDocuments: (idFront, idBack, selfie) =>
    post('/api/verify/upload-documents', formData({ idFront, idBack, selfie })),
};

export const wallet = {
  balance: (userId) => get(`/api/wallet/balance/${userId}`),
  addFunds: (userId, amount) => post(`/api/wallet/add-funds/${userId}`, { amount }),
  transactions: (userId) => get(`/api/wallet/transactions/${userId}`),
};

/** @returns the address of the uploaded file */
export const upload = async (file) => (await post('/api/files/upload', formData({ file }))).fileUrl;

export const admin = {
  status: () => get('/api/admin/status'),
  replicationLag: () => get('/api/admin/replication-lag'),
  triggerElection: () => post('/api/admin/election/trigger'),
  users: () => get('/api/admin/users'),
  suspend: (id, hours, reason) => post(`/api/admin/users/${id}/suspend`, { hours, reason }),
  ban: (id, reason) => post(`/api/admin/users/${id}/ban`, { reason }),
  reinstate: (id) => post(`/api/admin/users/${id}/unban`),
  verifications: () => get('/api/admin/verifications'),
  verify: (id, status, notes) => post(`/api/admin/verify/${id}`, { status, notes }),
  reports: () => get('/api/admin/reports'),
  reviewReport: (id, status, adminNotes) => post(`/api/admin/reports/${id}/review`, { status, adminNotes }),
  endAuction: (id) => post(`/api/admin/auctions/${id}/end`),
  deleteAuction: (id) => http('DELETE', `/api/admin/auctions/${id}/force-delete`),
  recentBids: () => get('/api/admin/recent-bids'),
  failedBids: () => get('/api/admin/failed-bids'),
  alerts: () => get('/api/admin/bid-alerts'),
  acknowledgeAlert: (id) => post(`/api/admin/bid-alerts/${id}/acknowledge`),
  images: () => get('/api/admin/image-verifications'),
  approveImage: (id, notes) => post(`/api/admin/image-verifications/${id}/approve`, { notes }),
  rejectImage: (id, notes) => post(`/api/admin/image-verifications/${id}/reject`, { notes }),
  wallets: () => get('/api/admin/wallet/all'),
  transactions: () => get('/api/admin/wallet/transactions/all'),
};

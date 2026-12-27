/**
 * An auction house in the browser. It answers the same requests and sends the same live events
 * as the real backend, follows the same rules, and brings its own bidders.
 * Nothing leaves this tab: state lives in memory with a copy in sessionStorage.
 */
import { BIDDERS, HOUSE, LOTS, PERSONAS } from './data';

const STORAGE_KEY = 'auction-demo';
const VERSION = 4;
const MAX_AGE = 30 * 60 * 1000;
const MINUTE = 60 * 1000;
const MAX_RAISE = 1000;
const ADMIN = 'demo-admin';

const uid = () => crypto.randomUUID();
const iso = (time = Date.now()) => new Date(time).toISOString();
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (low, high) => low + Math.random() * (high - low);
const rupees = (amount) => `₹${amount.toLocaleString('en-IN')}`;

let state;
let dirty = false;
let deliver = () => {};
let currentUserId = PERSONAS[0].id;

class Refused extends Error {
  constructor(status, message, error) {
    super(message);
    this.status = status;
    this.error = error;
  }
}

// ---------- state ----------

const makeUser = (person, daysAgo) => ({
  id: person.id,
  username: person.username,
  email: person.email || `${person.username}@demo.example`,
  role: person.role || 'USER',
  status: 'ACTIVE',
  suspendedUntil: null,
  suspensionReason: null,
  profileImageUrl: null,
  isVerifiedSeller: Boolean(person.verified),
  verificationStatus: person.verified ? 'verified' : null,
  verificationNotes: null,
  createdAt: iso(Date.now() - daysAgo * 24 * 60 * MINUTE),
});

function hangLot(index, endsIn, startedAgo = 0) {
  const lot = LOTS[index % LOTS.length];
  const auction = {
    id: uid(),
    title: lot.title,
    description: lot.description,
    startingPrice: lot.price,
    currentPrice: lot.price,
    imageUrl: `/lots/${lot.image}.svg`,
    sellerId: lot.seller,
    status: 'ACTIVE',
    imageValidationStatus: 'approved',
    fraudRiskScore: Math.floor(between(2, 18)),
    isStockImage: false,
    isDuplicate: false,
    isFlagged: false,
    winnerId: null,
    winnerName: null,
    createdAt: iso(Date.now() - startedAgo),
    endTime: iso(Date.now() + endsIn),
    ceiling: lot.worth * between(0.85, 1.15), // what the simulated bidders will go to
  };
  state.auctions.push(auction);
  return auction;
}

function seed() {
  state = {
    version: VERSION, savedAt: Date.now(), startedAt: Date.now() - 93 * MINUTE, clock: 4180, coordinator: 3, nextLot: 0,
    users: [], auctions: [], bids: [], wallets: {}, transactions: [], messages: [], failedBids: [], alerts: [], reports: [],
  };
  [...PERSONAS, ...HOUSE, ...BIDDERS].forEach((person, i) => {
    state.users.push(makeUser(person, 160 - i * 11));
    state.wallets[person.id] = { id: uid(), userId: person.id, balance: 0 };
    if (person.id !== ADMIN) post(person.id, 'DEPOSIT', person.id.startsWith('demo-b') ? 400000 : 45000, 'Added to wallet', null, 9 * 24 * 60 * MINUTE);
  });

  const minutes = [2.6, 7, 13, 21, 34, 48, 62, 85, 110, 150];
  minutes.forEach((endsIn, i) => {
    const auction = hangLot(i, endsIn * MINUTE, between(60, 300) * MINUTE);
    const bids = i === 9 ? 0 : Math.floor(between(3, 9));
    for (let n = bids; n > 0; n -= 1) simulateBid(auction, (n * 4 + between(5, 8)) * MINUTE);
  });
  // Meera is already in the race for one lot and has just been outbid on another
  const [, second, third] = state.auctions;
  record(second, PERSONAS[0].id, second.currentPrice + 250, 3 * MINUTE);
  record(third, PERSONAS[0].id, third.currentPrice + 300, 5 * MINUTE);
  simulateBid(third, MINUTE);
  state.nextLot = minutes.length;

  // Lots that sold earlier
  [[11, 26, 5], [10, 60 * 7, 6], [8, 60 * 30, 4], [4, 60 * 52, 7]].forEach(([lot, endedAgo, bids], i) => {
    const auction = hangLot(lot, MINUTE, (endedAgo + 300) * MINUTE);
    for (let n = bids; n > 0; n -= 1) simulateBid(auction, (endedAgo + n * 9) * MINUTE);
    if (i === 1) record(auction, PERSONAS[0].id, auction.currentPrice + 200, (endedAgo + 2) * MINUTE);
    auction.endTime = iso(Date.now() - endedAgo * MINUTE);
    settle(auction, endedAgo * MINUTE);
  });

  const waiting = hangLot(7, 26 * 60 * MINUTE);
  Object.assign(waiting, {
    title: 'Bakelite table radio, ivory', description: 'Powers on. Dial glass has a hairline crack.', status: 'PENDING', imageValidationStatus: 'pending',
    sellerId: 'demo-s3', startingPrice: 2400, currentPrice: 2400, fraudRiskScore: 41, imageValidationNotes: 'A similar picture appears in another listing.',
  });
  Object.assign(state.users.find((user) => user.id === 'demo-s3'), {
    verificationStatus: 'pending', idFrontUrl: '/lots/document.svg', idBackUrl: '/lots/document.svg', selfieWithIdUrl: '/lots/document.svg',
  });
  const reported = state.auctions[5];
  state.reports.push({
    id: uid(), auctionId: reported.id, reportedByUserId: 'demo-b3', sellerId: reported.sellerId, reason: 'The description says no restoration, but the second photo shows filler near the bridge.',
    evidenceUrl: null, status: 'pending', adminNotes: null, createdAt: iso(Date.now() - 42 * MINUTE), reviewedAt: null,
  });
  alertAdmin(state.auctions[0].id, 'demo-b7', 'RAPID_BIDDING', 'MEDIUM', 'Placed 6 bids in the last 5 minutes');
  message(PERSONAS[0].id, 'WELCOME', 'Your paddle is ready', 'You have ₹45,000 of demo money. Bid on anything in the room; the other bidders are simulated.', null);
  save();
}

function save() {
  dirty = false;
  state.savedAt = Date.now();
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ state, currentUserId }));
  } catch {
    // Storage is full or blocked: the demo still works, it just starts over on reload
  }
}

function load() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (stored?.state.version === VERSION && Date.now() - stored.state.savedAt < MAX_AGE) {
      state = stored.state;
      currentUserId = stored.currentUserId;
      return;
    }
  } catch {
    // Unreadable: start over
  }
  seed();
}

const userOf = (id) => state.users.find((user) => user.id === id);
const nameOf = (id) => userOf(id)?.username || 'Unknown';
const bidsOn = (auctionId) => state.bids.filter((bid) => bid.auctionId === auctionId); // oldest first
const leaderOf = (auctionId) => bidsOn(auctionId).at(-1)?.bidderId;
const newestFirst = (list) => [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const auctionView = ({ ceiling, heat, ...auction }) => ({
  ...auction,
  bidCount: bidsOn(auction.id).length,
  sellerName: nameOf(auction.sellerId),
  sellerVerified: Boolean(userOf(auction.sellerId)?.isVerifiedSeller),
});
const bidView = (bid) => ({ ...bid, bidderName: nameOf(bid.bidderId) });

// ---------- events ----------

const announce = (type, auctionId, details) => {
  state.clock += 1;
  const event = { ...details, type, auctionId, logicalTimestamp: state.clock, serverTime: iso() };
  deliver(`/topic/auction/${auctionId}`, event);
  deliver('/topic/auctions', event);
};
const announceUpdate = (auction) => announce('AUCTION_UPDATE', auction.id, { auction: auctionView(auction) });
const tell = (userId, notification) => userId === currentUserId && deliver('/user/queue/notifications', notification);

function message(userId, messageType, subject, content, auctionId, ago = 0) {
  state.messages.push({ id: uid(), userId, auctionId, messageType, subject, content, read: ago > 0, createdAt: iso(Date.now() - ago) });
  if (!ago) tell(userId, { type: 'MESSAGE', auctionId, message: subject });
}

function alertAdmin(auctionId, bidderId, alertType, severity, text) {
  state.alerts.push({ id: uid(), auctionId, bidderId, alertType, severity, message: text, detectedAt: iso(), acknowledged: false });
}

// ---------- money ----------

function post(userId, transactionType, change, description, referenceId, ago = 0) {
  const account = state.wallets[userId];
  const balanceBefore = account.balance;
  account.balance = Math.round((account.balance + change) * 100) / 100;
  state.transactions.push({
    id: uid(), userId, transactionType, amount: Math.abs(change), balanceBefore, balanceAfter: account.balance,
    transactionStatus: 'COMPLETED', description, referenceId, createdAt: iso(Date.now() - ago),
  });
}

const committed = (userId, exceptAuction) => state.auctions
  .filter((auction) => auction.status === 'ACTIVE' && auction.id !== exceptAuction && leaderOf(auction.id) === userId)
  .reduce((sum, auction) => sum + auction.currentPrice, 0);

const listingFee = (price) => (price < 5000 ? 25 : 100);

// ---------- bidding ----------

function record(auction, bidderId, amount, ago = 0) {
  state.clock += 1;
  const bid = {
    id: uid(), auctionId: auction.id, bidderId, amount, timestamp: iso(Date.now() - ago),
    logicalTimestamp: state.clock, serverId: 1 + (state.clock % 3),
  };
  state.bids.push(bid);
  auction.currentPrice = amount;
  dirty = true;
  return bid;
}

function simulateBid(auction, ago = 0) {
  const leader = leaderOf(auction.id);
  const rivals = BIDDERS.filter((bidder) => bidder.id !== leader && bidder.id !== currentUserId);
  const steps = auction.currentPrice < 6000 ? [50, 100, 100, 200] : [100, 200, 250, 500, 500, 1000];
  const amount = auction.currentPrice + pick(steps);
  if (amount > auction.ceiling) return;
  const bid = record(auction, pick(rivals).id, amount, ago);
  if (ago) return;
  announceBid(auction, bid, leader);
}

function announceBid(auction, bid, previousLeader) {
  announce('BID_UPDATE', auction.id, { bid: bidView(bid), currentPrice: bid.amount, auctionTitle: auction.title });
  if (previousLeader && previousLeader !== bid.bidderId) {
    tell(previousLeader, {
      type: 'OUTBID', auctionId: auction.id, auctionTitle: auction.title, currentPrice: bid.amount,
      message: `You've been outbid on ${auction.title}`,
    });
  }
}

function placeBid(me, auction, amount) {
  const refuse = (type, text) => {
    state.failedBids.push({ id: uid(), auctionId: auction.id, bidderId: me.id, amount, errorType: type, errorMessage: text, serverId: 1, timestamp: iso() });
    throw new Refused(400, text, type);
  };
  if (auction.isFlagged && !userOf(auction.sellerId).isVerifiedSeller) refuse('AUCTION_SAFETY_LOCK', 'This auction has been flagged and the seller is unverified. Bidding is paused for safety.');
  if (auction.status === 'PENDING') refuse('IMAGE_PENDING', 'This auction is still under review. Bidding opens once it is approved.');
  if (auction.status !== 'ACTIVE' || Date.parse(auction.endTime) <= Date.now()) refuse('AUCTION_ENDED', 'This auction has ended');
  if (me.role === 'ADMIN') refuse('ADMIN_BID', 'Admin cannot place bids on auctions');
  if (me.id === auction.sellerId) refuse('CREATOR_BID', 'You cannot bid on your own auction');
  if (!(amount > auction.currentPrice)) refuse('VALIDATION_ERROR', `Bid must be higher than the current price of ${rupees(auction.currentPrice)}`);
  if (amount > auction.currentPrice + MAX_RAISE) refuse('VALIDATION_ERROR', `Bid cannot be more than ₹1000 above the current price (${rupees(auction.currentPrice + MAX_RAISE)} at most)`);
  const available = state.wallets[me.id].balance - committed(me.id, auction.id);
  if (available < amount) refuse('INSUFFICIENT_FUNDS', `You have ${rupees(Math.max(0, available))} available after your other leading bids. Add funds to bid ${rupees(amount)}.`);

  const previousLeader = leaderOf(auction.id);
  const bid = record(auction, me.id, amount);
  announceBid(auction, bid, previousLeader);
  // Somebody in the room usually answers
  auction.heat = Math.random() < 0.75 ? { left: Math.ceil(between(1, 3)), at: Date.now() + between(3500, 9000) } : null;
  return bid;
}

function settle(auction, ago = 0) {
  if (auction.status !== 'ACTIVE') return;
  auction.status = 'ENDED';
  if (!ago && Date.parse(auction.endTime) > Date.now()) auction.endTime = iso();
  const winner = bidsOn(auction.id).at(-1);
  const quoted = `"${auction.title}"`;
  if (winner) {
    const fee = Math.round(winner.amount * 0.025 * 100) / 100;
    auction.winnerId = winner.bidderId;
    auction.winnerName = nameOf(winner.bidderId);
    post(winner.bidderId, 'AUCTION_PAYOUT', -winner.amount, `Paid for ${auction.title}`, auction.id, ago);
    post(auction.sellerId, 'AUCTION_PAYOUT', winner.amount - fee, `Sold ${auction.title}`, auction.id, ago);
    post(ADMIN, 'PROCESSING_FEE', fee, `2.5% of ${auction.title}`, auction.id, ago);
    message(winner.bidderId, 'AUCTION_WON', `You won ${quoted}`, `You won ${quoted} for ${rupees(winner.amount)}. The amount was paid from your wallet.`, auction.id, ago);
    message(auction.sellerId, 'AUCTION_SOLD', 'Your auction sold', `${quoted} sold to ${auction.winnerName} for ${rupees(winner.amount)}. The payout, less the 2.5% fee, is in your wallet.`, auction.id, ago);
  } else {
    message(auction.sellerId, 'AUCTION_UNSOLD', 'Your auction ended without bids', `${quoted} closed with no bids.`, auction.id, ago);
  }
  dirty = true;
  if (ago) return;
  announceUpdate(auction);
  if (winner) {
    tell(winner.bidderId, {
      type: 'AUCTION_WON', auctionId: auction.id, auctionTitle: auction.title, finalBidAmount: winner.amount,
      message: `You won ${auction.title} for ${rupees(winner.amount)}`,
    });
  }
}

function approve(auction, reviewerId, notes) {
  if (auction.status === 'PENDING') {
    const fee = listingFee(auction.startingPrice);
    if (state.wallets[auction.sellerId].balance < fee) {
      throw new Refused(400, `The seller needs ${rupees(fee)} in their wallet for the listing fee`, 'INSUFFICIENT_FUNDS_FOR_LISTING_FEE');
    }
    post(auction.sellerId, 'LISTING_FEE', -fee, 'Listing fee', auction.id);
    post(ADMIN, 'LISTING_FEE_CREDIT', fee, 'Listing fee received', auction.id);
    auction.status = 'ACTIVE';
  }
  Object.assign(auction, { imageValidationStatus: 'approved', validatedAt: iso(), validatedByAdminId: reviewerId, imageValidationNotes: notes || auction.imageValidationNotes });
  announceUpdate(auction);
  message(auction.sellerId, 'IMAGE_APPROVED', 'Your auction is live', `"${auction.title}" passed review and is now open for bids.`, auction.id);
}

// ---------- the passing of time ----------

function tick() {
  const now = Date.now();
  const live = state.auctions.filter((auction) => auction.status === 'ACTIVE');
  live.forEach((auction) => {
    const left = Date.parse(auction.endTime) - now;
    if (left <= 0) {
      settle(auction);
      return;
    }
    if (left < 3000) return;
    if (auction.heat && now >= auction.heat.at) {
      simulateBid(auction);
      auction.heat = auction.heat.left > 1 && leaderOf(auction.id) === currentUserId
        ? { left: auction.heat.left - 1, at: now + between(3000, 8000) } : null;
      return;
    }
    const chance = left < 45000 ? 0.16 : left < 3 * MINUTE ? 0.09 : left < 15 * MINUTE ? 0.035 : 0.008;
    if (Math.random() < chance) simulateBid(auction);
  });

  // New lots come up as old ones sell, and one is always about to close
  const open = live.filter((auction) => auction.status === 'ACTIVE');
  const nextClosing = Math.min(...open.map((auction) => Date.parse(auction.endTime) - now));
  if (open.length < 9 || nextClosing > 6 * MINUTE) {
    announceUpdate(hangLot(state.nextLot, nextClosing > 6 * MINUTE ? between(3, 5) * MINUTE : between(30, 160) * MINUTE));
    state.nextLot += 1;
    dirty = true;
  }

  // Listings by visitors are checked automatically, as the backend does for pictures it trusts
  state.auctions.filter((auction) => auction.status === 'PENDING' && auction.autoReviewAt && auction.autoReviewAt <= now).forEach((auction) => {
    delete auction.autoReviewAt;
    try {
      approve(auction, null, 'Passed the automatic picture check');
    } catch (refused) {
      message(auction.sellerId, 'LISTING_FEE_DUE', 'Listing fee due', refused.message, auction.id);
    }
  });
  if (dirty) save();
}

// ---------- requests ----------

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Refused(400, 'That file could not be read'));
  reader.readAsDataURL(file);
});

const findAuction = (id) => {
  const auction = state.auctions.find((candidate) => candidate.id === id);
  if (!auction) throw new Refused(404, 'Auction not found');
  return auction;
};
const findUser = (id) => {
  const user = userOf(id);
  if (!user) throw new Refused(404, 'User not found');
  return user;
};
const messagesOf = (id) => newestFirst(state.messages.filter((item) => item.userId === id));
const transactionsOf = (id) => newestFirst(state.transactions.filter((item) => item.userId === id));

const routes = [
  ['GET', '/api/auctions', () => newestFirst(state.auctions).map(auctionView)],
  ['GET', '/api/auctions/active', () => state.auctions.filter((auction) => auction.status === 'ACTIVE').map(auctionView)],
  ['POST', '/api/auctions', ({ me, body }) => {
    if (me.role === 'ADMIN') throw new Refused(403, 'Admin cannot create auctions');
    if (!(Date.parse(body.endTime) > Date.now())) throw new Refused(400, 'End time must be in the future');
    const auction = hangLot(0, 0);
    Object.assign(auction, {
      title: body.title, description: body.description || '', startingPrice: body.startingPrice, currentPrice: body.startingPrice,
      imageUrl: body.imageUrl || null, sellerId: me.id, endTime: body.endTime, status: 'PENDING', imageValidationStatus: 'pending',
      ceiling: body.startingPrice * between(1.2, 1.9) + 800, autoReviewAt: body.imageUrl ? Date.now() + 6000 : undefined, // without a picture, an admin decides
    });
    announceUpdate(auction);
    return auctionView(auction);
  }],
  ['GET', '/api/auctions/:id', ({ id }) => auctionView(findAuction(id))],
  ['GET', '/api/auctions/:id/bids', ({ id }) => bidsOn(id).map(bidView).reverse()],
  ['POST', '/api/auctions/:id/bids', ({ id, me, body }) => placeBid(me, findAuction(id), Number(body.amount))],
  ['POST', '/api/auctions/:id/report', async ({ id, me, body }) => {
    const auction = findAuction(id);
    if (auction.sellerId === me.id) throw new Refused(400, 'You cannot report your own auction');
    if (state.reports.some((report) => report.auctionId === id && report.reportedByUserId === me.id && report.status === 'pending')) {
      throw new Refused(400, 'You have already reported this auction');
    }
    const evidence = body.get('evidence');
    state.reports.push({
      id: uid(), auctionId: id, reportedByUserId: me.id, sellerId: auction.sellerId, reason: body.get('reason'),
      evidenceUrl: evidence ? await readFile(evidence) : null, status: 'pending', createdAt: iso(),
    });
    return { success: true };
  }],

  ['GET', '/api/users/:id', ({ id }) => findUser(id)],
  ['PUT', '/api/users/:id', ({ id, body }) => {
    const user = findUser(id);
    const username = body.username.trim();
    if (user.role === 'ADMIN') throw new Refused(409, 'The admin account cannot be renamed');
    if (username.toLowerCase() === 'admin' || state.users.some((other) => other.id !== id && other.username === username)) {
      throw new Refused(409, 'That username is taken. Try another one.');
    }
    user.username = username;
    return user;
  }],
  ['PUT', '/api/users/:id/profile-image', ({ id, body }) => Object.assign(findUser(id), { profileImageUrl: body.imageUrl })],
  ['GET', '/api/users/:id/auctions', ({ id }) => newestFirst(state.auctions.filter((auction) => auction.sellerId === id)).map(auctionView)],
  ['GET', '/api/users/:id/won-auctions', ({ id }) => newestFirst(state.auctions.filter((auction) => auction.winnerId === id)).map(auctionView)],
  ['GET', '/api/users/:id/bids', ({ id }) => state.bids.filter((bid) => bid.bidderId === id)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((bid) => {
      const auction = findAuction(bid.auctionId);
      return {
        ...bid, auctionTitle: auction.title, auctionStatus: auction.status, auctionImageUrl: auction.imageUrl,
        auctionEndTime: auction.endTime, currentPrice: auction.currentPrice, leading: auction.currentPrice === bid.amount,
      };
    })],
  ['GET', '/api/users/:id/messages', ({ id }) => messagesOf(id)],
  ['PUT', '/api/users/:id/messages/:other/read', ({ id, other }) => {
    const found = messagesOf(id).find((item) => item.id === other);
    if (found) found.read = true;
    return { success: true };
  }],

  ['GET', '/api/wallet/balance/:id', ({ id }) => ({ ...state.wallets[id] })],
  ['GET', '/api/wallet/transactions/:id', ({ id }) => transactionsOf(id)],
  ['POST', '/api/wallet/add-funds/:id', ({ id, body }) => {
    if (!(body.amount >= 1 && body.amount <= 1000000)) throw new Refused(400, 'Add between ₹1 and ₹10,00,000');
    post(id, 'DEPOSIT', body.amount, 'Added to wallet');
    return { ...state.wallets[id] };
  }],

  ['POST', '/api/files/upload', async ({ body }) => ({ success: true, fileUrl: await readFile(body.get('file')) })],
  ['POST', '/api/verify/upload-documents', ({ me }) => {
    // The pictures are not kept: this is a demo, and they are identity documents
    Object.assign(me, { verificationStatus: 'pending', verificationNotes: null, idFrontUrl: '/lots/document.svg', idBackUrl: '/lots/document.svg', selfieWithIdUrl: '/lots/document.svg' });
    return { success: true, verificationStatus: 'pending' };
  }],

  ['GET', '/api/admin/status', () => {
    const uptime = Date.now() - state.startedAt;
    const watching = BIDDERS.length + 6;
    return {
      serverId: 1, coordinatorId: state.coordinator, logicalClock: state.clock, uptime,
      activeAuctions: state.auctions.filter((auction) => auction.status === 'ACTIVE').length, totalBids: state.bids.length,
      servers: [1, 2, 3].map((serverId) => ({
        serverId, coordinator: serverId === state.coordinator, healthy: true, logicalClock: state.clock - (serverId === 1 ? 0 : serverId - 1),
        uptime: uptime - serverId * 4000, activeConnections: Math.floor((watching + serverId - 1) / 3),
      })),
    };
  }],
  ['GET', '/api/admin/replication-lag', () => ({ peerLag: { 2: Math.round(between(2, 6)), 3: Math.round(between(2, 9)) } })],
  ['POST', '/api/admin/election/trigger', () => ({ message: 'Bully election initiated' })],
  ['GET', '/api/admin/users', () => state.users],
  ['POST', '/api/admin/users/:id/suspend', ({ id, body }) => ({ success: true, user: Object.assign(findUser(id), { suspendedUntil: iso(Date.now() + body.hours * 60 * MINUTE), suspensionReason: body.reason }) })],
  ['POST', '/api/admin/users/:id/ban', ({ id, body }) => ({ success: true, user: Object.assign(findUser(id), { status: 'BANNED', suspensionReason: body.reason }) })],
  ['POST', '/api/admin/users/:id/unban', ({ id }) => ({ success: true, user: Object.assign(findUser(id), { status: 'ACTIVE', suspendedUntil: null, suspensionReason: null }) })],
  ['GET', '/api/admin/verifications', () => state.users.filter((user) => user.idFrontUrl).map((user) => ({ ...user, userId: user.id }))],
  ['POST', '/api/admin/verify/:id', ({ id, body }) => {
    const verified = body.status === 'verified';
    Object.assign(findUser(id), { verificationStatus: body.status, isVerifiedSeller: verified, verificationNotes: body.notes, verifiedAt: iso() });
    tell(id, { type: verified ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED', message: verified ? 'You are now a verified seller' : `Verification rejected: ${body.notes}` });
    return { success: true };
  }],
  ['GET', '/api/admin/reports', () => newestFirst(state.reports).map((report) => ({
    ...report, auctionTitle: state.auctions.find((auction) => auction.id === report.auctionId)?.title || 'Deleted auction',
    reporterUsername: nameOf(report.reportedByUserId), sellerUsername: nameOf(report.sellerId),
  }))],
  ['POST', '/api/admin/reports/:id/review', ({ id, body }) => {
    const report = state.reports.find((candidate) => candidate.id === id);
    Object.assign(report, { status: body.status, adminNotes: body.adminNotes, reviewedAt: iso() });
    if (body.status === 'reviewed') {
      const auction = findAuction(report.auctionId);
      Object.assign(auction, { isFlagged: true, flaggedReason: body.adminNotes, flaggedAt: iso() });
      announceUpdate(auction);
    }
    message(report.reportedByUserId, 'REPORT', body.status === 'reviewed' ? 'Your report was accepted' : 'Your report was rejected', body.adminNotes || 'No notes were added.', report.auctionId);
    return { success: true };
  }],
  ['POST', '/api/admin/auctions/:id/end', ({ id }) => {
    const auction = findAuction(id);
    settle(auction);
    return { success: true, auction: auctionView(auction), winnerName: auction.winnerName };
  }],
  ['DELETE', '/api/admin/auctions/:id/force-delete', ({ id }) => {
    if (!findAuction(id).isFlagged) throw new Refused(409, 'Only flagged auctions can be deleted');
    state.auctions = state.auctions.filter((auction) => auction.id !== id);
    state.bids = state.bids.filter((bid) => bid.auctionId !== id);
    announce('AUCTION_DELETED', id, {});
    return { success: true };
  }],
  ['GET', '/api/admin/recent-bids', () => [...state.bids].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 30).map(bidView)],
  ['GET', '/api/admin/failed-bids', () => state.failedBids],
  ['GET', '/api/admin/bid-alerts', () => state.alerts.filter((alert) => !alert.acknowledged).reverse()],
  ['POST', '/api/admin/bid-alerts/:id/acknowledge', ({ id }) => {
    state.alerts.find((alert) => alert.id === id).acknowledged = true;
    return { success: true };
  }],
  ['GET', '/api/admin/image-verifications', () => newestFirst(state.auctions).map((auction) => ({ ...auctionView(auction), auctionId: auction.id, sellerUsername: nameOf(auction.sellerId), reverseMatches: [] }))],
  ['POST', '/api/admin/image-verifications/:id/approve', ({ id, me, body }) => {
    approve(findAuction(id), me.id, body.notes);
    return { success: true };
  }],
  ['POST', '/api/admin/image-verifications/:id/reject', ({ id, body }) => {
    const auction = findAuction(id);
    if (auction.status === 'ENDED') throw new Refused(409, 'This auction has already ended');
    Object.assign(auction, { imageValidationStatus: 'rejected', imageValidationNotes: body.notes, status: 'INACTIVE', isFlagged: true, flaggedReason: body.notes });
    findUser(auction.sellerId).suspendedUntil = iso(Date.now() + 12 * 60 * MINUTE);
    announceUpdate(auction);
    message(auction.sellerId, 'IMAGE_REJECTED', 'Image rejected', `The image for "${auction.title}" was rejected: ${body.notes}. Your account is suspended for 12 hours.`, auction.id);
    return { success: true };
  }],
  ['GET', '/api/admin/wallet/all', () => Object.values(state.wallets)],
  ['GET', '/api/admin/wallet/transactions/all', () => newestFirst(state.transactions)],
].map(([method, path, handler]) => {
  const names = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; })}$`);
  return { method, pattern, names, handler };
});

export async function handle(method, path, body) {
  await new Promise((resolve) => { setTimeout(resolve, between(60, 180)); });
  const me = userOf(currentUserId);
  // As with the backend, blocked accounts can look but not act
  const blocked = me && (me.status === 'BANNED' || Date.parse(me.suspendedUntil) > Date.now());
  try {
    for (const { method: expected, pattern, names, handler } of routes) {
      const match = expected === method && pattern.exec(path);
      if (match) {
        if (method === 'POST' && path.startsWith('/api/auctions')) {
          if (!me) throw new Refused(401, 'Please sign in to continue');
          if (blocked) throw new Refused(403, me.status === 'BANNED' ? 'Your account is banned' : 'Your account is suspended');
        }
        const params = Object.fromEntries(names.map((name, i) => [name, match[i + 1]]));
        const data = await handler({ ...params, me, body });
        if (method !== 'GET') save(); // now, in case the page is about to reload
        return { status: 200, data: JSON.parse(JSON.stringify(data)) };
      }
    }
    return { status: 404, data: { message: 'Not found' } };
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    save();
    return { status: error.status, data: { error: error.error, message: error.message } };
  }
}

export const onEvent = (callback) => { deliver = callback; };
export const currentUser = () => {
  const user = userOf(currentUserId);
  return user ? { ...user } : null;
};
export function become(userId) {
  currentUserId = userId;
  save();
  return currentUser();
}
export function restart() {
  sessionStorage.removeItem(STORAGE_KEY);
  currentUserId = PERSONAS[0].id;
  seed();
}

load();
setInterval(tick, 1000);

# 🚀 QUICK START GUIDE - Wallet System

## 📦 Deployment (REQUIRED FIRST STEP)

### Windows
```powershell
.\rebuild-docker.ps1
```

### Linux/Mac
```bash
chmod +x rebuild-docker.sh
./rebuild-docker.sh
```

**Why?** This clears old database volumes and ensures wallet tables are created properly.

---

## 🧪 Testing the Wallet System

### Step 1: Create a User
1. Go to Register page
2. Create new user (wallet auto-created via trigger)

### Step 2: Add Funds
1. Login with new user
2. Click "Wallet" in sidebar
3. Click "Add Funds"
4. Enter amount (e.g., ₹10,000)
5. Verify balance updates

### Step 3: Create Auction (Test Listing Fee)
1. Go to "Auctions" → "Create Auction"
2. **For ₹3,000 auction**: ₹25 fee deducted
3. **For ₹8,000 auction**: ₹100 fee deducted
4. Check wallet → see listing fee transaction

### Step 4: Place Bids
1. Login as different user
2. Add funds to that user's wallet
3. Place bids on active auction

### Step 5: End Auction (Test Processing Fee)
1. Wait for auction to expire OR
2. Admin manually ends auction
3. Check wallets:
   - Winner: -₹10,000 (full amount)
   - Admin: +₹250 (2.5% fee)
   - Seller: +₹9,750 (97.5% payout)

### Step 6: View Admin Logs
1. Login as admin
2. Go to Admin Dashboard
3. Click "Wallet Transactions" tab
4. See ALL transactions from ALL users

---

## 💡 Key Features

### User Wallet Page (`/wallet`)
- ✅ View balance
- ✅ Add funds (instant)
- ✅ View transaction history
- ✅ IST timestamps
- ✅ Color-coded transactions

### Listing Fees
- Price < ₹5,000 → ₹25 fee
- Price ≥ ₹5,000 → ₹100 fee

### Processing Fees
- Winner pays 100%
- Admin gets 2.5%
- Seller gets 97.5%

### Admin Dashboard
- Tab: "Wallet Transactions"
- See ALL user transactions
- Filter by type
- Sort by date/amount

---

## 🔧 API Endpoints

### User
```
GET  /api/wallet/balance/{userId}
POST /api/wallet/add-funds/{userId}
GET  /api/wallet/transactions/{userId}
```

### Admin
```
GET /api/admin/wallet/transactions
GET /api/admin/wallet/transactions/all
```

---

## 📊 Database Tables

```sql
wallet
  - id (UUID)
  - user_id (UUID) 
  - balance (DECIMAL)
  - created_at, updated_at

wallet_transactions
  - id (UUID)
  - wallet_id (UUID)
  - transaction_type (ENUM)
  - amount (DECIMAL)
  - balance_before (DECIMAL)
  - balance_after (DECIMAL)
  - transaction_status (ENUM)
  - description (TEXT)
  - reference_id (UUID)
  - created_at
```

---

## 🐛 Common Issues

### ❌ "Wallet table doesn't exist"
**Fix**: Run `rebuild-docker.ps1` to recreate volumes

### ❌ "Insufficient balance for listing fee"
**Fix**: User must add funds before creating auction

### ❌ "Currency still shows $"
**Fix**: Clear browser cache, hard refresh (Ctrl+Shift+R)

### ❌ "Hibernate schema validation errors"
**Fix**: Verify `application-docker.yml` has `ddl-auto: validate`

---

## 📂 File Locations

### Backend
- Entities: `backend/src/main/java/com/auction/system/model/`
- Services: `backend/src/main/java/com/auction/system/service/WalletService.java`
- Controllers: `backend/src/main/java/com/auction/system/controller/WalletController.java`

### Frontend
- Wallet Page: `frontend/src/pages/Wallet.js`
- Admin Tab: `frontend/src/pages/EnhancedAdminDashboard.js`

### Database
- Schema: `database/init.sql`

---

## ✅ Verification Checklist

- [ ] Docker containers running
- [ ] Database has `wallet` table
- [ ] Database has `wallet_transactions` table
- [ ] New users auto-get wallet
- [ ] Can add funds
- [ ] Listing fee charged correctly
- [ ] Processing fee (2.5%) works
- [ ] Admin can see all transactions
- [ ] Currency shows ₹ everywhere

---

**Need Help?** Check `WALLET_SYSTEM.md` for full documentation.

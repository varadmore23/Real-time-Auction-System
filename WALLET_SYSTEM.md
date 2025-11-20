# Wallet System Implementation Guide

## Overview
This document describes the complete wallet system implementation for the Auction System, including listing fees, processing fees, and transaction management.

---

## 🗄️ Database Schema

### Tables Created
All wallet tables are created via `database/init.sql` and **NOT** by Hibernate.

#### 1. **wallet** table
```sql
CREATE TABLE wallet (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT wallet_balance_positive CHECK (balance >= 0)
);
```

#### 2. **wallet_transactions** table
```sql
CREATE TABLE wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_id UUID NOT NULL REFERENCES wallet(id) ON DELETE CASCADE,
    transaction_type transaction_type NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    balance_before DECIMAL(12,2) NOT NULL,
    balance_after DECIMAL(12,2) NOT NULL,
    transaction_status transaction_status NOT NULL DEFAULT 'PENDING',
    description TEXT,
    reference_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transaction_amount_positive CHECK (amount > 0)
);
```

#### 3. **Enums**
```sql
CREATE TYPE transaction_type AS ENUM (
    'DEPOSIT',
    'WITHDRAWAL',
    'LISTING_FEE',
    'PROCESSING_FEE',
    'AUCTION_PAYOUT',
    'REFUND'
);

CREATE TYPE transaction_status AS ENUM (
    'PENDING',
    'SUCCESS',
    'FAILED',
    'CANCELLED'
);
```

#### 4. **Auto-Wallet Creation Trigger**
Wallets are automatically created when a new user registers:
```sql
CREATE OR REPLACE FUNCTION create_wallet_for_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO wallet (user_id, balance, created_at, updated_at)
    VALUES (NEW.id, 0.00, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_wallet
    AFTER INSERT ON users
    FOR EACH ROW
    EXECUTE FUNCTION create_wallet_for_user();
```

---

## 💰 Fee Structure

### Listing Fee
Charged when a user creates an auction:
- **Price < ₹5,000**: ₹25 listing fee
- **Price ≥ ₹5,000**: ₹100 listing fee

The fee is:
- Deducted from the seller's wallet
- Added to the admin wallet
- Logged as a `LISTING_FEE` transaction

### Processing Fee
Charged when an auction ends with a winner:
- **2.5% of winning bid** goes to admin
- **97.5% of winning bid** goes to seller

The payment flow:
1. Winner pays full amount from wallet
2. 2.5% → Admin wallet (logged as `PROCESSING_FEE`)
3. 97.5% → Seller wallet (logged as `AUCTION_PAYOUT`)

---

## 🔧 Backend Implementation

### Entities
- `Wallet.java` - Wallet entity
- `WalletTransaction.java` - Transaction entity
- `TransactionType.java` - Enum for transaction types
- `TransactionStatus.java` - Enum for transaction status

### Repositories
- `WalletRepository.java` - Wallet data access
- `WalletTransactionRepository.java` - Transaction data access

### Services
- `WalletService.java` - Core wallet logic
  - `addFunds()` - Add money to wallet
  - `deductListingFee()` - Charge listing fee during auction creation
  - `processAuctionPayment()` - Handle winner payment with 2.5% fee
  - `getUserTransactions()` - Get user's transaction history
  - `getAllTransactions()` - Get all transactions (admin only)

### Controllers
- `WalletController.java` - User wallet endpoints
  - `GET /api/wallet/balance/{userId}` - Get wallet balance
  - `POST /api/wallet/add-funds/{userId}` - Add funds
  - `GET /api/wallet/transactions/{userId}` - Get user transactions

- `AdminController.java` - Admin wallet endpoints
  - `GET /api/admin/wallet/transactions` - Get all transactions (paginated)
  - `GET /api/admin/wallet/transactions/all` - Get all transactions

### Integration Points

#### Auction Creation (`AuctionService.createAuction()`)
```java
// Deduct listing fee before saving auction
walletService.deductListingFee(
    auction.getSellerId(), 
    auction.getStartingPrice(), 
    auction.getId(),
    adminUser.getId()
);
```

#### Auction Winner Declaration (`AuctionService.declareWinner()`)
```java
// Process auction payment (2.5% to admin, rest to seller)
walletService.processAuctionPayment(
    winnerId,
    auction.getSellerId(),
    winningBid.getAmount(),
    auction.getId(),
    adminUser.getId()
);
```

---

## 🖥️ Frontend Implementation

### Wallet Page (`/wallet`)
Located at: `frontend/src/pages/Wallet.js`

Features:
- Current balance display
- Add funds instantly
- View full transaction history
- Paginated transaction list
- IST timestamps
- Color-coded transaction types

### Admin Dashboard
New tab: **Wallet Transactions**

Features:
- View ALL user transactions
- Filter by transaction type
- Sort by date/amount
- IST timestamps
- Export capabilities

### Currency Display
All currency is displayed as **₹ INR** (Indian Rupees):
- Wallet balances
- Transaction amounts
- Auction prices
- Bid amounts
- Fee displays

---

## ⚙️ Configuration

### Hibernate Settings
**IMPORTANT**: Hibernate is set to `validate` mode, NOT `create` or `update`:

```yaml
# application.yml & application-docker.yml
spring:
  jpa:
    hibernate:
      ddl-auto: validate  # Only validate, do not create/alter tables
```

This ensures:
- Wallet tables are created ONLY via `init.sql`
- No schema conflicts
- No accidental table modifications
- Clean database initialization

---

## 🚀 Deployment & Docker

### Clean Rebuild
To ensure the wallet schema is properly initialized:

**Windows (PowerShell)**:
```powershell
.\rebuild-docker.ps1
```

**Linux/Mac**:
```bash
chmod +x rebuild-docker.sh
./rebuild-docker.sh
```

This script:
1. Stops all containers
2. Removes old volumes (clears cached schema)
3. Removes old images
4. Rebuilds from scratch
5. Starts fresh containers

### Manual Steps
```bash
# Stop and remove
docker-compose down

# Remove volumes
docker volume rm auction-system_postgres_data
docker volume rm auction-system_redis_data

# Rebuild
docker-compose build --no-cache

# Start
docker-compose up -d
```

---

## 📊 Transaction Flow Examples

### Example 1: User Adds Funds
1. User clicks "Add Funds" on wallet page
2. Enters ₹1000
3. Backend creates transaction:
   - Type: `DEPOSIT`
   - Amount: ₹1000
   - Status: `SUCCESS`
   - Description: "Wallet top-up"
4. Balance updated instantly

### Example 2: User Creates Auction (₹3000 starting price)
1. User creates auction with ₹3000 starting price
2. Backend:
   - Calculates fee: ₹25 (price < ₹5000)
   - Deducts ₹25 from seller wallet
   - Adds ₹25 to admin wallet
   - Creates 2 transactions (seller & admin)
3. Auction created successfully

### Example 3: Auction Ends with Winner (₹10,000 winning bid)
1. Auction timer expires
2. Backend declares winner and processes payment:
   - Processing fee: ₹250 (2.5% of ₹10,000)
   - Seller payout: ₹9,750
3. Transactions created:
   - Winner: -₹10,000 (AUCTION_PAYOUT)
   - Admin: +₹250 (PROCESSING_FEE)
   - Seller: +₹9,750 (AUCTION_PAYOUT)

---

## 🔍 Testing Checklist

### User Wallet
- [ ] User can view wallet balance
- [ ] User can add funds (instant)
- [ ] User can view transaction history
- [ ] Transactions show correct IST timestamps
- [ ] Balance updates correctly

### Listing Fee
- [ ] ₹25 fee for auctions < ₹5000
- [ ] ₹100 fee for auctions ≥ ₹5000
- [ ] Fee deducted from seller
- [ ] Fee added to admin wallet
- [ ] Transaction logged correctly

### Processing Fee
- [ ] 2.5% deducted from winning bid
- [ ] Admin receives processing fee
- [ ] Seller receives 97.5% payout
- [ ] All 3 transactions logged
- [ ] Winner has sufficient balance

### Admin Dashboard
- [ ] Admin can view all transactions
- [ ] Transactions filterable by type
- [ ] Timestamps in IST
- [ ] Pagination works
- [ ] Currency shows as ₹ INR

---

## 🐛 Troubleshooting

### Issue: Wallet table doesn't exist
**Solution**: Run rebuild script to clear volumes and reinitialize database

### Issue: Schema mismatch errors
**Solution**: Ensure `ddl-auto=validate` in both application.yml files

### Issue: Insufficient balance errors
**Solution**: User needs to add funds before creating auction or bidding

### Issue: Transactions not showing
**Solution**: Check wallet was created (trigger should auto-create)

---

## 📝 Notes

1. **No Payment Gateways**: This is a simple wallet system with instant fund addition
2. **No Withdrawals**: Currently only deposits and fee transactions are implemented
3. **Admin Wallet**: Admin user collects all fees (listing + processing)
4. **IST Timezone**: All transaction timestamps displayed in Indian Standard Time
5. **Currency**: All amounts in INR (₹)

---

## 🔒 Security Considerations

1. Wallet balance cannot go negative (database constraint)
2. Transaction amounts must be positive (database constraint)
3. User can only view their own transactions (except admin)
4. All wallet operations are transactional (ACID compliant)
5. Concurrent access protected by database locks

---

## 📚 API Documentation

### User Endpoints
```
GET    /api/wallet/balance/{userId}              - Get wallet balance
POST   /api/wallet/add-funds/{userId}            - Add funds to wallet
GET    /api/wallet/transactions/{userId}         - Get user transactions
GET    /api/wallet/transactions/{userId}/paginated - Get paginated transactions
```

### Admin Endpoints
```
GET    /api/admin/wallet/transactions            - Get all transactions (paginated)
GET    /api/admin/wallet/transactions/all        - Get all transactions
```

---

**Last Updated**: Implementation Date
**Version**: 1.0
**Status**: Production Ready

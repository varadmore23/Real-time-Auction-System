# Wallets and fees

Everyone gets a wallet with their account (a trigger in `database/init.sql`). The money is pretend: "Add funds" credits it
at once, no payment provider is involved, and there are no withdrawals. All amounts are in ₹.

## What is charged

| When | Who pays | Amount |
|---|---|---|
| A listing is approved | Seller, to the admin | ₹25, or ₹100 from a starting price of ₹5,000 |
| A lot is sold | Winner | The winning bid |
| | Seller receives | 97.5% of it |
| | Admin receives | 2.5% of it |

For a winning bid of ₹10,000 the winner pays ₹10,000, the seller receives ₹9,750 and the admin ₹250.

## Rules

- A bid needs enough money for itself and for every other lot you currently lead. Nothing is taken until you win.
- Approving a listing and charging its fee happen together or not at all. A listing whose fee can't be paid stays under review.
- A sale is paid once, also when several servers try to close the lot at the same moment.
- A balance can't go below zero; the database enforces it.
- You see only your own wallet. The admin sees all of them under **Money**.

## Where it lives

| | |
|---|---|
| Tables | `wallet`, `wallet_transactions` in `database/init.sql` |
| Rules | `WalletService`, called from `AuctionService` |
| Pages | `frontend/src/pages/Wallet.js`, `frontend/src/pages/admin/Money.js` |

## API

| Call | Who |
|---|---|
| `GET /api/wallet/balance/{userId}` | yourself, admin |
| `POST /api/wallet/add-funds/{userId}` with `{"amount": 1000}` | yourself |
| `GET /api/wallet/transactions/{userId}`, `/paginated` | yourself, admin |
| `GET /api/admin/wallet/all`, `/api/admin/wallet/transactions/all` | admin |

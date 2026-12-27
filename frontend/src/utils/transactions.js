/** Only the balance tells whether money came in or went out: a payout is both, for buyer and seller. */
export const changeOf = (transaction) => Number(transaction.balanceAfter) - Number(transaction.balanceBefore);

export const kindOf = (transaction) => {
  const incoming = changeOf(transaction) >= 0;
  return {
    DEPOSIT: 'Added',
    WITHDRAWAL: 'Withdrawn',
    LISTING_FEE: 'Listing fee',
    LISTING_FEE_CREDIT: 'Listing fee',
    PROCESSING_FEE: 'Sale fee',
    AUCTION_PAYOUT: incoming ? 'Sale' : 'Purchase',
    REFUND: 'Refund',
  }[transaction.transactionType] || transaction.transactionType;
};

const cedis = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// "GH₵ 1,250.00"
export const formatMoney = (amount) => `GH₵ ${cedis.format(Number(amount) || 0)}`;

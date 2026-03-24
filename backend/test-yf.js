import yahooFinance from 'yahoo-finance2';
console.log('yahooFinance keys:', Object.keys(yahooFinance));
if (yahooFinance.default) {
  console.log('yahooFinance.default keys:', Object.keys(yahooFinance.default));
}

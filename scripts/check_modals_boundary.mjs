import fs from 'fs';

const content = fs.readFileSync('src/components/marketing/components/MarketingModals.jsx', 'utf8');
const lines = content.split('\n');

console.log('Top 20 lines of return:');
lines.slice(25, 45).forEach((l, i) => console.log(26 + i, l));

console.log('Last 20 lines:');
lines.slice(-20).forEach((l, i) => console.log(lines.length - 20 + i, l));


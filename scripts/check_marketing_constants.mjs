import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 14 to 170:');
lines.slice(13, 170).forEach((l, i) => console.log(14 + i, l));


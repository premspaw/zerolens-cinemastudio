import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 400 to 425:');
lines.slice(399, 425).forEach((l, i) => console.log(400 + i, l));


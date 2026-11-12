import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 420 to 445:');
lines.slice(419, 445).forEach((l, i) => console.log(420 + i, l));


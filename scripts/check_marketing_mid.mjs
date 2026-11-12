import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 440 to 530:');
lines.slice(439, 530).forEach((l, i) => console.log(440 + i, l));


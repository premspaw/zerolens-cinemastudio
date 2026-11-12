import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 1362 to 1420:');
lines.slice(1361, 1420).forEach((l, i) => console.log(1362 + i, l));


import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 1 to 114:');
lines.slice(0, 114).forEach((l, i) => console.log(1 + i, l));


import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 2135 to 2160:');
lines.slice(2134, 2160).forEach((l, i) => console.log(2135 + i, l));


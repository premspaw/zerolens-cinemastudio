import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

console.log('Lines 1985 to 2010:');
lines.slice(1984, 2010).forEach((l, i) => console.log(1985 + i, l));


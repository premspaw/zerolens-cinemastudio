import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3580 to 3605:');
lines.slice(3579, 3605).forEach((l, i) => console.log(3580 + i, l));


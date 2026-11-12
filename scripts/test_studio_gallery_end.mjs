import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3610 to 3620:');
lines.slice(3609, 3620).forEach((l, i) => console.log(3610 + i, l));


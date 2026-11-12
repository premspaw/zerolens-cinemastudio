import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3620 to 3640:');
lines.slice(3619, 3640).forEach((l, i) => console.log(3620 + i, l));


import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3640 to 3678:');
lines.slice(3639, 3678).forEach((l, i) => console.log(3640 + i, l));


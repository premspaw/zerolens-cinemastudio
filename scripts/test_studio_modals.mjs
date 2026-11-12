import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3675 to 3750:');
lines.slice(3674, 3750).forEach((l, i) => console.log(3675 + i, l));


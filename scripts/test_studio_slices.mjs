import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

console.log('Line 3160 to 3175:');
lines.slice(3159, 3175).forEach((l, i) => console.log(3160 + i, l));

console.log('Line 3305 to 3320:');
lines.slice(3304, 3320).forEach((l, i) => console.log(3305 + i, l));


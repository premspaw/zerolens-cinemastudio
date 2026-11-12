import fs from 'fs';

const raw = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8');
const lines = raw.split('\n');

console.log('Lines 1350 to 1365:');
lines.slice(1349, 1365).forEach((l, i) => console.log(1350 + i, l));


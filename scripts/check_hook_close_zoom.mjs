import fs from 'fs';

const content = fs.readFileSync('src/components/marketing/hooks/useMarketingStudio.js', 'utf8');
const lines = content.split('\n');

console.log('Lines around 1075:');
lines.slice(1070, 1090).forEach((l, i) => console.log(1071 + i, l));


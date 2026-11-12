import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log('Total lines in MarketingStudio.jsx:', lines.length);

console.log('--- Top 40 lines ---');
lines.slice(0, 40).forEach((l, i) => console.log(i + 1, l));

console.log('--- Components and functions ---');
lines.forEach((l, idx) => {
    if (l.match(/^\s*(export\s+default\s+function|export\s+function|function\s+[A-Z]|const\s+[A-Z][A-Za-z0-9]+\s*=\s*(\(|React\.memo|memo))/)) {
        console.log(idx + 1, l.trim());
    }
});


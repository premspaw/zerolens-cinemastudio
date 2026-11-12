import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 520 && l.match(/^\s*return\s*\(/)) {
        console.log(idx + 1, l.trim());
    }
});


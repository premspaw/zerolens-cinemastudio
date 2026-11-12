import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

[2097, 2354, 2385, 3359].forEach(lineNum => {
    console.log(`=== Line ${lineNum} ===`);
    lines.slice(Math.max(0, lineNum - 5), lineNum + 10).forEach((l, i) => {
        console.log(lineNum - 5 + i, l);
    });
});


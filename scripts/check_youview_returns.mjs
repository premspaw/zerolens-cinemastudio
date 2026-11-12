import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

[1141, 1363, 1471, 1512, 2331, 2438].forEach(lineNum => {
    console.log(`=== Line ${lineNum} ===`);
    lines.slice(Math.max(0, lineNum - 6), lineNum + 6).forEach((l, i) => {
        console.log(lineNum - 6 + i, l);
    });
});


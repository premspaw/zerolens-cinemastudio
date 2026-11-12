import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 113 && l.match(/^\s*return\s*\(/)) {
        console.log(idx + 1, l.trim());
    }
});


import fs from 'fs';

const content = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 1362 && l.match(/^\s*(<header|<aside|<main|<footer|\{\/\*|<section|<div className="[^"]*(grid|flex|panel|tab|card|header))/i)) {
        console.log(idx + 1, l.trim().slice(0, 80));
    }
});


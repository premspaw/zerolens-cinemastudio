import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 2096 && l.match(/^\s*(<header|<aside|<main|<footer|\{\/\*|<div className="[^"]*(flex|grid|panel|sidebar|gallery))/i)) {
        console.log(idx + 1, l.trim().slice(0, 80));
    }
});


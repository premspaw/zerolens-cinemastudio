import fs from 'fs';

const content = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 3105 && l.match(/^\s*(\{\/\* ──|<aside|<main|<header|<footer|<div class)/i)) {
        console.log(idx + 1, l.trim());
    }
});


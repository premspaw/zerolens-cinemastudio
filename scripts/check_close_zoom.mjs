import fs from 'fs';

const content = fs.readFileSync('src/components/marketing/components/MarketingModals.jsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (l.includes('closeZoom')) console.log(idx + 1, l);
});


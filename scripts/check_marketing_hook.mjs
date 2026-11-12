import fs from 'fs';

const content = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = content.split('\n');

lines.forEach((l, idx) => {
    if (idx >= 520 && idx < 2095) {
        if (l.match(/^\s*(const \[|const handle|function handle|const [a-zA-Z0-9]+ = useCallback|const [a-zA-Z0-9]+ = useMemo)/)) {
            console.log(idx + 1, l.trim().slice(0, 80));
        }
    }
});


const fs = require('fs');
const path = require('path');

const dir = 'src/features/ZeroEdits/views/youview/components';
const files = fs.readdirSync(dir);

const usedProps = new Set();
for (const f of files) {
  const content = fs.readFileSync(path.join(dir, f), 'utf8');
  // Match const { ... } = studio;
  const m = content.match(/const\s+\{([\s\S]*?)\}\s*=\s*studio;/);
  if (m) {
    const list = m[1].split(',').map(s => s.trim()).filter(Boolean);
    for (const item of list) {
      // In case of rename like a: b
      const varName = item.split(':')[0].trim();
      usedProps.add(varName);
    }
  }
}

console.log('Props used in all subcomponents:', Array.from(usedProps).sort());


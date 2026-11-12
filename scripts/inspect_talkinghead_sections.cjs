const fs = require('fs');
const lines = fs.readFileSync('src/features/ZeroEdits/stages/TalkingHeadExplainerStage.tsx', 'utf8').split('\n');

for (let i = 1118; i < lines.length; i++) {
  const l = lines[i];
  if (l.trim().startsWith('{/*') || l.includes('className="grid') || l.includes('<header') || l.includes('<aside') || l.includes('<main') || l.includes('AnimatePresence')) {
    console.log((i+1) + ': ' + l.trim().substring(0, 90));
  }
}


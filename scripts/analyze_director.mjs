import fs from 'fs';

const content = fs.readFileSync('./src/components/pages/DirectorAgentPage.jsx', 'utf8');
const lines = content.split('\n');

for (let i = 2155; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('{/*') && (line.includes('Col') || line.includes('COL') || line.includes('Panel') || line.includes('PANEL') || line.includes('Modal') || line.includes('MODAL') || line.includes('Tab') || line.includes('TAB') || line.includes('Shot') || line.includes('SHOT') || line.includes('Sequence') || line.includes('Workspace'))) {
    console.log(`Line ${i + 1}: ${line.trim()}`);
  }
}

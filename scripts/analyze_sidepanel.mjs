import fs from 'fs';

const content = fs.readFileSync('./src/components/cinemaStudio/SidePanel.jsx', 'utf8');
const lines = content.split('\n');

for (let i = 130; i < 230; i++) {
  if (lines[i].includes('}) => {') || lines[i].includes(') => {')) {
    console.log(`Arrow function starts at line ${i + 1}: ${lines[i]}`);
  }
}

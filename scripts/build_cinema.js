const fs = require('fs');

const content = fs.readFileSync('./src/components/cinemaStudio/CinematicStudio.jsx', 'utf8');
const lines = content.split('\n');

for (let i = 4305; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('/* ───') || line.includes('{/* ───')) {
    console.log('Line ' + (i + 1) + ': ' + line.trim());
  }
}


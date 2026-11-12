import fs from 'fs';

const content = fs.readFileSync('./src/components/cinemaStudio/CinematicStudio.jsx', 'utf8');
const lines = content.split('\n');

console.log(lines.slice(5950, 6180).join('\n'));

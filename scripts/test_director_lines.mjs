import fs from 'fs';

const raw = fs.readFileSync('src/components/pages/DirectorAgentPage.jsx', 'utf8');
const lines = raw.split('\n');

console.log('Total lines in raw:', lines.length);

// 1. Extract useDirectorStudio.js
// Lines 293 (0-indexed 292) to 1958 (0-indexed 1957)
const hookBodyLines = lines.slice(292, 1958);

// Find all return candidates or state variables
console.log('Hook body lines:', hookBodyLines.length);


import fs from 'fs';
import path from 'path';

function getFiles(dir, files = []) {
  const fileList = fs.readdirSync(dir);
  for (const file of fileList) {
    const name = path.join(dir, file);
    if (fs.statSync(name).isDirectory()) {
      if (!name.includes('node_modules') && !name.includes('.git') && !name.includes('dist')) {
        getFiles(name, files);
      }
    } else if (file.endsWith('.jsx') || file.endsWith('.tsx') || file.endsWith('.js') || file.endsWith('.ts')) {
      const content = fs.readFileSync(name, 'utf8');
      const lines = content.split('\n').length;
      if (lines > 1500) {
        files.push({ name, lines });
      }
    }
  }
  return files;
}

const largeFiles = getFiles('./src').sort((a, b) => b.lines - a.lines);
console.log('Files > 1500 lines:');
largeFiles.forEach(f => console.log(`${f.lines.toString().padStart(5)} lines: ${f.name}`));


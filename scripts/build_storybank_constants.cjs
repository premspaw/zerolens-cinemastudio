const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/features/ZeroEdits/views/StoryBankView.tsx', 'utf8').split('\n');

const dir = 'src/features/ZeroEdits/views/storybank';
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(path.join(dir, 'components'))) fs.mkdirSync(path.join(dir, 'components'), { recursive: true });
if (!fs.existsSync(path.join(dir, 'hooks'))) fs.mkdirSync(path.join(dir, 'hooks'), { recursive: true });

// Lines 1 to 714 (0 to 714)
// Need to remove React hooks and Lucide imports that aren't needed in constants, or keep only what's used
const constantsContent = src.slice(0, 714).join('\n');

fs.writeFileSync(path.join(dir, 'storyBankConstants.ts'), constantsContent);
console.log('Successfully written storyBankConstants.ts');


const fs = require('fs');

const file = 'src/features/ZeroEdits/views/youview/hooks/useYouViewStudio.tsx';
let lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
let startIdx = lines.findIndex(l => l.includes('export function useYouViewStudio'));
if (startIdx !== -1) {
  lines.splice(startIdx, 9, 
    'export function useYouViewStudio({',
    '  userName = "Traveler",',
    '  userRole = "Visual Explorer",',
    '  onSwitchToTab,',
    '  onSelectTopicForScript,',
    '}: YouViewProps = {}) {'
  );
  fs.writeFileSync(file, lines.join('\n'));
  console.log('Successfully fixed function declaration in useYouViewStudio.tsx');
} else {
  console.log('Not found');
}


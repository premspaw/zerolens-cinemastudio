const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/features/UGCStudio/components/HomeTourTab.tsx', 'utf8').split('\n');

const baseDir = 'src/features/UGCStudio/components/hometour';
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'components'))) fs.mkdirSync(path.join(baseDir, 'components'), { recursive: true });
if (!fs.existsSync(path.join(baseDir, 'hooks'))) fs.mkdirSync(path.join(baseDir, 'hooks'), { recursive: true });

// Constants: lines 1 to 140
const constantsContent = src.slice(0, 140).join('\n') + `
export type { RoomSlot };
export { DEFAULT_ROOMS, buildRoomTourPrompt, buildRoomScript };
`;
fs.writeFileSync(path.join(baseDir, 'homeTourConstants.ts'), constantsContent);
console.log('Successfully written homeTourConstants.ts');


const fs = require('fs');

const hookPath = 'src/features/UGCStudio/components/hometour/hooks/useHomeTourState.ts';
let content = fs.readFileSync(hookPath, 'utf8');

const toAdd = [
  'activeRoom',
  'addCustomRoom',
  'removeRoom',
  'removeRoomImage',
  'filledRoomCount',
  'totalDuration',
  'mentionableRooms',
  'sequenceShotCount',
  'sidebarWidth'
];

for (const v of toAdd) {
  if (!content.includes(`${v},`)) {
    content = content.replace('return {', `return {\n    ${v},`);
  }
}

fs.writeFileSync(hookPath, content);
console.log('Successfully updated useHomeTourState.ts returns!');


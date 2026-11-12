import fs from 'fs';

const content = fs.readFileSync('./src/features/UGCStudio/UGC.tsx', 'utf8');
const logicLines = linesSlice(content, 4334, 4646);

function linesSlice(str, start, end) {
  return str.split('\n').slice(start - 1, end).join('\n');
}

const check = ['isMobile', 'mobileTab', 'setMobileTab', 'inpaintImg', 'setInpaintImg', 'isTimelineOpen', 'setIsTimelineOpen'];
check.forEach(c => {
  console.log(c, logicLines.includes(c));
});

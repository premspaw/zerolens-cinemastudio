const fs = require('fs');

const hook = fs.readFileSync('src/components/carousel/hooks/useCarouselStudio.js', 'utf8');
const constants = fs.readFileSync('src/components/carousel/carouselConstants.js', 'utf8');

const matches = Array.from(constants.matchAll(/export\s+\{([\s\S]*?)\}/g))[0][1].split(',').map(s => s.trim()).filter(Boolean);
const usedInHook = matches.filter(m => hook.includes(m));
console.log('Constants used in hook:', usedInHook);

let newHook = hook.replace(/import\s+\{[\s\S]*?\}\s+from\s+['"].*carouselConstants['"];/,
  'import {\n  ' + usedInHook.join(',\n  ') + '\n} from "../carouselConstants";'
);
fs.writeFileSync('src/components/carousel/hooks/useCarouselStudio.js', newHook);
console.log('Successfully updated useCarouselStudio imports!');

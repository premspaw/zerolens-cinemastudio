const fs = require('fs');

const constantsPath = 'src/components/carousel/carouselConstants.js';
let content = fs.readFileSync(constantsPath, 'utf8');

const exportsList = [
  'IMAGE_MODELS',        'DESIGN_SYSTEMS',
  'LAYOUT_TEMPLATES',    'TYPOGRAPHY_SYSTEMS',
  'ART_DIRECTIONS',      'DESIGN_INTENSITY',
  'ICON_STYLES',         'TREND_MODES',
  'VISUAL_ANCHORS',      'CTA_SPECIAL',
  'QUALITY_CHECKER',     'MAX_LENGTH',
  'TARGET_LENGTH',       'STORY_PACING',
  'CAROUSEL_CATEGORIES', 'CATEGORY_PRESETS',
  'CAROUSEL_TYPES'
];

content = content.replace(/export\s+\{[\s\S]*?\};?\s*$/, 'export {\n  ' + exportsList.join(',\n  ') + '\n};\n');
fs.writeFileSync(constantsPath, content);

const hookPath = 'src/components/carousel/hooks/useCarouselStudio.js';
let hookContent = fs.readFileSync(hookPath, 'utf8');
hookContent = hookContent.replace(/import\s+\{[\s\S]*?\}\s+from\s+'\.\.\/carouselConstants';/,
  'import {\n  ' + exportsList.join(',\n  ') + '\n} from "../carouselConstants";'
);
fs.writeFileSync(hookPath, hookContent);

console.log('Fixed exports and imports in carouselConstants and useCarouselStudio!');


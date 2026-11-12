const fs = require('fs');

// 1. Fix TalkingHeadCalloutModal.tsx
let modal = fs.readFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadCalloutModal.tsx', 'utf8');
modal = modal.replace(/return \([\s\S]*?<div className="absolute inset-0/, 'return (\n    <div className="absolute inset-0');
modal = modal.replace(/<\/div>\s*\}\)\s*;\s*\}\s*$/, '</div>\n  );\n}\n');
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadCalloutModal.tsx', modal);

// 2. Fix TalkingHeadSubtitleDrawer.tsx
let drawer = fs.readFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer.tsx', 'utf8');
drawer = drawer.replace(/return \([\s\S]*?\{\/\* Subtle mobile backdrop/, 'return (\n    <>\n      {/* Subtle mobile backdrop');
drawer = drawer.replace(/<\/div>\s*<\/>\s*\}\)\s*;\s*\}\s*$/, '</div>\n    </>\n  );\n}\n');
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer.tsx', drawer);

console.log('Fixed TalkingHeadCalloutModal and TalkingHeadSubtitleDrawer!');


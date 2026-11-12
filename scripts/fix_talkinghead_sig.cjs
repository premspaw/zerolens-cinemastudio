const fs = require('fs');

const file = 'src/features/ZeroEdits/stages/talkinghead/hooks/useTalkingHeadStudio.tsx';
let lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
let startIdx = lines.findIndex(l => l.includes('export function useTalkingHeadStudio'));
if (startIdx !== -1) {
  lines.splice(startIdx, 27, 
    'export function useTalkingHeadStudio({',
    '  cleanVideoUrl,',
    '  finalVideoUrl,',
    '  runId: propRunId,',
    '  editPlan,',
    '  sparkCode = "",',
    '  beats = [],',
    '  topic = "Personal Story",',
    '  compact = false,',
    '  previewCropRatio = "9:16",',
    '  galleryClips = [],',
    '  onExportMP4,',
    '  onRecreateScene,',
    '}: TalkingHeadExplainerStageProps = {}) {'
  );
  fs.writeFileSync(file, lines.join('\n'));
  console.log('Fixed useTalkingHeadStudio function signature!');
}


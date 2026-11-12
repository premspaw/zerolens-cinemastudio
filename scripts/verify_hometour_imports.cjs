const fs = require('fs');
const path = require('path');

// Fix HomeTourLeftSidebar.tsx
const leftPath = 'src/features/UGCStudio/components/hometour/components/HomeTourLeftSidebar.tsx';
let left = fs.readFileSync(leftPath, 'utf8');
left = left.replace("from '../../../../config/apiConfig'", "from '../../../../../config/apiConfig'");
fs.writeFileSync(leftPath, left);

// Fix HomeTourCenterContent.tsx
const centerPath = 'src/features/UGCStudio/components/hometour/components/HomeTourCenterContent.tsx';
let center = fs.readFileSync(centerPath, 'utf8');
center = center.replace("from '../GalleryGrid'", "from '../../GalleryGrid'");
center = center.replace("from '../MentionTextarea'", "from '../../MentionTextarea'");
fs.writeFileSync(centerPath, center);

// Fix useHomeTourState.ts
const hookPath = 'src/features/UGCStudio/components/hometour/hooks/useHomeTourState.ts';
let hook = fs.readFileSync(hookPath, 'utf8');
hook = hook.replace("from '../../context/UGCContext'", "from '../../../context/UGCContext'");
hook = hook.replace("from '../../../../hooks/useShorts'", "from '../../../../../hooks/useShorts'");
hook = hook.replace("from '../../utils/imageUtils'", "from '../../../utils/imageUtils'");
hook = hook.replace("from '../../utils/storageUtils'", "from '../../../utils/storageUtils'");
hook = hook.replace("from '../../../../config/apiConfig'", "from '../../../../../config/apiConfig'");
fs.writeFileSync(hookPath, hook);

console.log('Fixed relative imports in hometour components and hook!');

// Verify resolutions
const files = [leftPath, centerPath, hookPath];
files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  const dir = path.dirname(f);
  const matches = content.matchAll(/from\s+['"](\.[^'"]+)['"]/g);
  for (const m of matches) {
    const importPath = m[1];
    let resolved = path.resolve(dir, importPath);
    let exists = fs.existsSync(resolved) ||
                 fs.existsSync(resolved + '.ts') ||
                 fs.existsSync(resolved + '.tsx') ||
                 fs.existsSync(resolved + '.js') ||
                 fs.existsSync(resolved + '.jsx');
    console.log(path.basename(f), '->', importPath, exists ? 'EXISTS' : 'MISSING');
  }
});


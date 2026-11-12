const fs = require('fs');

const refContent = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8').split('\n');
const hookContent = fs.readFileSync('src/features/ZeroEdits/views/youview/hooks/useYouViewStudio.tsx', 'utf8');

// Let's check what return { ... } in hookContent has vs what's in useYouViewStudio
// In the original file, lines 114 to 1361 contain all state and handlers.
// Let's verify what states/handlers exist in original lines 114 to 1361.
const stateVars = [];
for (let i = 113; i < 1361; i++) {
  const line = refContent[i];
  const mState = line.match(/const \[([a-zA-Z0-9_]+),\s*set([a-zA-Z0-9_]+)\]/);
  if (mState) {
    stateVars.push(mState[1]);
    stateVars.push('set' + mState[2]);
  }
  const mFn = line.match(/(?:const|function)\s+(handle[a-zA-Z0-9_]+)/);
  if (mFn) {
    stateVars.push(mFn[1]);
  }
  const mMemo = line.match(/const\s+([a-zA-Z0-9_]+)\s*=\s*useMemo/);
  if (mMemo) {
    stateVars.push(mMemo[1]);
  }
  const mRef = line.match(/const\s+([a-zA-Z0-9_]+Ref)\s*=\s*useRef/);
  if (mRef) {
    stateVars.push(mRef[1]);
  }
}

console.log('Total identified vars/handlers in ref lines 114-1361:', stateVars.length);

// Check which of these are returned in hookContent
const returnBlock = hookContent.substring(hookContent.indexOf('return {'));
const missing = [];
for (const v of stateVars) {
  const reg = new RegExp(`\\b${v}\\b`);
  if (!returnBlock.match(reg)) {
    missing.push(v);
  }
}

console.log('Missing from return block in useYouViewStudio:', missing);


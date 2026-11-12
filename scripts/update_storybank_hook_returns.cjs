const fs = require('fs');

// 1. Ensure useStoryBankStudio returns currentOption, activeFullScript, sessionId, mobileRecordUrl
const hookPath = 'src/features/ZeroEdits/views/storybank/hooks/useStoryBankStudio.ts';
let hookContent = fs.readFileSync(hookPath, 'utf8');

// Let's add currentOption, activeFullScript, sessionId, mobileRecordUrl to the return of useStoryBankStudio
const toAdd = ['currentOption', 'activeFullScript', 'sessionId', 'mobileRecordUrl'];
for (const item of toAdd) {
  if (!hookContent.includes(`${item},`)) {
    hookContent = hookContent.replace('return {', `return {\n    ${item},`);
  }
}
fs.writeFileSync(hookPath, hookContent);
console.log('Updated useStoryBankStudio.ts with missing returns!');


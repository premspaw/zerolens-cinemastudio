import fs from 'fs';

const content = fs.readFileSync('C:/Users/Hemanth/.gemini/antigravity/brain/5d84936a-84fe-45b7-b925-781e0a8c15bf/.system_generated/logs/transcript_full.jsonl', 'utf8');

// Find step 2521
const marker = 'build_youview_modular.mjs';
const idx1 = content.indexOf(marker);
console.log('Found marker at:', idx1);

// Let's find the write_file call around 4969000
const slice = content.slice(4969000, 4975000);
const toolCallStart = slice.indexOf('"Content":"import fs from');
if (toolCallStart !== -1) {
    const endStr = 'console.log(\'Created useYouViewStudio.ts\');\\n';
    const toolCallEnd = slice.indexOf(endStr, toolCallStart);
    if (toolCallEnd !== -1) {
        const scriptRaw = slice.slice(toolCallStart + '"Content":"'.length, toolCallEnd + endStr.length);
        const unescaped = JSON.parse('"' + scriptRaw + '"');
        fs.writeFileSync('scripts/build_youview_part1.mjs', unescaped);
        console.log('Extracted scripts/build_youview_part1.mjs successfully!');
    }
}


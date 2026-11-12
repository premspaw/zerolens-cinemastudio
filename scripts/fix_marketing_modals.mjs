import fs from 'fs';

// 1. Update useMarketingStudio.js to return closeZoom and setGeneratedImage
let hookCode = fs.readFileSync('src/components/marketing/hooks/useMarketingStudio.js', 'utf8');
if (!hookCode.includes('closeZoom,')) {
    hookCode = hookCode.replace('return {', 'return {\n    closeZoom,\n    setGeneratedImage,');
    fs.writeFileSync('src/components/marketing/hooks/useMarketingStudio.js', hookCode);
    console.log('Updated useMarketingStudio.js with closeZoom and setGeneratedImage');
}

// 2. Fix MarketingModals.jsx
let modalsCode = fs.readFileSync('src/components/marketing/components/MarketingModals.jsx', 'utf8');

// Replace top destructuring
modalsCode = modalsCode.replace(
    'handleAddTemplate\n  } = studio;',
    'handleAddTemplate,\n    closeZoom,\n    setGeneratedImage,\n    userProfile\n  } = studio;'
);

// Remove the rogue </div> on line 32
modalsCode = modalsCode.replace('  return (\n    <>\n        </div>', '  return (\n    <>');

// Remove the duplicated closing tags at the end
modalsCode = modalsCode.replace('        </>\n    );\n    </>\n  );', '    </>\n  );');

fs.writeFileSync('src/components/marketing/components/MarketingModals.jsx', modalsCode);
console.log('Fixed MarketingModals.jsx');


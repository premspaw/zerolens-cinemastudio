import fs from 'fs';
import esbuild from 'esbuild';

let code = fs.readFileSync('src/components/marketing/components/MarketingTemplatesDrawer.jsx', 'utf8');

// Ensure LayoutGrid is imported
if (!code.includes('LayoutGrid')) {
    code = code.replace("import {", "import {\n  LayoutGrid,");
}

// Remove the extra </div> at the end
code = code.replace(/<\/div>\s*<\/div>\s*<\/div>\s*\);\s*}\s*$/, '    </div>\n    </div>\n  );\n}\n');

try {
    esbuild.transformSync(code, { loader: 'jsx' });
    console.log('MarketingTemplatesDrawer PARSED SUCCESSFULLY with esbuild!');
    fs.writeFileSync('src/components/marketing/components/MarketingTemplatesDrawer.jsx', code);
} catch (e) {
    console.log('Error parsing:', e.message);
}


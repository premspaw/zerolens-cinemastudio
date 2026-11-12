import fs from 'fs';

['MarketingGeneratorSidebar.jsx', 'MarketingVaultGallery.jsx', 'MarketingTemplatesDrawer.jsx'].forEach(file => {
    const p = `src/components/marketing/components/${file}`;
    let code = fs.readFileSync(p, 'utf8');
    // Remove comment immediately after 'return ('
    code = code.replace(/return\s*\(\s*\{\/\*[\s\S]*?\*\/\s*/m, 'return (\n');
    fs.writeFileSync(p, code);
    console.log(`Cleaned return in ${file}`);
});


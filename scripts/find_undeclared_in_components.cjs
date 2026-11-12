const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const dir = 'src/features/ZeroEdits/views/youview/components';
const files = fs.readdirSync(dir);

files.forEach(file => {
  const code = fs.readFileSync(path.join(dir, file), 'utf8');
  const sourceFile = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);

  const declared = new Set();
  const used = new Set();

  function collectDecls(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      declared.add(node.name.text);
    } else if (ts.isImportSpecifier(node)) {
      declared.add(node.name.text);
    } else if (ts.isImportClause(node) && node.name) {
      declared.add(node.name.text);
    } else if (ts.isFunctionDeclaration(node) && node.name) {
      declared.add(node.name.text);
    } else if (ts.isParameter(node) && ts.isIdentifier(node.name)) {
      declared.add(node.name.text);
    } else if (ts.isBindingElement(node) && ts.isIdentifier(node.name)) {
      declared.add(node.name.text);
    }
    ts.forEachChild(node, collectDecls);
  }

  collectDecls(sourceFile);

  // Common globals
  const globals = new Set([
    'console', 'window', 'document', 'void', 'null', 'undefined', 'true', 'false',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Math', 'JSON',
    'Date', 'Array', 'Object', 'String', 'Number', 'Boolean', 'RegExp', 'Map', 'Set',
    'Promise', 'event', 'e', 'React', 'any', 'as', 'const'
  ]);

  function collectUsed(node) {
    if (ts.isIdentifier(node)) {
      const text = node.text;
      // Filter out property accesses like obj.prop or { prop: val }
      const parent = node.parent;
      if (ts.isPropertyAccessExpression(parent) && parent.name === node) {
        // it's a property name, not a variable reference
      } else if (ts.isPropertyAssignment(parent) && parent.name === node) {
        // property key
      } else if (ts.isJsxAttribute(parent) && parent.name === node) {
        // jsx attr name
      } else if (ts.isTypeReferenceNode(parent) || ts.isInterfaceDeclaration(parent) || ts.isTypeAliasDeclaration(parent)) {
        // type
      } else {
        if (!declared.has(text) && !globals.has(text)) {
          used.add(text);
        }
      }
    }
    ts.forEachChild(node, collectUsed);
  }

  collectUsed(sourceFile);

  console.log(`\n=== ${file} Undeclared identifiers: ===`);
  console.log(Array.from(used).sort().join(', '));
});


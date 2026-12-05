// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vscode = require('vscode');

async function run() {
  const extension = vscode.extensions.getExtension('thebentnib.chef-vscode');
  assert.ok(extension, 'Chef extension is registered');
  if (process.env.CHEF_INSTALLED_ROOT) {
    const installedRoot = await fs.realpath(process.env.CHEF_INSTALLED_ROOT);
    const extensionPath = await fs.realpath(extension.extensionPath);
    const relative = path.relative(installedRoot, extensionPath);
    assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative),
      'Expected installed VSIX extension, got ' + extensionPath);
    const notice = await fs.readFile(path.join(extensionPath,'data/agid/README'));
    assert.equal(require('node:crypto').createHash('sha256').update(notice).digest('hex'),
      'd7e5fee4bd2d370c231581679e9d4f4a099cef0629f44aa64e0b0b46ed8a8167',
      'installed VSIX preserves original AGID notices byte-for-byte');
    const provenance = await fs.readFile(path.join(extensionPath,'data/agid/NOTICE.md'),'utf8');
    assert.ok(provenance.includes('J Ross Beresford 1993-1999'));
    const bundle = await fs.readFile(path.join(extensionPath,'dist/extension.js'),'utf8');
    assert.ok(bundle.includes('AGID 2016.01.19, Copyright 2000-2016 and 2000-2014 Kevin Atkinson.'));
    console.log('Verified installed AGID notices and bundled copyright header');
    console.log('Verified installed Chef extension: ' + extensionPath);
  }
  assert.ok((await vscode.languages.getLanguages()).includes('chef'));

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chef-smoke-'));
  try {
    const file = path.join(dir, 'smoke.chef');
    await fs.writeFile(file, '');
    const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
    assert.equal(document.languageId, 'chef', '.chef is recognized without manual language selection');
    const editor = await vscode.window.showTextDocument(document);

    // Use the contributed snippet by name, not a copy of its body.
    await vscode.commands.executeCommand('editor.action.insertSnippet', { langId: 'chef', name: 'Recipe' });
    assert.equal(document.getText().trim(), [
      'Recipe Title.', '', 'Ingredients.', '100 g sugar', '', 'Method.',
      'Put sugar into the mixing bowl.',
      'Pour contents of the mixing bowl into the baking dish.', '', 'Serves 1.'
    ].join('\n'));

    await vscode.commands.executeCommand('jumpToNextSnippetPlaceholder');
    await vscode.commands.executeCommand('jumpToNextSnippetPlaceholder');
    assert.equal(document.getText(editor.selection), 'sugar');
    await vscode.commands.executeCommand('type', { text: 'brown sugar' });
    assert.ok(document.getText().includes('100 g brown sugar'));
    assert.ok(document.getText().includes('Put brown sugar into the mixing bowl.'));
    await document.save();
    await extension.activate();
    assert.equal(extension.isActive, true);
    const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', document.uri);
    assert.ok(symbols.some(symbol => symbol.name === 'Recipe Title'), 'semantic outline is available');
    await require('./provider-checks.cjs').runProviderChecks(assert);
    console.log('Chef editor smoke checks passed');
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { run };

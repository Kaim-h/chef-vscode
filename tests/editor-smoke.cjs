// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vscode = require('vscode');

async function run() {
  const extension = vscode.extensions.getExtension('Kaim-h.chef-vscode');
  assert.ok(extension, 'Chef extension is registered');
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
    console.log('Chef editor smoke checks passed');
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { run };

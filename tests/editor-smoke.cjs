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
    if (process.env.CHEF_SCREENSHOT_DIR) {
      const { execFileSync } = require('node:child_process');
      const fixture = await vscode.workspace.openTextDocument(
        vscode.Uri.file(path.join(__dirname, 'fixtures/highlighting.chef')));
      await vscode.window.showTextDocument(fixture);
      assert.equal(fixture.languageId, 'chef');
      const config = vscode.workspace.getConfiguration();
      await config.update('editor.minimap.enabled', false, vscode.ConfigurationTarget.Global);
      await config.update('editor.fontSize', 17, vscode.ConfigurationTarget.Global);
      await config.update('editor.wordWrap', 'on', vscode.ConfigurationTarget.Global);
      await config.update('window.autoDetectColorScheme', false, vscode.ConfigurationTarget.Global);
      const python = await vscode.workspace.openTextDocument({language:'python',content:'# Greeting\ndef greet(name):\n    return "Hello" + name + str(42)\n'});
      for (const [theme, name, kind] of [
        ['Default Dark+', 'dark-plus', vscode.ColorThemeKind.Dark],
        ['Default Light+', 'light-plus', vscode.ColorThemeKind.Light],
        ...extension.packageJSON.contributes.themes.map(t => [t.label, t.path.split('/').pop().replace('.json',''), t.uiTheme === 'vs' ? vscode.ColorThemeKind.Light : vscode.ColorThemeKind.Dark])
      ]) {
        await config.update('workbench.colorTheme', theme, vscode.ConfigurationTarget.Global);
        await vscode.window.showTextDocument(fixture);
        // Configuration writes are asynchronous with respect to the renderer.
        const deadline = Date.now() + 10000;
        while ((vscode.window.activeColorTheme.kind !== kind ||
            vscode.workspace.getConfiguration().get('workbench.colorTheme') !== theme) && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        assert.equal(vscode.window.activeColorTheme.kind, kind, 'Expected active theme: ' + theme);
        assert.equal(vscode.workspace.getConfiguration().get('workbench.colorTheme'), theme,
          'Expected configured theme label: ' + theme);
        console.log('Verified configured theme and active theme kind: ' + theme);
        // Allow the renderer to repaint and tokenize the visible document.
        await new Promise(resolve => setTimeout(resolve, 1800));
        execFileSync('import', ['-window', 'root', path.join(process.env.CHEF_SCREENSHOT_DIR, name + '.png')]);
        await vscode.window.showTextDocument(python);
        assert.equal(python.languageId,'python');
        await new Promise(resolve => setTimeout(resolve, 900));
        execFileSync('import', ['-window', 'root', path.join(process.env.CHEF_SCREENSHOT_DIR, name + '-python.png')]);
      }
    }
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { run };

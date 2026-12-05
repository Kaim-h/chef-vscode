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
      const config = vscode.workspace.getConfiguration();
      const target = vscode.ConfigurationTarget.Global;
      for (const [key, value] of Object.entries({
        'editor.minimap.enabled': false,
        'editor.fontSize': 15,
        'editor.wordWrap': 'off',
        'editor.semanticHighlighting.enabled': false,
        'editor.stickyScroll.enabled': false,
        'editor.smoothScrolling': false,
        'editor.scrollBeyondLastLine': true,
        'editor.renderLineHighlight': 'none',
        'editor.cursorBlinking': 'solid',
        'window.autoDetectColorScheme': false,
      })) await config.update(key, value, target);

      // Six Chef variants (one pair per family), plus VS Code and GitHub controls.
      const ids = ['bloom', 'bloom-light', 'folio', 'folio-light',
        'classic-vivid', 'classic-vivid-light'];
      const themes = [
        ['Default Dark+', 'dark-plus', vscode.ColorThemeKind.Dark],
        ['Default Light+', 'light-plus', vscode.ColorThemeKind.Light],
        ['GitHub Dark Default', 'github-dark', vscode.ColorThemeKind.Dark],
        ['GitHub Light Default', 'github-light', vscode.ColorThemeKind.Light],
        ...ids.map(id => {
          const t = extension.packageJSON.contributes.themes.find(t =>
            t.path === './themes/' + id + '.json');
          assert.ok(t, 'Missing selected theme: ' + id);
          return [t.label, id, t.uiTheme === 'vs'
            ? vscode.ColorThemeKind.Light : vscode.ColorThemeKind.Dark];
        })
      ];
      const samples = [
        ['python', 'inventory.py'], ['cpp', 'inventory.cpp'],
        ['csharp', 'ordering.cs'], ['java', 'Kitchen.java'],
        ['yaml', 'deployment.yaml'], ['sql', 'restaurant.sql']
      ];
      // Choose two reproducible windows per file, independent of palette.
      const documents = [];
      for (const [language, name] of samples) {
        const document = await vscode.workspace.openTextDocument(
          vscode.Uri.file(path.join(__dirname, 'fixtures', 'themes', name)));
        assert.equal(document.languageId, language, name);
        assert.ok(document.lineCount >= 70, 'Representative sample: ' + name);
        documents.push([language, document, [0, Math.floor(document.lineCount / 2)]]);
      }
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.commands.executeCommand('workbench.action.closeSidebar');
      await vscode.commands.executeCommand('workbench.action.closePanel');
      const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
      let captures = 0;
      const manifest = [];
      const referenceRanges = new Map();
      for (const [theme, name, kind] of themes) {
        await config.update('workbench.colorTheme', theme, target);
        const deadline = Date.now() + 10000;
        while ((vscode.window.activeColorTheme.kind !== kind ||
            config.get('workbench.colorTheme') !== theme) && Date.now() < deadline) {
          await sleep(100);
        }
        assert.equal(vscode.window.activeColorTheme.kind, kind, theme);
        assert.equal(config.get('workbench.colorTheme'), theme);
        await sleep(1800);
        for (const [language, document, lines] of documents) {
          const view = await vscode.window.showTextDocument(document, {preview: true});
          for (const [index, line] of lines.entries()) {
            const position = new vscode.Position(line, 0);
            view.selection = new vscode.Selection(position, position);
            view.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.AtTop);
            await sleep(1000);
            assert.ok(view.visibleRanges.some(range => range.contains(position)),
              'Requested line not visible: ' + language + ':' + (line + 1));
            const window = language + '-' + (index + 1);
            const visibleRanges = view.visibleRanges.map(range => [range.start.line + 1, range.end.line + 1]);
            if (referenceRanges.has(window)) {
              assert.deepEqual(visibleRanges, referenceRanges.get(window),
                'Viewport differs from control: ' + theme + ' ' + window);
            } else referenceRanges.set(window, visibleRanges);
            const filename = window + '-' + name + '.png';
            execFileSync('import', ['-window', 'root', path.join(process.env.CHEF_SCREENSHOT_DIR, filename)]);
            captures++;
            manifest.push({filename, theme, language, requestedLine: line + 1,
              visibleRanges});
            console.log('Captured ' + filename + ' at line ' + (line + 1));
          }
        }
      }
      assert.equal(captures, themes.length * samples.length * 2);
      await fs.writeFile(path.join(process.env.CHEF_SCREENSHOT_DIR, 'manifest.json'),
        JSON.stringify({vscode: vscode.version, semanticHighlighting: false, fontSize: 15,
          fontFamily: config.get('editor.fontFamily'), githubThemeVersion: '6.5.0', captures: manifest}, null, 2) + '\n');
      console.log('General-purpose visual captures: ' + captures);
    }
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { run };

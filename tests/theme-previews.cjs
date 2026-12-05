// SPDX-License-Identifier: GPL-3.0-only
// Real desktop editor capture suite, independent of Chef provider/package checks.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const vscode = require('vscode');
const {selectTheme} = require('./theme-preview-state.cjs');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const configured = () => vscode.workspace.getConfiguration().get('workbench.colorTheme');
const visible = view => view.visibleRanges.map(range => [range.start.line + 1, range.end.line + 1]);

async function run() {
  const output = process.env.CHEF_SCREENSHOT_DIR;
  assert.ok(output, 'Set CHEF_SCREENSHOT_DIR');
  const extension = vscode.extensions.getExtension('thebentnib.chef-vscode');
  assert.ok(extension, 'Chef extension is registered');
  const target = vscode.ConfigurationTarget.Global;
  const settings = {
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
    'git.enabled': false,
  };
  for (const [key, value] of Object.entries(settings)) {
    await vscode.workspace.getConfiguration().update(key, value, target);
  }
  for (const [key, value] of Object.entries(settings)) {
    assert.equal(vscode.workspace.getConfiguration().get(key), value, key);
  }

  const ids = ['bloom', 'bloom-light', 'folio', 'folio-light',
    'classic-vivid', 'classic-vivid-light'];
  const controls = [
    ['Default Dark+', 'dark-plus', vscode.ColorThemeKind.Dark],
    ['Default Light+', 'light-plus', vscode.ColorThemeKind.Light]
  ];
  // Always begin with a distinct configured theme. The public API exposes
  // theme kind, not identity, so verify both a fresh setting and a change event.
  if (configured() === controls[0][0]) controls.reverse();
  const themes = [
    ...controls,
    ...ids.map(id => {
      const t = extension.packageJSON.contributes.themes.find(t =>
        t.path === './themes/' + id + '.json');
      assert.ok(t, 'Missing selected theme: ' + id);
      return [t.label, id, t.uiTheme === 'vs'
        ? vscode.ColorThemeKind.Light : vscode.ColorThemeKind.Dark];
    })
  ];
  const samples = [
    ['cpp', 'inventory.cpp'], ['csharp', 'ordering.cs'], ['java', 'Kitchen.java']
  ];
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
  await vscode.commands.executeCommand('notifications.clearAll');
  await vscode.commands.executeCommand('notifications.hideToasts');

  const captures = [], failures = [], referenceRanges = new Map();
  const report = (context, error) => {
    const message = context + ': ' + (error.stack || error.message || error);
    failures.push(message);
    console.error(message);
  };
  try {
    for (const [theme, name, kind] of themes) {
      try {
        await selectTheme(vscode, theme, kind);
        console.log('Verified theme transition: ' + theme);
        await sleep(1800);
      } catch (error) {
        report(theme, error);
        continue;
      }
      for (const [language, document, lines] of documents) {
        for (const [index, line] of lines.entries()) {
          const window = language + '-' + (index + 1);
          const filename = window + '-' + name + '.png';
          try {
            const view = await vscode.window.showTextDocument(document,
              {preview: true, preserveFocus: false});
            assert.equal(vscode.window.activeTextEditor?.document, document, filename);
            const position = new vscode.Position(line, 0);
            view.selection = new vscode.Selection(position, position);
            const range = new vscode.Range(position, position);
            const expected = referenceRanges.get(window);
            const matches = ranges => ranges.length > 0 && ranges[0][0] === line + 1 &&
              (!expected || JSON.stringify(ranges) === JSON.stringify(expected));
            let settled = false;
            for (let attempt = 0; attempt < 5; attempt++) {
              view.revealRange(range, vscode.TextEditorRevealType.AtTop);
              await sleep(500);
              const before = visible(view);
              await sleep(500);
              const after = visible(view);
              if (matches(after) && JSON.stringify(before) === JSON.stringify(after)) {
                settled = true;
                break;
              }
            }
            assert.ok(settled, filename + ': viewport did not settle at line ' + (line + 1) +
              '; expected ' + JSON.stringify(expected) + '; actual ' + JSON.stringify(visible(view)));
            const visibleRanges = visible(view);
            assert.ok(view.visibleRanges.some(range => range.contains(position)), filename);
            if (expected) assert.deepEqual(visibleRanges, expected, 'Viewport differs from control: ' + filename);
            else assert.ok(name === 'dark-plus' || name === 'light-plus', 'Missing control viewport: ' + window);
            assert.equal(configured(), theme, filename + ': configured theme');
            assert.equal(vscode.window.activeColorTheme.kind, kind, filename + ': active theme kind');
            assert.equal(vscode.workspace.getConfiguration('editor', document).get('semanticHighlighting.enabled'),
              false, filename + ': semantic highlighting');
            await vscode.commands.executeCommand('notifications.clearAll');
            await vscode.commands.executeCommand('notifications.hideToasts');
            await vscode.commands.executeCommand('notifications.hideList');
            const file = path.join(output, filename);
            execFileSync('import', ['-window', 'root', file]);
            assert.ok((await fs.stat(file)).size > 0, filename + ': empty capture');
            assert.equal(execFileSync('identify', ['-format', '%wx%h', file], {encoding: 'utf8'}),
              '1440x1000', filename + ': image dimensions');
            assert.deepEqual(visible(view), visibleRanges, filename + ': viewport changed during capture');
            if (!expected) referenceRanges.set(window, visibleRanges);
            captures.push({filename, theme, language, requestedLine: line + 1, visibleRanges});
            console.log('Captured ' + filename + ' at line ' + (line + 1));
          } catch (error) {
            report(filename, error);
          }
        }
      }
    }
  } finally {
    await fs.writeFile(path.join(output, 'manifest.json'),
      JSON.stringify({vscode: vscode.version, settings, fontFamily: vscode.workspace.getConfiguration().get('editor.fontFamily'),
        controls: controls.map(t => t[0]), expectedCaptures: 48, captures, failures}, null, 2) + '\n');
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  }
  assert.equal(failures.length, 0, failures.length + ' visual capture failures (see manifest and logs)');
  assert.equal(captures.length, 48, 'Full screenshot matrix required');
  assert.equal(referenceRanges.size, 6, 'All language windows require controls');
  console.log('General-purpose visual captures: ' + captures.length);
}

module.exports = {run};

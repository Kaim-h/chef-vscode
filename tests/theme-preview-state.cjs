// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function selectTheme(vscode, theme, kind, {pause = sleep, attempts = 100} = {}) {
  const configured = () => vscode.workspace.getConfiguration().get('workbench.colorTheme');
  assert.notEqual(configured(), theme, 'Expected an actual theme transition: ' + theme);
  let observed = false;
  const subscription = vscode.window.onDidChangeActiveColorTheme(event => {
    if (event.kind === kind) observed = true;
  });
  try {
    await vscode.workspace.getConfiguration().update('workbench.colorTheme', theme,
      vscode.ConfigurationTarget.Global);
    for (let i = 0; i <= attempts; i++) {
      if (configured() === theme && vscode.window.activeColorTheme.kind === kind && observed) return;
      if (i < attempts) await pause(100);
    }
    assert.equal(configured(), theme, 'Configured theme: ' + theme);
    assert.equal(vscode.window.activeColorTheme.kind, kind, 'Active theme kind: ' + theme);
    assert.ok(observed, 'No renderer theme-change event: ' + theme);
  } finally {
    subscription.dispose();
  }
}

module.exports = {selectTheme};

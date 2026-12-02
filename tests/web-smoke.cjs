// SPDX-License-Identifier: GPL-3.0-only
const vscode = require('vscode');
const { runProviderChecks } = require('./provider-checks.cjs');

// These assertions only compare primitives and arrays of primitives in the
// shared suite. Fail closed on unsupported value types rather than coercing.
function same(a, b) {
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
      a.every((value, index) => same(value, b[index]));
  if ((a !== null && typeof a === 'object') || (b !== null && typeof b === 'object'))
    throw new Error('Unsupported browser assertion value');
  return Object.is(a, b);
}
const assert = {
  ok(value, message = 'Expected truthy value') { if (!value) throw new Error(message); },
  equal(actual, expected, message = '') {
    if (!Object.is(actual, expected)) throw new Error(message + ' Expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  },
  deepEqual(actual, expected, message = '') {
    if (!same(actual, expected)) throw new Error(message + ' Expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
};

async function run() {
  console.log('Chef web integration: VS Code ' + vscode.version);
  assert.equal(vscode.env.uiKind, vscode.UIKind.Web, 'Expected browser workbench');
  const extension = vscode.extensions.getExtension('thebentnib.chef-vscode');
  assert.ok(extension, 'Chef web extension is registered');
  await extension.activate();
  assert.equal(extension.isActive, true);
  assert.ok((await vscode.languages.getLanguages()).includes('chef'));
  await runProviderChecks(assert);
  console.log('Chef web provider integration checks passed');
}

module.exports = { run };

// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {selectTheme} = require('./theme-preview-state.cjs');

// Reproduce the pinned VS Code API's snapshot behavior, not a live config object.
function harness({notify = true, resolveSetting = true, resolveKind = true} = {}) {
  let setting = 'Default Dark Modern', kind = 2, next;
  let listener, disposed = false, reads = 0, ticks = 0;
  const vscode = {
    ConfigurationTarget: {Global: 1},
    workspace: {getConfiguration() {
      reads++;
      const snapshot = setting;
      return {get: () => snapshot, update: async (_key, value) => {next = value;}};
    }},
    window: {
      get activeColorTheme() {return {kind};},
      onDidChangeActiveColorTheme(fn) {
        listener = fn;
        return {dispose() {disposed = true; listener = undefined;}};
      }
    }
  };
  return {vscode, get disposed() {return disposed;}, get reads() {return reads;},
    get ticks() {return ticks;}, async pause() {
      ticks++;
      if (ticks === 1 && resolveSetting) setting = next;
      if (ticks === 2) {
        if (resolveKind) kind = 1;
        if (notify) listener?.({kind: 1});
      }
    }};
}

test('theme selection reads fresh snapshots and waits for renderer notification', async () => {
  const h = harness();
  await selectTheme(h.vscode, 'Default Light+', 1, {pause: h.pause, attempts: 3});
  assert.ok(h.reads >= 4);
  assert.equal(h.ticks, 2);
  assert.ok(h.disposed);
});

test('a correct setting and kind without a renderer event still fails', async () => {
  const h = harness({notify: false});
  await assert.rejects(selectTheme(h.vscode, 'Default Light+', 1,
    {pause: h.pause, attempts: 3}), /No renderer theme-change event/);
  assert.ok(h.disposed);
});

test('a stale setting or incorrect kind still fails', async () => {
  for (const [options, message] of [[{resolveSetting: false}, /Configured theme/],
    [{resolveKind: false}, /Active theme kind/]]) {
    const h = harness(options);
    await assert.rejects(selectTheme(h.vscode, 'Default Light+', 1,
      {pause: h.pause, attempts: 3}), message);
    assert.ok(h.disposed);
  }
});

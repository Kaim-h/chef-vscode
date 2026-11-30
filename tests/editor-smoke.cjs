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
    await extension.activate();
    assert.equal(extension.isActive, true);
    const symbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', document.uri);
    assert.ok(symbols.some(symbol => symbol.name === 'Recipe Title'), 'semantic outline is available');
    // Exercise actual registered providers on a separate in-memory document.
    const semantic = await vscode.workspace.openTextDocument({ language: 'chef', content: [
      'Cream.', '', 'Ingredients.', '2 g sugar', '3 ml sugar', '4 g the sugar', '',
      'Method.', 'Put sugar into mixing bowl. Add the sugar. Serve with sauce.', '',
      'Sauce.', '', 'Ingredients.', '9 g sugar', '', 'Method.', 'Put sugar into mixing bowl.'
    ].join('\n') });
    const source = semantic.getText();
    const at = (text, shift = 0) => semantic.positionAt(source.indexOf(text) + shift);
    const definitions = position => vscode.commands.executeCommand('vscode.executeDefinitionProvider', semantic.uri, position);
    const hover = position => vscode.commands.executeCommand('vscode.executeHoverProvider', semantic.uri, position);
    // appendText encodes spaces as HTML entities in VS Code's MarkdownString.
    const hoverText = async position => (await hover(position)).flatMap(h => h.contents)
      .map(c => typeof c === 'string' ? c : c.value).join('\n').replace(/&nbsp;|\u00a0/g, ' ');
    const ranges = locations => locations.map(location => location.range ?? location.targetSelectionRange);
    const names = locations => ranges(locations).map(range => semantic.getText(range)).sort();
    const sugar = at('Put sugar', 4);
    const sugarDefinitions = await definitions(sugar);
    assert.deepEqual(names(sugarDefinitions), ['sugar']);
    assert.equal(ranges(sugarDefinitions)[0].start.line, 4, 'latest declaration wins');
    const sugarHover = await hoverText(sugar);
    assert.ok(sugarHover.includes('Declared initial value: 3'));
    assert.ok(sugarHover.includes('liquid'));
    assert.ok(sugarHover.includes('Latest of 2 declarations'));
    const ambiguous = at('Add the sugar', 8);
    assert.deepEqual(names(await definitions(ambiguous)), ['sugar', 'the sugar']);
    const ambiguousHover = await hoverText(ambiguous);
    assert.ok(ambiguousHover.includes('Multiple possible declaration targets'));
    const call = at('Serve with sauce', 11);
    assert.deepEqual(names(await definitions(call)), ['Sauce']);
    const auxSugar = semantic.positionAt(source.lastIndexOf('Put sugar') + 4);
    const auxDefinitions = await definitions(auxSugar);
    assert.deepEqual(names(auxDefinitions), ['sugar']);
    const expectedAux = at('9 g sugar', 4);
    assert.ok(ranges(auxDefinitions)[0].start.isEqual(expectedAux),
      'auxiliary scope is independent: expected ' + expectedAux.line + ':' + expectedAux.character +
      ', got ' + ranges(auxDefinitions)[0].start.line + ':' + ranges(auxDefinitions)[0].start.character);
    assert.deepEqual(await definitions(at('Put sugar')), []);
    // Re-analysis after edits must use the new document version.
    const edit = new vscode.WorkspaceEdit();
    edit.replace(semantic.uri, new vscode.Range(4, 0, 4, 1), '8');
    assert.equal(await vscode.workspace.applyEdit(edit), true);
    const updatedHover = await hoverText(sugar);
    assert.ok(updatedHover.includes('Declared initial value: 8'));
    console.log('Chef semantic navigation checks passed');
    async function complete(content, marker) {
      const offset = content.indexOf(marker);
      assert.ok(offset >= 0);
      const doc = await vscode.workspace.openTextDocument({ language: 'chef', content: content.replace(marker, '') });
      const result = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', doc.uri, doc.positionAt(offset));
      // The command aggregates all registered providers, including ordinary
      // word suggestions and snippets. Test only Chef's semantic suggestions.
      const items = result.items.filter(item =>
        item.detail === 'Chef instruction' || item.detail === 'Recipe' ||
        item.detail?.startsWith('Ingredient · initial value: '));
      return { doc, items };
    }
    const prefix = 'Cream.\n\nIngredients.\n2 g brown sugar\n3 eggs\n\nMethod.\n';
    const labels = items => items.map(item => typeof item.label === 'string' ? item.label : item.label.label);
    const ingredient = await complete(prefix + 'Put brown su| into mixing bowl.', '|');
    const brown = ingredient.items.find(item => item.label === 'brown sugar');
    assert.ok(brown, 'multiword ingredient suggestion');
    assert.equal(ingredient.doc.getText(brown.range.replacing ?? brown.range), 'brown su');
    assert.equal(brown.insertText, 'brown sugar');
    const article = await complete(prefix + 'Whisk the br|', '|');
    assert.ok(labels(article.items).includes('the brown sugar'));
    const callCompletion = await complete(prefix + 'Serve with warm sa|.\n\nWarm Sauce.\n\nIngredients.\n4 butter\n\nMethod.\nRefrigerate.', '|');
    const sauceItem = callCompletion.items.find(item => item.label === 'Warm Sauce');
    assert.ok(sauceItem, 'case-insensitive forward recipe completion');
    assert.equal(callCompletion.doc.getText(sauceItem.range.replacing ?? sauceItem.range), 'warm sa');
    const local = await complete(prefix + 'Refrigerate.\n\nSauce.\n\nIngredients.\n4 butter\n\nMethod.\nPut |', '|');
    assert.ok(labels(local.items).includes('butter'));
    assert.ok(!labels(local.items).includes('brown sugar'));
    const opening = await complete(prefix + 'Refrigerate. Po|', '|');
    assert.ok(labels(opening.items).includes('Pour'));
    const empty = await complete(prefix + '|', '|');
    assert.ok(labels(empty.items).includes('Put'));
    const prose = await complete('Cream.\n\nPut |\n\nIngredients.\n2 sugar\n\nMethod.\nRefrigerate.', '|');
    assert.ok(!labels(prose.items).includes('sugar'));
    const mid = await complete(prefix + 'Put brown s|ugar into mixing bowl.', '|');
    assert.ok(!labels(mid.items).includes('brown sugar'));
    console.log('Chef semantic completion checks passed');
    const structureSource = [
      'Cream.', '', 'A brief note.', 'A second line.', '',
      'Ingredients.', '2 g sugar', '3 ml sugar', '',
      'Method.', 'Put sugar into mixing bowl.', 'Serve with Sauce.', '',
      'Sauce.', '', 'Method.', 'Refrigerate.'
    ].join('\n');
    const structureDoc = await vscode.workspace.openTextDocument({ language: 'chef', content: structureSource });
    const outline = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', structureDoc.uri);
    assert.deepEqual(outline.map(s => s.name), ['Cream', 'Sauce']);
    assert.deepEqual(outline[0].children.map(s => s.name), ['Ingredients', 'Method']);
    const declarations = outline[0].children[0].children;
    assert.deepEqual(declarations.map(s => s.name), ['sugar', 'sugar']);
    assert.deepEqual(declarations.map(s => s.detail), ['2 g', '3 ml']);
    assert.ok(declarations.every(s => structureDoc.getText(s.selectionRange) === 'sugar'));
    assert.deepEqual(outline[1].children.map(s => s.name), ['Method']);
    const folds = await vscode.commands.executeCommand('vscode.executeFoldingRangeProvider', structureDoc.uri);
    const line = text => structureDoc.positionAt(structureSource.indexOf(text)).line;
    const hasFold = (first, last) => folds.some(f => f.start === line(first) && f.end === line(last));
    assert.ok(hasFold('Cream.', 'Serve with Sauce.'), 'main recipe fold');
    assert.ok(hasFold('A brief note.', 'A second line.'), 'commentary fold');
    assert.ok(hasFold('Ingredients.', '3 ml sugar'), 'ingredients fold');
    assert.ok(hasFold('Method.', 'Serve with Sauce.'), 'method fold');
    assert.ok(hasFold('\nSauce.', 'Refrigerate.') || folds.some(f =>
      f.start === structureDoc.positionAt(structureSource.indexOf('\nSauce.') + 1).line &&
      f.end === line('Refrigerate.')), 'auxiliary recipe fold');
    console.log('Chef structure checks passed');
    const brokenSource = 'Cream.\n\nIngredients.\n2 g\n\nIngredients.\n3 sugar\n\nMethod\nPut sugar';
    const broken = await vscode.workspace.openTextDocument({ language: 'chef', content: brokenSource });
    const chefDiagnostics = doc => vscode.languages.getDiagnostics(doc.uri).filter(d => d.source === 'Chef');
    async function until(predicate, description) {
      const deadline = Date.now() + 10000;
      while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
      assert.ok(predicate(), description);
    }
    const expectedCodes = ['duplicate-section', 'incomplete-header', 'incomplete-sentence', 'missing-ingredient-name'];
    await until(() => chefDiagnostics(broken).length === expectedCodes.length, 'structural diagnostics published');
    const issues = chefDiagnostics(broken);
    assert.deepEqual(issues.map(d => d.code).sort(), expectedCodes);
    const missingName = issues.find(d => d.code === 'missing-ingredient-name');
    assert.equal(broken.getText(missingName.range), '2 g');
    assert.equal(missingName.severity, vscode.DiagnosticSeverity.Error);
    assert.equal(issues.find(d => d.code === 'incomplete-sentence').severity, vscode.DiagnosticSeverity.Warning);
    const repair = new vscode.WorkspaceEdit();
    repair.replace(broken.uri, new vscode.Range(broken.positionAt(0), broken.positionAt(brokenSource.length)),
      'Cream.\n\nIngredients.\n2 g sugar\n\nMethod.\nPut sugar into mixing bowl.');
    assert.equal(await vscode.workspace.applyEdit(repair), true);
    await until(() => chefDiagnostics(broken).length === 0, 'stale diagnostics cleared after repair');
    // A second invalid edit confirms that the document is still monitored.
    const damage = new vscode.WorkspaceEdit();
    const end = broken.positionAt(broken.getText().length);
    damage.delete(broken.uri, new vscode.Range(end.translate(0, -1), end));
    assert.equal(await vscode.workspace.applyEdit(damage), true);
    await until(() => chefDiagnostics(broken).some(d => d.code === 'incomplete-sentence'), 'diagnostics refresh after subsequent edit');
    const plain = await vscode.workspace.openTextDocument({ language: 'plaintext', content: brokenSource });
    assert.deepEqual(chefDiagnostics(plain), []);
    console.log('Chef structural diagnostics checks passed');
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
      for (const [theme, name, kind] of [
        ['Default Dark+', 'dark-plus', vscode.ColorThemeKind.Dark],
        ['Default Light+', 'light-plus', vscode.ColorThemeKind.Light]
      ]) {
        await config.update('workbench.colorTheme', theme, vscode.ConfigurationTarget.Global);
        // Configuration writes are asynchronous with respect to the renderer.
        const deadline = Date.now() + 10000;
        while (vscode.window.activeColorTheme.kind !== kind && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        assert.equal(vscode.window.activeColorTheme.kind, kind, 'Expected active theme: ' + theme);
        console.log('Verified active theme kind: ' + theme);
        // Allow the renderer to repaint and tokenize the visible document.
        await new Promise(resolve => setTimeout(resolve, 1800));
        execFileSync('import', ['-window', 'root', path.join(process.env.CHEF_SCREENSHOT_DIR, name + '.png')]);
      }
    }
  } finally {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { run };

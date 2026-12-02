// SPDX-License-Identifier: GPL-3.0-only
const vscode = require('vscode');

// Inject assertions so desktop can use node:assert and browser can use a portable helper.
async function runDebugChecks(assert) {
  if(!vscode.workspace.isTrusted){
    assert.equal(await vscode.commands.executeCommand('chef.debugRecipe'),false);
    console.log('Chef debug launch rejected in Restricted Mode');
    return;
  }
  const source=['Greeting.','','Ingredients.','65 ml sugar','','Method.',
    'Put sugar into mixing bowl.','Serve with Glaze.',
    'Pour contents of the mixing bowl into the baking dish.','','Serves 1.','',
    'Glaze.','','Ingredients.','66 ml sugar','','Method.',
    'Clean mixing bowl.','Put sugar into mixing bowl.','Refrigerate.'].join('\n');
  const doc=await vscode.workspace.openTextDocument({language:'chef',content:source});
  await vscode.window.showTextDocument(doc);
  const messages=[];
  const traffic=[];
  let session,ended=false;
  const started=vscode.debug.onDidStartDebugSession(s=>{if(s.type==='chef')session=s;});
  const stopped=vscode.debug.onDidTerminateDebugSession(s=>{if(s.type==='chef'&&s.id===session?.id)ended=true;});
  const tracker=vscode.debug.registerDebugAdapterTrackerFactory('chef',{
    createDebugAdapterTracker(){return {
      onWillReceiveMessage:m=>traffic.push('in '+m.command),
      onDidSendMessage:m=>{messages.push(m);traffic.push('out '+(m.event||m.command)+(m.success===false?' FAILED: '+m.message:''));},
      onError:e=>traffic.push('error '+String(e)),onExit:code=>traffic.push('exit '+code)
    };}
  });
  const wait=async(predicate,label)=>{
    const deadline=Date.now()+15000;
    while(Date.now()<deadline){if(predicate())return;await new Promise(r=>setTimeout(r,50));}
    throw new Error('Debug timeout: '+label+'; events '+JSON.stringify(messages.slice(-12)));
  };
  const stops=()=>messages.filter(m=>m.type==='event'&&m.event==='stopped');
  const bounded=async(label,operation)=>{
    console.log('Chef debug check: '+label);
    let timer;
    try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Debug timeout: '+label+'; traffic '+JSON.stringify(traffic.slice(-30)))),20000);
    })]);}finally{clearTimeout(timer);}
  };
  const request=(command,args={})=>bounded(command,()=>session.customRequest(command,args));
  try{
    assert.equal(await bounded('launch',()=>vscode.commands.executeCommand('chef.debugRecipe')),true);
    await wait(()=>session&&stops().length>=1,'entry');
    assert.equal(stops()[0].body.reason,'entry');
    const first=await request('stackTrace',{threadId:1});
    assert.equal(first.totalFrames,1);
    assert.equal(first.stackFrames[0].line,7);
    const snapshot=await request('source',{sourceReference:1});
    assert.equal(snapshot.content,source);
    await bounded('show original source',()=>vscode.window.showTextDocument(doc));
    assert.equal((await bounded('run lease',()=>vscode.commands.executeCommand('chef.runRecipe'))).status,'busy');
    const bp=await request('setBreakpoints',{source:{sourceReference:1},breakpoints:[{line:19},{line:18}]});
    assert.deepEqual(bp.breakpoints.map(b=>b.verified),[true,false]);
    await request('next',{threadId:1});
    await wait(()=>stops().length>=2,'step over put');
    const caller=await request('stackTrace',{threadId:1});
    assert.equal(caller.stackFrames[0].line,8);
    const scopes=await request('scopes',{frameId:caller.stackFrames[0].id});
    assert.deepEqual(scopes.scopes.map(s=>s.name),['Ingredients','Mixing bowls','Baking dishes']);
    const vars=await request('variables',{variablesReference:scopes.scopes[1].variablesReference});
    const cells=await request('variables',{variablesReference:vars.variables[0].variablesReference});
    assert.equal(cells.variables[0].value,'65');
    await request('next',{threadId:1});
    await wait(()=>stops().length>=3,'nested breakpoint');
    assert.equal(stops()[2].body.reason,'breakpoint');
    const nested=await request('stackTrace',{threadId:1});
    assert.deepEqual(nested.stackFrames.map(f=>f.line),[19,8]);
    await request('stepOut',{threadId:1});
    await wait(()=>stops().length>=4,'step out');
    assert.equal((await request('stackTrace',{threadId:1})).stackFrames[0].line,9);
    await request('continue',{threadId:1});
    await wait(()=>ended,'termination');
    assert.equal(messages.filter(m=>m.type==='event'&&m.event==='output'&&m.body.category==='stdout')
      .map(m=>m.body.output).join(''),'BA');
    await bounded('show source after termination',()=>vscode.window.showTextDocument(doc));
    assert.equal((await bounded('normal execution recovery',()=>vscode.commands.executeCommand('chef.runRecipe'))).output,'BA');
    console.log('Chef native debug protocol checks passed');
  }finally{
    try{if(session&&!ended)await bounded('cleanup',()=>vscode.debug.stopDebugging(session));}
    finally{tracker.dispose();started.dispose();stopped.dispose();}
  }
}

async function runProviderChecks(assert) {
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
  // Exercise the registered semantic-token provider, including refresh after edits.
  const highlightDoc = await vscode.workspace.openTextDocument({language:'chef',content:
    'Cream.\n\nIngredients.\n2 brown sugar\n3 eggs\n4 the eggs\n\nMethod.\nPut brown sugar into mixing bowl. Add the eggs. Put missing into mixing bowl.'});
  async function highlighted(doc, typed = false) {
    const legend = await vscode.commands.executeCommand('vscode.provideDocumentSemanticTokensLegend',doc.uri);
    assert.ok(legend);
    const result = await vscode.commands.executeCommand('vscode.provideDocumentSemanticTokens',doc.uri);
    assert.ok(result);
    const texts=[];
    let line=0, column=0;
    for(let i=0;i<result.data.length;i+=5){
      const [dl,dc,length,type,modifiers]=result.data.slice(i,i+5);
      line+=dl;
      column=dl?dc:column+dc;
      if (!typed) assert.equal(legend.tokenTypes[type],'chefIngredient');
      assert.equal(modifiers,0);
      const text = doc.lineAt(line).text.slice(column,column+length);
      texts.push(typed ? [legend.tokenTypes[type], text] : text);
    }
    return texts;
  }
  assert.deepEqual(await highlighted(highlightDoc),['brown sugar']);
  const rename = new vscode.WorkspaceEdit();
  rename.replace(highlightDoc.uri,new vscode.Range(3,2,3,13),'butter');
  assert.equal(await vscode.workspace.applyEdit(rename),true);
  assert.deepEqual(await highlighted(highlightDoc),[]);
  const wrappedHighlight = await vscode.workspace.openTextDocument({language:'chef',content:
    'Cream.\n\nIngredients.\n2 brown sugar\n\nMethod.\nPut brown\n sugar into mixing bowl.'});
  assert.deepEqual(await highlighted(wrappedHighlight),['brown',' sugar']);
  console.log('Chef semantic highlighting checks passed');

  async function complete(content, marker) {
    const offset = content.indexOf(marker);
    assert.ok(offset >= 0);
    const doc = await vscode.workspace.openTextDocument({ language: 'chef', content: content.replace(marker, '') });
    const result = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', doc.uri, doc.positionAt(offset));
    // The command aggregates all registered providers, including ordinary
    // word suggestions and snippets. Test only Chef's semantic suggestions.
    const items = result.items.filter(item =>
      item.detail === 'Chef instruction' || item.detail === 'Recipe' ||
      item.detail?.startsWith('Ingredient · initial value: ') || item.detail?.startsWith('Loop participle · '));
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
  const inner = await complete(prefix+'Freeze eggs. Grind brown sugar. Beat until gr|','|');
  assert.deepEqual(labels(inner.items),['ground']);
  assert.equal(inner.doc.getText(inner.items[0].range.replacing ?? inner.items[0].range),'gr');
  const outer = await complete(prefix+'Freeze eggs. Grind brown sugar. Beat until ground. Beat until fr|.','|');
  assert.deepEqual(labels(outer.items),['frozen']);
  const broadDictionary = await complete(prefix+'Overeat eggs. Beat until overe|','|');
  assert.deepEqual(labels(broadDictionary.items),['overeaten']);
  assert.ok(broadDictionary.items[0].detail.includes('dictionary'));
  const ambiguousLoop = await complete(prefix+'Add eggs. Beat until ad|','|');
  assert.deepEqual(labels(ambiguousLoop.items),[]);
  const loopSource = prefix+'Freeze eggs.\nGrind brown sugar.\nSet aside.\nBeat until ground.\nBeat until frozen.';
  const loopFeatures = await vscode.workspace.openTextDocument({language:'chef',content:loopSource});
  const loopAt = word=>loopFeatures.positionAt(loopSource.indexOf(word));
  for(const [from,to] of [['Freeze','frozen'],['frozen','Freeze'],['Grind','ground'],['ground','Grind']]){
    const found=await vscode.commands.executeCommand('vscode.executeDefinitionProvider',loopFeatures.uri,loopAt(from));
    assert.deepEqual(ranges(found).map(range=>loopFeatures.getText(range)),[to]);
  }
  // Unlike executeDefinitionProvider, this exercises the actual cursor jump.
  const loopEditor = await vscode.window.showTextDocument(loopFeatures);
  for (const [from,to] of [['Freeze','frozen'],['frozen','Freeze'],['Grind','ground'],['ground','Grind']]) {
    const position = loopAt(from);
    loopEditor.selection = new vscode.Selection(position,position);
    await vscode.commands.executeCommand('chef.jumpToMatchingLoop');
    assert.ok(loopEditor.selection.active.isEqual(loopAt(to)), 'actual cursor jump: '+from+' to '+to);
  }
  const endOfVerb = loopAt('Freeze').translate(0,'Freeze'.length);
  loopEditor.selection = new vscode.Selection(endOfVerb,endOfVerb);
  await vscode.commands.executeCommand('chef.jumpToMatchingLoop');
  assert.ok(loopEditor.selection.active.isEqual(loopAt('frozen')), 'jump from end of verb');
  const operandPosition = loopAt('Freeze').translate(0,'Freeze '.length);
  loopEditor.selection = new vscode.Selection(operandPosition,operandPosition);
  await vscode.commands.executeCommand('chef.jumpToMatchingLoop');
  assert.ok(loopEditor.selection.active.isEqual(operandPosition), 'no jump on ingredient');
  const loopHover=await vscode.commands.executeCommand('vscode.executeHoverProvider',loopFeatures.uri,loopAt('Freeze'));
  const loopHoverText = loopHover.flatMap(h=>h.contents).map(c=>typeof c==='string'?c:c.value).join('\n').replace(/&nbsp;|\u00a0/g,' ');
  assert.ok(loopHoverText.includes('Loop opening'), 'loop hover describes opening: '+loopHoverText);
  assert.ok(loopHoverText.includes('Structural partner: frozen'), 'loop hover names partner: '+loopHoverText);
  assert.ok(loopHoverText.includes('Dictionary match'), 'loop hover describes dictionary evidence: '+loopHoverText);
  assert.deepEqual(await highlighted(loopFeatures,true),[
    ['chefLoopOpening','Freeze'],['chefIngredient','eggs'],
    ['chefLoopOpening','Grind'],['chefIngredient','brown sugar'],
    ['chefLoopClosing','ground'],['chefLoopClosing','frozen']]);
  const loopFolds=await vscode.commands.executeCommand('vscode.executeFoldingRangeProvider',loopFeatures.uri);
  assert.ok(loopFolds.some(f=>f.start===loopAt('Freeze').line&&f.end===loopAt('frozen').line));
  assert.ok(loopFolds.some(f=>f.start===loopAt('Grind').line&&f.end===loopAt('ground').line));
  const inlineLoop=await vscode.workspace.openTextDocument({language:'chef',content:
    prefix+'Refrigerate. Freeze eggs.\nBeat until frozen. Refrigerate.'});
  const inlineFolds=await vscode.commands.executeCommand('vscode.executeFoldingRangeProvider',inlineLoop.uri);
  assert.ok(!inlineFolds.some(f=>f.start===prefix.split('\n').length-1),'do not fold unrelated inline instructions');
  console.log('Chef semantic completion and loop editing checks passed');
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
  await new Promise(resolve => setTimeout(resolve, 500));
  assert.deepEqual(chefDiagnostics(broken), [], 'repair remains clear after debounce');
  // A second invalid edit confirms that the document is still monitored.
  const damage = new vscode.WorkspaceEdit();
  const end = broken.positionAt(broken.getText().length);
  damage.delete(broken.uri, new vscode.Range(end.translate(0, -1), end));
  assert.equal(await vscode.workspace.applyEdit(damage), true);
  await until(() => chefDiagnostics(broken).some(d => d.code === 'incomplete-sentence'), 'diagnostics refresh after subsequent edit');
  const plain = await vscode.workspace.openTextDocument({ language: 'plaintext', content: brokenSource });
  assert.deepEqual(chefDiagnostics(plain), []);
  // Wait beyond debounce for negative cases; positive controls verify publication.
  const prefixForPeriods = 'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\n';
  const cases = [
    ['final method period', 'Put sugar into mixing bowl\n\nServes 1.', ['incomplete-sentence']],
    ['intermediate period', 'Put sugar into mixing bowl\nAdd sugar.\n\nServes 1.', ['possible-missing-period']],
    ['missing period on same line', 'Put sugar into mixing bowl Add sugar.', ['possible-missing-period']],
    ['same-line sentences', 'Put sugar into mixing bowl. Add sugar.\n\nServes 1.', []],
    ['wrapped instruction', 'Put sugar into\n mixing bowl.\n\nServes 1.', []],
    ['missing paragraph boundary', 'Put sugar into mixing bowl\nServes 1.', ['unresolved-reference']],
    ['incomplete Serves', 'Put sugar into mixing bowl.\n\nServes 1', ['incomplete-metadata']],
    ['missing period at EOF', 'Put sugar into mixing bowl', ['incomplete-sentence']]
  ];
  const periodDocs = [];
  for (const [name, body, codes] of cases) {
    const doc = await vscode.workspace.openTextDocument({language:'chef', content:prefixForPeriods + body});
    periodDocs.push({name, doc, codes});
  }
  for (const {name, doc, codes} of periodDocs.filter(c => c.codes.length)) {
    await until(() => chefDiagnostics(doc).length > 0, name + ': diagnostics published');
    assert.deepEqual(chefDiagnostics(doc).map(d => d.code).sort(), codes, name);
  }
  await new Promise(resolve => setTimeout(resolve, 500));
  for (const {name, doc, codes} of periodDocs) {
    assert.deepEqual(chefDiagnostics(doc).map(d => d.code).sort(), codes, name);
    console.log('Chef punctuation baseline: ' + name + ': ' + JSON.stringify(codes));
  }
  assert.deepEqual(chefDiagnostics(plain), [], 'plaintext after debounce');
  const refs = await vscode.workspace.openTextDocument({language:'chef', content:
    prefixForPeriods + 'Add honey. Refridgerate. Serve with Sauce.'});
  await until(() => chefDiagnostics(refs).length === 3, 'semantic diagnostics published');
  assert.deepEqual(chefDiagnostics(refs).map(d => [d.code, refs.getText(d.range)]), [
    ['missing-ingredient','honey'], ['unrecognized-instruction','Refridgerate.'],
    ['missing-recipe','Sauce']
  ]);
  assert.ok(chefDiagnostics(refs).every(d => d.severity === vscode.DiagnosticSeverity.Warning));
  const fixRefs = new vscode.WorkspaceEdit();
  fixRefs.replace(refs.uri, new vscode.Range(refs.positionAt(0), refs.positionAt(refs.getText().length)),
    prefixForPeriods + 'Put sugar into mixing bowl. Add sugar. Refrigerate.\n\nServes 1');
  assert.equal(await vscode.workspace.applyEdit(fixRefs), true);
  await until(() => chefDiagnostics(refs).some(d => d.code === 'incomplete-metadata'), 'fresh diagnostic after semantic repair');
  assert.deepEqual(chefDiagnostics(refs).map(d => d.code), ['incomplete-metadata']);
  // Check exact messages and ranges, then rename a declaration without
  // touching its reference. A fresh structural warning synchronizes refresh.
  const lifecycle = await vscode.workspace.openTextDocument({language:'chef', content:
    prefixForPeriods + 'Add honey.\n\nServes 1'});
  await until(() => chefDiagnostics(lifecycle).length === 2, 'initial reference and metadata warnings');
  const missing = chefDiagnostics(lifecycle).find(d => d.code === 'missing-ingredient');
  assert.equal(missing.message, 'No declared ingredient matches this reference.');
  assert.equal(lifecycle.getText(missing.range), 'honey');
  assert.equal(missing.range.start.line, 6);
  assert.equal(missing.range.start.character, 4);
  assert.equal(missing.range.end.character, 9);
  const declarationEdit = new vscode.WorkspaceEdit();
  declarationEdit.replace(lifecycle.uri, new vscode.Range(3, 2, 3, 7), 'honey');
  assert.equal(await vscode.workspace.applyEdit(declarationEdit), true);
  await until(() => chefDiagnostics(lifecycle).some(d => d.code === 'incomplete-metadata'), 'refresh after declaration edit');
  assert.deepEqual(chefDiagnostics(lifecycle).map(d => d.code).sort(), ['incomplete-metadata','possible-bowl-underflow']);
  // Changing language must remove Chef diagnostics even though the text
  // remains malformed. VS Code closes/reopens the language-specific document.
  const plainLifecycle = await vscode.languages.setTextDocumentLanguage(lifecycle, 'plaintext');
  await until(() => chefDiagnostics(plainLifecycle).length === 0, 'diagnostics cleared on language change');
  await new Promise(resolve => setTimeout(resolve, 500));
  assert.deepEqual(chefDiagnostics(plainLifecycle), []);
  const chefLifecycle = await vscode.languages.setTextDocumentLanguage(plainLifecycle, 'chef');
  await until(() => chefDiagnostics(chefLifecycle).some(d => d.code === 'incomplete-metadata'), 'diagnostics restored on language change');
  assert.deepEqual(chefDiagnostics(chefLifecycle).map(d => d.code).sort(), ['incomplete-metadata','possible-bowl-underflow']);
  const loopDoc = await vscode.workspace.openTextDocument({language:'chef',content:
    prefixForPeriods + 'Set aside. Whisk sugar.'});
  await until(() => chefDiagnostics(loopDoc).length === 2, 'loop diagnostics published');
  assert.deepEqual(chefDiagnostics(loopDoc).map(d=>[d.code,loopDoc.getText(d.range)]),[
    ['outside-loop-exit','Set aside.'],['unmatched-loop-opening','Whisk']]);
  assert.ok(chefDiagnostics(loopDoc).every(d=>d.severity===vscode.DiagnosticSeverity.Warning));
  const loopRepair = new vscode.WorkspaceEdit();
  loopRepair.replace(loopDoc.uri,new vscode.Range(loopDoc.positionAt(0),loopDoc.positionAt(loopDoc.getText().length)),
    prefixForPeriods+'Freeze sugar. Set aside. Beat until frozen.');
  assert.equal(await vscode.workspace.applyEdit(loopRepair),true);
  await new Promise(resolve=>setTimeout(resolve,500));
  assert.deepEqual(chefDiagnostics(loopDoc),[],'balanced loop after repair');
  const loopDamage = new vscode.WorkspaceEdit();
  const loopText = loopDoc.getText();
  loopDamage.delete(loopDoc.uri,new vscode.Range(loopDoc.positionAt(loopText.indexOf('Freeze sugar.')),loopDoc.positionAt(loopText.indexOf('Set aside.'))));
  assert.equal(await vscode.workspace.applyEdit(loopDamage),true);
  await until(()=>chefDiagnostics(loopDoc).length===2,'loop diagnostics restored');
  assert.deepEqual(chefDiagnostics(loopDoc).map(d=>[d.code,loopDoc.getText(d.range)]),[
    ['outside-loop-exit','Set aside.'],['unmatched-loop-closing','frozen']]);
  const morphologyDoc = await vscode.workspace.openTextDocument({language:'chef',content:
    prefixForPeriods+'Freeze sugar. Beat until freezed.'});
  await until(()=>chefDiagnostics(morphologyDoc).length===1,'morphology suggestion published');
  const morph=chefDiagnostics(morphologyDoc)[0];
  assert.equal(morph.code,'possible-participle-mismatch');
  assert.equal(morphologyDoc.getText(morph.range),'freezed');
  assert.equal(morph.severity,vscode.DiagnosticSeverity.Information);
  assert.equal(morph.message,'Possible participle mismatch for Freeze: dictionary forms are frozen. Custom forms may be intentional.');
  // Exercise the actual registered code-action and guarded application route.
  for (const [body,code,title,expected] of [
    ['Put sugar into mixing bowl','incomplete-sentence','Insert missing period','Put sugar into mixing bowl.'],
    ['Put sugar into mixing bowl\nAdd sugar.','possible-missing-period','Insert possible missing period','Put sugar into mixing bowl.\nAdd sugar.'],
    ['Freeze sugar. Beat until freezed.','possible-participle-mismatch','Replace with frozen','Freeze sugar. Beat until frozen.']
  ]) {
    const doc=await vscode.workspace.openTextDocument({language:'chef',content:prefixForPeriods+body});
    await vscode.window.showTextDocument(doc);
    await until(()=>chefDiagnostics(doc).some(d=>d.code===code),'quick fix diagnostic: '+code);
    const diagnostic=chefDiagnostics(doc).find(d=>d.code===code);
    const actions=await vscode.commands.executeCommand('vscode.executeCodeActionProvider',doc.uri,diagnostic.range,'quickfix');
    const action=actions.find(a=>a.title===title);
    assert.ok(action && action.command,'registered quick fix: '+title);
    assert.equal(await vscode.commands.executeCommand(action.command.command,...action.command.arguments),true);
    assert.equal(doc.getText(),prefixForPeriods+expected);
    await new Promise(resolve=>setTimeout(resolve,450));
    assert.ok(!chefDiagnostics(doc).some(d=>d.code===code),'fix clears diagnostic');
    assert.equal(await vscode.commands.executeCommand(action.command.command,...action.command.arguments),false,'stale fix rejected');
    assert.equal(doc.getText(),prefixForPeriods+expected);
  }
  for (const [source,code,span,repaired] of [
    ['Cream.\n\nIngredients.\nsugar\n\nMethod.\nPut sugar into mixing bowl.',
      'possible-uninitialized-ingredient','sugar','Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nPut sugar into mixing bowl.'],
    [prefixForPeriods+'Clean mixing bowl. Add sugar.',
      'possible-bowl-underflow','Add sugar.',prefixForPeriods+'Clean mixing bowl. Put sugar into mixing bowl. Add sugar.'],
    [prefixForPeriods+'Freeze sugar. Beat until frozen.',
      'possible-nontermination','Freeze',prefixForPeriods+'Freeze sugar. Beat sugar until frozen.']
  ]) {
    const doc=await vscode.workspace.openTextDocument({language:'chef',content:source});
    await until(()=>chefDiagnostics(doc).some(d=>d.code===code),'runtime warning: '+code);
    const issue=chefDiagnostics(doc).find(d=>d.code===code);
    assert.equal(doc.getText(issue.range),span);
    assert.equal(issue.severity,vscode.DiagnosticSeverity.Warning);
    const edit=new vscode.WorkspaceEdit();
    edit.replace(doc.uri,new vscode.Range(doc.positionAt(0),doc.positionAt(source.length)),repaired);
    assert.equal(await vscode.workspace.applyEdit(edit),true);
    await new Promise(resolve=>setTimeout(resolve,500));
    assert.deepEqual(chefDiagnostics(doc),[],'runtime repair clears warning: '+code);
  }
  const occurrenceSource='Cream.\n\nIngredients.\n2 molten caramel\n3 eggs\n\nMethod.\nPut molten caramel into mixing bowl. Add molten caramel. Freeze eggs. Beat eggs until frozen.\nServe with Velvet Sauce.\n\nVelvet Sauce.\n\nIngredients.\n4 molten caramel\n\nMethod.\nPut molten caramel into mixing bowl.';
  const occurrenceDoc=await vscode.workspace.openTextDocument({language:'chef',content:occurrenceSource});
  async function highlightsAt(offset) {
    const highlights=await vscode.commands.executeCommand('vscode.executeDocumentHighlights',occurrenceDoc.uri,occurrenceDoc.positionAt(offset));
    return highlights || [];
  }
  const first=occurrenceSource.indexOf('molten caramel');
  for(const offset of [first,first+7,occurrenceSource.indexOf('Add molten')+11]){
    const highlights=await highlightsAt(offset);
    assert.deepEqual(highlights.map(h=>occurrenceDoc.getText(h.range)),['molten caramel','molten caramel','molten caramel']);
    assert.ok(highlights.every(h=>occurrenceDoc.offsetAt(h.range.start)<occurrenceSource.indexOf('\nVelvet Sauce.')));
  }
  const recipeHighlights=await highlightsAt(occurrenceSource.indexOf('Serve with Velvet')+12);
  assert.equal(recipeHighlights.length,2);
  assert.ok(recipeHighlights.every(h=>occurrenceDoc.getText(h.range).replace(/\.$/,'')==='Velvet Sauce'));
  const loopHighlights=await highlightsAt(occurrenceSource.indexOf('Freeze eggs'));
  assert.deepEqual(loopHighlights.map(h=>occurrenceDoc.getText(h.range)),['Freeze','frozen']);
  const executionDoc=await vscode.workspace.openTextDocument({language:'chef',content:'Cream.\n\nIngredients.\n65 ml sugar\n\nMethod.\nPut sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.\n\nServes 1.'});
  await vscode.window.showTextDocument(executionDoc);
  const result=await vscode.commands.executeCommand('chef.runRecipe');
  if(vscode.workspace.isTrusted) {
    assert.equal(result.status,'completed');
    assert.equal(result.output,'A');
    const broken=await vscode.workspace.openTextDocument({language:'chef',content:'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nPut missing into mixing bowl.'});
    await vscode.window.showTextDocument(broken);
    assert.equal((await vscode.commands.executeCommand('chef.runRecipe')).status,'rejected');
    const failure=await vscode.workspace.openTextDocument({language:'chef',content:'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nFold sugar into mixing bowl.'});
    await vscode.window.showTextDocument(failure);
    const failed=await vscode.commands.executeCommand('chef.runRecipe');
    assert.equal(failed.status,'failed');
    assert.ok(failed.message.includes('line 7'));
    const endless=await vscode.workspace.openTextDocument({language:'chef',content:'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nFreeze sugar. Beat until frozen.'});
    await vscode.window.showTextDocument(endless);
    const pending=vscode.commands.executeCommand('chef.runRecipe');
    await new Promise(resolve=>setTimeout(resolve,20));
    assert.equal(await vscode.commands.executeCommand('chef.cancelRecipe'),true);
    assert.equal((await pending).status,'cancelled');
    assert.equal(await vscode.commands.executeCommand('chef.cancelRecipe'),false);
  } else {
    assert.equal(result.status,'rejected');
    assert.equal(result.message,'Workspace is not trusted.');
  }
  console.log('Chef structural, semantic, loop, quick-fix and runtime diagnostic checks passed');
  await runDebugChecks(assert);
}

module.exports = { runProviderChecks };

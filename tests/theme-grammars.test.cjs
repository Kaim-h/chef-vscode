// SPDX-License-Identifier: GPL-3.0-only
// Exercise real built-in grammars and the actual TextMate theme matcher.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tm = require('vscode-textmate');
const onig = require('vscode-oniguruma');
const {theme} = require('../scripts/generate-themes.cjs');
const {checkPriorityGrammars} = require('./theme-priority-grammars.cjs');
const {palettes} = require('../themes/palettes.json');
const builtin = process.argv[2];
assert.ok(builtin, 'Pass the VS Code built-in extensions directory');
const fixtures = {
  python: '# greeting\ndef greet(name):\n    return "Hello" + name + str(42)',
  javascript: '// greeting\nfunction greet(name) { return "Hello" + name + 42; }',
  typescript: '// greeting\nfunction greet(name: string): string { return "Hello" + name + 42; }',
  json: '{"name": "Chef", "number": 42, "enabled": true}',
  jsonc: '// configuration\n{"name": "Chef", "number": 42, "enabled": true}',
  html: '<!-- greeting -->\n<div class="greeting">Hello</div>',
  css: '/* greeting */\n.greeting { color: red; padding: 12px; }',
  scss: '// greeting\n$size: 12px;\n.greeting { padding: $size; }',
  less: '// greeting\n@size: 12px;\n.greeting { padding: @size; }',
  markdown: '# Greeting\n**Hello** and *world*\n[link](https://example.com)',
  shellscript: '# greeting\nif [ "$name" = "Chef" ]; then echo "hello"; fi',
  ruby: '# greeting\ndef greet(name)\n  puts "Hello" + name + 42.to_s\nend',
  go: '// greeting\nfunc greet(name string) string { return "Hello" + name }',
  rust: '// greeting\nfn greet(name: &str) { let count = 42; println!("Hello"); }',
  java: '// greeting\nclass Hello { int count = 42; String name = "Chef"; }',
  c: '// greeting\nint main(void) { int count = 42; puts("Hello"); }',
  cpp: '// greeting\nint main() { int count = 42; auto name = "Chef"; }',
  csharp: '// greeting\nclass Hello { int count = 42; string name = "Chef"; }',
  php: '<?php\n// greeting\nfunction greet($name) { return "Hello" . $name . 42; }',
  lua: '-- greeting\nlocal function greet(name) return "Hello" .. name .. 42 end',
  perl: '# greeting\nmy $name = "Chef";\nprint $name . 42;',
  r: '# greeting\ngreet <- function(name) { paste("Hello", name, 42) }',
  sql: '-- greeting\nSELECT name FROM recipes WHERE id = 42;',
  yaml: '# greeting\nname: "Chef"\ncount: 42\nenabled: true',
  xml: '<!-- greeting -->\n<recipe name="Chef">Hello</recipe>',
  dockerfile: '# greeting\nFROM alpine:3\nRUN echo "Hello"',
  powershell: '# greeting\nfunction Greet($name) { Write-Output "Hello"; return 42 }',
  swift: '// greeting\nfunc greet(name: String) { let count = 42; print("Hello") }',
  kotlin: '// greeting\nfun greet(name: String) = "Hello" + name + 42',
  bat: 'REM greeting\nSET name=Chef\nECHO %name%',
  makefile: '# greeting\nNAME = Chef\nall:\n\techo "Hello"',
  ini: '; greeting\n[recipe]\nname=Chef\ncount=42',
  toml: '# greeting\n[recipe]\nname = "Chef"\ncount = 42',
  chef: 'Greeting.\n\nIngredients.\n42 g sugar\n\nMethod.\nPut sugar into mixing bowl.'
};
async function main() {
  const wasm = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'));
  await onig.loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength));
  const grammars = new Map(), languages = new Map(), injections = new Map();
  for (const dir of fs.readdirSync(builtin)) {
    const root = path.join(builtin, dir);
    const manifest = path.join(root, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    for (const g of pkg.contributes?.grammars || []) {
      grammars.set(g.scopeName, path.join(root, g.path));
      if (g.language) languages.set(g.language, g.scopeName);
      for (const target of g.injectTo || []) {
        if (!injections.has(target)) injections.set(target, []);
        injections.get(target).push(g.scopeName);
      }
    }
  }
  grammars.set('source.chef', path.resolve(__dirname, '../syntaxes/chef.tmLanguage.json'));
  languages.set('chef','source.chef');
  const registry = new tm.Registry({
    onigLib: Promise.resolve({createOnigScanner:p=>new onig.OnigScanner(p),createOnigString:s=>new onig.OnigString(s)}),
    loadGrammar: async scope => {
      const file = grammars.get(scope);
      return file ? tm.parseRawGrammar(fs.readFileSync(file,'utf8'),file) : null;
    },
    getInjections: scope => injections.get(scope) || []
  });
  const required = ['python','javascript','typescript','json','html','css','markdown','chef'];
  for (const id of required) assert.ok(languages.has(id), 'Missing built-in grammar: '+id);
  const failures = [];
  for (const p of palettes) {
    const generated = theme(p);
    registry.setTheme({settings:[{settings:{foreground:p.foreground,background:p.background}},...generated.tokenColors]});
    const colors = registry.getColorMap();
    await checkPriorityGrammars(registry, languages, tm, p, colors, failures);
    for (const [id, source] of Object.entries(fixtures)) {
      if (!languages.has(id)) continue;
      const grammar = await registry.loadGrammar(languages.get(id));
      assert.ok(grammar,id);
      let state = tm.INITIAL;
      const seen = new Set(), tokens = [];
      for (const line of source.split('\n')) {
        const result = grammar.tokenizeLine2(line,state);
        state = result.ruleStack;
        for (let i=0;i<result.tokens.length;i+=2) {
          const start=result.tokens[i], end=result.tokens[i+2] ?? line.length;
          const color=colors[(result.tokens[i+1] >>> 15) & 0x1ff];
          const value=line.slice(start,end);
          if (value.trim()) {seen.add(color); tokens.push({value,color});}
        }
      }
      // Require actual foreground variety in the real editor grammars, not just selectors.
      if (seen.size<2) failures.push(p.id+' '+id+' rendered colors: '+JSON.stringify([...seen]));
      if (id==='python') {
        for (const [word,role] of [['greet','recipe'],['42','number'],['Hello','dry']]) {
          if (!tokens.some(t=>t.value.includes(word)&&t.color===p[role].toUpperCase())) failures.push(p.id+' Python '+word+' '+JSON.stringify(tokens));
        }
      }
      if (id==='chef') {
        for (const [word,role] of [['Greeting','recipe'],['42','number'],['sugar','ingredient'],['Put','instruction']]) {
          if (!tokens.some(t=>t.value.includes(word)&&t.color===p[role].toUpperCase())) failures.push(p.id+' Chef '+word);
        }
      }
    }
  }
  console.log('Real grammar/theme matching checked for: '+Object.keys(fixtures).filter(id=>languages.has(id)).join(', '));
  console.log('Built-in grammars without dedicated fixture: '+[...languages.keys()].filter(id=>!Object.hasOwn(fixtures,id)).join(', '));
  registry.dispose();
  for (const failure of failures) console.error(failure);
  assert.equal(failures.length, 0, `${failures.length} grammar color mismatches (see preceding diagnostics)`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});

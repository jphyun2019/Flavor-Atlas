// Split the single-file page script into ES modules.
// usage: node split.mjs <atlas.src.html> <outdir>
import fs from 'fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import MagicString from 'magic-string';

const [, , SRC, OUT] = process.argv;
const lines = fs.readFileSync(SRC, 'utf8').split('\n');
const L = (a, b) => lines.slice(a - 1, b).join('\n');           // 1-based inclusive

// section line ranges in src/atlas.src.html (script body is 142..738)
const MODS = [
  ['core', 142, 153], ['sprites', 154, 343], ['world', 344, 381], ['physics', 382, 441],
  ['land', 442, 505], ['view', 506, 524], ['input', 525, 576], ['ui', 577, 630],
  ['draw', 631, 714], ['boot', 715, 738],
];
const parse = code => acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true });

const mods = MODS.map(([name, a, b]) => {
  let code = L(a, b);
  code = code.replace('const D=__DATA__;', 'const D=DATA;').replace('const AR=__ART__,GEO=__GEO__;', 'const AR=ARTJ,GEO=GEOJ;');
  code = code.replace(/^window\.__fa=.*$/m, 'if(import.meta.env.DEV||location.search.includes("debug"))window.__fa={select,DB,HB,openSheet,fly,viewFor,boxOf,ready:()=>landReady,view:()=>({...V}),focusOn};');
  return { name, code, ast: parse(code) };
});

function patNames(p, out) {
  if (!p) return;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patNames(q.type === 'RestElement' ? q.argument : q.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => patNames(e && e.type === 'RestElement' ? e.argument : e, out));
  else if (p.type === 'AssignmentPattern') patNames(p.left, out);
}
for (const m of mods) {
  m.decl = new Map();                       // name -> {kind, node, declarator}
  for (const st of m.ast.body) {
    if (st.type === 'VariableDeclaration') for (const d of st.declarations) { const ns = []; patNames(d.id, ns); ns.forEach(n => m.decl.set(n, { kind: st.kind, st, d })) }
    else if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') m.decl.set(st.id.name, { kind: 'function', st });
  }
}
const owner = new Map();
for (const m of mods) for (const n of m.decl.keys()) { if (owner.has(n)) console.warn('dup top-level', n, owner.get(n).name, m.name); owner.set(n, m) }

// identifiers used (not as property keys); assignments to names declared elsewhere
for (const m of mods) {
  m.uses = new Set(); m.assigns = new Set();
  walk.fullAncestor(m.ast, (node, state, anc) => {
    if (node.type !== 'Identifier') return;
    const p = anc[anc.length - 2];
    if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return;
    if (p && (p.type === 'Property' || p.type === 'MethodDefinition') && p.key === node && !p.computed && !p.shorthand) return;
    if (p && p.type === 'LabeledStatement') return;
    m.uses.add(node.name);
  });
  walk.full(m.ast, node => {
    if (node.type === 'AssignmentExpression') { const ns = []; patNames(node.left, ns); ns.forEach(n => m.assigns.add(n)) }
    if (node.type === 'UpdateExpression' && node.argument.type === 'Identifier') m.assigns.add(node.argument.name);
  });
}
// shared mutable state: a `let` assigned in a module other than its owner
const STATE = new Set();
for (const m of mods) for (const n of m.assigns) { const o = owner.get(n); if (o && o !== m && !m.decl.has(n) && o.decl.get(n).kind === 'let') STATE.add(n) }
// also: functions reassigned? (none expected); consts assigned elsewhere would be a bug
for (const m of mods) for (const n of m.assigns) { const o = owner.get(n); if (o && o !== m && !m.decl.has(n) && o.decl.get(n).kind !== 'let') console.warn('assign to non-let', n, 'in', m.name) }
console.log('state:', [...STATE].join(','));

for (const m of mods) {
  const s = new MagicString(m.code);
  // rewrite state declarations into st.x = init
  const done = new Set();
  for (const [n, info] of m.decl) {
    if (!STATE.has(n) || done.has(info.st)) continue;
    const st = info.st; done.add(st);
    const parts = st.declarations.map(d => {
      const ns = []; patNames(d.id, ns);
      const init = d.init ? m.code.slice(d.init.start, d.init.end) : 'undefined';
      if (d.id.type === 'Identifier' && STATE.has(d.id.name)) return `st.${d.id.name}=${init};`;
      return `${st.kind} ${m.code.slice(d.start, d.end)};`;
    });
    s.overwrite(st.start, st.end, parts.join(''));
  }
  // rewrite references to state names (not shadowed locals: we accept the rare risk and log it)
  walk.fullAncestor(m.ast, (node, state, anc) => {
    if (node.type !== 'Identifier' || !STATE.has(node.name)) return;
    const p = anc[anc.length - 2];
    if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return;
    if (p && p.type === 'VariableDeclarator' && p.id === node) {     // a declaration: top-level ones were rewritten above
      if (!m.ast.body.includes(anc[anc.length - 3])) console.warn('local shadows state', node.name, 'in', m.name);
      return;
    }
    if (p && p.type === 'Property' && p.key === node && !p.computed) {
      if (p.shorthand) { s.overwrite(node.start, node.end, `${node.name}:st.${node.name}`); }
      return;
    }
    if (p && (p.type === 'FunctionDeclaration' || p.type === 'FunctionExpression' || p.type === 'ArrowFunctionExpression') && p.params.includes(node)) { console.warn('param shadows state', node.name, 'in', m.name); return }
    try { s.overwrite(node.start, node.end, `st.${node.name}`) } catch (e) { /* already rewritten (declaration) */ }
  });
  // imports
  const imp = new Map();
  for (const n of m.uses) {
    if (m.decl.has(n) || STATE.has(n)) continue;
    const o = owner.get(n); if (!o || o === m) continue;
    if (!imp.has(o.name)) imp.set(o.name, []); imp.get(o.name).push(n);
  }
  let head = '// @ts-nocheck\n// Ported from the single-file page; types are added module by module (see PLAN.md).\n';
  if (m.name === 'core') head += "import DATA from '../../data/cuisine_data.json';\n";
  if (m.name === 'world') head += "import ARTJ from './generated/art.json';\nimport GEOJ from './generated/geo.json';\n";
  head += "import { st } from './state';\n";
  for (const [o, ns] of imp) head += `import { ${ns.sort().join(', ')} } from './${o}';\n`;
  const exp = [...m.decl.keys()].filter(n => !STATE.has(n));
  const tail = exp.length ? `\nexport { ${exp.join(', ')} };\n` : '\n';
  fs.writeFileSync(`${OUT}/${m.name}.ts`, head + s.toString() + tail);
}
const stateFile = `// Mutable values shared across modules (assigned in one module, read in others).\nexport const st: Record<string, any> = {};\n// ${[...STATE].join(', ')}\n`;
fs.writeFileSync(`${OUT}/state.ts`, stateFile);
fs.writeFileSync(`${OUT}/main.ts`, "import './styles.css';\n" + mods.map(m => `import './${m.name}';`).join('\n') + '\n');
console.log('wrote', mods.map(m => m.name).join(' '));

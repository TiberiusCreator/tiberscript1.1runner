let acorn = null;
try { acorn = require("acorn"); } catch (e) { acorn = null; }

const RESERVED = new Set(("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await async of arguments eval undefined NaN Infinity").split(" "));

function* shortNames() {
  const first = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$";
  const rest = first + "0123456789";
  for (let len = 1; ; len++) {
    const idx = new Array(len).fill(0);
    for (;;) {
      let s = first[idx[0]];
      for (let i = 1; i < len; i++) s += rest[idx[i]];
      yield s;
      let k = len - 1;
      while (k >= 0) {
        idx[k]++;
        if (idx[k] < (k === 0 ? first.length : rest.length)) break;
        idx[k] = 0; k--;
      }
      if (k < 0) break;
    }
  }
}

class Scope {
  constructor(parent, kind) {
    this.parent = parent; this.kind = kind;
    this.bindings = new Map();
    this.children = [];
    this.uses = new Set();
    this.free = new Set();
    this.kept = new Set();
    this.hasEval = false;
    if (parent) parent.children.push(this);
  }
  fnScope() { let s = this; while (s.kind !== "function" && s.kind !== "program") s = s.parent; return s; }
}

function mangle(src) {
  if (!acorn) throw new Error("acorn is not available");
  const ast = acorn.parse(src, { ecmaVersion: 2020, sourceType: "script", allowReturnOutsideFunction: true, allowHashBang: true, locations: false });
  const program = new Scope(null, "program");
  const refs = [];
  const declNodes = [];

  function declare(scope, name, node, keep) {
    let b = scope.bindings.get(name);
    if (!b) { b = { name, scope, nodes: [], keep: !!keep || scope.kind === "program", newName: null }; scope.bindings.set(name, b); }
    if (keep) b.keep = true;
    if (node) b.nodes.push(node);
    return b;
  }
  function patternNames(p, out) {
    if (!p) return out;
    switch (p.type) {
      case "Identifier": out.push(p); break;
      case "ObjectPattern": for (const prop of p.properties) patternNames(prop.type === "RestElement" ? prop.argument : prop.value, out); break;
      case "ArrayPattern": for (const el of p.elements) patternNames(el, out); break;
      case "RestElement": patternNames(p.argument, out); break;
      case "AssignmentPattern": patternNames(p.left, out); break;
    }
    return out;
  }
  function hoist(node, fscope, blockScope, top) {
    if (!node || typeof node.type !== "string") return;
    switch (node.type) {
      case "FunctionDeclaration":
        if (top) declare(fscope, node.id.name, node.id, false);
        return;
      case "FunctionExpression": case "ArrowFunctionExpression": case "ClassDeclaration": case "ClassExpression": return;
      case "VariableDeclaration":
        if (node.kind === "var") for (const d of node.declarations) for (const id of patternNames(d.id, [])) declare(fscope, id.name, null, false);
        for (const d of node.declarations) if (d.init) hoist(d.init, fscope, blockScope, false);
        return;
    }
    for (const key of Object.keys(node)) {
      if (key === "type" || key === "start" || key === "end") continue;
      const v = node[key];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === "string") hoist(c, fscope, blockScope, false); }
      else if (v && typeof v.type === "string") hoist(v, fscope, blockScope, false);
    }
  }
  function blockDecls(stmts, scope) {
    for (const s of stmts) {
      if (s.type === "VariableDeclaration" && s.kind !== "var") for (const d of s.declarations) for (const id of patternNames(d.id, [])) declare(scope, id.name, null, false);
      else if (s.type === "ClassDeclaration") declare(scope, s.id.name, null, false);
      else if (s.type === "FunctionDeclaration" && scope.kind === "block") declare(scope, s.id.name, null, true);
    }
  }

  function walkFunction(node, scope) {
    let outer = scope;
    if (node.type === "FunctionExpression" && node.id) {
      outer = new Scope(scope, "block");
      declare(outer, node.id.name, node.id, false);
    }
    const fs = new Scope(outer, "function");
    for (const p of node.params) for (const id of patternNames(p, [])) declare(fs, id.name, null, false);
    if (node.body.type === "BlockStatement") {
      for (const s of node.body.body) hoist(s, fs, fs, true);
      blockDecls(node.body.body, fs);
    }
    for (const p of node.params) walkPattern(p, fs);
    if (node.body.type === "BlockStatement") for (const s of node.body.body) walk(s, fs);
    else walk(node.body, fs);
  }
  function walkPattern(p, scope) {
    if (!p) return;
    switch (p.type) {
      case "Identifier": refs.push([p, scope]); break;
      case "ObjectPattern": for (const prop of p.properties) { if (prop.type === "RestElement") walkPattern(prop.argument, scope); else { if (prop.computed) walk(prop.key, scope); walkPattern(prop.value, scope); } } break;
      case "ArrayPattern": for (const el of p.elements) walkPattern(el, scope); break;
      case "RestElement": walkPattern(p.argument, scope); break;
      case "AssignmentPattern": walkPattern(p.left, scope); walk(p.right, scope); break;
      case "MemberExpression": walk(p, scope); break;
    }
  }
  function walk(node, scope) {
    if (!node || typeof node.type !== "string") return;
    switch (node.type) {
      case "Identifier": refs.push([node, scope]); return;
      case "FunctionDeclaration": refs.push([node.id, scope]); walkFunction(node, scope); return;
      case "FunctionExpression": case "ArrowFunctionExpression": walkFunction(node, scope); return;
      case "ClassDeclaration": refs.push([node.id, scope]); walkClass(node, scope); return;
      case "ClassExpression": walkClass(node, scope); return;
      case "BlockStatement": {
        const bs = new Scope(scope, "block");
        blockDecls(node.body, bs);
        for (const s of node.body) walk(s, bs);
        return;
      }
      case "ForStatement": case "ForInStatement": case "ForOfStatement": {
        const ls = new Scope(scope, "block");
        const init = node.type === "ForStatement" ? node.init : node.left;
        if (init && init.type === "VariableDeclaration" && init.kind !== "var") for (const d of init.declarations) for (const id of patternNames(d.id, [])) declare(ls, id.name, null, false);
        if (node.type === "ForStatement") { walk(node.init, ls); walk(node.test, ls); walk(node.update, ls); }
        else { if (node.left.type === "VariableDeclaration") walk(node.left, ls); else walkPattern(node.left, ls); walk(node.right, ls); }
        walk(node.body, ls);
        return;
      }
      case "SwitchStatement": {
        walk(node.discriminant, scope);
        const ss = new Scope(scope, "block");
        const all = []; for (const c of node.cases) all.push(...c.consequent);
        blockDecls(all, ss);
        for (const c of node.cases) { walk(c.test, ss); for (const s of c.consequent) walk(s, ss); }
        return;
      }
      case "CatchClause": {
        const cs = new Scope(scope, "catch");
        if (node.param) { for (const id of patternNames(node.param, [])) declare(cs, id.name, null, false); walkPattern(node.param, cs); }
        walk(node.body, cs);
        return;
      }
      case "VariableDeclaration": for (const d of node.declarations) { walkPattern(d.id, scope); walk(d.init, scope); } return;
      case "MemberExpression": walk(node.object, scope); if (node.computed) walk(node.property, scope); return;
      case "Property": if (node.computed) walk(node.key, scope); walk(node.value, scope); return;
      case "MethodDefinition": if (node.computed) walk(node.key, scope); walk(node.value, scope); return;
      case "LabeledStatement": walk(node.body, scope); return;
      case "BreakStatement": case "ContinueStatement": return;
      case "AssignmentExpression": if (node.left.type === "Identifier" || node.left.type === "MemberExpression") walk(node.left, scope); else walkPattern(node.left, scope); walk(node.right, scope); return;
      case "CallExpression":
        if (node.callee.type === "Identifier" && node.callee.name === "eval") { let s = scope; while (s) { s.hasEval = true; s = s.parent; } }
        break;
      case "WithStatement": { let s = scope; while (s) { s.hasEval = true; s = s.parent; } break; }
    }
    for (const key of Object.keys(node)) {
      if (key === "type" || key === "start" || key === "end") continue;
      const v = node[key];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === "string") walk(c, scope); }
      else if (v && typeof v.type === "string") walk(v, scope);
    }
  }
  function walkClass(node, scope) {
    let cs = scope;
    if (node.type === "ClassExpression" && node.id) { cs = new Scope(scope, "block"); declare(cs, node.id.name, null, false); refs.push([node.id, cs]); }
    walk(node.superClass, cs);
    for (const m of node.body.body) walk(m, cs);
  }

  for (const s of ast.body) hoist(s, program, program, true);
  blockDecls(ast.body, program);
  for (const s of ast.body) walk(s, program);

  const resolved = [];
  for (const [node, scope] of refs) {
    let s = scope, b = null;
    while (s) { b = s.bindings.get(node.name); if (b) break; s = s.parent; }
    if (!b) { for (let t = scope; t; t = t.parent) t.free.add(node.name); continue; }
    b.nodes.push(node);
    resolved.push(node);
    for (let t = scope; t && t !== b.scope; t = t.parent) t.uses.add(b);
  }
  function markKept(scope) {
    for (const c of scope.children) markKept(c);
    for (const b of scope.bindings.values()) if (b.keep || scope.hasEval) scope.kept.add(b.name);
    for (const c of scope.children) for (const n of c.kept) scope.kept.add(n);
  }
  markKept(program);

  function assign(scope) {
    if (scope.kind !== "program" && !scope.hasEval) {
      const avoid = new Set([...scope.free, ...scope.kept]);
      for (const b of scope.uses) avoid.add(b.newName || b.name);
      const list = [...scope.bindings.values()].filter(b => !b.keep).sort((a, b) => b.nodes.length - a.nodes.length);
      const gen = shortNames();
      for (const b of list) {
        let n;
        do { n = gen.next().value; } while (RESERVED.has(n) || avoid.has(n));
        b.newName = n;
        avoid.add(n);
      }
    }
    for (const c of scope.children) assign(c);
  }
  assign(program);

  const edits = new Map();
  function renameAt(node, b) {
    if (!b.newName || b.newName === b.name) return;
    edits.set(node.start, { end: node.end, text: b.newName, node });
  }
  function collect(scope) {
    for (const b of scope.bindings.values()) {
      const seen = new Set();
      for (const n of b.nodes) if (!seen.has(n)) { seen.add(n); renameAt(n, b); }
    }
    for (const c of scope.children) collect(c);
  }
  collect(program);
  const shorthand = new Map();
  (function find(node) {
    if (!node || typeof node.type !== "string") return;
    if (node.type === "Property" && node.shorthand) {
      const v = node.value.type === "AssignmentPattern" ? node.value.left : node.value;
      shorthand.set(v.start, node.key.name);
    }
    for (const key of Object.keys(node)) {
      const v = node[key];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === "string") find(c); }
      else if (v && typeof v.type === "string" && key !== "type") find(v);
    }
  })(ast);

  const starts = [...edits.keys()].sort((a, b) => a - b);
  let out = "", at = 0;
  for (const s of starts) {
    const e = edits.get(s);
    out += src.slice(at, s);
    const key = shorthand.get(s);
    out += key !== undefined ? key + ":" + e.text : e.text;
    at = e.end;
  }
  out += src.slice(at);
  return out;
}

function mangleSafe(src) {
  try {
    const out = mangle(src);
    if (acorn) acorn.parse(out, { ecmaVersion: 2020, sourceType: "script", allowReturnOutsideFunction: true, allowHashBang: true });
    return out;
  } catch (e) { return src; }
}

module.exports = { mangle, mangleSafe };


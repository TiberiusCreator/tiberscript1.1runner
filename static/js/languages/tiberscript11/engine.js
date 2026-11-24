class TiberError extends Error {}

function preprocess(source) {
  let out = "";
  let i = 0;
  const L = source.length;
  let inStr = null;
  while (i < L) {
    const c = source[i];
    if (inStr) {
      out += c;
      if (c === "\\" && i + 1 < L) {
        out += source[i + 1];
        i += 2;
        continue;
      }
      if (c === inStr) inStr = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      out += c;
      i++;
      continue;
    }
    if (c === "/" && source[i + 1] === "/") {
      while (i < L && source[i] !== "\n") {
        out += source[i];
        i++;
      }
      continue;
    }
    if (c === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < L && !(source[i] === "*" && source[i + 1] === "/")) {
        out += source[i] === "\n" ? "\n" : "";
        i++;
      }
      i += 2;
      continue;
    }
    out += c;
    i++;
  }
  const rawLines = out.split("\n");
  const lines = [];
  const orig = [];
  for (let ln = 0; ln < rawLines.length; ln++) {
    const raw = rawLines[ln];
    let stripped = "";
    let q = null;
    for (let k = 0; k < raw.length; k++) {
      const c = raw[k];
      if (q) {
        stripped += c;
        if (c === "\\" && k + 1 < raw.length) {
          stripped += raw[k + 1];
          k++;
          continue;
        }
        if (c === q) q = null;
        continue;
      }
      if (c === '"' || c === "'") {
        q = c;
        stripped += c;
        continue;
      }
      if (c === "/" && raw[k + 1] === "/") break;
      stripped += c;
    }
    lines.push(stripped.trim());
    orig.push(ln + 1);
  }
  return joinContinuations(lines, orig);
}

function continuationDepth(masked) {
  let depth = 0;
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
  }
  return depth;
}

function wantsNextLine(text) {
  if (text === "") return false;
  const masked = maskStringLiterals(text);
  if (continuationDepth(masked) > 0) return true;
  if (/(^|[\s(])(and|or|not)$/.test(masked)) return true;
  if (/(\+|-|\*|\/|%|,|==|!=|<=|>=|<|>|=)$/.test(masked.trim())) return true;
  if (/^if\s/.test(masked) && !/(^|\s)then(\s|$)/.test(masked)) return true;
  if (/^elsetry\s/.test(masked) && !/(^|\s)then(\s|$)/.test(masked)) return true;
  if (/^while\s/.test(masked) && !/(^|\s)do(\s|$)/.test(masked)) return true;
  return false;
}

function joinContinuations(lines, orig) {
  const out = lines.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] === "") continue;
    let merged = 0;
    while (wantsNextLine(out[i]) && merged < 24) {
      let j = i + 1;
      while (j < out.length && out[j] === "") j++;
      if (j >= out.length) break;
      if (out[j] === "end" || out[j] === "else" || out[j] === "recover") break;
      out[i] = out[i] + " " + out[j];
      out[j] = "";
      merged++;
    }
  }
  return {
    lines: out,
    orig: orig
  };
}

function tokenize(str) {
  const toks = [];
  let i = 0;
  const L = str.length;
  const isAlpha = c => c >= "a" && c <= "z" || c >= "A" && c <= "Z" || c === "_";
  const isDigit = c => c >= "0" && c <= "9";
  const isAlnum = c => isAlpha(c) || isDigit(c);
  while (i < L) {
    const c = str[i];
    if (c === " " || c === "\t" || c === "\r") {
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      let s = "";
      i++;
      while (i < L && str[i] !== q) {
        if (str[i] === "\\" && i + 1 < L) {
          const n = str[i + 1];
          s += n === "n" ? "\n" : n === "t" ? "\t" : n === "\\" ? "\\" : n === '"' || n === "'" ? n : n;
          i += 2;
        } else {
          s += str[i];
          i++;
        }
      }
      if (i >= L) throw new TiberError("Unterminated string literal");
      i++;
      toks.push({
        t: "str",
        v: s
      });
      continue;
    }
    if (isDigit(c) || c === "." && isDigit(str[i + 1] || "")) {
      let n = "";
      let sawDot = false;
      while (i < L && (isDigit(str[i]) || str[i] === "." && !sawDot)) {
        if (str[i] === ".") sawDot = true;
        n += str[i];
        i++;
      }
      toks.push({
        t: "num",
        v: parseFloat(n)
      });
      continue;
    }
    if (isAlpha(c)) {
      let id = "";
      while (i < L && isAlnum(str[i])) {
        id += str[i];
        i++;
      }
      toks.push({
        t: "id",
        v: id
      });
      continue;
    }
    const two = str.substr(i, 2);
    if ([ "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=" ].indexOf(two) !== -1) {
      toks.push({
        t: "op",
        v: two
      });
      i += 2;
      continue;
    }
    if ("()[],.".indexOf(c) !== -1) {
      toks.push({
        t: "punc",
        v: c
      });
      i++;
      continue;
    }
    if ("+-*/%=<>".indexOf(c) !== -1) {
      toks.push({
        t: "op",
        v: c
      });
      i++;
      continue;
    }
    throw new TiberError(`Unexpected character '${c}' — TiberScript uses no semicolons, curly braces, or colons`);
  }
  return toks;
}

function parseExprTokens(tokens) {
  let p = 0;
  function peek() {
    return tokens[p];
  }
  function at(v) {
    const t = tokens[p];
    return t && (t.t === "op" && t.v === v || t.t === "punc" && t.v === v);
  }
  function atId(v) {
    const t = tokens[p];
    return t && t.t === "id" && t.v === v;
  }
  function next() {
    return tokens[p++];
  }
  function expectPunc(v) {
    const t = tokens[p];
    if (!t || t.t !== "punc" || t.v !== v) throw new TiberError(`Expected '${v}' in expression`);
    p++;
  }
  function parseOr() {
    let node = parseAnd();
    while (atId("or")) {
      next();
      node = {
        type: "logical",
        op: "or",
        left: node,
        right: parseAnd()
      };
    }
    return node;
  }
  function parseAnd() {
    let node = parseNot();
    while (atId("and")) {
      next();
      node = {
        type: "logical",
        op: "and",
        left: node,
        right: parseNot()
      };
    }
    return node;
  }
  function parseNot() {
    if (atId("not")) {
      next();
      return {
        type: "not",
        expr: parseNot()
      };
    }
    return parseEquality();
  }
  function parseEquality() {
    let node = parseRel();
    while (at("==") || at("!=")) {
      const op = next().v;
      node = {
        type: "binary",
        op: op,
        left: node,
        right: parseRel()
      };
    }
    return node;
  }
  function parseRel() {
    let node = parseAdd();
    while (at("<") || at(">") || at("<=") || at(">=")) {
      const op = next().v;
      node = {
        type: "binary",
        op: op,
        left: node,
        right: parseAdd()
      };
    }
    return node;
  }
  function parseAdd() {
    let node = parseMul();
    while (at("+") || at("-")) {
      const op = next().v;
      node = {
        type: "binary",
        op: op,
        left: node,
        right: parseMul()
      };
    }
    return node;
  }
  function parseMul() {
    let node = parseUnary();
    while (at("*") || at("/") || at("%")) {
      const op = next().v;
      node = {
        type: "binary",
        op: op,
        left: node,
        right: parseUnary()
      };
    }
    return node;
  }
  function parseUnary() {
    if (at("-")) {
      next();
      return {
        type: "unary",
        op: "-",
        expr: parseUnary()
      };
    }
    if (at("+")) {
      next();
      return parseUnary();
    }
    return parsePostfix();
  }
  function parseArgs() {
    expectPunc("(");
    const args = [];
    if (!at(")")) {
      args.push(parseOr());
      while (at(",")) {
        next();
        args.push(parseOr());
      }
    }
    expectPunc(")");
    return args;
  }
  function parsePostfix() {
    let node = parsePrimary();
    while (true) {
      if (at(".")) {
        next();
        const t = next();
        if (!t || t.t !== "id") throw new TiberError("Expected property name after .");
        if (at("(")) {
          const args = parseArgs();
          node = {
            type: "call",
            callee: {
              type: "member",
              target: node,
              prop: t.v
            },
            args: args
          };
        } else {
          node = {
            type: "member",
            target: node,
            prop: t.v
          };
        }
      } else if (at("[")) {
        next();
        const idx = parseOr();
        expectPunc("]");
        node = {
          type: "index",
          target: node,
          index: idx
        };
      } else if (at("(")) {
        const args = parseArgs();
        node = {
          type: "call",
          callee: node,
          args: args
        };
      } else break;
    }
    return node;
  }
  function parsePrimary() {
    const t = peek();
    if (!t) throw new TiberError("Unexpected end of expression");
    if (t.t === "num") {
      next();
      return {
        type: "num",
        value: t.v
      };
    }
    if (t.t === "str") {
      next();
      return {
        type: "str",
        value: t.v
      };
    }
    if (t.t === "punc" && t.v === "(") {
      next();
      const e = parseOr();
      expectPunc(")");
      return e;
    }
    if (t.t === "punc" && t.v === "[") {
      next();
      const items = [];
      if (!at("]")) {
        items.push(parseOr());
        while (at(",")) {
          next();
          items.push(parseOr());
        }
      }
      expectPunc("]");
      return {
        type: "array",
        items: items
      };
    }
    if (t.t === "id") {
      if (t.v === "true") {
        next();
        return {
          type: "bool",
          value: true
        };
      }
      if (t.v === "false") {
        next();
        return {
          type: "bool",
          value: false
        };
      }
      if (t.v === "null") {
        next();
        return {
          type: "null"
        };
      }
      if (t.v === "this") {
        next();
        return {
          type: "this"
        };
      }
      if (t.v === "super") {
        next();
        return {
          type: "super"
        };
      }
      if (t.v === "new") {
        next();
        const nt = next();
        if (!nt || nt.t !== "id") throw new TiberError("Expected archetype name after 'new'");
        const args = at("(") ? parseArgs() : [];
        return {
          type: "new",
          name: nt.v,
          args: args
        };
      }
      next();
      return {
        type: "ident",
        name: t.v
      };
    }
    throw new TiberError(`Unexpected token in expression: '${t.v}'`);
  }
  const result = parseOr();
  if (p < tokens.length) throw new TiberError(`Unexpected token '${tokens[p].v}' in expression`);
  return result;
}

const exprCache = new Map();
function parseExprFromString(s) {
  let ast = exprCache.get(s);
  if (ast !== undefined) return ast;
  const toks = tokenize(s);
  if (toks.length === 0) throw new TiberError("Expected an expression");
  ast = parseExprTokens(toks);
  if (exprCache.size > 50000) exprCache.clear();
  exprCache.set(s, ast);
  return ast;
}

function stripTrailingDo(s) {
  return s.replace(/\s+do\s*$/, "");
}

function isBlockOpener(tr) {
  if (tr === "attempt") return true;
  if (/^if\s+.+\bthen\s*$/.test(tr)) return true;
  if (/^for\s+\w+\s*=/.test(tr)) return true;
  if (/^for\s+\w+\s+in\s+.+$/.test(tr)) return true;
  if (/^while\s+.+\bdo\s*$/.test(tr)) return true;
  if (/^repeat\s*\(.+\)\s*do\s*$/.test(tr)) return true;
  if (/^every\s*\(.+\)\s*do\s*$/.test(tr)) return true;
  if (/^during\s+.+\bdo\s*$/.test(tr)) return true;
  if (/^view\s+.+\bdo\s*$/.test(tr)) return true;
  if (/^alter\s+.+\bdo\s*$/.test(tr)) return true;
  if (/^access\s+.+\bdo\s*$/.test(tr)) return true;
  if (/^\S+\s*=\s*data\s*$/.test(tr)) return true;
  if (/^\S+\s*=\s*(archetype|class)(\s+extends\s+\S+)?\s*$/.test(tr)) return true;
  if (/^[\w.]+\s*\([^)]*\)\s*=\s*function\s*$/.test(tr)) return true;
  if (/^schedule\s*\(.*\)\s*=\s*function\s*$/.test(tr)) return true;
  return false;
}

function findBlockEnd(ctx, start) {
  const known = ctx.blockEnds && ctx.blockEnds[start];
  if (known !== undefined) return known;
  const end = scanBlockEnd(ctx, start);
  (ctx.blockEnds || (ctx.blockEnds = []))[start] = end;
  return end;
}

function scanBlockEnd(ctx, start) {
  const lines = ctx.lines;
  let depth = 1;
  let i = start + 1;
  while (i < lines.length) {
    const tr = lines[i];
    if (tr === "") {
      i++;
      continue;
    }
    if (tr === "end") {
      depth--;
      if (depth === 0) return i;
      i++;
      continue;
    }
    if (isBlockOpener(tr)) {
      depth++;
      i++;
      continue;
    }
    i++;
  }
  throw new TiberError(`Missing 'end' for block starting at line ${ctx.orig[start]}`);
}

const IS_RECOVER = t => t === "recover";
const IS_ELSE_MARKER = t => t === "else" || /^elsetry\s+.+\bthen\s*$/.test(t);

function findSibling(ctx, start, end, predicate) {
  const cacheable = predicate === IS_RECOVER || predicate === IS_ELSE_MARKER;
  const key = (predicate === IS_RECOVER ? "r" : "e") + start + ":" + end;
  if (cacheable && ctx.siblings && ctx.siblings.has(key)) return ctx.siblings.get(key);
  const found = scanSibling(ctx, start, end, predicate);
  if (cacheable) (ctx.siblings || (ctx.siblings = new Map())).set(key, found);
  return found;
}

function scanSibling(ctx, start, end, predicate) {
  const lines = ctx.lines;
  let i = start + 1;
  while (i < end) {
    const tr = lines[i];
    if (tr !== "") {
      if (predicate(tr)) return i;
      if (isBlockOpener(tr)) {
        i = findBlockEnd(ctx, i) + 1;
        continue;
      }
    }
    i++;
  }
  return -1;
}

function tiberMod(a, b) {
  if (b === 0) return 0;
  return a - Math.floor(a / b) * b;
}

function truthy(v) {
  return !(v === false || v === null || v === undefined || v === 0);
}

function nz(v) {
  return v === undefined ? null : v;
}

function defaultObject() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tags: [],
    vanished: false
  };
}

function toStr(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return "[" + v.map(toStr).join(", ") + "]";
  if (typeof v === "object") return "[object]";
  if (typeof v === "number") {
    if (!isFinite(v)) return String(v);
    if (Number.isInteger(v)) return String(v);
    const rounded = Math.round(v * 1e4) / 1e4;
    return String(rounded);
  }
  return String(v);
}

"use strict";

function makeFrame(thisObj, archetype) {
  return {
    vars: new Map,
    this: thisObj || null,
    archetype: archetype || null
  };
}

function getVar(frame, ctx, name) {
  if (frame.vars.has(name)) return frame.vars.get(name);
  if (Object.prototype.hasOwnProperty.call(ctx.engine.GLOBALS, name)) return ctx.engine.GLOBALS[name];
  return undefined;
}

function setVar(frame, ctx, name, value) {
  if (frame.vars.has(name)) {
    frame.vars.set(name, value);
    return;
  }
  ctx.engine.GLOBALS[name] = value;
}

function declareLocal(frame, name, value) {
  frame.vars.set(name, value);
}

function getMemberValue(base, key) {
  if (base === null || base === undefined) return null;
  const v = base[key];
  return v === undefined ? null : v;
}

function setMemberValue(base, key, val) {
  if (base === null || base === undefined) throw new TiberError("Cannot set '" + key + "' on null");
  base[key] = val;
}

function registerDynamicObject(ctx, obj) {
  if (ctx.engine.allObjects.indexOf(obj) === -1) ctx.engine.allObjects.push(obj);
}

function getVarOrVivify(ctx, frame, name) {
  const v = getVar(frame, ctx, name);
  if (v === null || v === undefined) {
    const obj = defaultObject();
    setVar(frame, ctx, name, obj);
    registerDynamicObject(ctx, obj);
    return obj;
  }
  return v;
}

function evalBase(node, ctx, frame) {
  if (node.type === "ident") {
    const v = getVar(frame, ctx, node.name);
    return v === undefined ? getVarOrVivify(ctx, frame, node.name) : v;
  }
  return evaluate(node, ctx, frame);
}

function parentOf(a) {
  if (!a.parent && a.parentName && a.engine) {
    const p = a.engine.GLOBALS[a.parentName];
    if (p && p.__archetype) a.parent = p;
    else if (!a.parentWarned) {
      a.parentWarned = true;
      unknownName(a.engine, `'${a.name}' extends '${a.parentName}', which is not an archetype`);
    }
  }
  return a.parent;
}

function archetypeChainHas(arch, name) {
  let a = arch;
  while (a) {
    if (a.methods[name]) return a.methods[name];
    a = parentOf(a);
  }
  return null;
}

function unknownName(eng, msg) {
  if (eng.attemptDepth > 0) throw new TiberError(msg);
  eng.logUnknown(msg);
  return null;
}

function callMethod(ctx, base, prop, args, frame) {
  const eng = ctx.engine;
  if (typeof base === "string") {
    if (prop === "charAt") return nz(base.charAt(args[0]));
    if (prop === "indexOf") return base.indexOf(args[0]);
    if (prop === "startsWith") return base.startsWith(args[0]);
    if (prop === "endsWith") return base.endsWith(args[0]);
    if (prop === "contains") return base.indexOf(args[0]) !== -1;
    if (prop === "toUpper" || prop === "upper") return base.toUpperCase();
    if (prop === "toLower" || prop === "lower") return base.toLowerCase();
    if (prop === "trim") return base.trim();
    if (prop === "substring") return base.substring(args[0], args[1] === undefined || args[1] === null ? base.length : args[1]);
    if (prop === "replace") return base.split(String(args[0])).join(String(args[1]));
    if (prop === "split") return base.split(args[0] === undefined || args[0] === null ? "" : String(args[0]));
    return unknownName(eng, `Unknown string method '.${prop}()'`);
  }
  if (Array.isArray(base)) {
    if (prop === "push") {
      base.push(args[0]);
      return null;
    }
    if (prop === "removeAt") {
      base.splice(args[0], 1);
      return null;
    }
    if (prop === "insert") {
      base.splice(args[0], 0, args[1]);
      return null;
    }
    if (prop === "pop") return base.length ? nz(base.pop()) : null;
    if (prop === "contains") return base.indexOf(args[0]) !== -1;
    if (prop === "indexOf") return base.indexOf(args[0]);
    if (prop === "join") return base.map(toStr).join(args[0] === undefined || args[0] === null ? "" : String(args[0]));
    if (prop === "reverse") {
      base.reverse();
      return null;
    }
    if (prop === "sort") {
      base.sort((a, b) => (typeof a === "number" && typeof b === "number") ? a - b : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
      return null;
    }
    return unknownName(eng, `Unknown array method '.${prop}()'`);
  }
  if (base && typeof base === "object") {
    if (base[prop] && base[prop].__tiberFn) return callFunctionValue(base[prop], args, base, ctx);
    if (typeof base[prop] === "function" && !base.__methods) return nz(base[prop](...args));
    if (base.__methods) {
      const m = archetypeChainHas(base.__archetype, prop) || base.__methods[prop];
      if (m) return callFunctionValue(m, args, base, ctx);
    }
    if (prop === "mark") {
      base.tags = base.tags || [];
      if (base.tags.indexOf(args[0]) === -1) base.tags.push(args[0]);
      registerDynamicObject(ctx, base);
      return null;
    }
    if (prop === "vanish") {
      base.vanished = true;
      return null;
    }
    if (prop === "collide" && eng.objectCollide) return eng.objectCollide(base, args[0]);
    if (prop === "near" && eng.objectNear) return eng.objectNear(base, args[0], args[1]);
    if (prop === "tagged" && eng.objectTagged) return eng.objectTagged(base, args[0]);
    if (prop === "unmark") {
      if (base.tags) {
        const at = base.tags.indexOf(args[0]);
        if (at !== -1) base.tags.splice(at, 1);
      }
      return null;
    }
    if (prop === "draw") {
      ctx.engine.defaultDraw(base);
      return null;
    }
    if (prop === "sprite") {
      base._spriteId = args[0];
      base._spriteSize = args[1] != null ? args[1] : 16;
      ctx.engine.drawSprite(base._spriteId, base.x || 0, base.y || 0, base._spriteSize);
      return null;
    }
    return unknownName(eng, `Unknown method '.${prop}()'`);
  }
  if (base === null || base === undefined) throw new TiberError(`Cannot call '.${prop}()' on null`);
  throw new TiberError(`Cannot call '.${prop}()' on a ${typeof base}`);
}

function callNamed(ctx, name, args, frame) {
  const eng = ctx.engine;
  if (eng.customCommands[name]) return callFunctionValue(eng.customCommands[name], args, null, ctx);
  if (eng.builtins[name]) return nz(eng.builtins[name](frame, ...args));
  const gv = eng.GLOBALS[name];
  if (gv && gv.__tiberFn) return callFunctionValue(gv, args, null, ctx);
  if (frame.vars.has(name)) {
    const lv = frame.vars.get(name);
    if (lv && lv.__tiberFn) return callFunctionValue(lv, args, null, ctx);
  }
  return unknownName(eng, `Unknown command '${name}'`);
}

function callFunctionValue(fnVal, args, thisObj, ctxIgnored) {
  if (typeof fnVal === "function") return fnVal(...args);
  if (!fnVal || !fnVal.__tiberFn) throw new TiberError("Value is not callable");
  const fctx = fnVal.ctx;
  const callFrame = makeFrame(thisObj, fnVal.__archetype || null);
  for (let i = 0; i < fnVal.params.length; i++) {
    declareLocal(callFrame, fnVal.params[i], args[i] !== undefined ? args[i] : null);
  }
  const sig = execRange(fctx, fnVal.startIdx, fnVal.endIdx, callFrame);
  if (sig && sig.__return) return nz(sig.value);
  return null;
}

function evaluate(node, ctx, frame) {
  switch (node.type) {
   case "num":
    return node.value;

   case "str":
    return node.value;

   case "bool":
    return node.value;

   case "null":
    return null;

   case "this":
    {
      if (!frame.this) throw new TiberError("'this' is not available here");
      return frame.this;
    }

   case "super":
    throw new TiberError("'super' must be used as super.method(...)");

   case "ident":
    {
      const v = getVar(frame, ctx, node.name);
      return nz(v);
    }

   case "unary":
    {
      const v = evaluate(node.expr, ctx, frame);
      if (node.op === "-") return -Number(v);
      return v;
    }

   case "not":
    return !truthy(evaluate(node.expr, ctx, frame));

   case "logical":
    {
      const l = evaluate(node.left, ctx, frame);
      if (node.op === "and") return truthy(l) ? evaluate(node.right, ctx, frame) : false;
      return truthy(l) ? true : evaluate(node.right, ctx, frame);
    }

   case "binary":
    {
      const l = evaluate(node.left, ctx, frame);
      const r = evaluate(node.right, ctx, frame);
      switch (node.op) {
       case "+":
        if (typeof l === "string" || typeof r === "string") return toStr(l) + toStr(r);
        return (Number(l) || 0) + (Number(r) || 0);

       case "-":
        return (Number(l) || 0) - (Number(r) || 0);

       case "*":
        return (Number(l) || 0) * (Number(r) || 0);

       case "/":
        return (Number(l) || 0) / (Number(r) || 0);

       case "%":
        return tiberMod(Number(l) || 0, Number(r) || 0);

       case "==":
        return l === r;

       case "!=":
        return l !== r;

       case "<":
        return l < r;

       case ">":
        return l > r;

       case "<=":
        return l <= r;

       case ">=":
        return l >= r;
      }
      throw new TiberError("Unknown operator " + node.op);
    }

   case "array":
    return node.items.map(it => evaluate(it, ctx, frame));

   case "member":
    {
      const base = evalBase(node.target, ctx, frame);
      if ((base === null || base === undefined) && ctx.engine.attemptDepth > 0) throw new TiberError("Cannot read '" + node.prop + "' of null");
      return getMemberValue(base, node.prop);
    }

   case "index":
    {
      const base = evalBase(node.target, ctx, frame);
      const key = evaluate(node.index, ctx, frame);
      if ((base === null || base === undefined) && ctx.engine.attemptDepth > 0) throw new TiberError("Cannot read [" + toStr(key) + "] of null");
      return getMemberValue(base, key);
    }

   case "new":
    {
      const archDef = ctx.engine.GLOBALS[node.name];
      if (typeof archDef === "function") {
        const nativeArgs = node.args.map(a => evaluate(a, ctx, frame));
        return new archDef(...nativeArgs);
      }
      if (!archDef || !archDef.__archetype) throw new TiberError(`'${node.name}' is not an archetype`);
      const inst = defaultObject();
      inst.__archetype = archDef;
      inst.__methods = archDef.methods;
      const args = node.args.map(a => evaluate(a, ctx, frame));
      const initFn = archetypeChainHas(archDef, "init");
      if (initFn) callFunctionValue(initFn, args, inst, ctx);
      return inst;
    }

   case "call":
    {
      const args = node.args.map(a => evaluate(a, ctx, frame));
      if (node.callee.type === "member") {
        if (node.callee.target.type === "super") {
          if (!frame.archetype || !parentOf(frame.archetype)) throw new TiberError("'super' has no parent archetype here");
          const m = archetypeChainHas(frame.archetype.parent, node.callee.prop);
          if (!m) throw new TiberError(`Parent archetype has no method '${node.callee.prop}'`);
          return callFunctionValue(m, args, frame.this, ctx);
        }
        const base = evalBase(node.callee.target, ctx, frame);
        return nz(callMethod(ctx, base, node.callee.prop, args, frame));
      }
      if (node.callee.type === "ident") return nz(callNamed(ctx, node.callee.name, args, frame));
      const fnVal = evaluate(node.callee, ctx, frame);
      return nz(callFunctionValue(fnVal, args, null, ctx));
    }
  }
  throw new TiberError("Cannot evaluate node type " + node.type);
}

function splitAccessorTokens(tokens) {
  const accessors = [];
  let p = 1;
  while (p < tokens.length) {
    const tk = tokens[p];
    if (tk.t === "punc" && tk.v === ".") {
      p++;
      const nameTok = tokens[p];
      accessors.push({
        kind: "dot",
        name: nameTok.v
      });
      p++;
    } else if (tk.t === "punc" && tk.v === "[") {
      let d = 1;
      p++;
      const sub = [];
      while (p < tokens.length && d > 0) {
        if (tokens[p].t === "punc" && tokens[p].v === "[") d++; else if (tokens[p].t === "punc" && tokens[p].v === "]") {
          d--;
          if (d === 0) {
            p++;
            break;
          }
        }
        sub.push(tokens[p]);
        p++;
      }
      accessors.push({
        kind: "index",
        tokens: sub
      });
    } else break;
  }
  return accessors;
}

function compileLvalue(lhsTokens) {
  const accessors = splitAccessorTokens(lhsTokens).map(acc => acc.kind === "dot" ? acc : { kind: "index", ast: parseExprTokens(acc.tokens) });
  return { baseName: lhsTokens[0].v, accessors: accessors };
}

function accessorKey(acc, ctx, frame) {
  return acc.kind === "dot" ? acc.name : evaluate(acc.ast || parseExprTokens(acc.tokens), ctx, frame);
}

function resolveLvalue(ctx, frame, lhs) {
  const compiled = Array.isArray(lhs) ? compileLvalue(lhs) : lhs;
  const baseName = compiled.baseName;
  const accessors = compiled.accessors;
  if (baseName === "this") {
    if (!frame.this) throw new TiberError("'this' is not available here");
    if (accessors.length === 0) throw new TiberError("Cannot assign directly to 'this'");
    let container = frame.this;
    for (let i = 0; i < accessors.length - 1; i++) {
      const acc = accessors[i];
      const key = accessorKey(acc, ctx, frame);
      let next = getMemberValue(container, key);
      if (next === null) {
        next = defaultObject();
        setMemberValue(container, key, next);
      }
      container = next;
    }
    const last = accessors[accessors.length - 1];
    const lastKey = accessorKey(last, ctx, frame);
    return {
      get: () => getMemberValue(container, lastKey),
      set: v => setMemberValue(container, lastKey, v)
    };
  }
  if (accessors.length === 0) {
    return {
      get: () => {
        const v = getVar(frame, ctx, baseName);
        return v === undefined ? null : v;
      },
      set: v => setVar(frame, ctx, baseName, v)
    };
  }
  let container = getVarOrVivify(ctx, frame, baseName);
  for (let i = 0; i < accessors.length - 1; i++) {
    const acc = accessors[i];
    const key = accessorKey(acc, ctx, frame);
    let next = getMemberValue(container, key);
    if (next === null) {
      next = defaultObject();
      setMemberValue(container, key, next);
    }
    container = next;
  }
  const last = accessors[accessors.length - 1];
  const lastKey = accessorKey(last, ctx, frame);
  return {
    get: () => getMemberValue(container, lastKey),
    set: v => setMemberValue(container, lastKey, v)
  };
}

function tryParseAssignment(tokens) {
  let depth = 0, opIdx = -1, opVal = null;
  for (let k = 0; k < tokens.length; k++) {
    const tk = tokens[k];
    if (tk.t === "punc" && "([".indexOf(tk.v) !== -1) depth++; else if (tk.t === "punc" && ")]".indexOf(tk.v) !== -1) depth--; else if (depth === 0 && tk.t === "op" && [ "=", "+=", "-=", "*=", "/=", "%=" ].indexOf(tk.v) !== -1) {
      opIdx = k;
      opVal = tk.v;
      break;
    }
  }
  if (opIdx === -1) return null;
  const lhsToks = tokens.slice(0, opIdx);
  const rhsToks = tokens.slice(opIdx + 1);
  if (lhsToks.length === 0 || rhsToks.length === 0) return null;
  let p = 0;
  if (!(lhsToks[p] && lhsToks[p].t === "id")) return null;
  p++;
  while (p < lhsToks.length) {
    const tk = lhsToks[p];
    if (tk.t === "punc" && tk.v === ".") {
      p++;
      if (!(lhsToks[p] && lhsToks[p].t === "id")) return null;
      p++;
    } else if (tk.t === "punc" && tk.v === "[") {
      let d = 1;
      p++;
      while (p < lhsToks.length && d > 0) {
        if (lhsToks[p].t === "punc" && lhsToks[p].v === "[") d++; else if (lhsToks[p].t === "punc" && lhsToks[p].v === "]") d--;
        p++;
      }
      if (d !== 0) return null;
    } else return null;
  }
  return {
    lhsTokens: lhsToks,
    op: opVal,
    rhsTokens: rhsToks
  };
}

const statementCache = new Map();
function compileStatement(tr) {
  let st = statementCache.get(tr);
  if (st !== undefined) return st;
  const tokens = tokenize(tr);
  const asg = tryParseAssignment(tokens);
  if (asg) st = { asg: true, op: asg.op, lhs: compileLvalue(asg.lhsTokens), rhs: parseExprTokens(asg.rhsTokens) };
  else st = { asg: false, ast: parseExprTokens(tokens) };
  if (statementCache.size > 50000) statementCache.clear();
  statementCache.set(tr, st);
  return st;
}

function runStatement(ctx, frame, st) {
  if (st.asg) execAssignment(ctx, frame, st.lhs, st.op, st.rhs);
  else evaluate(st.ast, ctx, frame);
}

function execAssignment(ctx, frame, lhs, op, rhs) {
  const rhsVal = evaluate(Array.isArray(rhs) ? parseExprTokens(rhs) : rhs, ctx, frame);
  const lv = resolveLvalue(ctx, frame, lhs);
  if (op === "=") {
    lv.set(nz(rhsVal));
    return;
  }
  let cur = lv.get();
  if (cur === undefined) cur = null;
  let result;
  if (op === "+=") {
    if (Array.isArray(cur)) result = cur.concat(rhsVal); else if (cur === null) {
      if (Array.isArray(rhsVal)) result = [].concat(rhsVal); else if (typeof rhsVal === "string") result = "" + rhsVal; else result = 0 + (Number(rhsVal) || 0);
    } else if (typeof cur === "string" || typeof rhsVal === "string") result = toStr(cur) + toStr(rhsVal); else result = (Number(cur) || 0) + (Number(rhsVal) || 0);
  } else if (op === "-=") result = (Number(cur) || 0) - (Number(rhsVal) || 0); else if (op === "*=") result = (Number(cur) || 0) * (Number(rhsVal) || 0); else if (op === "/=") result = (Number(cur) || 0) / (Number(rhsVal) || 0); else if (op === "%=") result = tiberMod(Number(cur) || 0, Number(rhsVal) || 0);
  lv.set(result);
}

function execSimpleStatement(ctx, frame, text) {
  const tr = text.trim();
  if (tr === "") return null;
  if (tr === "break") return {
    __break: true
  };
  if (tr === "continue") return {
    __continue: true
  };
  let m = /^return(\s+(.*))?$/.exec(tr);
  if (m) {
    const val = m[2] ? evaluate(parseExprFromString(m[2]), ctx, frame) : null;
    return {
      __return: true,
      value: val
    };
  }
  m = /^local\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(tr);
  if (m) {
    declareLocal(frame, m[1], nz(evaluate(parseExprFromString(m[2]), ctx, frame)));
    return null;
  }
  m = /^local\s+([A-Za-z_]\w*)$/.exec(tr);
  if (m) {
    declareLocal(frame, m[1], null);
    return null;
  }
  runStatement(ctx, frame, compileStatement(tr));
  return null;
}

function maskStringLiterals(s) {
  let out = "";
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\" && i + 1 < s.length) {
        out += "xx";
        i++;
        continue;
      }
      if (c === q) {
        out += c;
        q = null;
        continue;
      }
      out += "x";
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      out += c;
      continue;
    }
    out += c;
  }
  return out;
}

function splitOnBareKeyword(line, keyword, fromEnd) {
  const masked = maskStringLiterals(line);
  const re = new RegExp("\\s(" + keyword + ")\\s");
  let idx = -1, len = 0;
  if (!fromEnd) {
    const m = re.exec(masked);
    if (!m) return null;
    idx = m.index + 1;
    len = keyword.length;
  } else {
    let m, lastM = null;
    const g = new RegExp("\\s(" + keyword + ")\\s", "g");
    while (m = g.exec(masked)) {
      lastM = m;
      g.lastIndex = m.index + 1;
    }
    if (!lastM) return null;
    idx = lastM.index + 1;
    len = keyword.length;
  }
  return {
    before: line.slice(0, idx).trim(),
    after: line.slice(idx + len).trim()
  };
}

function splitFirstBranchKeyword(line) {
  const masked = maskStringLiterals(line);
  const m = /\s(elsetry|else)\s/.exec(masked);
  if (!m) return null;
  const idx = m.index + 1;
  return {
    before: line.slice(0, idx).trim(),
    keyword: m[1],
    after: line.slice(idx + m[1].length).trim()
  };
}

const inlineIfCache = new Map();
function inlineIfBranches(text) {
  let branches = inlineIfCache.get(text);
  if (branches) return branches;
  branches = [];
  let rest = text;
  while (true) {
    const s = splitOnBareKeyword(rest, "then", false);
    if (!s) throw new TiberError("Inline 'if' needs 'then' — write: if condition then statement end");
    const br = splitFirstBranchKeyword(s.after);
    branches.push({ cond: s.before, body: br ? br.before : s.after });
    if (!br) break;
    if (br.keyword === "else") { branches.push({ cond: null, body: br.after }); break; }
    rest = br.after;
  }
  if (inlineIfCache.size > 50000) inlineIfCache.clear();
  inlineIfCache.set(text, branches);
  return branches;
}

function execInlineIfChain(ctx, frame, text) {
  for (const b of inlineIfBranches(text)) {
    if (b.cond === null || truthy(evaluate(parseExprFromString(b.cond), ctx, frame))) return execSimpleStatement(ctx, frame, b.body);
  }
  return null;
}

function splitTopLevelCommas(s) {
  const parts = [];
  let depth = 0, q = null, cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === "\\") {
        cur += s[++i];
      } else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      cur += c;
      continue;
    }
    if ("([{".indexOf(c) !== -1) depth++;
    if (")]}".indexOf(c) !== -1) depth--;
    if (c === "," && depth === 0) {
      parts.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur.trim() !== "") parts.push(cur);
  return parts.map(p => p.trim());
}

function tagError(e, ctx, idx) {
  if (e && e.tiberLine === undefined) {
    try {
      e.tiberLine = ctx.orig[idx];
      e.tiberCtxKey = ctx.key;
    } catch (ignored) {}
  }
  return e;
}

function execRange(ctx, start, end, frame) {
  let i = start;
  while (i < end) {
    const tr = ctx.lines[i];
    if (tr === "") {
      i++;
      continue;
    }
    let r;
    try {
      r = execLineAt(ctx, i, frame);
    } catch (e) {
      throw tagError(e, ctx, i);
    }
    if (r.signal) return r.signal;
    i = r.nextIdx + 1;
  }
  return null;
}

function runLoopBody(ctx, bodyStart, bodyEnd, frame) {
  const sig = execRange(ctx, bodyStart, bodyEnd, frame);
  if (sig) {
    if (sig.__return) return {
      propagate: sig
    };
    if (sig.__break) return {
      brk: true
    };
  }
  return {};
}

function assignDefinition(ctx, frame, name, value) {
  if (/[.\[]/.test(name)) {
    resolveLvalue(ctx, frame, tokenize(name)).set(value);
    return;
  }
  setVar(frame, ctx, name, value);
}

function defineFunctionFromHeader(ctx, headerLine, headerIdx) {
  const m = /^([\w.]+)\s*\(([^)]*)\)\s*=\s*function\s*$/.exec(headerLine);
  const name = m[1];
  const paramsStr = m[2].trim();
  const params = paramsStr === "" ? [] : paramsStr.split(",").map(s => s.trim());
  const end = findBlockEnd(ctx, headerIdx);
  return {
    name: name,
    params: params,
    startIdx: headerIdx + 1,
    endIdx: end,
    headerEnd: end
  };
}

function defineArchetype(ctx, headerLine, headerIdx, frame) {
  const m = /^(\S+)\s*=\s*(archetype|class)(?:\s+extends\s+(\S+))?\s*$/.exec(headerLine);
  const varName = m[1];
  const parentName = m[3] || null;
  const end = findBlockEnd(ctx, headerIdx);
  const methods = {};
  let i = headerIdx + 1;
  while (i < end) {
    const tr = ctx.lines[i];
    if (tr === "") {
      i++;
      continue;
    }
    const fm = /^([\w]+)\s*\(([^)]*)\)\s*=\s*function\s*$/.exec(tr);
    if (fm) {
      const fEnd = findBlockEnd(ctx, i);
      const params = fm[2].trim() === "" ? [] : fm[2].split(",").map(s => s.trim());
      methods[fm[1]] = {
        __tiberFn: true,
        params: params,
        startIdx: i + 1,
        endIdx: fEnd,
        ctx: ctx,
        name: fm[1]
      };
      i = fEnd + 1;
      continue;
    }
    throw new TiberError(`Unexpected line inside archetype '${varName}': '${tr}'`);
  }
  const parent = parentName ? ctx.engine.GLOBALS[parentName] : null;
  const existing = /[.\[]/.test(varName) ? null : ctx.engine.GLOBALS[varName];
  const archDef = existing && existing.__archetype ? existing : { __archetype: true };
  archDef.name = varName;
  archDef.parent = parent && parent.__archetype ? parent : null;
  archDef.parentName = parentName;
  archDef.parentWarned = false;
  archDef.engine = ctx.engine;
  archDef.methods = methods;
  for (const k in methods) methods[k].__archetype = archDef;
  assignDefinition(ctx, frame, varName, archDef);
  return end;
}

function defineDataBlock(ctx, headerLine, headerIdx, frame) {
  const m = /^(\S+)\s*=\s*data\s*$/.exec(headerLine);
  const varName = m[1];
  const end = findBlockEnd(ctx, headerIdx);
  const obj = {};
  let i = headerIdx + 1;
  while (i < end) {
    const tr = ctx.lines[i];
    if (tr === "") {
      i++;
      continue;
    }
    const km = /^([\w]+)\s*=\s*(.+)$/.exec(tr);
    if (!km) throw new TiberError(`Invalid line inside data block '${varName}': '${tr}'`);
    obj[km[1]] = nz(evaluate(parseExprFromString(km[2]), ctx, frame));
    i++;
  }
  assignDefinition(ctx, frame, varName, obj);
  return end;
}

function execLineAt(ctx, idx, frame) {
  const tr = ctx.lines[idx];
  const eng = ctx.engine;
  eng.currentLine = ctx.orig[idx];
  eng.currentLineCtxKey = ctx.key;
  const plain = ctx.plain && ctx.plain[idx];
  if (plain) {
    runStatement(ctx, frame, plain);
    return { nextIdx: idx, signal: null };
  }
  if (tr === "end") throw new TiberError(`Unexpected 'end' at line ${ctx.orig[idx]}`);
  if (tr === "recover") throw new TiberError(`Unexpected 'recover' outside an attempt block`);
  if (tr === "else") throw new TiberError(`Unexpected 'else' outside an if block`);
  if (/^elsetry\b/.test(tr)) throw new TiberError(`Unexpected 'elsetry' outside an if block`);
  if (tr === "break") return {
    nextIdx: idx,
    signal: {
      __break: true
    }
  };
  if (tr === "continue") return {
    nextIdx: idx,
    signal: {
      __continue: true
    }
  };
  let m = /^return(\s+(.*))?$/.exec(tr);
  if (m) {
    const val = m[2] ? nz(evaluate(parseExprFromString(m[2]), ctx, frame)) : null;
    return {
      nextIdx: idx,
      signal: {
        __return: true,
        value: val
      }
    };
  }
  if (tr === "attempt") {
    const end = findBlockEnd(ctx, idx);
    const recIdx = findSibling(ctx, idx, end, IS_RECOVER);
    const bodyEnd = recIdx === -1 ? end : recIdx;
    eng.attemptDepth = (eng.attemptDepth || 0) + 1;
    let sig = null;
    let caught = null;
    try {
      sig = execRange(ctx, idx + 1, bodyEnd, frame);
    } catch (e) {
      caught = e;
    } finally {
      eng.attemptDepth--;
    }
    if (!caught) return {
      nextIdx: end,
      signal: sig
    };
    eng.logError(caught, null, null, true);
    if (eng.GLOBALS.Tiber) eng.GLOBALS.Tiber.lastError = (caught && caught.message) || String(caught);
    if (recIdx !== -1) {
      return {
        nextIdx: end,
        signal: execRange(ctx, recIdx + 1, end, frame)
      };
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  if (tr.slice(0, 3) === "if " && /\bend$/.test(tr) && !isBlockOpener(tr)) {
    const withoutEnd = tr.slice(3).replace(/\s+end$/, "");
    if (splitOnBareKeyword(withoutEnd, "then", false)) {
      return {
        nextIdx: idx,
        signal: execInlineIfChain(ctx, frame, withoutEnd)
      };
    }
  }
  if (/^if\s/.test(tr) && !/\bthen\s*$/.test(tr) && splitOnBareKeyword(tr.slice(3), "then", false)) {
    throw new TiberError("A single-line 'if' needs its 'end': write if condition then statement end");
  }
  if (/^if\s+.+\bthen\s*$/.test(tr)) {
    const end = findBlockEnd(ctx, idx);
    let cursor = idx;
    let isElseBranch = false;
    while (true) {
      const nextMarker = findSibling(ctx, cursor, end, IS_ELSE_MARKER);
      const bodyStart = cursor + 1;
      const bodyEnd = nextMarker === -1 ? end : nextMarker;
      if (!isElseBranch) {
        const condText = ctx.lines[cursor].replace(/^(if|elsetry)\s+/, "").replace(/\s+then\s*$/, "");
        if (truthy(evaluate(parseExprFromString(condText), ctx, frame))) {
          const sig = execRange(ctx, bodyStart, bodyEnd, frame);
          return {
            nextIdx: end,
            signal: sig
          };
        }
      } else {
        const sig = execRange(ctx, bodyStart, bodyEnd, frame);
        return {
          nextIdx: end,
          signal: sig
        };
      }
      if (nextMarker === -1) break;
      if (ctx.lines[nextMarker] === "else") {
        isElseBranch = true;
        cursor = nextMarker;
        continue;
      }
      cursor = nextMarker;
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^for\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(tr);
  if (m) {
    const varName = m[1];
    const toSplit = splitOnBareKeyword(stripTrailingDo(m[2]), "to", false);
    if (toSplit) {
      const end = findBlockEnd(ctx, idx);
      let endExprText = toSplit.after;
      let stepExprText = null;
      const bySplit = splitOnBareKeyword(toSplit.after, "by", false);
      if (bySplit) {
        endExprText = bySplit.before;
        stepExprText = bySplit.after;
      }
      const startV = Number(evaluate(parseExprFromString(toSplit.before), ctx, frame));
      const endV = Number(evaluate(parseExprFromString(endExprText), ctx, frame));
      const stepV = stepExprText ? Number(evaluate(parseExprFromString(stepExprText), ctx, frame)) : 1;
      if (stepV === 0) throw new TiberError(`'for' loop at line ${ctx.orig[idx]} has a step of 0 — it would never finish`);
      if (!isFinite(startV) || !isFinite(endV) || !isFinite(stepV)) throw new TiberError(`'for' loop at line ${ctx.orig[idx]} got a non-numeric bound`);
      let i = startV;
      let guard = 0;
      while (stepV > 0 ? i <= endV : i >= endV) {
        if (++guard > 2e5) throw new TiberError(`'for' loop at line ${ctx.orig[idx]} exceeded 200000 iterations`);
        setVar(frame, ctx, varName, i);
        const res = runLoopBody(ctx, idx + 1, end, frame);
        if (res.propagate) return {
          nextIdx: end,
          signal: res.propagate
        };
        if (res.brk) break;
        i += stepV;
      }
      return {
        nextIdx: end,
        signal: null
      };
    }
  }
  m = /^for\s+([A-Za-z_]\w*)\s+in\s+(.+)$/.exec(tr);
  if (m) {
    const varName = m[1];
    const end = findBlockEnd(ctx, idx);
    const collection = evaluate(parseExprFromString(stripTrailingDo(m[2])), ctx, frame);
    if (Array.isArray(collection)) {
      for (let k = 0; k < collection.length; k++) {
        setVar(frame, ctx, varName, nz(collection[k]));
        const res = runLoopBody(ctx, idx + 1, end, frame);
        if (res.propagate) return { nextIdx: end, signal: res.propagate };
        if (res.brk) break;
      }
    } else if (collection !== null && typeof collection === "object") {
      const keys = Object.keys(collection);
      for (let k = 0; k < keys.length; k++) {
        setVar(frame, ctx, varName, keys[k]);
        const res = runLoopBody(ctx, idx + 1, end, frame);
        if (res.propagate) return { nextIdx: end, signal: res.propagate };
        if (res.brk) break;
      }
    } else if (collection !== null && collection !== undefined) {
      throw new TiberError(`'for ${varName} in ...' needs a list or an object, not a ${typeof collection}`);
    }
    return { nextIdx: end, signal: null };
  }
  m = /^while\s+(.+)\s+do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    let guard = 0;
    while (truthy(evaluate(parseExprFromString(m[1]), ctx, frame))) {
      if (++guard > 5e4) throw new TiberError(`'while' loop at line ${ctx.orig[idx]} ran 50000 times without its condition becoming false`);
      const res = runLoopBody(ctx, idx + 1, end, frame);
      if (res.propagate) return {
        nextIdx: end,
        signal: res.propagate
      };
      if (res.brk) break;
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^repeat\s*\((.+)\)\s*do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    const n = Math.floor(Number(evaluate(parseExprFromString(m[1]), ctx, frame)));
    for (let k = 0; k < n; k++) {
      const res = runLoopBody(ctx, idx + 1, end, frame);
      if (res.propagate) return {
        nextIdx: end,
        signal: res.propagate
      };
      if (res.brk) break;
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^every\s*\((.+)\)\s*do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    const n = Math.max(1, Math.floor(Number(evaluate(parseExprFromString(m[1]), ctx, frame))));
    const key = ctx.key + ":" + idx;
    const cur = (eng.everyCounters[key] || 0) + 1;
    if (cur >= n) {
      eng.everyCounters[key] = 0;
      const res = runLoopBody(ctx, idx + 1, end, frame);
      if (res.propagate) return {
        nextIdx: end,
        signal: res.propagate
      };
    } else {
      eng.everyCounters[key] = cur;
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^during\s+(.+)\s+do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    const name = evaluate(parseExprFromString(m[1]), ctx, frame);
    if (name === eng.state) {
      const sig = execRange(ctx, idx + 1, end, frame);
      return {
        nextIdx: end,
        signal: sig
      };
    }
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^view\s+(.+)\s+do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    const parts = splitTopLevelCommas(m[1]);
    let nx = eng.camera.x, ny = eng.camera.y;
    for (const part of parts) {
      if (part === "world") { nx = 0; ny = 0; continue; }
      const km = /^(\w+)\s*=\s*(.+)$/.exec(part);
      if (!km || (km[1] !== "x" && km[1] !== "y")) { eng.logUnknown(`view has no '${part}': write view x=..., y=... do, or view world do`); continue; }
      const v = Number(evaluate(parseExprFromString(km[2]), ctx, frame));
      if (km[1] === "x") nx = v; else ny = v;
    }
    const old = {
      x: eng.camera.x,
      y: eng.camera.y
    };
    eng.camera.x = nx;
    eng.camera.y = ny;
    eng.frameView = { x: nx, y: ny };
    let sig;
    try {
      sig = execRange(ctx, idx + 1, end, frame);
    } finally {
      eng.camera.x = old.x;
      eng.camera.y = old.y;
    }
    return {
      nextIdx: end,
      signal: sig
    };
  }
  m = /^alter\s+(.+)\s+do\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    const parts = splitTopLevelCommas(m[1]);
    const old = Object.assign({}, eng.renderState);
    for (const part of parts) {
      const km = /^(\w+)\s*=\s*(.+)$/.exec(part);
      if (!km) { eng.logUnknown(`alter needs name=value, not '${part}'`); continue; }
      const raw = evaluate(parseExprFromString(km[2]), ctx, frame);
      const v = Number(raw);
      if (km[1] === "opacity") eng.renderState.opacity = v;
      else if (km[1] === "scale") eng.renderState.scale = v;
      else if (km[1] === "rotation") eng.renderState.rotation = (old.rotation || 0) + v;
      else if (km[1] === "color") eng.renderState.color = raw === null ? null : String(raw);
      else if (km[1] === "volume") eng.renderState.volume = v;
      else if (km[1] === "pitch") eng.renderState.pitch = v;
      else eng.logUnknown(`alter has no '${km[1]}': it knows opacity, scale, rotation, color, volume and pitch`);
    }
    if (eng.renderState.rotation !== old.rotation && eng.applyRotation) eng.applyRotation();
    let sig;
    try {
      sig = execRange(ctx, idx + 1, end, frame);
    } finally {
      const turned = eng.renderState.rotation !== old.rotation;
      for (const k of Object.keys(eng.renderState)) if (!(k in old)) delete eng.renderState[k];
      Object.assign(eng.renderState, old);
      if (turned && eng.applyRotation) eng.applyRotation();
    }
    return {
      nextIdx: end,
      signal: sig
    };
  }
  if (tr.slice(0, 7) === "access " && /\bdo$/.test(tr)) {
    const withoutDo = tr.slice(7).replace(/\s+do$/, "");
    const split = splitOnBareKeyword(withoutDo, "as", false);
    if (split && /^[A-Za-z_]\w*$/.test(split.after)) {
      const end = findBlockEnd(ctx, idx);
      const slot = evaluate(parseExprFromString(split.before), ctx, frame);
      const storeKey = "tiber_save_" + slot;
      let data = {};
      try {
        const raw = eng.storage.getItem(storeKey);
        if (raw) data = JSON.parse(raw);
      } catch (e) {
        data = {};
      }
      declareLocal(frame, split.after, data);
      let sig;
      try {
        sig = execRange(ctx, idx + 1, end, frame);
      } finally {
        try {
          eng.storage.setItem(storeKey, JSON.stringify(data));
        } catch (e) {}
      }
      return {
        nextIdx: end,
        signal: sig
      };
    }
  }
  m = /^local\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(tr);
  if (m) {
    declareLocal(frame, m[1], nz(evaluate(parseExprFromString(m[2]), ctx, frame)));
    return {
      nextIdx: idx,
      signal: null
    };
  }
  m = /^local\s+([A-Za-z_]\w*)$/.exec(tr);
  if (m) {
    declareLocal(frame, m[1], null);
    return {
      nextIdx: idx,
      signal: null
    };
  }
  if (/^\S+\s*=\s*data\s*$/.test(tr)) {
    const end = defineDataBlock(ctx, tr, idx, frame);
    return {
      nextIdx: end,
      signal: null
    };
  }
  if (/^\S+\s*=\s*(archetype|class)(\s+extends\s+\S+)?\s*$/.test(tr)) {
    const end = defineArchetype(ctx, tr, idx, frame);
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^schedule\s*\((.*)\)\s*=\s*function\s*$/.exec(tr);
  if (m) m = [m[0], "schedule", m[1]];
  else m = /^([\w.]+)\s*\(([^)]*)\)\s*=\s*function\s*$/.exec(tr);
  if (m) {
    const end = findBlockEnd(ctx, idx);
    if (m[1] === "schedule") {
      const delay = Math.max(1, Math.floor(Number(evaluate(parseExprFromString(m[2]), ctx, frame))));
      eng.scheduledTasks.push({
        framesLeft: delay,
        ctx: ctx,
        startIdx: idx + 1,
        endIdx: end
      });
      return {
        nextIdx: end,
        signal: null
      };
    }
    const def = defineFunctionFromHeader(ctx, tr, idx);
    const fnVal = {
      __tiberFn: true,
      params: def.params,
      startIdx: def.startIdx,
      endIdx: def.endIdx,
      ctx: ctx,
      name: def.name
    };
    assignDefinition(ctx, frame, def.name, fnVal);
    return {
      nextIdx: end,
      signal: null
    };
  }
  m = /^([\w.]+)\s*(?:\(\s*\))?\s*=\s*function\s*\(([^)]*)\)\s*$/.exec(tr);
  if (m) {
    throw new TiberError(`In TiberScript the parameters go on the name: write '${m[1]}(${m[2].trim()}) = function' instead of '${m[1]}() = function(${m[2].trim()})'`);
  }
  const st = compileStatement(tr);
  (ctx.plain || (ctx.plain = []))[idx] = st;
  runStatement(ctx, frame, st);
  return {
    nextIdx: idx,
    signal: null
  };
}

"use strict";

const KEY_ALIASES = {
  arrowup: "ARROW_UP",
  arrowdown: "ARROW_DOWN",
  arrowleft: "ARROW_LEFT",
  arrowright: "ARROW_RIGHT",
  space: "SPACE",
  enter: "ENTER",
  escape: "ESCAPE",
  tab: "TAB",
  shift: "SHIFT_LEFT",
  control: "CONTROL_LEFT",
  ctrl: "CONTROL_LEFT",
  alt: "ALT_LEFT"
};

function normKey(k) {
  const lower = (k || "").toString().toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  return (k || "").toString().toUpperCase();
}

function makeStorageShim(native) {
  return {
    getItem(key) {
      try {
        const v = native.get(key);
        return v === 0 || v === null || v === undefined ? null : v;
      } catch (e) {
        return null;
      }
    },
    setItem(key, value) {
      try {
        native.set(key, value);
      } catch (e) {}
    },
    get(key) {
      return this.getItem(key);
    },
    set(key, value) {
      this.setItem(key, value);
    }
  };
}

function createTiberEngine(io) {
  const nativeGlobal = io.global;
  const nativeScreen = nativeGlobal.screen;
  const nativeMouse = nativeGlobal.mouse;

  const eng = {
    GLOBALS: {},
    errors: [],
    customCommands: {},
    subScripts: {},
    subScriptCache: {},
    allObjects: [],
    state: null,
    gravity: 0,
    camera: { x: 0, y: 0 },
    renderState: { opacity: 1, scale: 1 },
    everyCounters: {},
    scheduledTasks: [],
    tweens: [],
    particles: [],
    shakeState: null,
    flashState: null,
    errored: false,
    hasUpdate: false,
    frameCount: 0,
    spriteWarned: new Set(),
    storage: makeStorageShim(nativeGlobal.storage),
    attemptDepth: 0,
    builtins: {},
    _prevMousePressed: false,
    _mouseHit: false,
    _music: null
  };

  function log(type, text, meta) {
    if (io.onLog) io.onLog(type, text, meta);
  }
  eng.log = log;

  eng.logError = function (e, line, ctxKey, handled) {
    const msg = (e && e.message) || String(e);
    const taggedLine = e && e.tiberLine != null ? e.tiberLine : null;
    const taggedCtxKey = e && e.tiberCtxKey != null ? e.tiberCtxKey : null;
    const resolvedLine = line != null ? line : taggedLine != null ? taggedLine : eng.currentLine;
    const resolvedCtxKey = ctxKey != null ? ctxKey : taggedCtxKey != null ? taggedCtxKey : eng.currentLineCtxKey;
    let prefix = "";
    const namesItsOwnLine = resolvedLine != null && new RegExp("line\\s+" + resolvedLine + "\\b", "i").test(msg);
    const where = !resolvedCtxKey || resolvedCtxKey === "main" ? null : resolvedCtxKey.indexOf("sub:") === 0 ? resolvedCtxKey.slice(4) : resolvedCtxKey;
    if (resolvedLine && !namesItsOwnLine) {
      prefix = where ? `Line ${resolvedLine} (in ${where}): ` : `Line ${resolvedLine}: `;
    } else if (resolvedLine && where) {
      prefix = `(in ${where}) `;
    }
    const fullText = handled ? prefix + msg + "  (handled by recover)" : prefix + msg;
    if (handled) {
      const prev = eng.errors[eng.errors.length - 1];
      if (prev && prev.type === "warning" && prev.msg === msg) {
        prev.count = (prev.count || 1) + 1;
        log("warn", fullText, { repeat: true, count: prev.count });
        return;
      }
      eng.errors.push({ type: "warning", msg: msg, line: resolvedLine || null, count: 1 });
      if (eng.errors.length > 300) eng.errors.shift();
      log("warn", fullText, { repeat: false, count: 1 });
      return;
    }
    if (io.onLocationError) {
      const errFile = resolvedCtxKey && resolvedCtxKey.indexOf("sub:") === 0
        ? resolvedCtxKey.slice(4)
        : (resolvedCtxKey || "main");
      io.onLocationError({ token: { line: resolvedLine || 0, column: 0, file: errFile, error_text: msg } });
    }
    const last = eng.errors[eng.errors.length - 1];
    if (last && last.type === "error" && last.msg === msg && last.line === (resolvedLine || null)) {
      last.count = (last.count || 1) + 1;
      log("error", fullText, { repeat: true, count: last.count });
      return;
    }
    eng.errors.push({ type: "error", msg: msg, line: resolvedLine || null, count: 1 });
    if (eng.errors.length > 300) eng.errors.shift();
    log("error", fullText, { repeat: false, count: 1 });
  };

  eng.logUnknown = function (msg) {
    const line = eng.currentLine;
    const key = eng.currentLineCtxKey;
    let text = msg;
    const where = !key || key === "main" ? null : key.indexOf("sub:") === 0 ? key.slice(4) : key;
    if (line) text = where ? `Line ${line} (in ${where}): ${msg}` : `Line ${line}: ${msg}`;
    eng.warned = eng.warned || new Map();
    const seenKey = msg + "|" + (line || "") + "|" + (key || "");
    const seen = eng.warned.get(seenKey);
    if (seen) {
      seen.count = (seen.count || 1) + 1;
      log("warn", text, { repeat: true, count: seen.count });
      return;
    }
    const entry = { type: "warning", msg: msg, line: line || null, count: 1 };
    eng.warned.set(seenKey, entry);
    eng.errors.push(entry);
    if (eng.errors.length > 300) eng.errors.shift();
    log("warn", text, { repeat: false, count: 1 });
  };

  function wx(x) { return (x || 0) - eng.camera.x; }
  function wy(y) { return (y || 0) - eng.camera.y; }
  function ws(v) { return (v || 0) * eng.renderState.scale; }
  function applyAlpha() { nativeScreen.setAlpha(eng.renderState.opacity); }
  function shapeColor(color) { return eng.renderState.color || color; }
  function applyRotation() { nativeScreen.setRotation((eng.userRotation || 0) + (eng.renderState.rotation || 0)); }
  eng.applyRotation = applyRotation;
  const tintCache = typeof WeakMap === "function" ? new WeakMap() : null;
  function spriteFrameCanvas(spriteObj) {
    const frames = spriteObj.frames;
    if (!frames || !frames.length) return null;
    let f = 0;
    if (frames.length > 1 && spriteObj.fps) f = Math.floor((Date.now() - (spriteObj.animation_start || 0)) / (1000 / spriteObj.fps)) % frames.length;
    return frames[f] && frames[f].canvas || null;
  }
  function tinted(spriteObj, color) {
    if (!tintCache || typeof document === "undefined" || !nativeGlobal.Image) return spriteObj;
    const src = spriteFrameCanvas(spriteObj);
    if (!src || !src.width) return spriteObj;
    let byColor = tintCache.get(src);
    if (!byColor) { byColor = {}; tintCache.set(src, byColor); }
    let img = byColor[color];
    if (!img) {
      const c = document.createElement("canvas");
      c.width = src.width; c.height = src.height;
      const g = c.getContext("2d");
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = "source-atop";
      g.globalAlpha = 0.6;
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      img = new nativeGlobal.Image(c);
      byColor[color] = img;
    }
    return img;
  }

  function drawSprite(id, x, y, size) {
    const spriteObj = nativeGlobal.sprites && nativeGlobal.sprites[id];
    if (!spriteObj) {
      eng.logUnknown(`Unknown sprite: '${toStr(id)}'`);
      return;
    }
    applyAlpha();
    const drawn = eng.renderState.color ? tinted(spriteObj, eng.renderState.color) : spriteObj;
    nativeScreen.drawSprite(drawn, wx(x), wy(y), ws(size), ws(size));
  }
  eng.drawSprite = drawSprite;
  eng.defaultDraw = function (obj) {
    if (obj._spriteId) drawSprite(obj._spriteId, obj.x || 0, obj.y || 0, obj._spriteSize || 16);
  };

  const screen = {
    get width() { return nativeScreen.width; },
    get height() { return nativeScreen.height; },
    clear(color) { nativeScreen.clear(color); },
    text(t, x, y, size, color) {
      applyAlpha();
      if (typeof size === "string" && (color === undefined || color === null)) { color = size; size = 16; }
      if (x === undefined || x === null) { x = 0; y = 0; }
      nativeScreen.drawText(toStr(t), wx(x), wy(y), ws(size === undefined || size === null ? 16 : size), shapeColor(color === undefined || color === null ? "#fff" : color));
    },
    rect(x, y, w, h, color) { applyAlpha(); nativeScreen.fillRect(wx(x), wy(y), ws(w), ws(h), shapeColor(color)); },
    circle(x, y, r, color) { applyAlpha(); nativeScreen.fillArc(wx(x), wy(y), ws(r), 0, 360, false, shapeColor(color)); },
    fillRound(x, y, w, h, roundness, color) {
      applyAlpha();
      const r = (roundness || 0) * Math.min(ws(w), ws(h));
      nativeScreen.fillRoundRect(wx(x), wy(y), ws(w), ws(h), r, shapeColor(color));
    },
    fillTriangle(x1, y1, x2, y2, x3, y3, color) {
      applyAlpha();
      nativeScreen.fillPolygon(wx(x1), wy(y1), wx(x2), wy(y2), wx(x3), wy(y3), shapeColor(color));
    },
    line(x1, y1, x2, y2, width, color) {
      applyAlpha();
      nativeScreen.setLineWidth(ws(width || 1) || 1);
      nativeScreen.drawLine(wx(x1), wy(y1), wx(x2), wy(y2), shapeColor(color));
    },
    sprite(id, x, y, size) { drawSprite(id, x, y, size != null ? size : 16); },

    map(id, x, y, w, h) {
      const m = typeof id === "string" ? (nativeGlobal.maps && nativeGlobal.maps[id]) : id;
      if (!m) { eng.logUnknown(`Unknown map: '${toStr(id)}'`); return; }
      applyAlpha();
      nativeScreen.drawMap(m, wx(x), wy(y), ws(w), ws(h));
    },
    spritePart(id, sx, sy, sw, sh, x, y, w, h) {
      const s = typeof id === "string" ? (nativeGlobal.sprites && nativeGlobal.sprites[id]) : id;
      if (!s) { eng.logUnknown(`Unknown sprite: '${toStr(id)}'`); return; }
      applyAlpha();
      nativeScreen.drawSpritePart(s, sx, sy, sw, sh, wx(x), wy(y), ws(w), ws(h));
    },
    outlineRect(x, y, w, h, color) { applyAlpha(); nativeScreen.drawRect(wx(x), wy(y), ws(w), ws(h), shapeColor(color)); },
    outlineRound(x, y, w, h, roundness, color) {
      applyAlpha();
      const r = (roundness || 0) * Math.min(ws(w), ws(h));
      nativeScreen.drawRoundRect(wx(x), wy(y), ws(w), ws(h), r, shapeColor(color));
    },
    outlineCircle(x, y, r, color) { applyAlpha(); nativeScreen.drawArc(wx(x), wy(y), ws(r), 0, 360, false, shapeColor(color)); },
    outlineTriangle(x1, y1, x2, y2, x3, y3, color) {
      applyAlpha();
      nativeScreen.drawPolygon(wx(x1), wy(y1), wx(x2), wy(y2), wx(x3), wy(y3), shapeColor(color));
    },
    textOutline(t, x, y, size, color) {
      applyAlpha();
      nativeScreen.drawTextOutline(toStr(t), wx(x), wy(y), ws(size), shapeColor(color));
    },
    textWidth(t, size) { return nativeScreen.textWidth(toStr(t), ws(size)); },
    font(name) { nativeScreen.setFont(name); },
    loadFont(name) { nativeScreen.loadFont(name); },
    fontReady(name) { return nativeScreen.isFontReady(name) ? 1 : 0; },
    translate(x, y) { nativeScreen.setTranslation(x, y); },
    scale(x, y) { nativeScreen.setScale(x, y == null ? x : y); },
    rotate(angle) { eng.userRotation = Number(angle) || 0; applyRotation(); },
    anchor(ax, ay) { nativeScreen.setDrawAnchor(ax, ay); },
    pixelated(on) { nativeScreen.setPixelated(on ? 1 : 0); },
    blending(mode) { nativeScreen.setBlending(mode); },
    lineWidth(w) { nativeScreen.setLineWidth(ws(w)); },
    lineDash(dash) { nativeScreen.setLineDash(dash); },
    gradient(x1, y1, x2, y2, c1, c2) { nativeScreen.setLinearGradient(wx(x1), wy(y1), wx(x2), wy(y2), c1, c2); },
    radialGradient(x, y, radius, c1, c2) { nativeScreen.setRadialGradient(wx(x), wy(y), ws(radius), c1, c2); },
    cursor(visible) { nativeScreen.setCursorVisible(!!visible); }
  };
  screen.fillRect = screen.rect;
  screen.fillCircle = screen.circle;
  eng.GLOBALS.screen = screen;

  const mouse = {};
  Object.defineProperty(mouse, "x", { get() { return wx(nativeMouse.x) + eng.camera.x; }, enumerable: true });
  Object.defineProperty(mouse, "y", { get() { return nativeMouse.y; }, enumerable: true });
  Object.defineProperty(mouse, "held", { get() { return !!nativeMouse.pressed; }, enumerable: true });
  Object.defineProperty(mouse, "hit", { get() { return eng._mouseHit; }, enumerable: true });
  Object.defineProperty(mouse, "pressed", { get() { return nativeMouse.pressed ? 1 : 0; }, enumerable: true });
  Object.defineProperty(mouse, "left", { get() { return nativeMouse.left ? 1 : 0; }, enumerable: true });
  Object.defineProperty(mouse, "right", { get() { return nativeMouse.right ? 1 : 0; }, enumerable: true });
  Object.defineProperty(mouse, "middle", { get() { return nativeMouse.middle ? 1 : 0; }, enumerable: true });
  eng.GLOBALS.mouse = mouse;

  function installEngineGlobals() {
    eng.GLOBALS.sprites = nativeGlobal.sprites;
    eng.GLOBALS.maps = nativeGlobal.maps;
    eng.GLOBALS.sounds = nativeGlobal.sounds;
    eng.GLOBALS.music = nativeGlobal.music;
    eng.GLOBALS.assets = nativeGlobal.assets;
    eng.GLOBALS.touch = nativeGlobal.touch;
    eng.GLOBALS.gamepad = nativeGlobal.gamepad;
    eng.GLOBALS.keyboard = nativeGlobal.keyboard;
    eng.GLOBALS.system = nativeGlobal.system;
    eng.GLOBALS.storage = eng.storage;
    eng.GLOBALS.fonts = nativeGlobal.fonts;
    eng.GLOBALS.audio = nativeGlobal.audio;
    eng.GLOBALS.asset_manager = nativeGlobal.asset_manager;
    eng.GLOBALS.Map = nativeGlobal.Map;
    eng.GLOBALS.Image = nativeGlobal.Image;
    eng.GLOBALS.Sprite = nativeGlobal.Sprite;
    eng.GLOBALS.Sound = nativeGlobal.Sound;
    eng.GLOBALS.PI = Math.PI;
  }
  eng.installEngineGlobals = installEngineGlobals;
  installEngineGlobals();

  eng.GLOBALS.Tiber = {
    version: "1.1",
    errors: eng.errors,
    lastError: null,
    addCommand(name, fn) { eng.customCommands[name] = fn; return null; },
    addScript(name, code) { eng.subScripts[name] = code; delete eng.subScriptCache[name]; return null; }
  };
  Object.defineProperty(eng.GLOBALS.Tiber, "state", { get() { return eng.state === undefined ? null : eng.state; }, enumerable: true });
  Object.defineProperty(eng.GLOBALS.Tiber, "frame", { get() { return eng.frameCount; }, enumerable: true });

  function resolveNamedTarget(name) {
    if (name !== null && typeof name === "object") return name;
    let v = eng.GLOBALS[name];
    if (v === null || v === undefined) {
      v = defaultObject();
      eng.GLOBALS[name] = v;
      if (eng.allObjects.indexOf(v) === -1) eng.allObjects.push(v);
    }
    return v;
  }

  function aabbOverlap(a, b) {
    const aw = (a.w || 16) / 2, ah = (a.h || 16) / 2, bw = (b.w || 16) / 2, bh = (b.h || 16) / 2;
    return Math.abs((a.x || 0) - (b.x || 0)) < aw + bw && Math.abs((a.y || 0) - (b.y || 0)) < ah + bh;
  }

  const B = eng.builtins;
  B.print = (frame, ...args) => { log("print", args.map(toStr).join("")); return null; };
  B.debug = (frame, msg) => {
    const s = toStr(msg);
    eng.errors.push({ type: "debug", msg: s, line: null });
    log("debug", s);
    return null;
  };
  B.random = (frame, a, b) => {
    if (b === undefined) return Math.floor(Math.random() * Math.max(1, a)) + 1;
    return Math.floor(Math.random() * (b - a + 1)) + a;
  };
  B.clamp = (frame, v, lo, hi) => Math.min(hi, Math.max(lo, v));
  B.wave = (frame, t, amp) => amp * Math.sin(t * 0.1);
  B.sin = (frame, a) => Math.sin(a);
  B.cos = (frame, a) => Math.cos(a);
  B.tan = (frame, a) => Math.tan(a);
  B.asin = (frame, a) => Math.asin(a);
  B.acos = (frame, a) => Math.acos(a);
  B.atan = (frame, a) => Math.atan(a);
  B.atan2 = (frame, y, x) => Math.atan2(y, x);
  B.sind = (frame, a) => Math.sin(a / 180 * Math.PI);
  B.cosd = (frame, a) => Math.cos(a / 180 * Math.PI);
  B.tand = (frame, a) => Math.tan(a / 180 * Math.PI);
  B.atan2d = (frame, y, x) => Math.atan2(y, x) * 180 / Math.PI;
  B.pow = (frame, a, b) => Math.pow(a, b);
  B.log = (frame, a) => Math.log(a);
  B.exp = (frame, a) => Math.exp(a);
  B.round = (frame, n) => Math.round(n);
  B.sign = (frame, n) => Math.sign(n);
  B.angle = (frame, x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
  B.lerp = (frame, a, b, t) => a + (b - a) * t;
  B.distance = (frame, x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const numbers = args => args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
  B.min = (frame, ...args) => { const n = numbers(args); return n.length ? Math.min(...n) : null; };
  B.max = (frame, ...args) => { const n = numbers(args); return n.length ? Math.max(...n) : null; };
  B.abs = (frame, n) => Math.abs(n);
  B.sqrt = (frame, n) => Math.sqrt(n);
  B.floor = (frame, n) => Math.floor(n);
  B.ceil = (frame, n) => Math.ceil(n);

  const BOTH_SIDES = { SHIFT_LEFT: "SHIFT_RIGHT", CONTROL_LEFT: "CONTROL_RIGHT", ALT_LEFT: "ALT_RIGHT" };
  B.key = (frame, name) => {
    const k = normKey(name);
    const kb = nativeGlobal.keyboard;
    const other = BOTH_SIDES[k];
    const hit = !!(kb.press && (kb.press[k] || (other && kb.press[other])));
    const held = !!(kb[k] || (other && kb[other]));
    return { hit: hit, held: held };
  };

  function audioLevel() { const v = eng.renderState.volume; return v === undefined ? 1 : Math.max(0, Math.min(1, v)); }
  function audioPitch() { const p = eng.renderState.pitch; return p === undefined || !(p > 0) ? 1 : p; }
  B.sfx = (frame, id) => { if (id) nativeGlobal.audio.playSound(id, audioLevel(), audioPitch(), 0, 0); return null; };
  B.tune = (frame, id) => {
    if (!id) return null;
    if (eng._music && eng._music.stop) eng._music.stop();
    eng._music = nativeGlobal.audio.playMusic(id, audioLevel(), true);
    if (eng._music && eng._music.setPosition) eng._music.setPosition(0);
    eng._musicPaused = false;
    return null;
  };
  B.silence = (frame, scope) => {
    if (eng._music && eng._music.stop) eng._music.stop();
    eng._music = null;
    eng._musicPaused = false;
    if (scope !== "music" && nativeGlobal.audio.cancelBeeps) nativeGlobal.audio.cancelBeeps();
    return null;
  };
  B.pause = (frame, scope) => {
    if (eng._music && !eng._musicPaused && eng._music.stop) { eng._music.stop(); eng._musicPaused = true; }
    return null;
  };
  B.resume = (frame, scope) => {
    if (eng._music && eng._musicPaused && eng._music.play) { eng._music.play(); eng._musicPaused = false; }
    return null;
  };

  B.register = (frame, name, x, y) => {
    const obj = defaultObject();
    obj.x = x != null ? x : 0;
    obj.y = y != null ? y : 0;
    eng.GLOBALS[name] = obj;
    eng.allObjects.push(obj);
    return obj;
  };
  B.gravity = (frame, n) => { eng.gravity = Number(n) || 0; return null; };
  B.applyPhysics = (frame, name) => {
    const o = resolveNamedTarget(name);
    o.vy = (o.vy || 0) - eng.gravity;
    o.x = (o.x || 0) + (o.vx || 0);
    o.y = (o.y || 0) + (o.vy || 0);
    return null;
  };
  B.bounce = (frame, name, axis) => {
    const o = resolveNamedTarget(name);
    const k = "v" + axis;
    o[k] = -(o[k] || 0);
    return null;
  };
  function collisionRef(frame) {
    if (frame && frame.this) return frame.this;
    return resolveNamedTarget("player");
  }
  function findTagged(ref, tag, predicate) {
    for (const o of eng.allObjects) {
      if (o === ref || o.vanished) continue;
      if (!o.tags || o.tags.indexOf(tag) === -1) continue;
      if (predicate(o)) return o;
    }
    return null;
  }
  B.collide = (frame, tag, otherTag) => {
    if (otherTag !== undefined && otherTag !== null) {
      for (const a of eng.allObjects) {
        if (a.vanished || !a.tags || a.tags.indexOf(tag) === -1) continue;
        if (findTagged(a, otherTag, o => aabbOverlap(a, o))) return a;
      }
      return null;
    }
    const ref = collisionRef(frame);
    if (!ref) return null;
    return findTagged(ref, tag, o => aabbOverlap(ref, o));
  };
  B.near = (frame, tag, dist) => {
    const ref = collisionRef(frame);
    if (!ref) return null;
    let best = null, bestD = Infinity;
    for (const o of eng.allObjects) {
      if (o === ref || o.vanished) continue;
      if (o.tags && o.tags.indexOf(tag) !== -1) {
        const d = Math.hypot((o.x || 0) - (ref.x || 0), (o.y || 0) - (ref.y || 0));
        if (d <= dist && d < bestD) { bestD = d; best = o; }
      }
    }
    return best;
  };
  eng.objectCollide = (obj, tag) => findTagged(obj, tag, o => aabbOverlap(obj, o));
  eng.objectNear = (obj, tag, dist) => B.near({ this: obj }, tag, dist);
  eng.objectTagged = (obj, tag) => !!(obj && obj.tags && obj.tags.indexOf(tag) !== -1);
  B.transit = (frame, name) => { eng.state = name; return null; };
  B.shake = (frame, intensity, frames) => {
    eng.shakeState = { intensity: Number(intensity) || 0, framesLeft: Math.max(0, Math.floor(frames)) };
    return null;
  };
  B.flash = (frame, color, opacity, frames) => {
    const fr = Math.max(1, Math.floor(frames));
    eng.flashState = { color: color, opacity: Number(opacity), framesLeft: fr, totalFrames: fr };
    return null;
  };
  const PARTICLE_COLORS = {
    fire: ["#ff6b35", "#f7931e", "#ffd23f"],
    smoke: ["#888", "#aaa", "#666"],
    spark: ["#fff", "#ffec27", "#29adff"],
    sparkle: ["#ffffff", "#bfe4ff", "#8cc0ff"],
    dust: ["#c8b89a", "#a89878", "#e0d4b8"],
    boom: ["#ffd23f", "#ff6b35", "#ffffff", "#ff3b3b"],
    hit: ["#ffffff", "#8cc0ff", "#5aa0ff"],
    hurt: ["#ff5050", "#ff8080", "#ffffff"],
    slash: ["#ffffff", "#e0e0ff"],
    spawn: ["#c084fc", "#8cc0ff", "#ffffff"],
    levelup: ["#78dc8c", "#ffd750", "#ffffff"],
    dash: ["#8cc0ff", "#ffffff"],
    coin: ["#ffd750", "#fff0a0"],
    heal: ["#ff8080", "#78dc8c"],
    ice: ["#dff4ff", "#9fd8ff", "#ffffff"],
    lava: ["#ff4800", "#ff9a00", "#ffd000"],
    void: ["#c084fc", "#6d28d9", "#1e1b4b"],
    blood: ["#b91c1c", "#7f1d1d", "#ef4444"],
    slime: ["#78dc8c", "#4fcb6e", "#dfffe8"],
    holy: ["#ffd750", "#fff4c0", "#ffffff"],
    snow: ["#ffffff", "#dff4ff"],
    magic: ["#8cc0ff", "#c084fc", "#ffffff"]
  };
  const PARTICLE_STYLE = {
    fire: { rise: 0.05 }, smoke: { rise: 0.03, size: 3 }, dust: { fall: 0.06 }, boom: { size: 2.6 },
    coin: { rise: 0.04 }, lava: { fall: 0.08, size: 2.4 }, blood: { fall: 0.1 }, ice: { fall: 0.02 },
    slime: { fall: 0.07, size: 2.4 }, holy: { rise: 0.04, size: 2.2 }, snow: { fall: 0.015, size: 1.6 }, magic: { rise: 0.02 },
    levelup: { rise: 0.05 }, heal: { rise: 0.06 }
  };
  B.emit = (frame, kind, x, y, count) => {
    const palette = PARTICLE_COLORS[kind] || ["#fff", "#ddd"];
    const n = Math.max(0, Math.floor(count));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 2;
      const style = PARTICLE_STYLE[kind] || {};
      eng.particles.push({
        x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: 20 + Math.random() * 20, maxLife: 40,
        color: palette[Math.floor(Math.random() * palette.length)],
        size: (style.size || 2) * (0.7 + Math.random() * 0.6),
        ay: (style.rise || 0) - (style.fall || 0)
      });
    }
    return null;
  };
  B.tween = (frame, name, prop, target, frames) => {
    const o = resolveNamedTarget(name);
    eng.tweens.push({ obj: o, prop: prop, from: Number(o[prop]) || 0, to: Number(target), frames: Math.max(1, Math.floor(frames)), elapsed: 0 });
    return null;
  };
  B.exists = (frame, slot) => {
    const v = eng.storage.get("tiber_save_" + slot);
    return v !== null && v !== undefined && v !== 0;
  };
  B.runScript = (frame, name) => {
    const raw = eng.subScripts[name];
    if (!raw) { eng.logUnknown(`No script registered as '${name}'`); return null; }
    let sub = eng.subScriptCache[name];
    if (!sub) {
      const pp = preprocess(raw);
      sub = { lines: pp.lines, orig: pp.orig, engine: eng, key: "sub:" + name };
      eng.subScriptCache[name] = sub;
    }
    execRange(sub, 0, sub.lines.length, makeFrame(null, null));
    return null;
  };

  function advanceTweens() {
    eng.tweens = eng.tweens.filter(tw => {
      tw.elapsed++;
      const t = Math.min(1, tw.elapsed / tw.frames);
      tw.obj[tw.prop] = tw.from + (tw.to - tw.from) * t;
      return tw.elapsed < tw.frames;
    });
  }
  function advanceParticles() {
    for (const p of eng.particles) { p.vy += p.ay || 0; p.x += p.vx; p.y += p.vy; p.life--; }
    eng.particles = eng.particles.filter(p => p.life > 0);
  }
  function drawParticles() {
    const cam = eng.frameView || { x: 0, y: 0 };
    for (const p of eng.particles) {
      nativeScreen.setAlpha(Math.max(0, Math.min(1, p.life / p.maxLife)));
      nativeScreen.fillArc((p.x || 0) - cam.x, (p.y || 0) - cam.y, p.size || 2, 0, 360, false, p.color);
    }
    nativeScreen.setAlpha(1);
  }
  function advanceScheduled() {
    const due = [];
    eng.scheduledTasks = eng.scheduledTasks.filter(t => {
      t.framesLeft--;
      if (t.framesLeft <= 0) { due.push(t); return false; }
      return true;
    });
    for (const t of due) {
      try { execRange(t.ctx, t.startIdx, t.endIdx, makeFrame(null, null)); }
      catch (e) { eng.logError(e); }
    }
  }

  function resetState() {
    eng.errored = false;
    eng.hasUpdate = false;
    eng.errors.length = 0;
    eng.GLOBALS = { screen: screen, mouse: mouse, Tiber: eng.GLOBALS.Tiber };
    installEngineGlobals();
    eng.allObjects.length = 0;
    eng.state = null;
    eng.gravity = 0;
    eng.camera.x = 0; eng.camera.y = 0;
    for (const k of Object.keys(eng.renderState)) delete eng.renderState[k];
    eng.renderState.opacity = 1; eng.renderState.scale = 1;
    eng.userRotation = 0;
    eng.everyCounters = {};
    eng.scheduledTasks.length = 0;
    eng.tweens.length = 0;
    eng.particles.length = 0;
    eng.shakeState = null;
    eng.flashState = null;
    eng.customCommands = {};
    eng.subScripts = {};
    eng.subScriptCache = {};
    eng.frameCount = 0;
    eng.spriteWarned = new Set();
    eng.warned = new Map();
    eng.currentLine = null;
    eng.currentLineCtxKey = null;
    eng.attemptDepth = 0;
    if (eng.GLOBALS.Tiber) eng.GLOBALS.Tiber.lastError = null;
  }

  function load(source, options) {
    const opts = options || {};
    const key = opts.file || "main";
    if (!opts.keep || !eng.contexts) {
      resetState();
      eng.contexts = [];
      eng.fileErrors = {};
    }
    try {
      const pp = preprocess(source);
      const ctx = { lines: pp.lines, orig: pp.orig, engine: eng, key: key };
      const at = eng.contexts.findIndex(c => c.key === key);
      if (at >= 0) eng.contexts[at] = ctx; else eng.contexts.push(ctx);
      execRange(ctx, 0, ctx.lines.length, makeFrame(null, null));
      delete eng.fileErrors[key];
      eng.errored = Object.keys(eng.fileErrors).length > 0;
      eng.hasUpdate = !!(eng.GLOBALS.update && eng.GLOBALS.update.__tiberFn);
      findScriptMode();
      return { ok: true };
    } catch (e) {
      eng.logError(e);
      eng.fileErrors[key] = true;
      eng.errored = true;
      return { ok: false, error: e.message };
    }
  }

  function findScriptMode() {
    eng.scriptMode = null;
    if (eng.hasUpdate) return;
    const blocks = [];
    for (const ctx of eng.contexts) {
      let i = 0;
      while (i < ctx.lines.length) {
        const tr = ctx.lines[i];
        if (/^during\s+(.+)\s+do\s*$/.test(tr)) {
          const end = findBlockEnd(ctx, i);
          blocks.push([ctx, i, end]);
          i = end + 1;
        } else if (isBlockOpener(tr)) {
          i = findBlockEnd(ctx, i) + 1;
        } else {
          i++;
        }
      }
    }
    if (!blocks.length) return;
    eng.scriptMode = { blocks: blocks };
    if (eng.state === null || eng.state === undefined) {
      const first = blocks[0];
      const m = /^during\s+(.+)\s+do\s*$/.exec(first[0].lines[first[1]]);
      eng.state = evaluate(parseExprFromString(m[1]), first[0], makeFrame(null, null));
    }
  }

  function runScriptMode(mode) {
    const frame = makeFrame(null, null);
    for (const b of mode.blocks) execRange(b[0], b[1], b[2] + 1, frame);
    return null;
  }

  function callFunction(name, args) {
    if (eng.errored) throw new TiberError("Program has errors");
    const fn = eng.GLOBALS[name];
    const script = (!fn || !fn.__tiberFn) && name === "update" && eng.scriptMode ? eng.scriptMode : null;
    if (!script && (!fn || !fn.__tiberFn)) return null;

    const hasDraw = !!(eng.GLOBALS.draw && eng.GLOBALS.draw.__tiberFn);
    const paintsLayer = (name === "update" && !hasDraw) || (name === "draw" && hasDraw);

    if (name === "update") {
      eng.frameCount++;
      const pressedNow = !!nativeMouse.pressed;
      eng._mouseHit = pressedNow && !eng._prevMousePressed;
      eng._prevMousePressed = pressedNow;
      advanceTweens();
      advanceParticles();
      advanceScheduled();

      let sx = 0, sy = 0;
      if (eng.shakeState && eng.shakeState.framesLeft > 0) {
        sx = (Math.random() * 2 - 1) * eng.shakeState.intensity;
        sy = (Math.random() * 2 - 1) * eng.shakeState.intensity;
        eng.shakeState.framesLeft--;
      }
      eng.shakeOffset = { x: sx, y: sy };
    }
    if (paintsLayer) {
      const off = eng.shakeOffset || { x: 0, y: 0 };
      nativeScreen.setTranslation(off.x, off.y);
      eng.frameView = null;
    }

    try {
      const result = script ? runScriptMode(script) : callFunctionValue(fn, args || [], null, { engine: eng });
      if (paintsLayer) {
        drawParticles();
        if (eng.flashState && eng.flashState.framesLeft > 0) {
          const t = eng.flashState.framesLeft / eng.flashState.totalFrames;
          nativeScreen.setAlpha(Math.max(0, Math.min(1, eng.flashState.opacity * t)));
          nativeScreen.setTranslation(0, 0);
          nativeScreen.fillRect(0, 0, nativeScreen.width * 2, nativeScreen.height * 2, eng.flashState.color);
          nativeScreen.setAlpha(1);
          eng.flashState.framesLeft--;
        }
        nativeScreen.setTranslation(0, 0);
      }
      return result;
    } catch (e) {
      eng.errored = true;
      eng.logError(e);
      if (paintsLayer) nativeScreen.setTranslation(0, 0);
      throw e;
    }
  }

  return {
    load,
    callFunction,
    isErrored: () => eng.errored,
    getErrors: () => eng.errors,
    getState: () => eng.state,
    _engine: eng
  };
}


let acorn = null;
try { acorn = require("acorn"); } catch (e) { acorn = null; }

const WORD_END = /[\w$\u0080-￿]$/, WORD_START = /^[\w$\u0080-￿]/;

function needsSpace(a, b) {
  if (WORD_END.test(a) && WORD_START.test(b)) return true;
  const x = a[a.length - 1], y = b[0];
  if ((x === "+" || x === "-") && y === x) return true;
  if (x === "/" && (y === "/" || y === "*")) return true;
  if (/\d$/.test(a) && y === ".") return true;
  if (x === "<" && y === "!") return true;
  return false;
}

function strip(src) {
  if (!acorn) return src;
  const tokens = acorn.tokenizer(src, { ecmaVersion: 2020, allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
  const out = [];
  let prevEnd = -1, prevText = "";
  for (const t of tokens) {
    const text = src.slice(t.start, t.end);
    if (prevEnd >= 0) {
      const gap = src.slice(prevEnd, t.start);
      let newline = false;
      if (/[\n\u2028\u2029]/.test(gap)) {
        const noComments = gap.replace(/\/\*[\s\S]*?\*\//g, m => (/[\n\u2028\u2029]/.test(m) ? "\n" : " ")).replace(/\/\/[^\n]*/g, "");
        newline = /[\n\u2028\u2029]/.test(noComments);
      }
      if (newline) out.push("\n");
      else if (needsSpace(prevText, text)) out.push(" ");
    }
    out.push(text);
    prevEnd = t.end;
    prevText = text;
  }
  return out.join("") + "\n";
}

function stripSafe(src) {
  try {
    const s = strip(src);
    if (acorn) acorn.parse(s, { ecmaVersion: 2020, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
    return s;
  } catch (e) { return src; }
}

module.exports = { strip, stripSafe };


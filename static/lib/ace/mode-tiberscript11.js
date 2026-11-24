define("ace/mode/tiberscript11_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text_highlight_rules"], function(require, exports, module) {
  "use strict";
  var oop = require("../lib/oop");
  var TextHighlightRules = require("./text_highlight_rules").TextHighlightRules;

  var TiberScriptHighlightRules = function() {
    var keywords = "if|then|else|elsetry|end|while|do|for|to|by|in|local|return|break|continue";
    var tiberOOP = "archetype|class|extends|data|new|this|super";
    var tiberFlow = "repeat|every|during|transit|view|alter|access|as|attempt|recover|function|schedule";
    var tiberFX = "collide|near|mark|unmark|vanish|tagged|shake|flash|emit|tween|" +
      "register|gravity|applyPhysics|bounce";
    var constants = "true|false|null|PI";
    var operators = "and|or|not";
    var supportFunctions = "print|debug|random|clamp|wave|distance|min|max|abs|sqrt|floor|ceil|" +
      "round|sign|pow|log|exp|sin|cos|tan|asin|acos|atan|atan2|sind|cosd|tand|atan2d|" +
      "angle|lerp|" +
      "key|sfx|tune|silence|pause|resume|exists|runScript";
    var supportObjects = "screen|mouse|keyboard|touch|gamepad|system|storage|" +
      "sprites|sounds|music|maps|assets|fonts|audio|player";
    var members = "clear|text|rect|fillRect|circle|fillCircle|fillRound|fillTriangle|line|sprite|" +
      "width|height|hit|held|press|pressed|left|right|middle|x|y|vx|vy|w|h|tags|vanished|val|" +
      "touching|touches|time|language|update_rate|inputs|get|set|" +
      "addCommand|addScript|errors|lastError|version|" +
      "push|removeAt|length|charAt|indexOf|startsWith|init|update|" +
      "mark|unmark|vanish|tagged|draw|collide|near";

    var tokenMap = {
      "keyword": keywords,
      "tiber.oop": tiberOOP,
      "tiber.flow": tiberFlow,
      "tiber.fx": tiberFX,
      "keyword.operator": operators,
      "constant.language": constants,
      "support.function": supportFunctions,
      "tiber.object": supportObjects,
      "tiber.brand": "Tiber"
    };

    var keywordMapper = this.createKeywordMapper(tokenMap, "identifier");
    var callMapper = this.createKeywordMapper(tokenMap, "entity.name.function");
    var brokenTokenMap = {
      "keyword": keywords,
      "tiber.oop": tiberOOP,
      "tiber.flow": tiberFlow,
      "keyword.operator": operators,
      "constant.language": constants,
      "tiber.object": supportObjects,
      "tiber.brand": "Tiber"
    };
    var brokenMapper = this.createKeywordMapper(brokenTokenMap, "identifier");

    var ARGS0 = "[^()]*";
    var ARGS1 = "(?:[^()]|\\(" + ARGS0 + "\\))*";
    var ARGS2 = "(?:[^()]|\\(" + ARGS1 + "\\))*";
    var ARGS = "(?:[^()]|\\(" + ARGS2 + "\\))*";
    var CONT = "(?:,|[-+*/%<>=]|\\band|\\bor|\\bnot)";
    var LIST_OK = "(?=\\s*\\((?:" + ARGS + "\\)|" + ARGS + CONT + "\\s*$))";
    var KEEP = "(?=\\s*\\((?:" + ARGS + "\\)|" + ARGS + CONT + "\\s*$)|\\s*[^\\s(]|\\s*$)";
    var BROKEN = "(?=\\s*\\()";

    var objectGroup = "(" + supportObjects + ")";
    var memberGroup = "(" + members + ")";
    var nameGroup = "([a-zA-Z_$][a-zA-Z0-9_$]*)";

    this.$rules = {
      start: [
        {
          token: "comment",
          regex: "\\/\\/.*$"
        },
        {
          token: "comment",
          regex: "\\/\\*",
          next: "comment"
        },
        {
          token: "tiber.color",
          regex: '"#(?:[0-9a-fA-F]{3,8})"'
        },
        {
          token: "tiber.color",
          regex: "'#(?:[0-9a-fA-F]{3,8})'"
        },
        {
          token: "string",
          regex: '"(?:[^\\\\]|\\\\.)*?"'
        },
        {
          token: "string",
          regex: "'(?:[^\\\\]|\\\\.)*?'"
        },
        {
          token: "constant.numeric",
          regex: "\\b\\d+(?:\\.\\d+)?\\b"
        },
        {
          token: [ "tiber.brand", "punctuation.operator", "tiber.builtin" ],
          regex: "\\b(Tiber)(\\.)" + nameGroup + "\\b"
        },
        {
          token: [ "tiber.object", "punctuation.operator", "tiber.builtin" ],
          regex: "\\b" + objectGroup + "(\\.)" + memberGroup + "\\b" + KEEP
        },
        {
          token: [ "tiber.object", "punctuation.operator", "identifier" ],
          regex: "\\b" + objectGroup + "(\\.)" + memberGroup + "\\b"
        },
        {
          token: [ "tiber.object", "punctuation.operator", "tiber.member" ],
          regex: "\\b" + objectGroup + "(\\.)" + nameGroup + "\\b" + KEEP
        },
        {
          token: [ "tiber.object", "punctuation.operator", "identifier" ],
          regex: "\\b" + objectGroup + "(\\.)" + nameGroup + "\\b"
        },
        {
          token: [ "punctuation.operator", "tiber.builtin" ],
          regex: "(\\.)" + memberGroup + "\\b" + KEEP
        },
        {
          token: [ "punctuation.operator", "identifier" ],
          regex: "(\\.)" + memberGroup + "\\b"
        },
        {
          token: [ "punctuation.operator", "tiber.member" ],
          regex: "(\\.)" + nameGroup + "\\b" + KEEP
        },
        {
          token: [ "punctuation.operator", "identifier" ],
          regex: "(\\.)" + nameGroup + "\\b"
        },
        {
          token: callMapper,
          regex: "[a-zA-Z_$][a-zA-Z0-9_$]*" + LIST_OK
        },
        {
          token: brokenMapper,
          regex: "[a-zA-Z_$][a-zA-Z0-9_$]*" + BROKEN
        },
        {
          token: keywordMapper,
          regex: "[a-zA-Z_$][a-zA-Z0-9_$]*\\b"
        },
        {
          token: "keyword.operator",
          regex: "\\+=|\\-=|\\*=|\\/=|%=|==|!=|<=|>=|\\+|\\-|\\*|\\/|%|<|>|="
        },
        {
          token: "paren.lparen",
          regex: "[\\[\\(\\{]"
        },
        {
          token: "paren.rparen",
          regex: "[\\]\\)\\}]"
        },
        {
          token: "punctuation.operator",
          regex: "[,\\.]"
        },
        {
          token: "text",
          regex: "\\s+"
        }
      ],
      comment: [
        {
          token: "comment",
          regex: "\\*\\/",
          next: "start"
        },
        {
          defaultToken: "comment"
        }
      ]
    };
    this.normalizeRules();
  };
  oop.inherits(TiberScriptHighlightRules, TextHighlightRules);
  exports.TiberScriptHighlightRules = TiberScriptHighlightRules;
});

define("ace/mode/folding/tiberscript11", ["require", "exports", "module", "ace/lib/oop", "ace/mode/folding/fold_mode", "ace/range", "ace/token_iterator"], function(require, exports, module) {
  "use strict";
  var oop = require("../../lib/oop");
  var BaseFoldMode = require("./fold_mode").FoldMode;
  var Range = require("../../range").Range;
  var TokenIterator = require("../../token_iterator").TokenIterator;

  var FoldMode = exports.FoldMode = function() {};
  oop.inherits(FoldMode, BaseFoldMode);

  function isKeywordLike(type) {
    return type === "keyword" || type === "tiber.oop" || type === "tiber.flow" || type === "tiber.fx";
  }

  (function() {
    this.foldingStartMarker = /\b(function|then|do|archetype|class|data|attempt)\b\s*$|{\s*$/;
    this.foldingStopMarker = /\bend\b|^\s*}/;

    this.getFoldWidget = function(session, foldStyle, row) {
      var line = session.getLine(row);
      var isStart = this.foldingStartMarker.test(line);
      var isEnd = this.foldingStopMarker.test(line);
      if (isStart && !isEnd) {
        var match = line.match(this.foldingStartMarker);
        if (match[1]) {
          if (isKeywordLike(session.getTokenAt(row, match.index + 1).type)) return "start";
        } else {
          return "start";
        }
      }
      if (foldStyle !== "markbeginend" || !isEnd || (isStart && isEnd)) return "";
      var match = line.match(this.foldingStopMarker);
      if (match[0] === "end") {
        if (isKeywordLike(session.getTokenAt(row, match.index + 1).type)) return "end";
      } else {
        return "end";
      }
    };

    this.getFoldWidgetRange = function(session, foldStyle, row) {
      var line = session.doc.getLine(row);
      var match = this.foldingStartMarker.exec(line);
      if (match) {
        return this.tiberscriptBlock(session, row, match.index + 1);
      }
      match = this.foldingStopMarker.exec(line);
      if (match) {
        return match[0] === "end" && isKeywordLike(session.getTokenAt(row, match.index + 1).type)
          ? this.tiberscriptBlock(session, row, match.index + 1)
          : this.openingBracketBlock(session, "{", row, match.index);
      }
    };

    this.tiberscriptBlock = function(session, row, column) {
      var iterator = new TokenIterator(session, row, column);
      var openers = { "function": 1, "then": 1, "do": 1, "attempt": 1, "elsetry": -1, "end": -1 };
      var current = iterator.getCurrentToken();
      if (!current || !isKeywordLike(current.type)) return;
      var stack = [current.value];
      var direction = openers[current.value];
      if (!direction) return;
      var startRow = row;
      iterator.step = direction === -1 ? iterator.stepBackward : iterator.stepForward;
      while (current = iterator.step()) {
        if (!isKeywordLike(current.type)) continue;
        var delta = direction * openers[current.value];
        if (delta > 0) {
          stack.unshift(current.value);
        } else if (delta <= 0) {
          stack.shift();
          if (!stack.length) break;
        }
      }
      if (!current) return null;
      var endRow = iterator.getCurrentTokenRow();
      return direction === -1
        ? new Range(endRow, session.getLine(endRow).length, startRow, session.getLine(startRow).length)
        : new Range(startRow, session.getLine(startRow).length, endRow, iterator.getCurrentTokenColumn());
    };
  }).call(FoldMode.prototype);
});

define("ace/mode/tiberscript11", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/tiberscript11_highlight_rules", "ace/mode/folding/tiberscript11", "ace/range", "ace/worker/worker_client"], function(require, exports, module) {
  "use strict";
  var oop = require("../lib/oop");
  var TextMode = require("./text").Mode;
  var TiberScriptHighlightRules = require("./tiberscript11_highlight_rules").TiberScriptHighlightRules;
  var FoldMode = require("./folding/tiberscript11").FoldMode;
  var Range = require("../range").Range;

  var Mode = function() {
    this.HighlightRules = TiberScriptHighlightRules;
    this.foldingRules = new FoldMode();
    this.$behaviour = this.$defaultBehaviour;
  };
  oop.inherits(Mode, TextMode);

  (function() {
    this.lineCommentStart = "//";
    this.blockComment = { start: "//", end: "\n" };

    var indentKeywords = {
      "function": 1, "then": 1, "do": 1, "archetype": 1, "class": 1, "data": 1,
      "end": -1
    };
    var outdentKeywords = ["else", "elsetry", "recover", "end"];

    function isKeywordLike(type) {
      return type === "keyword" || type === "tiber.oop" || type === "tiber.flow" || type === "tiber.fx";
    }

    function computeIndentDelta(tokens) {
      var delta = 0;
      for (var i = 0; i < tokens.length; i++) {
        var token = tokens[i];
        if (isKeywordLike(token.type)) {
          if (token.value in indentKeywords) delta += indentKeywords[token.value];
        } else if (token.type === "paren.lparen") {
          delta += token.value.length;
        } else if (token.type === "paren.rparen") {
          delta -= token.value.length;
        }
      }
      return delta < 0 ? -1 : delta > 0 ? 1 : 0;
    }

    this.getNextLineIndent = function(state, line, tab) {
      var indent = this.$getIndent(line);
      var tokenizedLine = this.getTokenizer().getLineTokens(line, state);
      var tokens = tokenizedLine.tokens;
      var delta = state === "start" ? computeIndentDelta(tokens) : 0;
      if (delta > 0) {
        return indent + tab;
      } else if (delta < 0 && indent.substr(indent.length - tab.length) === tab && !this.checkOutdent(state, line, "\n")) {
        return indent.substr(0, indent.length - tab.length);
      }
      return indent;
    };

    this.checkOutdent = function(state, line, input) {
      if (input !== "\n" && input !== "\r" && input !== "\r\n") return false;
      if (line.match(/^\s*[\)\}\]]$/)) return true;
      var tokens = this.getTokenizer().getLineTokens(line.trim(), state).tokens;
      if (!tokens || !tokens.length) return false;
      return isKeywordLike(tokens[0].type) && outdentKeywords.indexOf(tokens[0].value) !== -1;
    };

    this.autoOutdent = function(state, session, row) {
      var line = session.getLine(row);
      var indent = line.match(/^\s*/)[0].length;
      if (!indent || !row) return;
      var range = this.foldingRules.tiberscriptBlock(session, row, indent + 1);
      if (!range || range.start.row === row) return;
      var targetIndent = this.$getIndent(session.getLine(range.start.row));
      if (targetIndent.length !== indent) {
        session.replace(new Range(row, 0, row, indent), targetIndent);
        session.outdentRows(new Range(row + 1, 0, row + 1, 0));
      }
    };

    this.$id = "ace/mode/tiberscript11";
  }).call(Mode.prototype);

  exports.Mode = Mode;
});

(function() {
  window.require(["ace/mode/tiberscript11"], function(m) {
    if (typeof module === "object" && typeof exports === "object" && module) {
      module.exports = m;
    }
  });
})();


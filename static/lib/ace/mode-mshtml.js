ace.define("ace/mode/mshtml_highlight_rules", [ "require", "exports", "module", "ace/lib/oop", "ace/mode/html_highlight_rules" ], function(require, exports, module) {
  "use strict";
  var oop = require("../lib/oop");
  var HtmlHighlightRules = require("./html_highlight_rules").HtmlHighlightRules;

  var MsHtmlHighlightRules = function() {
    HtmlHighlightRules.call(this);

    this.$rules.start.unshift({
      token: [ "doctype.punct", "doctype.keyword", "text", "doctype.name", "doctype.extra", "doctype.punct" ],
      regex: "(<!)([dD][oO][cC][tT][yY][pP][eE])(\\s+)([^\\s>]+)([^>]*)(>)"
    }, {
      token: [ "doctype.punct", "doctype.keyword", "doctype.extra", "doctype.punct" ],
      regex: "(<!)([dD][oO][cC][tT][yY][pP][eE])([^>]*)(>)"
    });

    this.normalizeRules();
  };
  oop.inherits(MsHtmlHighlightRules, HtmlHighlightRules);

  exports.MsHtmlHighlightRules = MsHtmlHighlightRules;
});

ace.define("ace/mode/mshtml", [ "require", "exports", "module", "ace/lib/oop", "ace/mode/html", "ace/mode/mshtml_highlight_rules" ], function(require, exports, module) {
  "use strict";
  var oop = require("../lib/oop");
  var HtmlMode = require("./html").Mode;
  var MsHtmlHighlightRules = require("./mshtml_highlight_rules").MsHtmlHighlightRules;

  var Mode = function(options) {
    HtmlMode.call(this, options);
    this.HighlightRules = MsHtmlHighlightRules;
  };
  oop.inherits(Mode, HtmlMode);

  (function() {
    this.$id = "ace/mode/mshtml";
  }).call(Mode.prototype);

  exports.Mode = Mode;
});


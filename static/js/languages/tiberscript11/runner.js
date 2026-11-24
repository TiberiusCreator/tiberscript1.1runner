this.Runner = (function() {
  function Runner(microvm) {
    this.microvm = microvm;
  }

  Runner.prototype.init = function() {
    this.initialized = true;
    return this.engine = createTiberEngine({
      global: this.microvm.context.global,
      onLog: (function(_this) {
        return function(type, text, meta) {
          if (type === "print" || type === "debug") {
            return _this.microvm.context.meta.print(text);
          } else if (type === "warn") {
            if (meta != null ? meta.repeat : void 0) {
              return;
            }
            return _this.microvm.context.meta.print("Warning: " + text);
          }
        };
      })(this),
      onLocationError: (function(_this) {
        return function(loc) {
          return _this.microvm.context.location = loc;
        };
      })(this)
    });
  };

  Runner.prototype.run = function(program, name, callback) {
    var result;
    if (name == null) {
      name = "";
    }
    if (!this.initialized) {
      this.init();
    }
    result = this.engine.load(program, {
      file: name || "main",
      keep: this.loaded_once === true
    });
    this.loaded_once = true;
    if (!result.ok) {
      throw result.error || "TiberScript error";
    }
    return null;
  };

  Runner.prototype.keepsDrawing = function() {
    return true;
  };

  Runner.prototype.call = function(name, args) {
    var err, message;
    if (args == null) {
      args = [];
    }
    if (!this.initialized) {
      this.init();
    }
    try {
      return this.engine.callFunction(name, args);
    } catch (error) {
      err = error;
      message = (err != null) && (err.message != null) ? err.message : String(err);
      throw message;
    }
  };

  Runner.prototype.getFunctionSource = function(name) {
    var fn;
    if (this.engine == null) {
      return null;
    }
    fn = this.engine._engine.GLOBALS[name];
    if ((fn == null) || !fn.__tiberFn) {
      return null;
    }
    return fn.ctx.lines.slice(fn.startIdx, fn.endIdx).join("\n");
  };

  Runner.prototype.toString = function(obj) {
    if (obj != null) {
      if (typeof obj === "object") {
        if (Array.isArray(obj)) {
          return "[" + obj.map(((function(_this) {
            return function(o) {
              return _this.toString(o);
            };
          })(this))).join(", ") + "]";
        } else {
          return "[object]";
        }
      } else {
        return String(obj);
      }
    } else {
      return "null";
    }
  };

  return Runner;

})();

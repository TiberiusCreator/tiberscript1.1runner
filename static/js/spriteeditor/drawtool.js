var extend = function(child, parent) { for (var key in parent) { if (hasProp.call(parent, key)) child[key] = parent[key]; } function ctor() { this.constructor = child; } ctor.prototype = parent.prototype; child.prototype = new ctor(); child.__super__ = parent.prototype; return child; },
  hasProp = {}.hasOwnProperty;

this.DrawTool = (function() {
  function DrawTool(name1, icon1) {
    this.name = name1;
    this.icon = icon1;
    this.parameters = {};
    this.hsymmetry = false;
    this.vsymmetry = false;
    this.tile = true;
  }

  DrawTool.prototype.getSize = function(sprite) {
    var size;
    if (this.parameters["Size"]) {
      size = Math.min(sprite.width - 1, sprite.height - 1, 99) * this.parameters["Size"].value / 100;
      size = 1 + Math.floor(size);
      return size;
    } else {
      return 1;
    }
  };

  DrawTool.prototype.getRoundness = function() {
    if (this.shape === "round") {
      return 1;
    } else {
      return 0;
    }
  };

  DrawTool.prototype.start = function(sprite, x, y, button, shiftkey) {
    this.pixels = {};
    if (!shiftkey) {
      this.last_x = x;
      this.last_y = y;
    }
    return this.move(sprite, x, y, button);
  };

  DrawTool.prototype.move = function(sprite, x, y, button, pass) {
    var d, i, k, ref1, xx, yy;
    if (pass == null) {
      pass = 0;
    }
    if (Math.abs(x - this.last_x) < 2 && Math.abs(y - this.last_y) < 2) {
      this.domove(sprite, x, y, button, pass);
    } else {
      d = Math.max(Math.abs(x - this.last_x), Math.abs(y - this.last_y));
      for (i = k = 1, ref1 = d; k <= ref1; i = k += 1) {
        xx = Math.round(this.last_x + (x - this.last_x) * i / d);
        yy = Math.round(this.last_y + (y - this.last_y) * i / d);
        this.domove(sprite, xx, yy, button, pass);
      }
    }
    this.last_x = x;
    return this.last_y = y;
  };

  DrawTool.prototype.domove = function(sprite, x, y, button, pass) {
    var d, d1, d2, di, dj, dn, i, ii, j, jj, k, m, nx, ny, r2, ref1, ref2, results, roundness, size, xx, yy;
    if (pass == null) {
      pass = 0;
    }
    size = this.getSize(sprite);
    dn = size % 2 === 0 ? 1 : 0;
    if (pass < 1 && this.vsymmetry) {
      nx = sprite.width - 1 - x - dn;
      this.domove(sprite, nx, y, button, 1);
    }
    if (pass < 2 && this.hsymmetry) {
      ny = sprite.height - 1 - y - dn;
      this.domove(sprite, x, ny, button, 2);
    }
    d = (size - 1) / 2;
    d1 = Math.ceil(-d);
    d2 = Math.ceil(d);
    m = (d1 + d2) / 2;
    roundness = this.getRoundness();
    r2 = (d + .5) * (d + .5);
    r2 *= 1 + (1 - roundness);
    results = [];
    for (i = k = ref1 = d1, ref2 = d2; k <= ref2; i = k += 1) {
      results.push((function() {
        var l, ref3, ref4, results1;
        results1 = [];
        for (j = l = ref3 = d1, ref4 = d2; l <= ref4; j = l += 1) {
          di = i - m;
          dj = j - m;
          if (di * di + dj * dj > r2) {
            continue;
          }
          xx = x + i;
          yy = y + j;
          if (this.tile) {
            results1.push((function() {
              var o, results2;
              results2 = [];
              for (ii = o = -1; o <= 1; ii = o += 1) {
                results2.push((function() {
                  var q, results3;
                  results3 = [];
                  for (jj = q = -1; q <= 1; jj = q += 1) {
                    results3.push(this.preprocessPixel(sprite, xx + ii * sprite.width, yy + jj * sprite.height, button));
                  }
                  return results3;
                }).call(this));
              }
              return results2;
            }).call(this));
          } else {
            results1.push(this.preprocessPixel(sprite, xx, yy, button));
          }
        }
        return results1;
      }).call(this));
    }
    return results;
  };

  DrawTool.prototype.preprocessPixel = function(sprite, x, y, button) {
    if (x < 0 || x >= sprite.width || y < 0 || y >= sprite.height) {
      return;
    }
    if (this.pixels[x + "-" + y] == null) {
      this.pixels[x + "-" + y] = true;
      return this.processPixel(sprite, x, y, button);
    }
  };

  DrawTool.prototype.processPixel = function(sprite, x, y) {};

  DrawTool.tools = [];

  return DrawTool;

})();

this.PencilTool = (function(superClass) {
  extend(PencilTool, superClass);

  function PencilTool() {
    PencilTool.__super__.constructor.call(this, "Pencil", "fa-pencil-alt");
    this.parameters["Size"] = {
      type: "size_shape",
      value: 0
    };
    this.parameters["Opacity"] = {
      type: "range",
      value: 100
    };
    this.parameters["Pixel perfect"] = {
      type: "check",
      value: false,
      title: "Takes out the doubled corner pixels of 1-pixel lines as you draw"
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  PencilTool.prototype.start = function(sprite, x, y, button, shiftkey) {
    this.path = [];
    this.snapshot = null;
    if (this.parameters["Pixel perfect"].value && this.getSize(sprite) === 1) {
      this.snapshot = sprite.getContext().getImageData(0, 0, sprite.width, sprite.height);
    }
    return PencilTool.__super__.start.call(this, sprite, x, y, button, shiftkey);
  };

  PencilTool.prototype.domove = function(sprite, x, y, button, pass) {
    var a, b, c, last, n;
    if (pass == null) {
      pass = 0;
    }
    PencilTool.__super__.domove.call(this, sprite, x, y, button, pass);
    if ((this.snapshot == null) || pass !== 0) {
      return;
    }
    last = this.path[this.path.length - 1];
    if ((last != null) && last[0] === x && last[1] === y) {
      return;
    }
    this.path.push([x, y]);
    n = this.path.length;
    if (n < 3) {
      return;
    }
    a = this.path[n - 3];
    b = this.path[n - 2];
    c = this.path[n - 1];
    if (Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1 && (b[0] === a[0] || b[1] === a[1])) {
      this.unpaint(sprite, b[0], b[1]);
      return this.path.splice(n - 2, 1);
    }
  };

  PencilTool.prototype.unpaint = function(sprite, x, y) {
    var c, k, len, p, px, py, spots;
    spots = [[x, y]];
    if (this.vsymmetry) {
      spots.push([sprite.width - 1 - x, y]);
    }
    if (this.hsymmetry) {
      spots.push([x, sprite.height - 1 - y]);
    }
    if (this.vsymmetry && this.hsymmetry) {
      spots.push([sprite.width - 1 - x, sprite.height - 1 - y]);
    }
    c = sprite.getContext();
    for (k = 0, len = spots.length; k < len; k++) {
      p = spots[k];
      px = (p[0] + sprite.width) % sprite.width;
      py = (p[1] + sprite.height) % sprite.height;
      c.putImageData(this.snapshot, 0, 0, px, py, 1, 1);
      delete this.pixels[px + "-" + py];
    }
  };

  PencilTool.prototype.processPixel = function(sprite, x, y, button) {
    var c;
    if (button === 2) {
      return sprite.erasePixel(x, y, this.parameters["Opacity"].value / 100);
    } else {
      c = sprite.getContext();
      c.globalAlpha = this.parameters["Opacity"].value / 100;
      c.fillStyle = this.parameters["Color"].value;
      c.fillRect(x, y, 1, 1);
      return c.globalAlpha = 1;
    }
  };

  return PencilTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.PencilTool());

this.EraserTool = (function(superClass) {
  extend(EraserTool, superClass);

  function EraserTool() {
    EraserTool.__super__.constructor.call(this, "Eraser", "fa-eraser");
    this.parameters["Size"] = {
      type: "size_shape",
      value: 0
    };
    this.parameters["Opacity"] = {
      type: "range",
      value: 100
    };
  }

  EraserTool.prototype.processPixel = function(sprite, x, y) {
    return sprite.erasePixel(x, y, this.parameters["Opacity"].value / 100);
  };

  return EraserTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.EraserTool());

this.FillTool = (function(superClass) {
  extend(FillTool, superClass);

  function FillTool() {
    FillTool.__super__.constructor.call(this, "Fill", "fa-fill-drip");
    this.parameters["Threshold"] = {
      type: "range",
      value: 0
    };
    this.parameters["Opacity"] = {
      type: "range",
      value: 100
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  FillTool.prototype.start = function(sprite, x, y) {
    var alpha, c, check, data, fill, index, list, p, ref, table, threshold;
    if (x < 0 || y < 0 || x >= sprite.width || y >= sprite.height) {
      return;
    }
    threshold = this.parameters["Threshold"].value / 100 * 255 + 1;
    alpha = this.parameters["Opacity"].value / 100;
    c = sprite.getContext();
    ref = c.getImageData(x, y, 1, 1);
    data = c.getImageData(0, 0, sprite.width, sprite.height);
    c.clearRect(x, y, 1, 1);
    c.globalAlpha = alpha;
    c.fillStyle = this.parameters["Color"].value;
    c.fillRect(x, y, 1, 1);
    c.globalAlpha = 1;
    fill = c.getImageData(x, y, 1, 1);
    list = [[x, y]];
    table = {};
    table[x + "-" + y] = true;
    check = function(x, y) {
      var da, db, dg, dr, index;
      if (x < 0 || y < 0 || x >= sprite.width || y >= sprite.height) {
        return false;
      }
      if (table[x + "-" + y]) {
        return false;
      }
      index = 4 * (x + y * sprite.width);
      dr = Math.abs(data.data[index] - ref.data[0]);
      dg = Math.abs(data.data[index + 1] - ref.data[1]);
      db = Math.abs(data.data[index + 2] - ref.data[2]);
      da = Math.abs(data.data[index + 3] - ref.data[3]);
      return Math.max(dr, dg, db, da) < threshold;
    };
    while (list.length > 0) {
      p = list.splice(0, 1)[0];
      x = p[0];
      y = p[1];
      index = 4 * (x + y * sprite.width);
      data.data[index] = fill.data[0];
      data.data[index + 1] = fill.data[1];
      data.data[index + 2] = fill.data[2];
      data.data[index + 3] = fill.data[3];
      if (check(x - 1, y)) {
        table[(x - 1) + "-" + y] = true;
        list.push([x - 1, y]);
      }
      if (check(x + 1, y)) {
        table[(x + 1) + "-" + y] = true;
        list.push([x + 1, y]);
      }
      if (check(x, y - 1)) {
        table[x + "-" + (y - 1)] = true;
        list.push([x, y - 1]);
      }
      if (check(x, y + 1)) {
        table[x + "-" + (y + 1)] = true;
        list.push([x, y + 1]);
      }
    }
    c.putImageData(data, 0, 0);
  };

  FillTool.prototype.move = function(sprite, x, y) {};

  return FillTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.FillTool());

this.ShapeTool = (function(superClass) {
  extend(ShapeTool, superClass);

  function ShapeTool(name, icon, fill) {
    ShapeTool.__super__.constructor.call(this, name, icon);
    this.parameters["Size"] = {
      type: "size_shape",
      value: 0
    };
    if (fill) {
      this.parameters["Filled"] = {
        type: "check",
        value: false
      };
    }
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  ShapeTool.prototype.start = function(sprite, x, y, button, shiftkey) {
    this.sx = x;
    this.sy = y;
    this.button = button;
    this.snapshot = sprite.getContext().getImageData(0, 0, sprite.width, sprite.height);
    return this.drawShape(sprite, x, y);
  };

  ShapeTool.prototype.move = function(sprite, x, y, button) {
    if (this.snapshot == null) {
      return;
    }
    return this.drawShape(sprite, x, y);
  };

  ShapeTool.prototype.end = function() {
    return this.snapshot = null;
  };

  ShapeTool.prototype.drawShape = function(sprite, x, y) {
    var d, dx, dy, k, len, p, ref1;
    sprite.getContext().putImageData(this.snapshot, 0, 0);
    this.pixels = {};
    if (this.shift_key) {
      dx = x - this.sx;
      dy = y - this.sy;
      if (this.square) {
        d = Math.max(Math.abs(dx), Math.abs(dy));
        x = this.sx + (dx < 0 ? -d : d);
        y = this.sy + (dy < 0 ? -d : d);
      } else {
        if (Math.abs(dx) > 2 * Math.abs(dy)) {
          y = this.sy;
        } else if (Math.abs(dy) > 2 * Math.abs(dx)) {
          x = this.sx;
        } else {
          d = Math.max(Math.abs(dx), Math.abs(dy));
          x = this.sx + (dx < 0 ? -d : d);
          y = this.sy + (dy < 0 ? -d : d);
        }
      }
    }
    ref1 = this.points(this.sx, this.sy, x, y);
    for (k = 0, len = ref1.length; k < len; k++) {
      p = ref1[k];
      DrawTool.prototype.domove.call(this, sprite, p[0], p[1], this.button, 0);
    }
  };

  ShapeTool.prototype.processPixel = function(sprite, x, y, button) {
    var c;
    if (button === 2) {
      return sprite.erasePixel(x, y, 1);
    } else {
      c = sprite.getContext();
      c.fillStyle = this.parameters["Color"].value;
      return c.fillRect(x, y, 1, 1);
    }
  };

  ShapeTool.prototype.filled = function() {
    return (this.parameters["Filled"] != null) && this.parameters["Filled"].value;
  };

  return ShapeTool;

})(this.DrawTool);

this.LineTool = (function(superClass) {
  extend(LineTool, superClass);

  function LineTool() {
    LineTool.__super__.constructor.call(this, "Line", "fa-slash", false);
  }

  LineTool.prototype.points = function(x0, y0, x1, y1) {
    var dx, dy, e2, err, list, sx, sy;
    list = [];
    dx = Math.abs(x1 - x0);
    dy = -Math.abs(y1 - y0);
    sx = x0 < x1 ? 1 : -1;
    sy = y0 < y1 ? 1 : -1;
    err = dx + dy;
    while (true) {
      list.push([x0, y0]);
      if (x0 === x1 && y0 === y1) {
        break;
      }
      e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return list;
  };

  return LineTool;

})(this.ShapeTool);

this.DrawTool.tools.push(new this.LineTool());

this.RectangleTool = (function(superClass) {
  extend(RectangleTool, superClass);

  function RectangleTool() {
    RectangleTool.__super__.constructor.call(this, "Rectangle", "fa-vector-square", true);
    this.icon = "fa-square";
    this.square = true;
  }

  RectangleTool.prototype.points = function(x0, y0, x1, y1) {
    var ax, ay, bottom, bx, k, l, list, ref1, ref2, ref3, ref4, x, y;
    list = [];
    ax = Math.min(x0, x1);
    bx = Math.max(x0, x1);
    ay = Math.min(y0, y1);
    bottom = Math.max(y0, y1);
    for (y = k = ref1 = ay, ref2 = bottom; k <= ref2; y = k += 1) {
      for (x = l = ref3 = ax, ref4 = bx; l <= ref4; x = l += 1) {
        if (this.filled() || x === ax || x === bx || y === ay || y === bottom) {
          list.push([x, y]);
        }
      }
    }
    return list;
  };

  return RectangleTool;

})(this.ShapeTool);

this.DrawTool.tools.push(new this.RectangleTool());

this.EllipseTool = (function(superClass) {
  extend(EllipseTool, superClass);

  function EllipseTool() {
    EllipseTool.__super__.constructor.call(this, "Ellipse", "fa-circle", true);
    this.icon = "far fa-circle";
    this.square = true;
  }

  EllipseTool.prototype.points = function(x0, y0, x1, y1) {
    var ax, ay, bottom, bx, cx, cy, inside, k, l, list, ref1, ref2, ref3, ref4, rx, ry, x, y;
    list = [];
    ax = Math.min(x0, x1);
    bx = Math.max(x0, x1);
    ay = Math.min(y0, y1);
    bottom = Math.max(y0, y1);
    cx = (ax + bx + 1) / 2;
    cy = (ay + bottom + 1) / 2;
    rx = (bx - ax + 1) / 2;
    ry = (bottom - ay + 1) / 2;
    inside = function(x, y) {
      var u, v;
      u = (x + .5 - cx) / rx;
      v = (y + .5 - cy) / ry;
      return u * u + v * v <= 1.05;
    };
    for (y = k = ref1 = ay, ref2 = bottom; k <= ref2; y = k += 1) {
      for (x = l = ref3 = ax, ref4 = bx; l <= ref4; x = l += 1) {
        if (!inside(x, y)) {
          continue;
        }
        if (this.filled() || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) {
          list.push([x, y]);
        }
      }
    }
    return list;
  };

  return EllipseTool;

})(this.ShapeTool);

this.DrawTool.tools.push(new this.EllipseTool());

this.GradientTool = (function(superClass) {
  extend(GradientTool, superClass);

  function GradientTool() {
    GradientTool.__super__.constructor.call(this, "Gradient", "fa-fill");
    this.parameters["To"] = {
      type: "choice",
      value: "darker",
      options: [
        {
          value: "darker",
          label: "Darker"
        }, {
          value: "lighter",
          label: "Lighter"
        }, {
          value: "fade",
          label: "Fade"
        }
      ]
    };
    this.parameters["Style"] = {
      type: "choice",
      value: "dither",
      options: [
        {
          value: "dither",
          label: "Dither"
        }, {
          value: "steps",
          label: "Steps"
        }, {
          value: "smooth",
          label: "Smooth"
        }
      ]
    };
    this.parameters["Area"] = {
      type: "choice",
      value: "region",
      options: [
        {
          value: "region",
          label: "Region",
          title: "the area of one colour you start on"
        }, {
          value: "all",
          label: "All"
        }
      ]
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  GradientTool.prototype.start = function(sprite, x, y) {
    var c, pix;
    if (x < 0 || y < 0 || x >= sprite.width || y >= sprite.height) {
      return;
    }
    c = sprite.getContext();
    this.snapshot = c.getImageData(0, 0, sprite.width, sprite.height);
    pix = new PixelKit.Pix(sprite.width, sprite.height, this.snapshot.data);
    this.mask = this.parameters["Area"].value === "region" ? PixelKit.flood(pix, x, y, 0, false) : null;
    this.sx = x;
    this.sy = y;
    return this.paint(sprite, x, y);
  };

  GradientTool.prototype.move = function(sprite, x, y) {
    if (this.snapshot == null) {
      return;
    }
    return this.paint(sprite, x, y);
  };

  GradientTool.prototype.end = function() {
    return this.snapshot = null;
  };

  GradientTool.prototype.paint = function(sprite, x, y) {
    var base, colors, data, dx, dy, k, l, len2, pix, ref1, ref2, style, t, x1, xx, y1, yy;
    data = new ImageData(new Uint8ClampedArray(this.snapshot.data), sprite.width, sprite.height);
    pix = new PixelKit.Pix(sprite.width, sprite.height, data.data);
    base = PixelKit.rgb(this.parameters["Color"].value);
    x1 = x === this.sx && y === this.sy ? this.sx + Math.max(1, sprite.width / 2) : x;
    y1 = x === this.sx && y === this.sy ? this.sy : y;
    style = this.parameters["Style"].value;
    switch (this.parameters["To"].value) {
      case "lighter":
        colors = PixelKit.ramp(base, 4, {
          at: 0
        });
        break;
      case "fade":
        colors = null;
        break;
      default:
        colors = PixelKit.ramp(base, 4, {
          at: 3
        }).reverse();
    }
    if (colors != null) {
      PixelKit.gradient(pix, this.mask, this.sx + .5, this.sy + .5, x1 + .5, y1 + .5, colors, {
        style: style
      });
    } else {
      dx = x1 - this.sx;
      dy = y1 - this.sy;
      len2 = Math.max(1e-6, dx * dx + dy * dy);
      for (yy = k = 0, ref1 = sprite.height - 1; k <= ref1; yy = k += 1) {
        for (xx = l = 0, ref2 = sprite.width - 1; l <= ref2; xx = l += 1) {
          if ((this.mask != null) && !this.mask[xx + yy * sprite.width]) {
            continue;
          }
          t = Math.max(0, Math.min(1, ((xx - this.sx) * dx + (yy - this.sy) * dy) / len2));
          if (style === "smooth") {
            pix.set(xx, yy, base, Math.round(255 * (1 - t)));
          } else if (style === "steps") {
            pix.set(xx, yy, base, Math.round(255 * (1 - Math.round(t * 3) / 3)));
          } else if (PixelKit.bayer(xx, yy) >= t) {
            pix.set(xx, yy, base, 255);
          } else {
            pix.clear(xx, yy);
          }
        }
      }
    }
    return sprite.getContext().putImageData(data, 0, 0);
  };

  return GradientTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.GradientTool());

this.DitherTool = (function(superClass) {
  extend(DitherTool, superClass);

  function DitherTool() {
    DitherTool.__super__.constructor.call(this, "Dither", "fa-chess-board");
    this.parameters["Size"] = {
      type: "size_shape",
      value: 20
    };
    this.parameters["Density"] = {
      type: "range",
      value: 50
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  DitherTool.prototype.processPixel = function(sprite, x, y, button) {
    var c;
    if (PixelKit.bayer(x, y) >= this.parameters["Density"].value / 100) {
      return;
    }
    if (button === 2) {
      return sprite.erasePixel(x, y, 1);
    } else {
      c = sprite.getContext();
      c.fillStyle = this.parameters["Color"].value;
      return c.fillRect(x, y, 1, 1);
    }
  };

  return DitherTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.DitherTool());

this.ShadeTool = (function(superClass) {
  extend(ShadeTool, superClass);

  function ShadeTool() {
    ShadeTool.__super__.constructor.call(this, "Shade", "fa-adjust");
    this.parameters["Mode"] = {
      type: "choice",
      value: "darken",
      options: [
        {
          value: "darken",
          label: "Darken"
        }, {
          value: "lighten",
          label: "Lighten"
        }
      ]
    };
    this.parameters["Size"] = {
      type: "size_shape",
      value: 10
    };
    this.parameters["Amount"] = {
      type: "range",
      value: 40
    };
    this.parameters["Stay in palette"] = {
      type: "check",
      value: true
    };
  }

  ShadeTool.prototype.start = function(sprite, x, y, button, shiftkey) {
    var data;
    this.palette = null;
    if (this.parameters["Stay in palette"].value) {
      data = sprite.getContext().getImageData(0, 0, sprite.width, sprite.height);
      this.palette = PixelKit.colorsOf(new PixelKit.Pix(sprite.width, sprite.height, data.data), 48);
    }
    return ShadeTool.__super__.start.call(this, sprite, x, y, button, shiftkey);
  };

  ShadeTool.prototype.processPixel = function(sprite, x, y, button) {
    var best, bestd, c, col, d, data, dir, k, l2, lab, len, p, ref1, target;
    c = sprite.getContext();
    data = c.getImageData(x, y, 1, 1);
    if (data.data[3] < 8) {
      return;
    }
    dir = this.parameters["Mode"].value === "lighten" ? 1 : -1;
    if (button === 2) {
      dir = -dir;
    }
    col = [data.data[0], data.data[1], data.data[2]];
    target = PixelKit.shade(col, dir, .02 + this.parameters["Amount"].value / 100 * .14);
    if ((this.palette != null) && this.palette.length > 1) {
      lab = PixelKit.rgbToLch(col);
      best = null;
      bestd = 1e9;
      ref1 = this.palette;
      for (k = 0, len = ref1.length; k < len; k++) {
        p = ref1[k];
        l2 = PixelKit.rgbToLch(p);
        if ((l2[0] - lab[0]) * dir <= .01) {
          continue;
        }
        d = PixelKit.distance(p, target);
        if (d < bestd) {
          bestd = d;
          best = p;
        }
      }
      if ((best != null) && bestd < .12) {
        target = best;
      }
    }
    data.data[0] = target[0];
    data.data[1] = target[1];
    data.data[2] = target[2];
    return c.putImageData(data, x, y);
  };

  return ShadeTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.ShadeTool());

this.ReplaceTool = (function(superClass) {
  extend(ReplaceTool, superClass);

  function ReplaceTool() {
    ReplaceTool.__super__.constructor.call(this, "Replace", "fa-exchange-alt");
    this.parameters["Tolerance"] = {
      type: "range",
      value: 0
    };
    this.parameters["All frames"] = {
      type: "check",
      value: false
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
  }

  ReplaceTool.prototype.start = function(sprite, x, y, button) {
    var c, data, f, frames, i, k, l, len, pix, ref, ref1, to, tol;
    if (x < 0 || y < 0 || x >= sprite.width || y >= sprite.height) {
      return;
    }
    ref = sprite.getContext().getImageData(x, y, 1, 1).data;
    to = button === 2 ? null : PixelKit.rgb(this.parameters["Color"].value);
    tol = Math.round(this.parameters["Tolerance"].value / 100 * 128);
    frames = this.parameters["All frames"].value && (sprite.sprite != null) ? sprite.sprite.frames : [sprite];
    for (k = 0, len = frames.length; k < len; k++) {
      f = frames[k];
      c = f.getContext();
      data = c.getImageData(0, 0, f.width, f.height);
      pix = new PixelKit.Pix(f.width, f.height, data.data);
      if (ref[3] < 128) {
        if (to == null) {
          continue;
        }
        for (i = l = 0, ref1 = data.data.length - 1; l <= ref1; i = l += 4) {
          if (data.data[i + 3] < 128) {
            data.data[i] = to[0];
            data.data[i + 1] = to[1];
            data.data[i + 2] = to[2];
            data.data[i + 3] = 255;
          }
        }
      } else {
        PixelKit.replaceColor(pix, [ref[0], ref[1], ref[2]], to, tol);
      }
      c.putImageData(data, 0, 0);
    }
  };

  ReplaceTool.prototype.move = function() {};

  return ReplaceTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.ReplaceTool());

this.BrightenTool = (function(superClass) {
  extend(BrightenTool, superClass);

  function BrightenTool(parent) {
    BrightenTool.__super__.constructor.call(this, "Brighten", "fa-sun");
    this.parameters = parent.parameters;
  }

  BrightenTool.prototype.processPixel = function(sprite, x, y) {
    var amount, b, c, data, db, dg, dr, g, r, v;
    amount = this.parameters["Amount"].value / 100;
    c = sprite.getContext();
    data = c.getImageData(x, y, 1, 1);
    r = data.data[0];
    g = data.data[1];
    b = data.data[2];
    v = (r + g + b) / 3;
    dr = r - v;
    dg = g - v;
    db = b - v;
    v = v * (1 + amount * .5);
    data.data[0] = Math.min(255, v + dr);
    data.data[1] = Math.min(255, v + dg);
    data.data[2] = Math.min(255, v + db);
    return c.putImageData(data, x, y);
  };

  return BrightenTool;

})(this.DrawTool);

this.DarkenTool = (function(superClass) {
  extend(DarkenTool, superClass);

  function DarkenTool(parent) {
    DarkenTool.__super__.constructor.call(this, "Darken", "fa-moon");
    this.parameters = parent.parameters;
  }

  DarkenTool.prototype.processPixel = function(sprite, x, y) {
    var amount, b, c, data, db, dg, dr, g, r, v;
    amount = this.parameters["Amount"].value / 100;
    c = sprite.getContext();
    data = c.getImageData(x, y, 1, 1);
    r = data.data[0];
    g = data.data[1];
    b = data.data[2];
    v = (r + g + b) / 3;
    dr = r - v;
    dg = g - v;
    db = b - v;
    v = v * (1 - amount * .5);
    data.data[0] = Math.max(0, v + dr);
    data.data[1] = Math.max(0, v + dg);
    data.data[2] = Math.max(0, v + db);
    return c.putImageData(data, x, y);
  };

  return DarkenTool;

})(this.DrawTool);

this.SmoothenTool = (function(superClass) {
  extend(SmoothenTool, superClass);

  function SmoothenTool(parent) {
    SmoothenTool.__super__.constructor.call(this, "Smoothen", "fa-brush");
    this.parameters = parent.parameters;
  }

  SmoothenTool.prototype.processPixel = function(sprite, x, y) {
    var amount, c, co, coef, data, i, j, k, l, ref, sum, xx, yy;
    amount = this.parameters["Amount"].value / 100;
    c = sprite.getContext();
    sum = [0, 0, 0, 0];
    coef = 0;
    ref = c.getImageData(x, y, 1, 1);
    for (i = k = -1; k <= 1; i = k += 1) {
      for (j = l = -1; l <= 1; j = l += 1) {
        xx = x + i;
        yy = y + j;
        if (xx < 0 || yy < 0 || xx >= sprite.width || yy >= sprite.height) {
          continue;
        }
        data = c.getImageData(xx, yy, 1, 1);
        co = 1 / (1 + i * i + j * j) * (1 + data.data[3]);
        coef += co;
        sum[0] += data.data[0] * co;
        sum[1] += data.data[1] * co;
        sum[2] += data.data[2] * co;
        sum[3] += data.data[3] * co;
      }
    }
    data.data[0] = sum[0] / coef * amount + (1 - amount) * ref.data[0];
    data.data[1] = sum[1] / coef * amount + (1 - amount) * ref.data[1];
    data.data[2] = sum[2] / coef * amount + (1 - amount) * ref.data[2];
    data.data[3] = sum[3] / coef * amount + (1 - amount) * ref.data[3];
    return c.putImageData(data, x, y);
  };

  return SmoothenTool;

})(this.DrawTool);

this.SharpenTool = (function(superClass) {
  extend(SharpenTool, superClass);

  function SharpenTool(parent) {
    SharpenTool.__super__.constructor.call(this, "Sharpen", "fa-adjust");
    this.parameters = parent.parameters;
  }

  SharpenTool.prototype.processPixel = function(sprite, x, y) {
    var amount, c, co, coef, data, i, j, k, l, ref, sum, xx, yy;
    amount = this.parameters["Amount"].value / 100;
    c = sprite.getContext();
    sum = [0, 0, 0, 0];
    coef = 0;
    ref = c.getImageData(x, y, 1, 1);
    for (i = k = -1; k <= 1; i = k += 1) {
      for (j = l = -1; l <= 1; j = l += 1) {
        if (i === 0 && j === 0) {
          continue;
        }
        xx = x + i;
        yy = y + j;
        if (xx < 0 || yy < 0 || xx >= sprite.width || yy >= sprite.height) {
          continue;
        }
        data = c.getImageData(xx, yy, 1, 1);
        co = 1 / (1 + i * i + j * j) * (1 + data.data[3]);
        coef += co;
        sum[0] += (ref.data[0] - data.data[0]) * co;
        sum[1] += (ref.data[1] - data.data[1]) * co;
        sum[2] += (ref.data[2] - data.data[2]) * co;
        sum[3] += (ref.data[3] - data.data[3]) * co;
      }
    }
    ref.data[0] += sum[0] / coef * amount;
    ref.data[1] += sum[1] / coef * amount;
    ref.data[2] += sum[2] / coef * amount;
    ref.data[3] += sum[3] / coef * amount;
    return c.putImageData(ref, x, y);
  };

  return SharpenTool;

})(this.DrawTool);

this.SaturationTool = (function(superClass) {
  extend(SaturationTool, superClass);

  function SaturationTool(parent) {
    SaturationTool.__super__.constructor.call(this, "Saturation", "fa-palette");
    this.parameters = parent.parameters;
  }

  SaturationTool.prototype.processPixel = function(sprite, x, y) {
    var amount, b, c, data, db, dg, dr, g, r, v;
    amount = this.parameters["Amount"].value / 100;
    amount = amount > .5 ? amount * 2 : .5 + amount;
    c = sprite.getContext();
    data = c.getImageData(x, y, 1, 1);
    r = data.data[0];
    g = data.data[1];
    b = data.data[2];
    v = (r + g + b) / 3;
    dr = r - v;
    dg = g - v;
    db = b - v;
    data.data[0] = Math.max(0, v + dr * amount);
    data.data[1] = Math.max(0, v + dg * amount);
    data.data[2] = Math.max(0, v + db * amount);
    return c.putImageData(data, x, y);
  };

  return SaturationTool;

})(this.DrawTool);

this.EnhanceTool = (function(superClass) {
  extend(EnhanceTool, superClass);

  function EnhanceTool() {
    EnhanceTool.__super__.constructor.call(this, "Enhance", "fa-magic");
    this.parameters["Tool"] = {
      type: "tool",
      set: [new BrightenTool(this), new DarkenTool(this), new SmoothenTool(this), new SharpenTool(this), new SaturationTool(this)],
      value: 0
    };
    this.parameters["Size"] = {
      type: "size_shape",
      value: 0
    };
    this.parameters["Amount"] = {
      type: "range",
      value: 50
    };
  }

  EnhanceTool.prototype.processPixel = function(sprite, x, y) {
    return this.parameters.Tool.set[this.parameters.Tool.value].processPixel(sprite, x, y);
  };

  return EnhanceTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.EnhanceTool());

this.BlockoutTool = (function(superClass) {
  extend(BlockoutTool, superClass);

  function BlockoutTool() {
    BlockoutTool.__super__.constructor.call(this, "Blockout", "fa-cubes");
    this.parameters["Shape"] = {
      type: "choice",
      value: "sphere",
      options: [
        {
          value: "box",
          icon: "fa-square",
          title: "Box (rounded by Bevel)"
        }, {
          value: "sphere",
          icon: "fa-circle",
          title: "Sphere"
        }, {
          value: "cylinder",
          icon: "fa-database",
          title: "Cylinder, standing"
        }, {
          value: "hcylinder",
          icon: "fa-grip-lines",
          title: "Cylinder, lying (a pipe)"
        }, {
          value: "capsule",
          icon: "fa-capsules",
          title: "Capsule"
        }, {
          value: "cone",
          icon: "fa-caret-up",
          title: "Cone"
        }, {
          value: "torus",
          icon: "fa-ring",
          title: "Torus (a ring)"
        }, {
          value: "pyramid",
          icon: "fa-gem",
          title: "Pyramid (facets)"
        }, {
          value: "cube",
          icon: "fa-cube",
          title: "Cube seen from above"
        }
      ]
    };
    this.parameters["Operation"] = {
      type: "choice",
      value: "add",
      options: [
        {
          value: "add",
          icon: "fa-plus",
          title: "Add"
        }, {
          value: "cut",
          icon: "fa-cut",
          title: "Cut a hole"
        }, {
          value: "carve",
          icon: "fa-minus",
          title: "Carve a dent"
        }, {
          value: "intersect",
          icon: "fa-object-group",
          title: "Keep only where it overlaps"
        }
      ]
    };
    this.parameters["Bevel"] = {
      type: "range",
      value: 40
    };
    this.parameters["Light"] = {
      type: "choice",
      value: 125,
      options: [
        {
          value: 125,
          label: "↖"
        }, {
          value: 90,
          label: "↑"
        }, {
          value: 45,
          label: "↗"
        }, {
          value: 180,
          label: "←"
        }, {
          value: 0,
          label: "→"
        }, {
          value: 225,
          label: "↙"
        }, {
          value: 270,
          label: "↓"
        }, {
          value: 315,
          label: "↘"
        }
      ]
    };
    this.parameters["Tones"] = {
      type: "range",
      min: 1,
      max: 4,
      value: 2
    };
    this.parameters["Outline"] = {
      type: "choice",
      value: "dark",
      options: [
        {
          value: "none",
          label: "None"
        }, {
          value: "dark",
          label: "Dark"
        }, {
          value: "black",
          label: "Black"
        }
      ]
    };
    this.parameters["Dither"] = {
      type: "check",
      value: false
    };
    this.parameters["Gloss"] = {
      type: "check",
      value: false
    };
    this.parameters["Shapes"] = {
      type: "actions",
      actions: [
        {
          label: "Bake",
          icon: "fa-check",
          action: "bake",
          title: "Make the shapes plain pixels (Enter)"
        }, {
          label: "Clear",
          icon: "fa-trash",
          action: "clearShapes",
          title: "Remove every shape"
        }
      ]
    };
    this.parameters["Color"] = {
      type: "color",
      value: "#FFF"
    };
    this.shapes = [];
    this.selected = null;
  }

  BlockoutTool.prototype.begin = function(frame) {
    if ((this.frame != null) && this.frame !== frame) {
      this.commit();
    }
    if (this.frame == null) {
      this.frame = frame;
      this.base = frame.getContext().getImageData(0, 0, frame.width, frame.height);
      this.shapes = [];
      return this.selected = null;
    }
  };

  BlockoutTool.prototype.hitTest = function(x, y) {
    var i, k, ref1, s;
    for (i = k = ref1 = this.shapes.length - 1; k >= 0; i = k += -1) {
      s = this.shapes[i];
      if ((s != null) && x >= s.x && y >= s.y && x < s.x + s.w && y < s.y + s.h) {
        return s;
      }
    }
    return null;
  };

  BlockoutTool.prototype.start = function(frame, x, y, button, shiftkey) {
    var corner, hit, s;
    this.begin(frame);
    hit = this.hitTest(x, y);
    if (button === 2) {
      if (hit != null) {
        this.shapes.splice(this.shapes.indexOf(hit), 1);
        if (this.selected === hit) {
          this.selected = null;
        }
        this.render();
      }
      this.drag = null;
      return;
    }
    if ((hit != null) && !this.shift_key) {
      this.selected = hit;
      corner = hit.w > 2 && hit.h > 2 && x >= hit.x + hit.w - 2 && y >= hit.y + hit.h - 2;
      this.drag = {
        mode: corner ? "resize" : "move",
        x0: x,
        y0: y,
        orig: {
          x: hit.x,
          y: hit.y,
          w: hit.w,
          h: hit.h
        }
      };
      this.syncOptions();
    } else {
      s = {
        type: this.parameters["Shape"].value,
        op: this.parameters["Operation"].value,
        x: x,
        y: y,
        w: 1,
        h: 1,
        bevel: this.parameters["Bevel"].value / 100,
        color: PixelKit.rgb(this.parameters["Color"].value)
      };
      this.shapes.push(s);
      this.selected = s;
      this.drag = {
        mode: "new",
        x0: x,
        y0: y
      };
    }
    return this.render();
  };

  BlockoutTool.prototype.move = function(frame, x, y) {
    var d, h, s, w;
    if ((this.drag == null) || (this.selected == null) || frame !== this.frame) {
      return;
    }
    s = this.selected;
    d = this.drag;
    switch (d.mode) {
      case "new":
        w = Math.abs(x - d.x0) + 1;
        h = Math.abs(y - d.y0) + 1;
        if (this.shift_key) {
          w = h = Math.max(w, h);
        }
        s.x = x < d.x0 ? d.x0 - w + 1 : d.x0;
        s.y = y < d.y0 ? d.y0 - h + 1 : d.y0;
        s.w = w;
        s.h = h;
        break;
      case "move":
        s.x = d.orig.x + x - d.x0;
        s.y = d.orig.y + y - d.y0;
        break;
      case "resize":
        s.w = Math.max(1, d.orig.w + x - d.x0);
        s.h = Math.max(1, d.orig.h + y - d.y0);
        if (this.shift_key) {
          s.w = s.h = Math.max(s.w, s.h);
        }
    }
    return this.render();
  };

  BlockoutTool.prototype.end = function() {
    return this.drag = null;
  };

  BlockoutTool.prototype.render = function() {
    var data, h, img, w;
    if ((this.frame == null) || (this.base == null)) {
      return;
    }
    w = this.frame.width;
    h = this.frame.height;
    data = new ImageData(new Uint8ClampedArray(this.base.data), w, h);
    if (this.shapes.length > 0) {
      img = PixelKit.renderBlockout(this.shapes, w, h, {
        light: this.parameters["Light"].value,
        tones: this.parameters["Tones"].value,
        outline: this.parameters["Outline"].value,
        dither: this.parameters["Dither"].value,
        gloss: this.parameters["Gloss"].value
      });
      new PixelKit.Pix(w, h, data.data).blit(img);
    }
    return this.frame.getContext().putImageData(data, 0, 0);
  };

  BlockoutTool.prototype.parameterChanged = function(key) {
    if (this.selected != null) {
      switch (key) {
        case "Shape":
          this.selected.type = this.parameters["Shape"].value;
          break;
        case "Operation":
          this.selected.op = this.parameters["Operation"].value;
          break;
        case "Bevel":
          this.selected.bevel = this.parameters["Bevel"].value / 100;
      }
    }
    if (this.frame != null) {
      this.render();
      return this.changed();
    }
  };

  BlockoutTool.prototype.colorChanged = function(color) {
    if ((this.selected != null) && (this.frame != null)) {
      this.selected.color = PixelKit.rgb(color);
      this.render();
      return this.changed();
    }
  };

  BlockoutTool.prototype.changed = function() {
    if (this.editor != null) {
      this.editor.spriteview.update();
      return this.editor.spriteChanged();
    }
  };

  BlockoutTool.prototype.syncOptions = function() {
    var k, key, len, ref1;
    if (this.selected == null) {
      return;
    }
    this.parameters["Shape"].value = this.selected.type;
    this.parameters["Operation"].value = this.selected.op;
    this.parameters["Bevel"].value = Math.round((this.selected.bevel || 0) * 100);
    ref1 = ["Shape", "Operation", "Bevel"];
    for (k = 0, len = ref1.length; k < len; k++) {
      key = ref1[k];
      if (this.parameters[key].refresh != null) {
        this.parameters[key].refresh();
      }
    }
  };

  BlockoutTool.prototype.bake = function() {
    var sprite;
    if ((this.frame != null) && this.shapes.length > 0 && (this.editor != null)) {
      sprite = this.editor.spriteview.sprite;
      if (sprite.undo == null) {
        sprite.undo = new Undo();
      }
      sprite.undo.pushState(sprite.clone());
    }
    this.commit();
    return this.changed();
  };

  BlockoutTool.prototype.clearShapes = function() {
    if (this.frame == null) {
      return;
    }
    this.shapes = [];
    this.selected = null;
    this.render();
    return this.changed();
  };

  BlockoutTool.prototype.commit = function() {
    this.frame = null;
    this.base = null;
    this.shapes = [];
    this.selected = null;
    return this.drag = null;
  };

  BlockoutTool.prototype.deactivate = function() {
    return this.commit();
  };

  BlockoutTool.prototype.reset = function() {
    return this.commit();
  };

  BlockoutTool.prototype.keyDown = function(event) {
    if (this.frame == null) {
      return false;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && (this.selected != null)) {
      this.shapes.splice(this.shapes.indexOf(this.selected), 1);
      this.selected = null;
      this.render();
      this.changed();
      return true;
    }
    if (event.key === "Enter") {
      this.bake();
      return true;
    }
    return false;
  };

  BlockoutTool.prototype.drawOverlay = function(context, wblock, hblock, view) {
    var k, len, ref1, s, sel;
    if ((this.frame == null) || view.tile || view.getFrame() !== this.frame) {
      return;
    }
    context.save();
    ref1 = this.shapes;
    for (k = 0, len = ref1.length; k < len; k++) {
      s = ref1[k];
      sel = s === this.selected;
      context.lineWidth = sel ? 2 : 1;
      context.setLineDash(sel ? [] : [3, 3]);
      context.strokeStyle = s.op === "add" ? "rgba(255,255,255,.7)" : "rgba(255,120,120,.8)";
      context.strokeRect(s.x * wblock + .5, s.y * hblock + .5, s.w * wblock - 1, s.h * hblock - 1);
      if (sel) {
        context.fillStyle = "#FFF";
        context.fillRect((s.x + s.w) * wblock - 7, (s.y + s.h) * hblock - 7, 6, 6);
      }
    }
    return context.restore();
  };

  return BlockoutTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.BlockoutTool());

this.SelectTool = (function(superClass) {
  extend(SelectTool, superClass);

  function SelectTool() {
    SelectTool.__super__.constructor.call(this, "Select", "fa-vector-square");
    this.selectiontool = true;
  }

  SelectTool.prototype.processPixel = function(sprite, x, y) {};

  return SelectTool;

})(this.DrawTool);

this.DrawTool.tools.push(new this.SelectTool());

(function () {
  "use strict";

  var svgCache = new Map();
  var imgCache = new Map();
  var pending = [];

  function visibleBox(r) { return r.width > 0.5 && r.height > 0.5; }
  function num(v) { var n = parseFloat(v); return n === n ? n : 0; }
  function transparent(c) { return !c || c === "transparent" || /rgba\([^)]*,\s*0\)$/.test(c); }

  var OWN = { canvaswrapper: 1 };
  function needed(canvas) {
    var body = document.body;
    if (!body) return false;
    if (!canvas || !canvas.isConnected) return true;
    var r = canvas.getBoundingClientRect();
    if (!visibleBox(r)) return true;
    var cs = getComputedStyle(canvas);
    if (cs.display === "none" || cs.visibility === "hidden" || num(cs.opacity) === 0) return true;
    var all = body.getElementsByTagName("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el === canvas || OWN[el.id] || el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.tagName === "LINK") continue;
      if (el.dataset && el.dataset.captureIgnore !== undefined) continue;
      if (el.contains(canvas)) continue;
      var b = el.getBoundingClientRect();
      if (!visibleBox(b) || b.right <= 0 || b.bottom <= 0 || b.left >= innerWidth || b.top >= innerHeight) continue;
      var s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || num(s.opacity) === 0) continue;
      if (s.pointerEvents === "none" && el.tagName === "CANVAS") continue;
      return true;
    }
    return false;
  }

  function loadImage(url, key, cache) {
    var got = cache.get(key);
    if (got) return got;
    got = { img: new Image(), ok: false };
    cache.set(key, got);
    got.promise = new Promise(function (resolve) {
      got.img.onload = function () { got.ok = true; resolve(); };
      got.img.onerror = function () { resolve(); };
    });
    if (!/^data:|^blob:/.test(url) && new URL(url, location.href).origin !== location.origin) got.img.crossOrigin = "anonymous";
    got.img.src = url;
    pending.push(got.promise);
    return got;
  }
  function svgImage(el, color, w, h) {
    var clone = el.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", w);
    clone.setAttribute("height", h);
    var cs = getComputedStyle(el);
    clone.style.color = color;
    if (!el.getAttribute("fill") && cs.fill && cs.fill !== "none") clone.setAttribute("fill", cs.fill);
    if (!el.getAttribute("stroke") && cs.stroke && cs.stroke !== "none") clone.setAttribute("stroke", cs.stroke);
    var src = el.querySelectorAll("*"), dst = clone.querySelectorAll("*");
    for (var i = 0; i < src.length && i < dst.length; i++) {
      var ps = getComputedStyle(src[i]);
      if (ps.fill) dst[i].setAttribute("fill", ps.fill);
      if (ps.stroke) dst[i].setAttribute("stroke", ps.stroke);
      if (ps.strokeWidth) dst[i].setAttribute("stroke-width", ps.strokeWidth);
      if (ps.opacity !== "1") dst[i].setAttribute("opacity", ps.opacity);
    }
    var text = new XMLSerializer().serializeToString(clone);
    return loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(text), text, svgCache);
  }

  function radii(cs, r) {
    var one = function (v) {
      var parts = String(v).split(" ");
      var x = parts[0].indexOf("%") > 0 ? num(parts[0]) / 100 * r.width : num(parts[0]);
      return Math.min(x, r.width / 2, r.height / 2);
    };
    return [one(cs.borderTopLeftRadius), one(cs.borderTopRightRadius), one(cs.borderBottomRightRadius), one(cs.borderBottomLeftRadius)];
  }
  function shape(ctx, x, y, w, h, rr) {
    ctx.beginPath();
    if (!rr || (!rr[0] && !rr[1] && !rr[2] && !rr[3])) { ctx.rect(x, y, w, h); return; }
    ctx.moveTo(x + rr[0], y);
    ctx.lineTo(x + w - rr[1], y);
    ctx.arcTo(x + w, y, x + w, y + rr[1], rr[1]);
    ctx.lineTo(x + w, y + h - rr[2]);
    ctx.arcTo(x + w, y + h, x + w - rr[2], y + h, rr[2]);
    ctx.lineTo(x + rr[3], y + h);
    ctx.arcTo(x, y + h, x, y + h - rr[3], rr[3]);
    ctx.lineTo(x, y + rr[0]);
    ctx.arcTo(x, y, x + rr[0], y, rr[0]);
    ctx.closePath();
  }
  function splitTop(s) {
    var out = [], depth = 0, start = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === "," && depth === 0) { out.push(s.slice(start, i).trim()); start = i + 1; }
    }
    out.push(s.slice(start).trim());
    return out;
  }
  function splitSpaces(s) {
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === " " && depth === 0) { if (cur) out.push(cur); cur = ""; } else cur += c;
    }
    if (cur) out.push(cur);
    return out;
  }
  function isColor(t) { return /^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\(|[a-z]+$)/i.test(t) && !/^(to|at|circle|ellipse|closest|farthest)/.test(t); }

  function gradient(ctx, spec, r) {
    var m = /^(repeating-)?(linear|radial)-gradient\((.*)\)$/.exec(spec);
    if (!m) return null;
    var parts = splitTop(m[3]), g, first = parts[0];
    if (m[2] === "linear") {
      var angle = 180;
      if (/deg$/.test(first)) { angle = num(first); parts.shift(); }
      else if (/turn$/.test(first)) { angle = num(first) * 360; parts.shift(); }
      else if (/^to /.test(first)) {
        var d = first.slice(3);
        angle = { top: 0, right: 90, bottom: 180, left: 270, "top right": 45, "right top": 45, "bottom right": 135, "right bottom": 135, "bottom left": 225, "left bottom": 225, "top left": 315, "left top": 315 }[d];
        if (angle === undefined) angle = 180;
        parts.shift();
      }
      var a = angle * Math.PI / 180, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      var len = Math.abs(r.w * Math.sin(a)) + Math.abs(r.h * Math.cos(a));
      g = ctx.createLinearGradient(cx - Math.sin(a) * len / 2, cy + Math.cos(a) * len / 2, cx + Math.sin(a) * len / 2, cy - Math.cos(a) * len / 2);
    } else {
      var px = r.x + r.w / 2, py = r.y + r.h / 2;
      if (!isColor(splitSpaces(first)[0])) {
        var at = /at ([^ ]+) ?([^ ]*)/.exec(first);
        if (at) {
          var pos = function (v, base, size) { return /%$/.test(v) ? base + num(v) / 100 * size : /left|top/.test(v) ? base : /right|bottom/.test(v) ? base + size : v === "center" || !v ? base + size / 2 : base + num(v); };
          px = pos(at[1], r.x, r.w); py = pos(at[2] || "center", r.y, r.h);
        }
        parts.shift();
      }
      var rad = Math.max(Math.hypot(px - r.x, py - r.y), Math.hypot(r.x + r.w - px, py - r.y), Math.hypot(px - r.x, r.y + r.h - py), Math.hypot(r.x + r.w - px, r.y + r.h - py));
      g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    }
    var stops = parts.map(function (p) {
      var toks = splitSpaces(p);
      return { color: toks[0], at: toks[1] !== undefined && /%$/.test(toks[1]) ? num(toks[1]) / 100 : null };
    }).filter(function (s) { return isColor(s.color); });
    if (!stops.length) return null;
    stops.forEach(function (s, i) {
      var at = s.at !== null ? s.at : stops.length === 1 ? 0 : i / (stops.length - 1);
      try { g.addColorStop(Math.max(0, Math.min(1, at)), s.color); } catch (e) { }
    });
    return g;
  }
  function shadows(cs) {
    if (!cs.boxShadow || cs.boxShadow === "none") return [];
    return splitTop(cs.boxShadow).map(function (s) {
      var toks = splitSpaces(s), color = "rgba(0,0,0,0.5)", lens = [], inset = false;
      toks.forEach(function (t) { if (t === "inset") inset = true; else if (/^-?[\d.]/.test(t)) lens.push(num(t)); else color = t; });
      return { inset: inset, x: lens[0] || 0, y: lens[1] || 0, blur: lens[2] || 0, spread: lens[3] || 0, color: color };
    }).filter(function (s) { return !s.inset && !transparent(s.color); });
  }
  function blurOf(cs) {
    var m = /blur\(([\d.]+)px\)/.exec(cs.filter || "");
    return m ? num(m[1]) : 0;
  }

  function paintBox(ctx, el, cs, r, scale) {
    var box = { x: r.left, y: r.top, w: r.width, h: r.height }, rr = radii(cs, r);
    var bg = cs.backgroundColor, images = cs.backgroundImage && cs.backgroundImage !== "none" ? splitTop(cs.backgroundImage) : [];
    var hasFill = !transparent(bg) || images.length;
    shadows(cs).forEach(function (s) {
      ctx.save();
      var off = 100000;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = s.blur * scale;
      ctx.shadowOffsetX = (s.x + off) * scale;
      ctx.shadowOffsetY = s.y * scale;
      ctx.fillStyle = "#000";
      shape(ctx, box.x - s.spread - off, box.y - s.spread, box.w + s.spread * 2, box.h + s.spread * 2, rr.map(function (v) { return v ? v + s.spread : 0; }));
      ctx.fill();
      ctx.restore();
    });
    if (hasFill) {
      ctx.save();
      var blur = blurOf(cs);
      if (blur && "filter" in ctx) ctx.filter = "blur(" + blur * scale + "px)";
      shape(ctx, box.x, box.y, box.w, box.h, rr);
      if (!transparent(bg)) { ctx.fillStyle = bg; ctx.fill(); }
      for (var i = images.length - 1; i >= 0; i--) {
        var spec = images[i];
        var g = gradient(ctx, spec, box);
        if (g) { ctx.fillStyle = g; ctx.fill(); continue; }
        var url = /url\(["']?(.*?)["']?\)/.exec(spec);
        if (url) {
          var im = loadImage(url[1], url[1], imgCache);
          if (im.ok) {
            ctx.save();
            ctx.clip();
            var size = cs.backgroundSize, iw = im.img.naturalWidth, ih = im.img.naturalHeight, dw = iw, dh = ih;
            if (size === "cover" || size === "contain") {
              var k = size === "cover" ? Math.max(box.w / iw, box.h / ih) : Math.min(box.w / iw, box.h / ih);
              dw = iw * k; dh = ih * k;
            } else if (/100%/.test(size)) { dw = box.w; dh = box.h; }
            var repeat = cs.backgroundRepeat.indexOf("no-repeat") < 0 && size !== "cover";
            var ox = box.x + (box.w - dw) * (/right/.test(cs.backgroundPositionX) || cs.backgroundPositionX === "100%" ? 1 : /center|50%/.test(cs.backgroundPositionX) ? 0.5 : 0);
            var oy = box.y + (box.h - dh) * (/bottom/.test(cs.backgroundPositionY) || cs.backgroundPositionY === "100%" ? 1 : /center|50%/.test(cs.backgroundPositionY) ? 0.5 : 0);
            if (repeat && dw > 1 && dh > 1) {
              for (var yy = oy - Math.ceil((oy - box.y) / dh) * dh; yy < box.y + box.h; yy += dh)
                for (var xx = ox - Math.ceil((ox - box.x) / dw) * dw; xx < box.x + box.w; xx += dw) ctx.drawImage(im.img, xx, yy, dw, dh);
            } else ctx.drawImage(im.img, ox, oy, dw, dh);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }
    var bw = [num(cs.borderTopWidth), num(cs.borderRightWidth), num(cs.borderBottomWidth), num(cs.borderLeftWidth)];
    var bc = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
    var bs = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
    var any = bw.some(function (w, i) { return w > 0 && bs[i] !== "none" && bs[i] !== "hidden" && !transparent(bc[i]); });
    if (!any) return;
    var uniform = bw[0] === bw[1] && bw[1] === bw[2] && bw[2] === bw[3] && bc[0] === bc[1] && bc[1] === bc[2] && bc[2] === bc[3];
    ctx.save();
    if (uniform) {
      ctx.strokeStyle = bc[0];
      ctx.lineWidth = bw[0];
      if (bs[0] === "dashed") ctx.setLineDash([bw[0] * 3, bw[0] * 2]);
      if (bs[0] === "dotted") ctx.setLineDash([bw[0], bw[0]]);
      shape(ctx, box.x + bw[0] / 2, box.y + bw[0] / 2, box.w - bw[0], box.h - bw[0], rr.map(function (v) { return Math.max(0, v - bw[0] / 2); }));
      ctx.stroke();
    } else {
      shape(ctx, box.x, box.y, box.w, box.h, rr);
      ctx.clip();
      if (bw[0] && !transparent(bc[0])) { ctx.fillStyle = bc[0]; ctx.fillRect(box.x, box.y, box.w, bw[0]); }
      if (bw[1] && !transparent(bc[1])) { ctx.fillStyle = bc[1]; ctx.fillRect(box.x + box.w - bw[1], box.y, bw[1], box.h); }
      if (bw[2] && !transparent(bc[2])) { ctx.fillStyle = bc[2]; ctx.fillRect(box.x, box.y + box.h - bw[2], box.w, bw[2]); }
      if (bw[3] && !transparent(bc[3])) { ctx.fillStyle = bc[3]; ctx.fillRect(box.x, box.y, bw[3], box.h); }
    }
    ctx.restore();
  }

  function fontOf(cs) {
    return (cs.fontStyle === "normal" ? "" : cs.fontStyle + " ") + (cs.fontWeight || "400") + " " + cs.fontSize + " " + cs.fontFamily;
  }
  function transformText(t, cs) {
    if (cs.textTransform === "uppercase") return t.toUpperCase();
    if (cs.textTransform === "lowercase") return t.toLowerCase();
    if (cs.textTransform === "capitalize") return t.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return t;
  }
  var range = null;
  function paintText(ctx, node, cs) {
    var text = node.nodeValue;
    if (!text || !/\S/.test(text)) return;
    if (!range) range = document.createRange();
    var color = cs.webkitTextFillColor && !transparent(cs.webkitTextFillColor) ? cs.webkitTextFillColor : cs.color;
    if (transparent(color)) return;
    ctx.save();
    ctx.font = fontOf(cs);
    ctx.fillStyle = color;
    if ("letterSpacing" in ctx && cs.letterSpacing && cs.letterSpacing !== "normal") ctx.letterSpacing = cs.letterSpacing;
    ctx.textBaseline = "alphabetic";
    var probe = ctx.measureText("Hg");
    var asc = probe.fontBoundingBoxAscent || num(cs.fontSize) * 0.8, desc = probe.fontBoundingBoxDescent || num(cs.fontSize) * 0.2;
    var pre = /^pre/.test(cs.whiteSpace);
    var re = pre ? /[^\n]+/g : /\S+/g, m;
    while ((m = re.exec(text))) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      var rects = range.getClientRects();
      if (!rects.length) continue;
      if (rects.length === 1) {
        var r = rects[0];
        if (!visibleBox(r)) continue;
        ctx.fillText(transformText(m[0], cs), r.left, r.top + (r.height - (asc + desc)) / 2 + asc);
      } else {
        var start = m.index;
        for (var i = start; i < start + m[0].length; i++) {
          range.setStart(node, i); range.setEnd(node, i + 1);
          var cr = range.getBoundingClientRect();
          if (visibleBox(cr)) ctx.fillText(transformText(text[i], cs), cr.left, cr.top + (cr.height - (asc + desc)) / 2 + asc);
        }
      }
    }
    ctx.restore();
  }
  function paintField(ctx, el, cs, r) {
    var value = el.tagName === "SELECT" ? (el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : "") : el.value;
    var placeholder = !value && el.placeholder;
    if (el.type === "checkbox" || el.type === "radio" || el.type === "range" || el.type === "color" || el.type === "hidden") return;
    if (el.type === "password") value = value.replace(/./g, "•");
    var t = value || placeholder;
    if (!t) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.left, r.top, r.width, r.height);
    ctx.clip();
    ctx.font = fontOf(cs);
    ctx.fillStyle = cs.color;
    if (placeholder) ctx.globalAlpha *= 0.5;
    var pl = num(cs.paddingLeft) + num(cs.borderLeftWidth), pt = num(cs.paddingTop) + num(cs.borderTopWidth);
    var lh = cs.lineHeight === "normal" ? num(cs.fontSize) * 1.2 : num(cs.lineHeight);
    ctx.textBaseline = "middle";
    if (el.tagName === "TEXTAREA") {
      var lines = String(t).split("\n"), y = r.top + pt + lh / 2 - el.scrollTop;
      for (var i = 0; i < lines.length && y < r.bottom; i++, y += lh) ctx.fillText(lines[i], r.left + pl, y);
    } else {
      var x = r.left + pl;
      if (cs.textAlign === "center") { ctx.textAlign = "center"; x = r.left + r.width / 2; }
      ctx.fillText(t, x, r.top + r.height / 2);
    }
    ctx.restore();
  }
  function paintReplaced(ctx, el, cs, r) {
    var tag = el.tagName;
    var bl = num(cs.borderLeftWidth) + num(cs.paddingLeft), bt = num(cs.borderTopWidth) + num(cs.paddingTop);
    var cw = r.width - bl - num(cs.borderRightWidth) - num(cs.paddingRight), ch = r.height - bt - num(cs.borderBottomWidth) - num(cs.paddingBottom);
    var x = r.left + bl, y = r.top + bt;
    try {
      if (tag === "IMG") {
        if (!el.complete || !el.naturalWidth) return;
        fitted(ctx, el, el.naturalWidth, el.naturalHeight, x, y, cw, ch, cs.objectFit);
      } else if (tag === "CANVAS") {
        if (el.width && el.height) ctx.drawImage(el, x, y, cw, ch);
      } else if (tag === "VIDEO") {
        if (el.readyState >= 2) fitted(ctx, el, el.videoWidth, el.videoHeight, x, y, cw, ch, cs.objectFit || "contain");
      } else if (tag === "svg") {
        var im = svgImage(el, cs.color, Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)));
        if (im.ok) ctx.drawImage(im.img, r.left, r.top, r.width, r.height);
      }
    } catch (e) { }
  }
  function fitted(ctx, src, iw, ih, x, y, w, h, fit) {
    if (!iw || !ih) return;
    if (fit === "cover" || fit === "contain") {
      var k = fit === "cover" ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih), dw = iw * k, dh = ih * k;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.drawImage(src, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
    } else ctx.drawImage(src, x, y, w, h);
  }

  function makesContext(cs) {
    return (cs.position !== "static" && cs.zIndex !== "auto") || num(cs.opacity) < 1 || (cs.transform && cs.transform !== "none") || (cs.filter && cs.filter !== "none") || cs.position === "fixed" || cs.position === "sticky" || cs.isolation === "isolate";
  }
  function collect(el, alpha, clips, list) {
    var cs = getComputedStyle(el);
    if (cs.display === "none") return;
    var tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK" || tag === "META" || tag === "HEAD" || tag === "TEMPLATE" || tag === "NOSCRIPT") return;
    if (el.dataset && el.dataset.captureIgnore !== undefined) return;
    var op = alpha * num(cs.opacity === "" ? 1 : cs.opacity);
    if (op <= 0.001) return;
    var item = { el: el, cs: cs, alpha: op, clips: clips, kids: [], ctx: makesContext(cs), z: cs.zIndex === "auto" ? 0 : num(cs.zIndex), positioned: cs.position !== "static" };
    list.push(item);
    if (tag === "svg" || tag === "CANVAS" || tag === "IMG" || tag === "VIDEO" || tag === "IFRAME" || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    var childClips = clips;
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
      var r = el.getBoundingClientRect();
      var bl = num(cs.borderLeftWidth), bt = num(cs.borderTopWidth);
      childClips = clips.concat([{ x: r.left + bl, y: r.top + bt, w: r.width - bl - num(cs.borderRightWidth), h: r.height - bt - num(cs.borderBottomWidth), rr: radii(cs, r) }]);
    }
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) item.kids.push({ text: n, cs: cs, alpha: op, clips: childClips });
      else if (n.nodeType === 1) collect(n, op, childClips, item.kids);
    }
  }
  function order(item, out) {
    var neg = [], flow = [], pos = [], posz = [];
    var sort = function (items) {
      items.forEach(function (k) {
        if (k.text) { flow.push(k); return; }
        if (k.ctx && k.z < 0) neg.push(k);
        else if (k.ctx && k.z > 0) posz.push(k);
        else if (k.positioned || k.ctx) pos.push(k);
        else { flow.push(k); sort(k.kids); k.flat = true; }
      });
    };
    out.push(item);
    sort(item.kids);
    var byZ = function (a, b) { return a.z - b.z; };
    neg.sort(byZ).forEach(function (k) { order(k, out); });
    flow.forEach(function (k) { if (k.text) out.push(k); else out.push({ self: k }); });
    pos.forEach(function (k) { order(k, out); });
    posz.sort(byZ).forEach(function (k) { order(k, out); });
  }

  function paintAll(ctx, scale) {
    var root = document.documentElement, body = document.body;
    var bg = getComputedStyle(root).backgroundColor;
    if (transparent(bg) && body) bg = getComputedStyle(body).backgroundColor;
    ctx.fillStyle = transparent(bg) ? "#000" : bg;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    var top = [];
    collect(body || root, 1, [], top);
    var seq = [];
    top.forEach(function (it) { order(it, seq); });
    seq.forEach(function (entry) {
      var it = entry.self || entry;
      ctx.save();
      ctx.globalAlpha = it.alpha;
      it.clips.forEach(function (c) { shape(ctx, c.x, c.y, c.w, c.h, c.rr); ctx.clip(); });
      if (it.text) paintText(ctx, it.text, it.cs);
      else if (entry.self || !entry.flat) {
        var el = it.el, cs = it.cs;
        if (cs.visibility !== "hidden") {
          var r = el.getBoundingClientRect();
          if (visibleBox(r) && !(el === body && transparent(cs.backgroundColor))) {
            if (el !== body && el !== root) paintBox(ctx, el, cs, r, scale);
            var tag = el.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") paintField(ctx, el, cs, r);
            else if (tag === "IMG" || tag === "CANVAS" || tag === "VIDEO" || tag === "svg") paintReplaced(ctx, el, cs, r);
          }
        }
      }
      ctx.restore();
    });
  }

  function paint(canvas) {
    var ctx = canvas.getContext("2d");
    var sx = canvas.width / innerWidth, sy = canvas.height / innerHeight;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    paintAll(ctx, Math.min(sx, sy));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function ready() {
    var waiting = pending.splice(0);
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.all(waiting.concat([fonts]));
  }
  function sizeFor(longSide) {
    var dpr = window.devicePixelRatio || 1, w = innerWidth, h = innerHeight;
    var k = longSide > 0 ? longSide / Math.max(w, h) : dpr;
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  }
  function picture(longSide, callback) {
    var size = sizeFor(longSide), canvas = document.createElement("canvas");
    canvas.width = size.w; canvas.height = size.h;
    paint(canvas);
    ready().then(function () {
      paint(canvas);
      var more = pending.length ? ready() : Promise.resolve();
      return more.then(function () { if (more !== undefined) paint(canvas); });
    }).then(function () {
      try { callback(canvas.toDataURL("image/png")); }
      catch (e) { callback(null); }
    });
  }

  window.PageCapture = { needed: needed, paint: paint, picture: picture, ready: ready, sizeFor: sizeFor };
})();


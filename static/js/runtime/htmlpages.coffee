class @HtmlPages
  constructor:(@runtime)->
    @pages = {}
    @sources = {}
    @count = 0
    @interface =
      show: (name)=> @show name,true
      hud: (name)=> @show name,false
      hide: (name)=> @hide name
      send: (name,text)=> @post name,{ text: String(text) }
      receive: (name)=> @receive name
      set: (name,id,text)=> @post name,{ set: String(id), text: String(text) }
      page: (name,text)=> @define name,text
      __update: (name,data)=> @post name,{ tb: data }
      __take: (name)=>
        page = @pages[@key name]
        if page? and page.tb.length > 0 then page.tb.splice(0) else null
    window.addEventListener "message",(event)=> @message event

  getInterface:()-> @interface

  show:(name,input)->
    page = @page name
    return if not page?
    page.input = input
    page.frame.style.display = "block"
    page.frame.style.pointerEvents = if input then "auto" else "none"
    page.frame.tabIndex = if input then 0 else -1
    @place true
    page.frame.focus() if input
    return

  hide:(name)->
    page = @pages[@key name]
    return if not page? or page.frame.style.display == "none"
    had_focus = document.activeElement == page.frame
    page.frame.style.display = "none"
    if had_focus
      page.frame.blur()
      window.focus()
    return

  receive:(name)->
    page = @pages[@key name]
    if page? and page.inbox.length > 0 then page.inbox.shift() else null

  post:(name,data)->
    page = @page name
    return if not page?
    if page.ready
      page.frame.contentWindow.postMessage { __ms_page_in: 1, set: data.set, text: data.text, tb: data.tb },"*"
    else
      page.outbox.push data
    return

  key:(name)-> String(name).replace /\//g,"-"

  define:(name,text)->
    key = @key name
    @sources[key] = if text? then String(text) else ""
    page = @pages[key]
    if page?
      page.ready = false
      @fill page,@sources[key]
    return

  fill:(page,text)->
    doctype = text.match(/^\s*<!doctype[^>]*>/i)?[0] or ""
    page.frame.srcdoc = (doctype or "<!DOCTYPE html>") + @bridge(page.name) + text.slice(doctype.length)

  page:(name)->
    key = @key name
    return @pages[key] if @pages[key]?
    source = @sources[key]
    asset = null
    if not source?
      for n,a of @runtime.assets
        asset = a if a.file == "#{key}.html"
      if not asset?
        @runtime.listener.log "html: there is no page assets/#{key}.html" if not @missing?[key]
        (@missing ?= {})[key] = true
        return null

    frame = document.createElement "iframe"
    frame.setAttribute "sandbox","allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads"
    frame.setAttribute "allow","fullscreen; autoplay; gamepad; clipboard-read; clipboard-write; xr-spatial-tracking; accelerometer; gyroscope"
    frame.setAttribute "allowtransparency","true"
    frame.style.cssText = "position:fixed;border:none;background:transparent;display:none;z-index:2;color-scheme:normal;"
    page = @pages[key] = { name: key, frame: frame, ready: false, outbox: [], inbox: [], tb: [], input: true }
    @count += 1
    frame.addEventListener "load",()=>
      return if not frame.srcdoc
      page.ready = true
      for data in page.outbox.splice(0)
        frame.contentWindow.postMessage { __ms_page_in: 1, set: data.set, text: data.text, tb: data.tb },"*"
      return
    (document.getElementById("canvaswrapper") or document.body).appendChild frame

    if source?
      @fill page,source
      return page
    url = "#{@runtime.url}assets/#{asset.file}"
    url += "?v=#{asset.version}" if asset.version?
    fetch(url).then((r)-> r.text()).then (text)=>
      @fill page,text if not @sources[key]?
    .catch (err)=>
      @runtime.listener.log "html: assets/#{key}.html could not be read"
    page

  bridge:(key)->
    base = new URL(@runtime.url or "",location.href).href
    """<base href="#{base.replace(/"/g,"&quot;")}"><style>html,body{background:transparent}</style><script>
    (function(){
      var name = #{JSON.stringify(key)}, handlers = [], waiting = [];
      function post(m){ try { parent.postMessage(m, "*"); } catch (e) {} }
      window.game = {
        send: function (text) { post({ __ms_page: name, text: String(text) }); },
        __tb: function (m) { post({ __ms_page: name, tb: m }); },
        on: function (fn) { handlers.push(fn); waiting.splice(0).forEach(function (t) { fn(t); }); }
      };
      window.addEventListener("message", function (e) {
        var d = e.data;
        if (e.source !== parent || !d || d.__ms_page_in !== 1) return;
        if (d.tb !== undefined) { if (window.__tb) window.__tb(d.tb); else (window.__tbq || (window.__tbq = [])).push(d.tb); return; }
        if (d.set !== undefined) { var el = document.getElementById(d.set); if (el) el.textContent = d.text; return; }
        if (handlers.length) handlers.forEach(function (h) { h(d.text); }); else waiting.push(d.text);
      });
      document.addEventListener("click", function (e) {
        var t = e.target && e.target.closest ? e.target.closest("[data-send]") : null;
        if (t) window.game.send(t.getAttribute("data-send"));
      });
      function say(text){ post({ __ms_page: name, log: String(text) }); }
      ["log", "info", "warn", "error"].forEach(function (kind) {
        var real = console[kind] ? console[kind].bind(console) : function () {};
        console[kind] = function () {
          var parts = [];
          for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; try { parts.push(typeof a === "string" ? a : JSON.stringify(a)); } catch (x) { parts.push(String(a)); } }
          say(parts.join(" "));
          real.apply(console, arguments);
        };
      });
      window.addEventListener("error", function (e) { say("error: " + (e && e.message ? e.message : "an error") + (e && e.lineno ? " (line " + e.lineno + ")" : "")); });
      window.addEventListener("unhandledrejection", function (e) { var r = e && e.reason; say("error: " + ((r && r.message) || r)); });
    })();
    </script>"""

  message:(event)->
    data = event.data
    return if not data? or typeof data != "object" or typeof data.__ms_page != "string"
    page = @pages[data.__ms_page]
    return if not page? or event.source != page.frame.contentWindow
    if data.log?
      @runtime.listener.log "html #{page.name}: #{data.log}"
    else if data.tb?
      page.tb.push data.tb
      page.tb.shift() if page.tb.length > 1000
    else
      page.inbox.push String(data.text)
      page.inbox.shift() if page.inbox.length > 1000
    return

  place:(force=false)->
    return if @count == 0
    canvas = @runtime.screen?.canvas
    return if not canvas?
    r = canvas.getBoundingClientRect()
    return if not force and @rect? and r.left == @rect.left and r.top == @rect.top and r.width == @rect.width and r.height == @rect.height
    @rect = r
    for key,page of @pages
      s = page.frame.style
      s.left = "#{r.left}px"
      s.top = "#{r.top}px"
      s.width = "#{r.width}px"
      s.height = "#{r.height}px"
    return


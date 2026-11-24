class @DevOverlay
  constructor:(@runtime)->
    @visible = false
    try
      @visible = (window.PageStorage or window.localStorage).getItem(@storeKey()) == "1"
    catch err
    @stats = new FrameStats()
    @frames = []
    @works = []
    @last_frame = 0
    @last_text = 0
    @text = []
    @colors = []
    @width = 268
    @height = 200
    @key = null
    document.addEventListener "keydown",((event)=>
      key = @key
      key = "f3" if not key? and @runtime.frozenTiber?()
      return if not key? or event.repeat
      t = event.target
      return if t? and (t.tagName in ["INPUT","TEXTAREA","SELECT"] or t.isContentEditable)
      if DevOverlay.matches(key,event)
        event.preventDefault() if /^f\d+$/.test(key) or key == "tab"
        @toggle()
    ),true

  useKey:(name)->
    n = DevOverlay.keyName(name)
    @key = if n.length > 0 then n else null

  @keyName:(name)->
    n = String(name ? "").toLowerCase().replace(/[\s_-]/g,"")
    switch n
      when "esc" then "escape"
      when "return" then "enter"
      when "`" then "backquote"
      when " " then "space"
      when "up","down","left","right" then "arrow"+n
      else n

  @matches:(key,event)->
    k = DevOverlay.keyName(if event.key == " " then "space" else event.key)
    c = String(event.code or "").toLowerCase()
    return true if k == key or c == key
    c = c.replace(/^(key|digit|numpad)/,"")
    c == key

  storeKey:()->
    if window.PageKey? then window.PageKey("ms_dev_overlay") else "ms_dev_overlay"

  toggle:(show)->
    @visible = if show? then !!show else not @visible
    try
      (window.PageStorage or window.localStorage).setItem(@storeKey(),if @visible then "1" else "0")
    catch err
    if not @visible and @panel?
      @panel.style.display = "none"

  tick:(time)->
    @stats.tick time

  frame:(update_ms,draw_ms,steps)->
    now = performance.now()
    @stats.frame now,update_ms,draw_ms,steps
    if @last_frame > 0
      @frames.push now-@last_frame
      @works.push update_ms+draw_ms
      if @frames.length > 480
        @frames.shift()
        @works.shift()
    @last_frame = now
    @render(now) if @visible
    return

  aim:()->
    system = @runtime.vm?.context?.global?.system
    switch @runtime.frame_rate_override
      when "60" then return 60
      when "120" then return 120
      when "240" then return 240
      when "auto" then return 0
    m = system?.max_fps
    if m? and m > 0 then m else 0

  read:()->
    r = @stats.read(performance.now(),@aim(),@runtime.unlocked > 0)
    r.verdict = @stats.verdict(r)
    r

  createCanvas:()->
    @panel = document.createElement "div"
    p = @panel.style
    p.position = "fixed"
    p.left = "6px"
    p.top = "6px"
    p.zIndex = "100000"
    p.pointerEvents = "none"
    p.transformOrigin = "0 0"
    @canvas = document.createElement "canvas"
    s = @canvas.style
    s.display = "block"
    s.borderRadius = "6px 6px 0 0"
    @panel.appendChild @canvas
    @controls = document.createElement "div"
    c = @controls.style
    c.boxSizing = "border-box"
    c.padding = "5px 6px"
    c.background = "rgba(10,12,20,0.88)"
    c.borderRadius = "0 0 6px 6px"
    c.font = "11px monospace"
    c.color = "#C8CCD8"
    c.pointerEvents = "auto"
    c.userSelect = "none"
    c.whiteSpace = "nowrap"
    @controls.innerHTML = """
      <div style="display:flex;align-items:center;margin-bottom:4px"><span style="width:64px;flex:none">pictures</span><span data-group="fps" style="display:flex"></span></div>
      <div style="display:flex;align-items:center"><span style="width:64px;flex:none">updates</span><span data-group="ticks" style="display:flex"></span></div>
      <div data-note style="margin-top:4px;color:#8890A8;line-height:14px;white-space:normal"></div>
    """
    fps = @controls.querySelector('[data-group="fps"]')
    for [label,value] in [["GAME","game"],["60","60"],["120","120"],["240","240"],["AUTO","auto"]]
      fps.appendChild @makeButton(label,"fps",value)
    ticks = @controls.querySelector('[data-group="ticks"]')
    for [label,value] in [["GAME","game"],["60","60"],["120","120"],["240","240"],["AUTO","auto"]]
      ticks.appendChild @makeButton(label,"ticks",value)
    for name in ["mousedown","mouseup","click","touchstart","touchend","pointerdown","pointerup","wheel"]
      @controls.addEventListener name,((e)-> e.stopPropagation()),false
    @panel.appendChild @controls
    document.body.appendChild @panel
    @context = @canvas.getContext "2d"
    @showSwitches()

  makeButton:(label,group,value)->
    b = document.createElement "span"
    b.textContent = label
    b.dataset.group = group
    b.dataset.value = value
    st = b.style
    st.display = "inline-block"
    st.flex = "none"
    st.minWidth = "34px"
    st.boxSizing = "border-box"
    st.textAlign = "center"
    st.padding = "2px 5px"
    st.marginRight = "3px"
    st.borderRadius = "3px"
    st.cursor = "pointer"
    st.background = "rgba(255,255,255,0.08)"
    b.addEventListener "click",(e)=>
      e.stopPropagation()
      return if b.dataset.locked
      if group == "fps"
        @runtime.setFrameRate(value)
      else
        @runtime.setTickRate(value)
      @showSwitches()
    b

  showSwitches:()->
    return if not @controls?
    system = @runtime.vm?.context?.global?.system
    fps = @runtime.frame_rate_override or "game"
    flexible = !!system?.tick_rate_flexible
    ticks = if flexible then (@runtime.tick_rate_override or "game") else "game"
    hz = if @stats.bestHz > 0 then @stats.screenHz() else 0
    for b in @controls.querySelectorAll("[data-group]")
      continue if not b.dataset.value?
      on_ = if b.dataset.group == "fps" then b.dataset.value == fps else b.dataset.value == ticks
      locked = b.dataset.group == "ticks" and b.dataset.value != "game" and not flexible
      past = b.dataset.group == "fps" and hz > 0 and hz <= 540 and Number(b.dataset.value) > hz*1.08
      b.dataset.locked = if locked then "1" else ""
      b.style.background = if on_ and past then "#FFB454" else if on_ then "#5AA0FF" else "rgba(255,255,255,0.08)"
      b.style.color = if on_ then "#0B0B16" else if locked then "#5A5E6E" else if past then "#FFB454" else "#E6E6F0"
      b.style.cursor = if locked then "not-allowed" else "pointer"
      b.title = if locked then "This game counts its own updates (#{system?.update_rate or 60} a second)" else if past then "More than this #{hz} Hz screen shows: UNLOCKED, every picture drawn, the newest shown at each refresh" else ""
    note = @controls.querySelector("[data-note]")
    rate = system?.update_rate or 60
    text = if flexible
      "this game runs #{rate} updates a second" + (if @runtime.tick_rate_override in ["60","120","240"] then "" else " (AUTO: 120 on a screen of 110 Hz or more, 240 on one of 230 Hz or more, when the game's work fits)")
    else
      "this game is written for #{rate} updates a second"
    note.textContent = text if note.textContent != text

  describeLanguage:()->
    lang = @runtime.vm?.context?.global?.system?.language or ""
    if @runtime.vm?.runner?.engine?._engine?
      lang = "TiberScript " + (@runtime.vm.runner.engine._engine.GLOBALS.Tiber?.version or "")
    lang

  ms:(v)->
    if v >= 10 then v.toFixed(1) else v.toFixed(2)

  refreshText:()->
    system = @runtime.vm?.context?.global?.system
    r = @read()
    screen = @runtime.screen
    rate = system?.update_rate or 60
    ticks = Math.min(r.fps*r.steps,rate)
    override = @runtime.frame_rate_override
    mode = if override == "auto" then "AUTO" else if override? then override else "GAME"
    tick_mode = if system?.tick_rate_mode? then String(system.tick_rate_mode).toUpperCase() else String(rate)
    good = "#9FE870"
    warn = "#FFB454"
    bad = "#FF6B6B"
    plain = "#E6E6F0"
    head = if r.fps >= r.aim*0.95 then good else if r.fps >= r.aim*0.75 then warn else bad
    lines = [
      ["#{Math.round(r.fps)} fps   #{Math.round(ticks)} updates a second",head]
      [(if r.unsynced then "screen: no fixed beat   aiming for #{Math.round(r.aim)} fps" else "screen #{r.screenHz} Hz   aiming for #{Math.round(r.aim)} fps"),plain]
    ]
    if r.unlocked
      lines.push ["UNLOCKED: #{Math.round(r.aim)} pictures a second past this #{r.screenHz} Hz screen","#FFB454"]
      lines.push ["every one is drawn; the screen shows the newest at each refresh","#FFB454"]
    lines = lines.concat [
      ["1% low #{Math.round(r.low)} fps   worst #{r.worst.toFixed(1)} ms",if r.low < r.aim*0.8 then warn else plain]
      ["dropped frames, last 4 s: #{r.dropped}",if r.dropped > 0 then warn else plain]
      ["frame #{@ms(r.frameMs)} ms: game #{@ms(r.work)} + other #{@ms(r.rest)}",plain]
      ["update #{@ms(r.update)} ms   draw #{@ms(r.draw)} ms   x#{r.steps.toFixed(2)}",plain]
      ["pictures #{mode}   updates #{tick_mode}",plain]
      ["canvas #{screen?.canvas?.width or 0} x #{screen?.canvas?.height or 0}   ratio #{(screen?.ratio or 1).toFixed(2)}",plain]
      ["#{@describeLanguage()}   clock #{if r.clock < 0.01 then "0.01" else if r.clock < 0.1 then r.clock.toFixed(3) else r.clock.toFixed(1)} ms",plain]
    ]
    extra = system?.monitor_extra
    if typeof extra == "function"
      try
        for line in (extra() or [])
          lines.push [String(line),plain]
      catch err
    for name,value of (@runtime.monitor_notes or {})
      lines.push ["#{name} #{value}","#8CC0FF"]
    if performance.memory?
      lines.push ["memory #{(performance.memory.usedJSHeapSize/1048576).toFixed(1)} MB",plain]
    if r.clock >= 1
      lines.push ["this browser's clock counts whole ms: times under 1 ms are averages",plain]
    if r.verdict
      for part in @wrap(r.verdict,56)
        lines.push [part,warn]
    @text = (l[0] for l in lines)
    @colors = (l[1] for l in lines)
    @last_read = r
    @fit()
    @showSwitches()

  wrap:(text,width)->
    out = []
    line = ""
    for word in text.split(" ")
      if line.length > 0 and line.length+1+word.length > width
        out.push line
        line = word
      else
        line = if line.length > 0 then line+" "+word else word
    out.push line if line.length > 0
    out

  fit:()->
    c = @context
    c.font = "11px monospace"
    w = 0
    for line in @text
      w = Math.max(w,c.measureText(line).width)
    groups = @controls.querySelectorAll("span[data-group]")
    switches = 0
    for g in groups
      switches = Math.max(switches,64+g.scrollWidth+12)
    width = Math.ceil(Math.max(268,w+16,switches))
    height = 8+@text.length*14+52
    if width != @width or height != @height or not @ratio?
      @width = width
      @height = height
      @ratio = Math.min(3,Math.max(1,window.devicePixelRatio or 1))
      @canvas.width = Math.round(width*@ratio)
      @canvas.height = Math.round(height*@ratio)
      @canvas.style.width = "#{width}px"
      @canvas.style.height = "#{height}px"
      @controls.style.width = "#{width}px"
      @size = null
    room = Math.min((window.innerWidth-12)/@width,(window.innerHeight-12)/(@height+(@controls.offsetHeight or 60)))
    size = Math.min(Math.max(0.6,room),Math.max(1,Math.min(1.4,window.innerWidth/1400)))
    size = Math.round(size*100)/100
    if size != @size
      @size = size
      @panel.style.transform = "scale(#{size})"

  render:(now)->
    @createCanvas() if not @canvas?
    @panel.style.display = "block"
    if now-@last_text > 250 or not @text.length
      @last_text = now
      @refreshText()
    c = @context
    W = @width
    H = @height
    c.setTransform @ratio,0,0,@ratio,0,0
    c.clearRect 0,0,W,H
    c.fillStyle = "rgba(10,12,20,0.78)"
    c.fillRect 0,0,W,H
    c.font = "11px monospace"
    c.textBaseline = "top"
    y = 6
    for line,i in @text
      c.fillStyle = @colors[i] or "#E6E6F0"
      c.fillText line,8,y
      y += 14
    gy = H-6
    gh = 40
    scale = gh/50
    r = @last_read
    hz = r?.screenHz or 60
    aim_ms = 1000/(r?.aim or hz)
    c.strokeStyle = "rgba(255,255,255,0.25)"
    c.beginPath()
    for ms in [1000/hz,aim_ms,33.3]
      c.moveTo 6,gy-Math.min(50,ms)*scale
      c.lineTo W-6,gy-Math.min(50,ms)*scale
    c.stroke()
    slow_limit = aim_ms*1.5
    n = Math.min(@frames.length,W-12)
    for i in [0...n] by 1
      v = @frames[@frames.length-n+i]
      w = @works[@works.length-n+i]
      c.fillStyle = if v > slow_limit then "#FF6B6B" else "#6BCB77"
      c.fillRect 6+i,gy-Math.min(50,v)*scale,1,Math.min(50,v)*scale
      c.fillStyle = "#5AA0FF"
      c.fillRect 6+i,gy-Math.min(50,w)*scale,1,Math.min(50,w)*scale
    return


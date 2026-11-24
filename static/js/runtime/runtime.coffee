@PageStorage = (()->
  try
    window.localStorage
  catch err
    null
)()

@PageKey = (name)->
  path = ""
  try
    path = window.location.pathname or ""
    path = path.substring(0,path.length-1) while path.length>1 and path.endsWith("/")
  catch err
  "#{name}:#{path}"

class @Runtime
  constructor:(@url,@sources,@resources,@listener)->
    @screen = new Screen @

    @audio = new AudioCore @
    @keyboard = new Keyboard()
    @gamepad = new Gamepad()
    @asset_manager = new AssetManager @
    @html_pages = new HtmlPages @

    @sprites = {}
    @maps = {}
    @sounds = {}
    @music = {}
    @assets = {}
    @touch =
      touching: 0
      x: 0
      y: 0
      press: 0
      release: 0
      touches: []
    @mouse = @screen.mouse
    @frame_rate_override = null
    @tick_rate_override = null
    try
      v = PageStorage.getItem(PageKey("ms_frame_rate"))
      @frame_rate_override = v if v in ["60","120","240","auto"]
      t = PageStorage.getItem(PageKey("ms_tick_mode"))
      @tick_rate_override = t if t in ["60","120","240","auto"]
    catch err
    @previous_init = null
    @random = new Random(0)
    @orientation = window.ms_orientation
    @aspect = window.aspect
    @report_errors = true

    @log = (text)=>
      @listener.log text

    @update_memory = {}

    @time_machine = new TimeMachine @
    @createDropFeature()
    window.ms_async_load = false
    @connections = []

  hasPerfMonitor:()->
    return false if not (window.DevOverlay? and window.FrameStats?)
    return true if @sources? and typeof @sources["lib-builtin-perfmon"] == "string"
    @frozenTiber()

  frozenTiber:()->
    @vm?.runner?.engine?._engine?.GLOBALS?.Tiber?.version == "1.1"

  monitorInterface:()->
    monitor = ()=>
      return null if not @hasPerfMonitor()
      @dev ?= new DevOverlay @
    reading = (name)=>
      m = monitor()
      return 0 if not m?
      r = m.read()
      v = r[name]
      if typeof v == "number" and isFinite(v) then Math.round(v*100)/100 else 0
    {
      show: ()=>
        monitor()?.toggle(true)
        0
      hide: ()=>
        monitor()?.toggle(false)
        0
      toggle: ()=>
        monitor()?.toggle()
        0
      visible: ()=> if monitor()?.visible then 1 else 0
      fps: ()=> reading "fps"
      low: ()=> reading "low"
      screen: ()=> reading "screenHz"
      dropped: ()=> reading "dropped"
      frame: ()=> reading "frameMs"
      work: ()=> reading "work"
      on: ()=> if @hasPerfMonitor() then 1 else 0
      useKey: (name)=>
        monitor()?.useKey(name)
        0
      note: (name,value)=>
        @monitor_notes ?= {}
        name = String(name)
        if not value? and name.indexOf("=") > 0
          value = name.slice(name.indexOf("=")+1)
          name = name.slice(0,name.indexOf("="))
        if value? then @monitor_notes[name] = value else delete @monitor_notes[name]
        0
    }

  addConnection:(connection)->
    @connections.push connection

  updateSource:(file,src,reinit=false)->
    return false if not @vm?
    return false if src == @update_memory[file]
    @update_memory[file] = src
    @audio.cancelBeeps()
    @screen.clear()

    try
      @vm.run(src,3000,file)

      @listener.postMessage
        name: "compile_success"
        file: file

      @reportWarnings()
      if @vm.error_info?
        err = @vm.error_info
        err.type = "init"
        err.file = file
        @reportErrorOnce err
        return false
      else
        @last_reported_error = null

      if @vm.runner.getFunctionSource?
        init = @vm.runner.getFunctionSource "init"
        if init? and init != @previous_init and reinit
          @previous_init = init
          @callInitAndReport()
      else if reinit
        @callInitAndReport()

      return true
    catch err
      if @report_errors
        console.error err
        err.file = file
        @reportErrorOnce err
        return false

  reportErrorOnce:(err)->
    key = "#{err.file}|#{err.line}|#{err.error}"
    return if key == @last_reported_error
    @last_reported_error = key
    @listener.reportError err

  callInitAndReport:()->
    @vm.call("init")
    if @vm.error_info?
      err = @vm.error_info
      err.type = "init"
      @reportErrorOnce err
    @reportWarnings()
    return

  start:()->
    if window.ms_async_load
      @startReady()

    for i in @resources.images
      s = LoadSprite @url+"sprites/"+i.file+"?v="+i.version,i.properties,()=>
        @updateMaps()
        @checkStartReady()

      name = i.file.split(".")[0].replace /-/g,"/"
      s.name = name
      @sprites[name] = s

    if Array.isArray(@resources.maps)
      for m in @resources.maps
        name = m.file.split(".")[0].replace(/-/g,"/")
        @maps[name] = LoadMap @url+"maps/#{m.file}?v=#{m.version}",()=>
          @checkStartReady()
        @maps[name].name = name

    else if @resources.maps?
      if not window.player?
        window.player = @listener

      for key,value of @resources.maps
        @updateMap(key,0,value)

    for s in @resources.sounds
      name = s.file.split(".")[0]
      s = new Sound(@audio,@url+"sounds/"+s.file+"?v="+s.version)
      s.name = name
      @sounds[name] = s

    for m in @resources.music
      name = m.file.split(".")[0]
      m = new Music(@audio,@url+"music/"+m.file+"?v="+m.version)
      m.name = name
      @music[name] = m

    for a in @resources.assets
      name = a.file.split(".")[0]
      name = name.replace /-/g,"/"
      a.name = name
      @assets[name] = a

    return

  checkStartReady:()->
    count = 0
    ready = 0

    for key,value of @sprites
      count += 1
      if value.ready
        ready += 1

    for key,value of @maps
      count += 1
      if value.ready
        ready += 1

    if ready < count
      if not @loading_bar_time? or Date.now()>@loading_bar_time+16
        @loading_bar_time = Date.now()
        if @screen.fillRect?
          @screen.clear()
          @screen.drawRect 0,0,100,10,"#DDD"
          progress = ready/count
          @screen.fillRect -(1-progress)*48,0,progress*96,6,"#DDD"
        if window.ms_async_load and @vm?
          @vm.context.global.system.loading = Math.floor(ready/count*100)

      if not window.ms_async_load
        return
    else
      if window.ms_async_load and @vm?
        @vm.context.global.system.loading = 100

    if not @started
      @startReady()

  startReady:()->
    @started = true
    meta =
      print: (text)=>
        if (typeof text == "object" or typeof text == "function") and @vm?
          text = @vm.runner.toString(text)
        @listener.log(text)

    global =
      screen: @screen.getInterface()
      audio: @audio.getInterface()
      keyboard: @keyboard.keyboard
      gamepad: @gamepad.status
      sprites: @sprites
      sounds: @sounds
      music: @music
      assets: @assets
      asset_manager: @asset_manager.getInterface()
      maps: @maps
      touch: @touch
      mouse: @mouse
      fonts: window.fonts
      Sound: Sound.createSoundClass @audio
      Image: msImage
      Sprite: Sprite
      Map: MicroMap

    @platform = new Platform @
    global.platform = @platform.getInterface()
    global.html = @html_pages.getInterface()

    if window.graphics == "M3D"
      global.M3D = M3D
      M3D.runtime = @
    else if window.graphics == "M2D"
      global.M2D = M2D
      M2D.runtime = @
    else if window.graphics.toLowerCase().startsWith "pixi"
      global.PIXI = PIXI
      PIXI.runtime = @
    else if window.graphics.toLowerCase().startsWith "babylon"
      global.BABYLON = BABYLON
      BABYLON.runtime = @

    for lib in window.ms_libs
      lib = lib.split("_")[0]
      switch lib
        when "matterjs" then global.Matter = Matter
        when "cannonjs" then global.CANNON = CANNON

    namespace = location.pathname
    @vm = new MicroVM(meta,global,namespace,location.hash == "#transpiler")
    @vm.storage_error = (text)=>
      try
        @listener.log text
      catch err

    @vm.context.meta.getSource = (name)=>
      if typeof @sources[name] == "string" then @sources[name] else undefined
    @vm.context.meta.sourceNames = ()=> Object.keys(@sources)
    if window.ms_use_server
      @vm.context.global.ServerConnection = MPServerConnection

    @vm.context.global.system.pause = ()=>
      @listener.codePaused()

    @vm.context.global.system.exit = ()=>
      @exit()

    if not window.ms_async_load
      @vm.context.global.system.loading = 100

    @vm.context.global.system.monitor = @monitorInterface()
    @vm.context.global.system.disable_autofullscreen = 0
    @vm.context.global.system.file = System.file
    @vm.context.global.system.javascript = System.javascript
    if window.ms_in_editor
      @vm.context.global.system.project = new ProjectInterface(@).interface

    System.runtime = @

    names = Object.keys(@sources)
    for file in names.filter((n)-> n.startsWith "lib-").concat(names.filter((n)-> not n.startsWith "lib-"))
      @updateSource(file,@sources[file],false)

    if @vm.runner.getFunctionSource?
      init = @vm.runner.getFunctionSource "init"
      if init?
        @previous_init = init
        @callInitAndReport()
    else
      @callInitAndReport()

    @dt = 1000/60
    @last_time = null
    @current_frame = 0
    @floating_frame = 0
    requestAnimationFrame(()=>@timer())
    @screen.startControl()
    @listener.postMessage
      name: "started"

  updateMaps:()->
    for key,map of @maps
      map.needs_update = true
    return

  runCommand:(command,callback)->
    try
      warnings = @vm.context.warnings
      @vm.clearWarnings()
      res = @vm.run(command,undefined,undefined,callback)
      @reportWarnings()
      @vm.context.warnings = warnings
      if @vm.error_info?
        err = @vm.error_info
        err.type = "exec"
        @listener.reportError err

      @watchStep()
      if not callback?
        return res
      else if res?
        callback(res)
      return null
    catch err
      @listener.reportError err

  projectFileUpdated:(type,file,version,data,properties)->
    switch type
      when "sprites"
        @updateSprite(file,version,data,properties)
      when "maps"
        @updateMap(file,version,data)
      when "ms"
        @updateCode(file,version,data)

  projectFileDeleted:(type,file)->
    switch type
      when "sprites"
        delete @sprites[file.substring(0,file.length-4).replace(/-/g,"/")]
      when "maps"
        delete @maps[file.substring(0,file.length-5).replace(/-/g,"/")]

  projectOptionsUpdated:(msg)->
    @orientation = msg.orientation
    @aspect = msg.aspect
    @screen.resize()

  updateSprite:(name,version,data,properties)->
    slug = name
    name = name.replace(/-/g,"/")
    if data?
      data = "data:image/png;base64,"+data
      if @sprites[name]?
        img = new Image
        img.crossOrigin = "Anonymous"
        img.src = data
        img.onload = ()=>
          UpdateSprite @sprites[name],img,properties
          @updateMaps()
      else
        @sprites[name] = LoadSprite data,properties,()=>@updateMaps()
        @sprites[name].name = name
    else
      if @sprites[name]?
        img = new Image
        img.crossOrigin = "Anonymous"
        img.src = @url+"sprites/"+slug+".png?v=#{version}"
        img.onload = ()=>
          UpdateSprite @sprites[name],img,properties
          @updateMaps()
      else
        @sprites[name] = LoadSprite @url+"sprites/"+slug+".png?v=#{version}",properties,()=>@updateMaps()
        @sprites[name].name = name

  updateMap:(name,version,data)->
    name = name.replace(/-/g,"/")
    if data?
      m = @maps[name]
      if m?
        UpdateMap m,data
        m.needs_update = true
      else
        m = new MicroMap(1,1,1,1)
        UpdateMap m,data
        @maps[name] = m
        @maps[name].name = name
    else
      url = @url+"maps/#{name}.json?v=#{version}"
      m = @maps[name]
      if m?
        m.loadFile(url)
      else
        @maps[name] = LoadMap url
        @maps[name].name = name

  updateCode:(name,version,data)->
    if data?
      @sources[name] = data
      if @vm? and data != @update_memory[name]
        @vm.clearWarnings()
      @updateSource name,data,true
    else
      url = @url+"ms/#{name}.ms?v=#{version}"

      req = new XMLHttpRequest()
      req.onreadystatechange = (event) =>
        if req.readyState == XMLHttpRequest.DONE
          if req.status == 200
            @sources[name] = req.responseText
            @updateSource(name,@sources[name],true)

      req.open "GET",url
      req.send()

  setTickRate:(value)->
    @tick_rate_override = if value in ["60","120","240","auto"] then value else null
    try
      PageStorage.setItem(PageKey("ms_tick_mode"),@tick_rate_override or "game")
    catch err

  setFrameRate:(value)->
    @frame_rate_override = if value in ["60","120","240","auto"] then value else null
    try
      PageStorage.setItem(PageKey("ms_frame_rate"),@frame_rate_override or "game")
    catch err

  stop:()->
    @stopped = true
    if @audio.pauseAll? then @audio.pauseAll() else @audio.cancelBeeps()

  stepForward:()->
    if @stopped
      @updateCall()
      @drawCall()
      if @vm.runner.tick?
        @vm.runner.tick()
      @watchStep()

  resume:()->
    if @stopped
      @stopped = false
      @audio.resumeAll() if @audio.resumeAll?
      requestAnimationFrame(()=>@timer())

  timer:()->
    return if @stopped
    requestAnimationFrame((stamp)=>@timer(stamp))
    time = if typeof performance != "undefined" and performance.now? then performance.now() else Date.now()
    if @hasPerfMonitor?()
      @dev ?= new DevOverlay @
      @dev.tick time
    target = @unlockTarget()
    @dev.stats.holdRate = target > 0 if @dev?
    if target > 0
      @unlocked = target
      @unlockedStep() if not @unlock_running
      return
    @unlocked = 0
    @frameStep(time)

  unlockTarget:()->
    return 0 if not @dev? or not @frame_rate_override? or (document.hidden ? false)
    n = switch @frame_rate_override
      when "60" then 60
      when "120" then 120
      when "240" then 240
      else 0
    return 0 if n == 0 or not (@dev.stats.bestHz > 0)
    hz = @dev.stats.screenHz()
    return 0 if hz > 540
    if n > hz*1.08 then n else 0

  unlockedStep:()->
    @unlock_running = false
    return if not @unlocked or @stopped
    if not @unlock_channel?
      @unlock_channel = new MessageChannel()
      @unlock_channel.port1.onmessage = ()=> @unlockedStep()
    now = performance.now()
    period = 1000/@unlocked
    @unlock_next = now if not @unlock_next? or now-@unlock_next > 100
    if now >= @unlock_next-0.25
      @unlock_next += period
      @frameStep(now)
    wait = @unlock_next-performance.now()
    @unlock_running = true
    if wait > 2.5
      setTimeout (()=> @unlock_channel.port2.postMessage(0)),Math.floor(wait-1.5)
    else
      @unlock_channel.port2.postMessage(0)

  frameStep:(time)->
    if not @last_time? or Math.abs(time-@last_time)>160
      @last_time = time-16

    dt = time-@last_time
    usual = @dt
    far = if dt > usual*1.25 and dt <= usual*2.5 then 1 else if dt < usual*.75 then -1 else 0
    if far != 0 and far == @far_before
      @dt = dt
    else
      @dt = @dt*.9+dt*.1
    @far_before = far
    @last_time = time

    @vm.context.global.system.fps = Math.round(fps = 1000/@dt)

    update_rate = @vm.context.global.system.update_rate
    if not update_rate? or not (update_rate > 0) or not isFinite(update_rate)
      update_rate = 60

    k = Math.round(fps/update_rate)
    n = Math.round(update_rate/fps)
    locked = k >= 1 and k <= 4 and Math.abs(fps-k*update_rate) < update_rate*k*0.04
    under = not locked and n >= 2 and n <= 4 and Math.abs(fps*n-update_rate) < update_rate*0.04
    if locked
      @lock_phase = ((@lock_phase or 0)+1)%k
      ds = if @lock_phase == 0 then 1 else 0
      @floating_frame = @current_frame+ds+(if k > 1 then @lock_phase/k-0.5 else 0.5)
    else if under
      @lock_phase = 0
      ds = n
      @floating_frame = @current_frame+ds+0.5
    else
      @lock_phase = 0
      @floating_frame = @current_frame if @was_locked
      step = if far != 0 then dt else @dt
      @floating_frame += step*update_rate/1000
      ds = Math.min(10,Math.round(@floating_frame-@current_frame))
    @was_locked = locked or under

    sync_update = @vm.context.global.system.sync_update
    t0 = performance.now()
    if sync_update
      @updateCall()
    else
      for i in [1..ds] by 1
        @updateCall()
        if i < ds
          if @vm.runner.tick?
            @vm.runner.tick()

    @current_frame += ds
    @vm.context.global.system.tick_progress = Math.max(0,Math.min(1,@floating_frame-@current_frame+.5))
    max_fps = @vm.context.global.system.max_fps
    @vm.context.global.system.frame_rate_override = @frame_rate_override
    @vm.context.global.system.tick_rate_override = @tick_rate_override
    switch @frame_rate_override
      when "60" then max_fps = 60
      when "120" then max_fps = 120
      when "240" then max_fps = 240
      when "auto" then max_fps = 0
    skip = false
    if max_fps? and max_fps > 0 and not sync_update
      if max_fps == update_rate
        skip = ds == 0
      else
        skip = time-@last_draw < 1000/max_fps-2
    t1 = performance.now()
    if not skip
      @drawCall()
      @last_draw = time
      if @dev?
        @dev.frame t1-t0,performance.now()-t1,(if sync_update then 1 else ds)
    if @vm.runner.tick?
      @vm.runner.tick()

    if ds>0
      @watchStep()

    #if ds != 1
    #  console.info "frame missed"
    #if @current_frame%60 == 0
    #  console.info("fps: #{Math.round(1000/@dt)}")

  updateCall:()->
    if @vm.runner.triggers_controls_update
      if not @vm.runner.updateControls?
        @vm.runner.updateControls = ()=> @updateControls()
    else
      @updateControls()

    try
      #time = Date.now()
      @vm.call("update")

      @time_machine.step()

      @reportWarnings()
      #console.info "update time: "+(Date.now()-time)
      if @vm.error_info?
        err = @vm.error_info
        err.type = "update"
        @listener.reportError err
    catch err
      @listener.reportError err if @report_errors

  drawCall:()->
    try
      @screen.initDraw()
      @screen.updateInterface()

      @vm.call("draw")
      @reportWarnings()
      if @vm.error_info?
        err = @vm.error_info
        err.type = "draw"
        @listener.reportError err
    catch err
      @listener.reportError err if @report_errors
    @screen.afterDraw() if @screen.afterDraw?
    @html_pages.place()

  reportWarnings:()->
    if @vm?
      for key,value of @vm.context.warnings.invoking_non_function
        if not value.reported
          value.reported = true
          @listener.reportError
            error: ""
            type: "non_function"
            expression: value.expression
            line: value.line
            column: value.column
            file: value.file

      for key,value of @vm.context.warnings.using_undefined_variable
        if not value.reported
          value.reported = true
          @listener.reportError
            error: ""
            type: "undefined_variable"
            expression: value.expression
            line: value.line
            column: value.column
            file: value.file

      for key,value of @vm.context.warnings.assigning_field_to_undefined
        if not value.reported
          value.reported = true
          @listener.reportError
            error: ""
            type: "assigning_undefined"
            expression: value.expression
            line: value.line
            column: value.column
            file: value.file

      for key,value of @vm.context.warnings.assigning_api_variable
        if not value.reported
          value.reported = true
          @listener.reportError
            error: ""
            type: "assigning_api_variable"
            expression: value.expression
            line: value.line
            column: value.column
            file: value.file

      for key,value of @vm.context.warnings.assignment_as_condition
        if not value.reported
          value.reported = true
          @listener.reportError
            error: ""
            type: "assignment_as_condition"
            line: value.line
            column: value.column
            file: value.file

      return

  updateControls:()->
    for c in @connections
      c.update()

    sys = @vm?.context?.global?.system
    if sys? and typeof document != "undefined"
      if not @watching_visibility
        @watching_visibility = true
        document.addEventListener "visibilitychange",()=>
          @was_hidden = true if document.visibilityState == "hidden"
      sys.visible = if document.visibilityState == "hidden" or @was_hidden then 0 else 1
      @was_hidden = false
      sys.focused = if sys.visible and (not document.hasFocus? or document.hasFocus()) then 1 else 0

    touches = Object.keys(@screen.touches)
    @touch.touching = if touches.length>0 then 1 else 0
    @touch.touches = []
    for key in touches
      t = @screen.touches[key]
      @touch.x = t.x
      @touch.y = t.y
      @touch.touches.push
        x: t.x
        y: t.y
        id: key

    quick = @screen.pressed_since and not @mouse.pressed and not @previous_mouse_pressed
    @screen.pressed_since = false
    if (@mouse.pressed and not @previous_mouse_pressed) or quick
      @previous_mouse_pressed = true
      @mouse.press = 1
    else
      @mouse.press = 0

    if not @mouse.pressed and @previous_mouse_pressed and not quick
      @previous_mouse_pressed = false
      @mouse.release = 1
    else
      @mouse.release = 0

    @mouse.wheel = @screen.wheel or 0
    @screen.wheel = 0

    quickTouch = @screen.touched_since and not @touch.touching and not @previous_touch
    @screen.touched_since = false
    if (@touch.touching and not @previous_touch) or quickTouch
      @previous_touch = true
      @touch.press = 1
    else
      @touch.press = 0

    if not @touch.touching and @previous_touch and not quickTouch
      @previous_touch = false
      @touch.release = 1
    else
      @touch.release = 0

    @vm.context.global.system.file.dropped = 0
    if @files_dropped?
      @vm.context.global.system.file.dropped = @files_dropped
      delete @files_dropped

    @vm.context.global.system.file.loaded = 0
    if @files_loaded?
      @vm.context.global.system.file.loaded = @files_loaded
      delete @files_loaded

    @gamepad.update()
    @keyboard.update()
    try
      @vm.context.global.system.inputs.gamepad = if @gamepad.count>0 then 1 else 0
    catch err

    return

  getAssetURL:(asset)->
    @url+"assets/"+asset+".glb"

  getWatcher:()-> @watcher or (@watcher = new Watcher @)
  watch:(variables)-> @getWatcher().watch(variables)
  watchStep:()-> @getWatcher().step()
  stopWatching:()-> @getWatcher().stop()

  exit:()->
    @stop()
    if @screen.clear?
      setTimeout (()=>@screen.clear()),1

    # microStudio embedded exit
    try
      @listener.exit()
    catch err

    # TODO: Cordova exit, this might work
    try
      if navigator.app? and navigator.app.exitApp?
        navigator.app.exitApp()
    catch err

    # TODO: Electron exit, may already be covered by window.close()

    # Windowed mode exit
    try
      window.close()
    catch err

  createDropFeature:()->
    document.addEventListener "dragenter",(event)=>
      event.stopPropagation()

    document.addEventListener "dragleave",(event)=>
      event.stopPropagation()

    document.addEventListener "dragover",(event)=>
      event.preventDefault()
      if player.runtime.screen.mouseMove?
        player.runtime.screen.mouseMove(event)

    document.addEventListener "drop",(event)=>
      event.preventDefault()
      event.stopPropagation()

      try
        list = []
        files = []
        for i in event.dataTransfer.items
          if i.kind == "file"
            file = i.getAsFile()
            files.push file

        result = []
        index = 0
        processFile = ()->
          if index < files.length
            f = files[index++]
            loadFile f,(data)->
              result.push
                name: f.name
                size: f.size
                content: data
                file_type: f.type

              processFile()
          else
            player.runtime.files_dropped = result
            window.dropHandler(result) if typeof window.dropHandler == "function"

        processFile()
      catch err
        console.error err

saveFile = (data,name,type)->
  a = document.createElement("a")
  document.body.appendChild(a)
  a.style = "display: none"
  blob = new Blob([data], {type: type })
  url = window.URL.createObjectURL(blob)
  a.href = url
  a.download = name
  a.click()
  window.URL.revokeObjectURL(url)

loadWaveFileLib = (callback)->
  if wavefile?
    callback()
  else
    s = document.createElement "script"
    s.src = location.origin+"/lib/wavefile/wavefile.js"
    document.head.appendChild s
    s.onload = ()->
      callback()

loadLameJSLib = (callback)->
  if lamejs?
    callback()
  else
    s = document.createElement "script"
    s.src = location.origin+"/lib/lamejs/lame.min.js"
    document.head.appendChild s
    s.onload = ()->
      callback()

writeProjectFile = (name,data,thumb)->
  window.player.postMessage
    name: "write_project_file"
    filename: name
    content: data
    thumbnail: thumb

arrayBufferToBase64 = ( buffer )->
  binary = ''
  bytes = new Uint8Array( buffer )
  len = bytes.byteLength
  for i in [0..len-1] by 1
    binary += String.fromCharCode( bytes[ i ] )
  window.btoa( binary )


loadFile = (file,callback)->
  switch file.type
    when "image/png","image/jpeg"
      fr = new FileReader
      fr.onload = ()->
        img = new Image
        img.onload = ()->
          image = new msImage img
          callback(image)

        img.src = fr.result
      fr.readAsDataURL(file)

    when "audio/wav","audio/x-wav","audio/mp3"
      fr = new FileReader
      fr.onload = ()->
        player.runtime.audio.getContext().decodeAudioData fr.result, (buffer)->
          callback new Sound player.runtime.audio,buffer

      fr.readAsArrayBuffer file

    when "application/json"
      fr = new FileReader
      fr.onload = ()->
        object = fr.result
        try
          object = JSON.parse fr.result
        catch err

        callback object

      fr.readAsText(file)

    else
      fr = new FileReader
      fr.onload = ()->
        callback fr.result

      fr.readAsText(file)

@System =
  javascript:(s)->
    try
      f = eval("res = function(global) { #{s} }" )
      res = f.call(player.runtime.vm.context.global,player.runtime.vm.context.global)
    catch err
      console.error err

    if res? then res else 0

  file:
    save:(obj,name,format,options)->
      if obj instanceof MicroSound
        loadWaveFileLib ()->
          wav = new wavefile.WaveFile
          ch1 = []
          for i in [0..obj.length-1] by 1
            ch1[i] = Math.round(Math.min(1,Math.max(-1,obj.read(0,i)))*32767)
          if obj.channels == 2
            ch2 = []
            for i in [0..obj.length-1] by 1
              ch2[i] = Math.round(Math.min(1,Math.max(-1,obj.read(1,i)))*32767)

            ch = [ch1,ch2]
          else
            ch = [ch1]

          wav.fromScratch ch.length,obj.sampleRate,'16',ch
          buffer = wav.toBuffer()
          if typeof name != "string"
            name = "sound.wav"
          else if not name.endsWith(".wav")
            name += ".wav"
          saveFile buffer, name, "octet/stream"
      else if obj instanceof msImage
        c = obj.canvas
        if typeof name != "string"
          name = "image"

        format = if typeof format == "string" and format.toLowerCase() == "jpg" then "jpg" else "png"

        if not name.endsWith(".#{format}")
          name += ".#{format}"

        a = document.createElement("a")
        document.body.appendChild(a)
        a.style = "display: none"
        c.toBlob ((blob)=>
          url = window.URL.createObjectURL(blob)
          a.href = url
          a.download = name
          a.click()
          window.URL.revokeObjectURL(url)
          ),(if format == "png" then "image/png" else "image/jpeg"),options
      else if typeof obj == "object"
        obj = System.runtime.vm.storableObject obj
        obj = JSON.stringify obj,null,2
        if typeof name != "string"
          name = "data"
        if not name.endsWith(".json") then name += ".json"

        saveFile obj,name,"text/json"

      else if typeof obj == "string"
        if typeof name != "string"
          name = "text"
        if not name.endsWith(".txt") then name += ".txt"

        saveFile obj,name,"text/plain"

    load:(options,callback)->
      if typeof options == "string" or Array.isArray(options)
        extensions = options
      else
        extensions = options.extensions or null

      input = document.createElement "input"
      if options.multiple
        input.multiple = true

      input.type = "file"
      if typeof extensions == "string"
        input.accept = ".#{extensions}"
      else if Array.isArray extensions
        for i in [0..extensions.length-1]
          extensions[i] = ".#{extensions[i]}"
        input.accept = extensions.join(",")

      input.addEventListener "change",(event)=>
        files = event.target.files
        result = []
        index = 0
        processFile = ()->
          if index < files.length
            f = files[index++]
            loadFile f,(data)->
              result.push
                name: f.name
                size: f.size
                content: data
                file_type: f.type

              processFile()
          else
            player.runtime.files_loaded = result
            callback(result) if typeof callback == "function"

        processFile()

      input.click()

    setDropHandler:(handler)->
      window.dropHandler = handler


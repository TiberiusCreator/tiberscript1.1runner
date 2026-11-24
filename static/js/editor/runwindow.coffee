class @RunWindow
  constructor:(@app)->
    @app.appui.setAction "run-button",()=> @play()
    @app.appui.setAction "pause-button",()=> @pause()
    @app.appui.setAction "reload-button",()=> @reload()
    @app.appui.setAction "run-button-win",()=> @play()
    @app.appui.setAction "pause-button-win",()=> @pause()
    @app.appui.setAction "reload-button-win",()=> @reload()
    @app.appui.setAction "detach-button",()=> @detach()
    @app.appui.setAction "qrcode-button",()=> @showQRCode()
    @app.appui.setAction "take-picture-button",()=> @takePicture()
    @app.appui.setAction "record-button",()=> @recordButton()
    @app.appui.setAction "dev-overlay-button",()=> @postMessage { name: "toggle_dev_overlay" }
    @app.appui.setAction "code-tunables",()=> @toggleTunables()

    @app.appui.setAction "step-forward-button",()=> @stepForward()
    @app.appui.setAction "step-forward-button-win",()=> @stepForward()

    if window.ms_standalone
      document.getElementById("qrcode-button").style.display = "none"

    @app.appui.setAction "clear-button",()=> @clear()
    @app.appui.setAction "console-options-button",()=> @toggleConsoleOptions()

    @rulercanvas = new RulerCanvas @app

    window.addEventListener "resize",()=>
      @windowResized()

    @terminal = new Terminal @

    window.addEventListener "message", (msg)=>
      iframe = document.getElementById("runiframe")
      if iframe? and msg.source == iframe.contentWindow
        if msg.data? and typeof msg.data == "object" and msg.data.name == "recording_done"
          @recordingDone msg.data
        else
          @messageReceived msg.data

    @command_table = {}
    @command_id = 0

    @floating_window = new FloatingWindow @app,"run-window",@
    @floating_window.max_ratio = 1

    @initWarnings()

    @message_listeners = {}
    @listeners = []
    @project_access = new ProjectAccess @app,null,@

    @server_bar = new ServerBar @app

  initWarnings:()->
    for name in ["undefined","nonfunction","assign","condition"]
      do (name)=>
        try
          localStorage.removeItem "console_warning_#{name}"
        catch err
        box = document.getElementById("console-options-warning-#{name}")
        @["warning_#{name}"] = true
        box.checked = true
        box.addEventListener "change",()=>
          @["warning_#{name}"] = box.checked
    return

  detach:()->
    if @app.project.networking
      return new FloatingRunWindow(@app)

    if @detached
      @floating_window.close()
    else
      device = document.getElementById "device"
      if device?
        @detached = true
        document.querySelector("#detach-button i").classList.remove "fa-expand"
        document.querySelector("#detach-button i").classList.add "fa-compress"

        wincontent = document.querySelector "#run-window .content"
        wincontent.innerHTML = ""
        wincontent.appendChild device
        wincontent.appendChild document.getElementById "ruler"

        b = document.querySelector(".devicecontainer").getBoundingClientRect()
        @floating_window.resize b.x-5,b.y-45,b.width+10,b.height+90

        @floating_window.show()
        @floatingWindowResized()
        document.getElementById("runtime").style.display = "none"

  floatingWindowResized:()->
    @windowResized()

  floatingWindowClosed:()->
    return if not @detached
    @detached = false
    device = document.getElementById "device"
    if device?
      container = document.querySelector(".devicecontainer")
      container.innerHTML = ""
      container.appendChild device
      container.appendChild document.getElementById "ruler"

      document.querySelector("#detach-button i").classList.add "fa-expand"
      document.querySelector("#detach-button i").classList.remove "fa-compress"
      document.getElementById("runtime").style.display = "block"
      @windowResized()

  run:()->
    @app.stopStudioAudio()
    src = @app.editor.editor.getValue()

    origin = "#{location.origin.replace(".dev",".io")}"
    if @app.project.properties and @app.project.properties.embedder_policy
      console.info "replacing origin to .dev"
      origin = origin.replace(".io",".dev")

    device = document.getElementById("device")
    code = if @app.project.public then "" else "#{@app.project.code}/"
    url = "#{origin}/#{@app.project.owner.nick}/#{@app.project.slug}/#{code}"

    @app.project.savePendingChanges ()=>
      device.innerHTML = "<iframe id='runiframe' allow='autoplay #{origin}; gamepad #{origin}; hid #{origin}; midi #{origin}; camera #{origin}; microphone #{origin}' src='#{url}?debug'></iframe>"
      #document.getElementById("runiframe").focus()
      @windowResized()
      document.getElementById("take-picture-button").style.display = "inline-block"
      document.getElementById("record-button").style.display = "inline-block"
      monitor = @app.project.language == "tiberscript_v11"
      document.getElementById("dev-overlay-button").style.display = if monitor then "inline-block" else "none"
      @recordingStopped()

  reload:()->
    @terminal.clear()
    @run()
    document.getElementById("run-button").classList.add("selected")
    document.getElementById("pause-button").classList.remove("selected")
    document.getElementById("reload-button").classList.remove("selected")
    document.getElementById("run-button-win").classList.add("selected")
    document.getElementById("pause-button-win").classList.remove("selected")
    document.getElementById("reload-button-win").classList.remove("selected")

    document.getElementById("step-forward-button").style.display = "none"
    document.getElementById("step-forward-button-win").style.display = "none"
    @propagate "reload"

  play:()->
    @app.stopStudioAudio()
    if document.getElementById("runiframe")?
      @resume()
    else
      @run()
      document.getElementById("run-button").classList.add("selected")
      document.getElementById("pause-button").classList.remove("selected")
      document.getElementById("reload-button").classList.remove("selected")
      document.getElementById("run-button-win").classList.add("selected")
      document.getElementById("pause-button-win").classList.remove("selected")
      document.getElementById("reload-button-win").classList.remove("selected")

      document.getElementById("step-forward-button").style.display = "none"
      document.getElementById("step-forward-button-win").style.display = "none"

      @propagate "play"

  pause:()->
    e = document.getElementById("runiframe")
    if e?
      e.contentWindow.postMessage  JSON.stringify({
        name:"pause"
      }),"*"
    document.getElementById("run-button").classList.remove("selected")
    document.getElementById("pause-button").classList.add("selected")
    document.getElementById("reload-button").classList.remove("selected")
    document.getElementById("run-button-win").classList.remove("selected")
    document.getElementById("pause-button-win").classList.add("selected")
    document.getElementById("reload-button-win").classList.remove("selected")

    document.getElementById("step-forward-button").style.display = "inline-block"
    document.getElementById("step-forward-button-win").style.display = "inline-block"

    @propagate "pause"

  isPaused:()->
    document.getElementById("pause-button").classList.contains("selected") or document.getElementById("pause-button-win").classList.contains("selected")


  stepForward:()->
    @postMessage
      name: "step_forward"

  resume:()->
    e = document.getElementById("runiframe")
    if e?
      e.contentWindow.postMessage JSON.stringify({
        name:"resume"
      }),"*"
      e.contentWindow.focus()
    document.getElementById("run-button").classList.add("selected")
    document.getElementById("pause-button").classList.remove("selected")
    document.getElementById("reload-button").classList.remove("selected")
    document.getElementById("run-button-win").classList.add("selected")
    document.getElementById("pause-button-win").classList.remove("selected")
    document.getElementById("reload-button-win").classList.remove("selected")

    document.getElementById("step-forward-button").style.display = "none"
    document.getElementById("step-forward-button-win").style.display = "none"

    @propagate "resume"

  resetButtons:()->
    document.getElementById("run-button").classList.remove("selected")
    document.getElementById("pause-button").classList.add("selected")
    document.getElementById("reload-button").classList.add("selected")
    document.getElementById("run-button-win").classList.remove("selected")
    document.getElementById("pause-button-win").classList.add("selected")
    document.getElementById("reload-button-win").classList.add("selected")

    document.getElementById("step-forward-button").style.display = "none"
    document.getElementById("step-forward-button-win").style.display = "none"

  clear:()->
    @terminal.clear()

  toggleConsoleOptions:()->
    div = document.getElementById("console-options")
    if div.getBoundingClientRect().height<= 41
      h = Math.max(145,div.firstElementChild.offsetHeight)
      div.style.height = "#{h}px"
      document.getElementById("terminal-view").style.top = "#{h+40}px"
    else
      div.style.height = "0px"
      document.getElementById("terminal-view").style.top = "40px"
    setTimeout (()=>@app.appui.runtime_splitbar.update()),600

  @ERROR_SETTLE_DELAY: 3000
  @ERROR_FLUSH_MAX: 6000
  @ERROR_BUFFER_MAX: 200

  updateCode:(file,src)->
    @error_buffer = [] if not @error_buffer?

    now = Date.now()
    @error_flush_deadline = now+RunWindow.ERROR_FLUSH_MAX if not @error_flush_deadline?

    if @error_check?
      clearTimeout @error_check

    delay = Math.max(0,Math.min(RunWindow.ERROR_SETTLE_DELAY,@error_flush_deadline-now))
    @error_check = setTimeout (()=>@flushErrorBuffer()),delay

    src = @app.editor.editor.getValue()
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.contentWindow.postMessage JSON.stringify({
        name: "code_updated"
        file: file
        code: src
      }),"*"

  updateSprite:(name)->
    iframe = document.getElementById("runiframe")
    if iframe?
      sprite = @app.project.getSprite(name)
      if sprite?
        data = sprite.saveData().split(",")[1]
        properties =
          frames: sprite.frames.length
          fps: sprite.fps

        iframe.contentWindow.postMessage JSON.stringify({
          name: "sprite_updated"
          file: name
          data: data
          properties: properties
        }),"*"

  updateMap:(name)->
    iframe = document.getElementById("runiframe")
    if iframe?
      map = @app.project.getMap(name)
      if map?
        data = map.save()

        iframe.contentWindow.postMessage JSON.stringify({
          name: "map_updated"
          file: name
          data: data
        }),"*"

  windowResized: ()->
    r = document.getElementById "device"
    c = document.getElementById("device").firstChild
    return if not @app.project?

    cw = r.clientWidth
    ch = r.clientHeight

    ratio = {
      "4x3": 4/3
      "16x9": 16/9
      "2x1": 2/1
      "1x1": 1/1
    }[@app.project.aspect]

    #if not ratio? and @app.project.orientation in ["portrait","landscape"]
    #  ratio = 16/9

    if ratio?
      switch @app.project.orientation
        when "portrait"
          r = Math.min(cw,ch/ratio)/cw
          w = cw*r
          h = cw*r*ratio

        when "landscape"
          r = Math.min(cw/ratio,ch)/ch
          w = ch*r*ratio
          h = ch*r

        else
          if cw>ch
            r = Math.min(cw/ratio,ch)/ch
            w = ch*r*ratio
            h = ch*r
          else
            r = Math.min(cw,ch/ratio)/cw
            w = cw*r
            h = cw*r*ratio
    else
      w = cw
      h = ch

    if c?
      c.style["margin-top"] = "0px" #{}Math.round((ch-h)/2)+"px"
      c.style.width = Math.round(cw)+"px"
      c.style.height = Math.round(ch)+"px"

    @rulercanvas.resize Math.round(w),Math.round(h),Math.round((ch-h)/2)

  flushErrorBuffer:()->
    @error_check = null
    @error_flush_deadline = null

    buffer = @error_buffer or []
    @error_buffer = []

    if @terminal.error_lines > 0
      @terminal.clear()
      @last_console_error = null

    seen = {}
    for err in buffer
      key = "#{err.file}|#{err.line}|#{err.error}|#{err.type}"
      continue if seen[key]
      seen[key] = true
      @logError err
    return

  logError:(err)->
    if @error_check?
      @error_buffer = [] if not @error_buffer?
      if @error_buffer.length < RunWindow.ERROR_BUFFER_MAX
        @error_buffer.push err
      return

    error = err.error
    switch err.type
      when "non_function"
        return if not @warning_nonfunction
        error = @app.translator.get("Warning: %EXP% is not a function").replace("%EXP%",err.expression)
        @annotateWarning(error,err)
      when "undefined_variable"
        return if not @warning_undefined
        error = @app.translator.get("Warning: %EXP% is not defined, defaulting to zero").replace("%EXP%",err.expression)
        @annotateWarning(error,err)
      when "assigning_undefined"
        return if not @warning_assign
        error = @app.translator.get("Warning: %EXP% is not defined, will be initialized to an empty object").replace("%EXP%",err.expression)
        @annotateWarning(error,err)
      when "assigning_api_variable"
        error = @app.translator.get("Warning: overwriting global API variable '%EXP%'").replace("%EXP%",err.expression)
        @annotateWarning(error,err)
      when "assignment_as_condition"
        return if not @warning_condition
        error = @app.translator.get("Warning: assignment in a condition ; to check equality, use '=='")
        @annotateWarning(error,err)

    key = "#{err.file}|#{err.line}|#{error}"
    return if key == @last_console_error
    @last_console_error = key

    if err.line?
      if err.file and typeof err.file == "string"
        err.file = err.file.replace(/\-/g,"/")
        text = @app.translator.get("%ERROR%, in file \"%FILE%\" at line %LINE%")
        if err.column
          text += ", column %COLUMN%"

        @terminal.error text.replace("%ERROR%",error).replace("%FILE%",err.file).replace("%LINE%",err.line).replace("%COLUMN%",err.column)
      else
        text = @app.translator.get("%ERROR%, at line %LINE%")
        if err.column
          text += ", column %COLUMN%"
        @terminal.error text.replace("%ERROR%",error).replace("%LINE%",err.line).replace("%COLUMN%",err.column)
    else
      @terminal.error "#{error}"

  annotateWarning:(warning,info)->
#    if @app.editor.selected_source == info.file
      source = @app.project.getSource(info.file)
      if source?
        if not source.annotations?
          source.annotations = []
        source.annotations.push
          row: info.line-1
          column: info.column-1
          type: "warning"
          text: warning

        @app.project.notifyListeners "annotations"

  keepTranslations:(data)->
    return if not data? or typeof data != "object" or not @app.project?
    project = @app.project
    @translations_waiting ?= {}
    for lang,words of data when typeof words == "object"
      t = (@translations_waiting[lang] ?= {})
      t[k] = v for k,v of words when typeof v == "string"
    clearTimeout @translations_timer if @translations_timer?
    @translations_timer = setTimeout (()=>
      @translations_timer = null
      waiting = @translations_waiting
      @translations_waiting = {}
      asset = project.getAsset?("tiber_translations")
      write = (all)=>
        for lang,words of waiting
          all[lang] ?= {}
          all[lang][k] = v for k,v of words
        @app.client.sendRequest {
          name: "write_project_file"
          project: project.id
          file: "assets/tiber_translations.json"
          content: JSON.stringify(all, null, 1)
        },(msg)=> project.updateAssetList?()
      if asset?
        fetch(project.getFullURL()+"assets/tiber_translations.json?v="+Date.now()).then((r)-> r.json()).then((all)-> write(all or {})).catch(()-> write({}))
      else
        write({})
    ),2000
    return

  keepTiberLibrary:(msg)->
    return if not @app.project? or typeof msg.library != "string"
    @app.client.sendRequest {
      name: "save_tiber_library"
      project: @app.project.id
      file: msg.file or "main"
      library: msg.library
    },(reply)=>
      if reply.error?
        @terminal.echo "Tiber.create: #{reply.error}"
      else
        what = if reply.exports? and reply.exports.length > 0 then reply.exports.join(", ") else "nothing yet (a library gives what it exports)"
        @terminal.echo "Tiber.#{reply.library} kept on this computer (version #{reply.version}): any of your TiberScript projects reaches it. It exports #{what}."
        @app.lib_manager?.tiberLibrariesChanged?()
    return

  messageReceived:(msg)->
    try
      msg = JSON.parse msg
      switch msg.name
        when "error"
          if msg.data
            @logError msg.data
            if @app.editor.selected_source == msg.data.file
              source = @app.project.getSource(msg.data.file)
              if source? and msg.data.error
                source.annotations = [{
                  row: msg.data.line-1
                  column: msg.data.column-1
                  type: "error"
                  text: msg.data.error
                }]
                @app.project.notifyListeners "annotations"
          # console.info msg.data

        when "compile_success"
          @last_console_error = null
          source = @app.project.getSource(msg.file)
          if source?
            if source.annotations? and source.annotations.length>0
              # @terminal.clear()
              source.annotations = []
              @app.project.notifyListeners "annotations"
        when "log"
          @terminal.echo msg.data

        when "output"
          if msg.data?
            if msg.id and @command_table[msg.id]?
              c = @command_table[msg.id]
              @command_table[msg.id] = null
              c msg.data
            else
              @terminal.echo msg.data
        when "focus"
          e = document.getElementById("runiframe")
          if e?
            e.contentWindow.focus()

        when "picture_taken"
          @showPicture(msg.data)

        when "tiber_translations"
          @keepTranslations(msg.data)

        when "tiber_library"
          @keepTiberLibrary(msg)

        when "recording_started"
          @recordingStarted(msg.data)

        when "code_paused"
          @pause()

        when "exit"
          @exit()

        when "started"
          @propagate "started"

          if @pending_command?
            iframe = document.getElementById("runiframe")
            if iframe?
              @command_table[@command_id] = @pending_command.output_callback if @pending_command.output_callback?
              iframe.contentWindow.postMessage(JSON.stringify(
                name: "command"
                line: @pending_command.command
                id: if @pending_command.output_callback? then @command_id++ else undefined
              ),"*")
            @pending_command = null

        when "time_machine"
          @app.debug.time_machine.messageReceived msg

        when "tiber_online"
          @onlineRequested msg

        else
          if msg.name? and @message_listeners[msg.name]?
            @message_listeners[msg.name](msg)
          else
            @project_access.messageReceived msg

    catch err

  runCommand:(command,output_callback)->
    @nesting = 0
    return if command.trim().length==0

    if @app.project? and @app.project.language.startsWith "microscript"
      if @multiline?
        @multiline += "\n"+command
        command = @multiline

      parser = new Parser(command)
      parser.parse()
      if parser.error_info
        @nesting = parser.nesting
        if parser.unexpected_eof
          @multiline = command
        else
          @multiline = null
          @logError parser.error_info
        return
      else
        @nesting = 0
        @multiline = null

    iframe = document.getElementById("runiframe")
    if iframe?
      @command_table[@command_id] = output_callback if output_callback?
      iframe.contentWindow.postMessage(JSON.stringify(
        name: "command"
        line: command
        id: if output_callback? then @command_id++ else undefined
      ),"*")
    else
      @pending_command =
        command: command
        output_callback: output_callback

      @play()

  projectOpened:()->
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.parentElement.removeChild iframe
    @terminal.clear()
    @updateServerBar()
    @app.appui.server_splitbar.update()
    @app.appui.debug_splitbar.update()

  onlineRequested:(msg)->
    project = @app.project
    return if not project?
    if not project.networking
      @app.options.networkingChanged true
      box = document.getElementById("projectoption-networking")
      box.checked = true if box?
    return if @server_bar.running
    return if @server_bar.started_at? and Date.now() - @server_bar.started_at < 15000
    @server_bar.started_at = Date.now()
    @server_bar.startServer(true)

  updateServerBar:()->
    if @app.project? and @app.project.networking
      document.getElementById("runtime").classList.add("server-open")
      document.querySelector("#detach-button i").classList.remove "fa-window-restore"
      document.querySelector("#detach-button i").classList.add "fa-table"
    else
      document.getElementById("runtime").classList.remove("server-open")
      document.querySelector("#detach-button i").classList.add "fa-window-restore"
      document.querySelector("#detach-button i").classList.remove "fa-table"
    @server_bar.update @app.project

  projectClosed:()->
    @floating_window.close()
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.parentElement.removeChild iframe
    document.getElementById("take-picture-button").style.display = "none"
    document.getElementById("record-button").style.display = "none"
    document.getElementById("dev-overlay-button").style.display = "none"
    @recordingStopped()
    @hideAll()
    @server_bar.update(null)
    list = document.querySelectorAll ".fw-run"
    for w in list
      if w.parentNode?
        w.parentNode.removeChild w


    document.querySelector("#runtime-server-view").innerHTML = ""
    @app.appui.server_splitbar.closed1 = true
    return

  hideQRCode:()->
    if @qrcode?
      document.body.removeChild @qrcode
      @qrcode = null

  showQRCode:()->
    if @app.project?
      if @qrcode?
        @hideQRCode()
      else
        url = location.origin.replace(".dev",".io")+"/"
        url += @app.project.owner.nick+"/"
        url += @app.project.slug+"/"
        if not @app.project.public
          url += @app.project.code + "/"

        qrcode = QRCode.toDataURL url,{margin:2,scale:8},(err,url)=>
          if not err? and url?
            img = new Image
            img.src = url
            img.onload = ()=>
              b = document.getElementById("qrcode-button").getBoundingClientRect()
              img.style.position = "absolute"
              img.style.top = "#{b.y+b.height+20}px"
              img.style.left = "#{Math.min(b.x+b.width/2-132,window.innerWidth-img.width-10)}px"
              img.style["z-index"] = 20

              @qrcode = img
              @qrcode.addEventListener "click",()=>@showQRCode()
              document.body.appendChild @qrcode


  captureSettings:()->
    s = null
    try
      s = JSON.parse(localStorage.getItem("capture_settings"))
    catch err
    s = s or {}
    s.picture ?= 3840
    s.video ?= 1920
    s.shape ?= "16x9"
    s.sound ?= true
    s

  saveCaptureSettings:(s)->
    try
      localStorage.setItem "capture_settings",JSON.stringify(s)
    catch err

  takePicture:()->
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.contentWindow.postMessage(JSON.stringify(
        name: "take_picture"
        long_side: @captureSettings().picture
      ),"*")

  recordButton:()->
    if @recording?
      @stopRecording()
    else if @record_menu?
      @hideRecordMenu()
    else
      @showRecordMenu()

  showRecordMenu:()->
    @hideAll()
    s = @captureSettings()
    t = (x)=> @app.translator.get x
    @record_menu = div = document.createElement "div"
    div.className = "capture-panel record-menu"
    option = (key,value,label)->
      """<div class="cp-opt #{if s[key] == value then "on" else ""}" data-key="#{key}" data-value="#{value}">#{label}</div>"""
    div.innerHTML = """
      <div class="cp-title"><i class="fas fa-video"></i> #{t("Record a video")}</div>
      <div class="cp-row"><span>#{t("Quality")}</span>
        #{option("video",1920,"1080p")}#{option("video",2560,"1440p")}#{option("video",3840,"4K")}
      </div>
      <div class="cp-row"><span>#{t("Shape")}</span>
        #{option("shape","16x9","16:9")}#{option("shape","window",t("as the window"))}
      </div>
      <div class="cp-row"><span>#{t("Sound")}</span>
        #{option("sound",true,t("on"))}#{option("sound",false,t("off"))}
      </div>
      <div class="cp-note">60 fps · #{t("MP4 where the browser can, else WebM")} · #{t("click the red button again to stop")}</div>
      <div class="cp-buttons">
        <div class="cp-btn cp-ghost" data-act="close">#{t("Cancel")}</div>
        <div class="cp-btn cp-rec" data-act="start"><i class="fas fa-circle"></i> #{t("Start recording")}</div>
      </div>
    """
    for el in div.querySelectorAll(".cp-opt")
      do (el)=>
        el.addEventListener "click",()=>
          v = el.dataset.value
          v = if v == "true" then true else if v == "false" then false else if /^\d+$/.test(v) then parseInt(v) else v
          s[el.dataset.key] = v
          @saveCaptureSettings s
          for o in div.querySelectorAll(".cp-opt[data-key='#{el.dataset.key}']")
            o.classList.toggle "on",o == el
    div.querySelector("[data-act=close]").addEventListener "click",()=> @hideRecordMenu()
    div.querySelector("[data-act=start]").addEventListener "click",()=>
      @hideRecordMenu()
      @startRecording()
    @placePanel div,"record-button"

  hideRecordMenu:()->
    if @record_menu?
      @record_menu.remove()
      @record_menu = null

  placePanel:(div,anchor)->
    document.body.appendChild div
    b = document.getElementById(anchor).getBoundingClientRect()
    width = div.offsetWidth
    div.style.top = "#{b.y+b.height+14}px"
    div.style.left = "#{Math.max(10,Math.min(b.x+b.width/2-width/2,window.innerWidth-width-10))}px"

  startRecording:()->
    iframe = document.getElementById("runiframe")
    return if not iframe?
    s = @captureSettings()
    @recording = { starting: true }
    button = document.getElementById("record-button")
    button.classList.add "recording"
    iframe.contentWindow.postMessage(JSON.stringify(
      name: "start_recording"
      long_side: s.video
      aspect: if s.shape == "16x9" then "16x9" else undefined
      audio: s.sound
      fps: 60
    ),"*")
    iframe.focus()

  recordingStarted:(info)->
    if info? and info.error?
      @recordingStopped()
      @app.appui.showNotification info.error
      return
    @recording = { start: Date.now(), info: info }
    clearInterval @record_timer if @record_timer?
    time = document.getElementById("record-time")
    @record_timer = setInterval (()=>
      return if not @recording?.start?
      s = Math.floor((Date.now()-@recording.start)/1000)
      time.innerText = " #{Math.floor(s/60)}:#{("0"+(s%60)).slice(-2)}"
    ),250
    document.getElementById("record-button").title = "#{@app.translator.get("Stop recording")} · #{info.width}×#{info.height}"

  stopRecording:()->
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.contentWindow.postMessage(JSON.stringify(name: "stop_recording"),"*")
    document.getElementById("record-time").innerText = " …"

  recordingStopped:()->
    @recording = null
    clearInterval @record_timer if @record_timer?
    @record_timer = null
    button = document.getElementById("record-button")
    if button?
      button.classList.remove "recording"
      button.title = @app.translator.get "Record a video"
    time = document.getElementById("record-time")
    time.innerText = "" if time?

  recordingDone:(data)->
    @recordingStopped()
    return if not data.blob? or data.blob.size == 0
    @showVideo data

  hidePicture:()->
    if @picture?
      @picture.querySelector("video")?.pause()
      URL.revokeObjectURL(@picture_url) if @picture_url?
      @picture_url = null
      @picture.remove()
      @picture = null

  capturePanel:(title,anchor)->
    @hidePicture()
    @hideRecordMenu()
    @picture = div = document.createElement "div"
    div.className = "capture-panel"
    div.innerHTML = """<div class="cp-title">#{title}<i class="fas fa-times cp-x"></i></div><div class="cp-media"></div><div class="cp-info"></div><div class="cp-buttons"></div>"""
    div.querySelector(".cp-x").addEventListener "click",()=> @hidePicture()
    @placePanel div,anchor
    div

  panelButton:(div,label,icon,cls,action)->
    b = document.createElement "div"
    b.className = "cp-btn #{cls or ""}"
    b.innerHTML = """<i class="fas #{icon}"></i> #{label}"""
    b.addEventListener "click",()=> action(b)
    div.querySelector(".cp-buttons").appendChild b
    b

  showPicture:(data)->
    t = (x)=> @app.translator.get x
    div = @capturePanel """<i class="fas fa-camera"></i> #{t("Picture")}""","take-picture-button"
    img = new Image
    img.src = data
    div.querySelector(".cp-media").appendChild img
    img.onload = ()=>
      kb = Math.round(data.length*0.75/1024)
      size = if kb > 1024 then "#{(kb/1024).toFixed(1)} MB" else "#{kb} KB"
      div.querySelector(".cp-info").innerText = "#{img.naturalWidth} × #{img.naturalHeight} · PNG · #{size}"
      @placePanel div,"take-picture-button"
    @panelButton div,t("Save picture"),"fa-download","cp-save",(b)=> @savePicture data,b
    @panelButton div,t("Set as project poster"),"fa-image","",(b)=> @setAsPoster data,b

  showVideo:(data)->
    t = (x)=> @app.translator.get x
    div = @capturePanel """<i class="fas fa-video"></i> #{t("Video")}""","record-button"
    @picture_url = url = URL.createObjectURL(data.blob)
    video = document.createElement "video"
    video.src = url
    video.controls = true
    video.playsInline = true
    div.querySelector(".cp-media").appendChild video
    ext = if data.type.indexOf("mp4") >= 0 then "mp4" else "webm"
    mb = (data.blob.size/1048576).toFixed(1)
    codec = (data.codec.split("codecs=")[1] or "").split(",")[0].split(".")[0]
    secs = Math.round(data.duration)
    div.querySelector(".cp-info").innerText = "#{data.width} × #{data.height} · 60 fps · #{ext.toUpperCase()}#{if codec then " "+codec else ""} · #{Math.floor(secs/60)}:#{("0"+(secs%60)).slice(-2)} · #{mb} MB"
    video.preload = "auto"
    video.onloadedmetadata = ()=>
      video.currentTime = Math.min(0.5,video.duration/2) if isFinite(video.duration)
      @placePanel div,"record-button"
    @panelButton div,t("Save video"),"fa-download","cp-save",()=>
      link = document.createElement "a"
      link.href = url
      link.download = "#{@app.project.slug}-#{@stamp()}.#{ext}"
      link.click()
    @panelButton div,t("This frame as a picture"),"fa-camera","",()=>
      canvas = document.createElement "canvas"
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext("2d").drawImage video,0,0
      @showPicture canvas.toDataURL("image/png")

  stamp:()->
    d = new Date()
    pad = (n)-> ("0"+n).slice(-2)
    "#{d.getFullYear()}#{pad(d.getMonth()+1)}#{pad(d.getDate())}-#{pad(d.getHours())}#{pad(d.getMinutes())}#{pad(d.getSeconds())}"

  savePicture:(data,button)->
    link = document.createElement("a")
    link.setAttribute("href", data);
    link.setAttribute("download", "#{@app.project.slug}-#{@stamp()}.png")
    link.click()
    button.classList.add "done"

  setAsPoster:(data,button)->
    button.classList.add "done"
    img = new Image
    img.src = data
    img.onload = ()=>
      W = 1920
      H = 1080
      canvas = document.createElement "canvas"
      canvas.width = W
      canvas.height = H
      ctx = canvas.getContext "2d"
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"
      ctx.fillStyle = "#000"
      ctx.fillRect 0,0,W,H
      source = img
      sw = img.width
      sh = img.height
      target = Math.max(W/sw,H/sh)
      while target < 0.5
        step = document.createElement "canvas"
        step.width = Math.round(sw/2)
        step.height = Math.round(sh/2)
        sctx = step.getContext "2d"
        sctx.imageSmoothingQuality = "high"
        sctx.drawImage source,0,0,step.width,step.height
        source = step
        sw = step.width
        sh = step.height
        target = Math.max(W/sw,H/sh)
      if img.width < img.height
        r = H/sh
        ctx.drawImage source,W/2-sw*r/2,0,sw*r,H
      else
        r = Math.max(W/sw,H/sh)
        ctx.drawImage source,W/2-sw*r/2,H/2-sh*r/2,sw*r,sh*r

      data = canvas.toDataURL("image/png").split(",")[1]
      poster = @app.project.getSprite "poster"
      @app.client.sendRequest {
        name: "write_project_file"
        project: @app.project.id
        file: "sprites/poster.png"
        properties:
          frames: 1
          fps: 5
        content: data
      },(msg)=>
        @app.project.updateSpriteList()
        if poster?
          poster.reload()
        @app.appui.showNotification @app.translator.get("The project poster is set: 1920 × 1080")

  hideAll:()->
    @hideQRCode()
    @hidePicture()
    @hideRecordMenu()

  exit:()->
    @projectClosed()
    document.getElementById("run-button").classList.remove("selected")
    document.getElementById("pause-button").classList.remove("selected")
    document.getElementById("reload-button").classList.remove("selected")
    document.getElementById("run-button-win").classList.remove("selected")
    document.getElementById("pause-button-win").classList.remove("selected")
    document.getElementById("reload-button-win").classList.remove("selected")
    @propagate "exit"

  postMessage:(data)->
    iframe = document.getElementById("runiframe")
    if iframe?
      iframe.contentWindow.postMessage JSON.stringify(data),"*"

  addMessageListener:(name,callback)->
    @message_listeners[name] = callback

  toggleTunables:()->
    if @tunables_panel? then @closeTunables() else @openTunables()

  openTunables:()->
    @message_listeners["tiber_tunables"] = (msg)=> @showTunables(msg.list or [])
    @tunables_panel = document.createElement "div"
    @tunables_panel.classList.add "tunables-panel"
    @tunables_panel.innerHTML = "<h4><span>Tunable values</span><span class='tunables-save-all' title='Write every changed value into the code'>write all to code</span></h4><div class='tunables-list'><div class='tunables-empty'>Asking the game...</div></div>"
    @tunables_panel.querySelector(".tunables-save-all").addEventListener "click",()=> @writeAllTunables()
    document.body.appendChild @tunables_panel
    @placeTunables()
    @tunables_place = ()=> @placeTunables()
    window.addEventListener "resize",@tunables_place
    document.getElementById("code-tunables").classList.add "open"
    @tunables_waiting = setTimeout (()=>
      empty = @tunables_panel?.querySelector(".tunables-empty")
      empty.innerHTML = "Run the game, and the values it marks <b>export</b> show here, live." if empty?
    ),1500
    @tunables_changed = {}
    @tunables_rows = {}
    @postMessage { name: "tiber", op: "tunables" }
    @tunables_timer = setInterval (()=> @postMessage { name: "tiber", op: "tunables" }),1000

  closeTunables:()->
    clearInterval @tunables_timer if @tunables_timer?
    @tunables_timer = null
    if @tunables_panel? and @tunables_panel.parentElement?
      @tunables_panel.parentElement.removeChild @tunables_panel
    @tunables_panel = null
    clearTimeout @tunables_waiting if @tunables_waiting?
    window.removeEventListener "resize",@tunables_place if @tunables_place?
    @tunables_place = null
    document.getElementById("code-tunables")?.classList.remove "open"

  placeTunables:()->
    return if not @tunables_panel?
    button = document.getElementById("code-tunables")
    r = button.getBoundingClientRect()
    width = 300
    left = Math.max(8,Math.min(window.innerWidth-width-8,r.right-width))
    @tunables_panel.style.left = "#{left}px"
    @tunables_panel.style.top = "#{r.bottom+4}px"
    @tunables_panel.style.maxHeight = "#{Math.max(120,window.innerHeight-r.bottom-24)}px"

  showTunables:(list)->
    return if not @tunables_panel?
    box = @tunables_panel.querySelector(".tunables-list")
    if list.length == 0
      box.innerHTML = "<div class='tunables-empty'>Nothing is exported yet. Inside an archetype or a data block, <b>export speed = 2</b> puts it here.</div>"
      @tunables_rows = {}
      return
    empty = box.querySelector(".tunables-empty")
    box.removeChild empty if empty?
    for t in list
      continue if typeof t.value != "number"
      row = @tunables_rows[t.name]
      if not row?
        row = @makeTunableRow(t)
        @tunables_rows[t.name] = row
        box.appendChild row.div
      row.info = t
      if not row.dragging and document.activeElement != row.number
        row.number.value = t.value
        row.slider.value = t.value
    return

  makeTunableRow:(t)->
    div = document.createElement "div"
    div.classList.add "tunable"
    head = document.createElement "div"
    head.classList.add "tunable-head"
    name = document.createElement "span"
    name.classList.add "tunable-name"
    name.innerText = t.name
    name.title = "#{t.name}#{if t.file then ' (' + t.file + ', line ' + t.line + ')' else ''}"
    number = document.createElement "input"
    number.type = "number"
    number.step = "any"
    save = document.createElement "span"
    save.classList.add "tunable-save"
    save.innerHTML = "<i class='fas fa-file-import'></i>"
    save.title = "Write this value into the code"
    head.appendChild name
    head.appendChild number
    head.appendChild save
    slider = document.createElement "input"
    slider.type = "range"
    span = Math.max(1, Math.abs(t.value) * 2)
    slider.min = if t.value >= 0 then 0 else -span
    slider.max = span
    slider.step = if Number.isInteger(t.value) and span >= 10 then 1 else span / 200
    div.appendChild head
    div.appendChild slider
    row = { div: div, number: number, slider: slider, info: t, dragging: false }
    send = (v)=>
      v = parseFloat(v)
      return if isNaN(v)
      @tunables_changed[row.info.name] = { info: row.info, value: v }
      @postMessage { name: "tiber", op: "set", tunable: row.info.name, value: v }
    slider.addEventListener "input",()=>
      number.value = slider.value
      send slider.value
    slider.addEventListener "mousedown",()=> row.dragging = true
    slider.addEventListener "mouseup",()=> row.dragging = false
    number.addEventListener "change",()=>
      slider.value = number.value
      send number.value
    save.addEventListener "click",()=> @writeTunable(row.info, parseFloat(number.value))
    row

  writeAllTunables:()->
    for name,c of @tunables_changed
      @writeTunable(c.info, c.value)
    @tunables_changed = {}

  writeTunable:(info,value)->
    return if not info.file or not info.line or isNaN(value)
    source = @app.project.getSource(info.file)
    return if not source?
    field = info.field or info.name.split(".").pop()
    text = if Number.isInteger(value) then String(value) else String(Math.round(value * 10000) / 10000)
    re = new RegExp("^(\\s*export\\s+" + field + "\\s*=\\s*)([^\\n]*?)(\\s*(//.*)?)$")
    lines = source.content.split("\n")
    return if not lines[info.line - 1]? or not re.test(lines[info.line - 1])
    if @app.editor.selected_source != info.file
      @app.editor.setSelectedSource info.file
    session = @app.editor.editor.getSession()
    current = session.getLine(info.line - 1)
    m = re.exec(current)
    return if not m?
    Range = ace.require("ace/range").Range
    session.replace new Range(info.line - 1, m[1].length, info.line - 1, m[1].length + m[2].length), text

  addListener:(callback)->
    @listeners.push(callback)

  propagate:(event)->
    for l in @listeners
      l(event)


class @ServerBar
  constructor:(@app)->
    document.getElementById("start-server-button").addEventListener "click",()=>@startServer(true)
    document.getElementById("start-server-tab-button").addEventListener "click",()=>@startServer(false)
    document.getElementById("stop-server-button").addEventListener "click",()=>@stopServer()

  update:(@project)->
    if @project? and @project.networking
      if @watcher?
        @watcher.stop()
      @watcher = new ServerWatcher @app,@
    else if @watcher?
      @watcher.stop()
      delete @watcher

    @forced_stop = false

  setStatus:(status,message)->
    @running = status == "running" and not @forced_stop
    if status == "running" and not @forced_stop
      document.querySelector("#serverbar .status").classList.add "running"
      document.getElementById("start-server-button").style.display = "none"
      document.getElementById("start-server-tab-button").style.display = "none"
      document.getElementById("stop-server-button").style.display = "inline-block"
    else
      document.querySelector("#serverbar .status").classList.remove "running"
      document.getElementById("start-server-button").style.display = "inline-block"
      document.getElementById("start-server-tab-button").style.display = "inline-block"
      document.getElementById("stop-server-button").style.display = "none"

    document.querySelector("#serverbar .status-info").innerText = message

  startServer:(embedded)->
    @forced_stop = false
    if @app.project?
      url = dev_domain+"/"
      url += @app.project.owner.nick+"/"
      url += @app.project.slug+"/"
      if not @app.project.public
        url += @app.project.code + "/"
      url += "?server"
      if not embedded
        @server_tab = window.open url
      else
        parent = document.getElementById("runtime-server-view")
        parent.style.overflow = "hidden"
        iframe = """<iframe src="#{url}" style="position: absolute ; top: 0 ; left: 0 ; width: 100% ; height: 100% ; border: none ;"></iframe>"""
        parent.innerHTML = iframe
        @app.appui.server_splitbar.closed1 = false
        @app.appui.server_splitbar.update()
        @app.appui.debug_splitbar.update()

  stopServer:()->
    document.getElementById("runtime-server-view").innerHTML = ""
    @app.appui.server_splitbar.closed1 = true
    @app.appui.server_splitbar.update()
    @app.appui.debug_splitbar.update()

    if @server_tab?
      @server_tab.close()
      @server_tab = null

    @forced_stop = true

class @ServerWatcher
  constructor:(@app,@server_bar)->
    @project = @app.project
    @watch()
    @interval = setInterval (()=>@watch()),1000

  watch:()->
    if @socket? and @socket.readyState <= 1
      if @socket.readyState == 1
        @sendCheck()
    else
      if @socket?
        try
          @socket.close()
        catch err
        delete @socket
      @getRelay (address)=>@connect(address)

  sendCheck:()->
    try
      @socket.send JSON.stringify
        name: "mp_server_status"
        server_id: """#{@project.owner.nick}/#{@project.slug}"""
    catch err
      console.error err

  getRelay:(callback)->
    if @relay?
      return callback @relay

    @app.client.sendRequest {
      name: "get_relay_server"
    },(msg)=>
      if msg.name == "error"
        @server_bar.setStatus "error",msg.error
      else
        address = msg.address
        if address == "self"
          address = location.origin.replace "http", "ws"
        callback(@relay = address)

  stop:()->
    clearInterval @interval

  connect:(address)->
    try
      @socket = new WebSocket(address)
    catch err
      @server_bar.setStatus "error",@app.translator.get("Relay service unreachable")

    @socket.onerror = ()=>
      @server_bar.setStatus "error",@app.translator.get("Relay service unreachable")

    @socket.onmessage = (msg)=>
      console.info "received: "+msg.data
      try
        msg = JSON.parse msg.data
        if msg.name == "mp_server_status"
          if msg.running
            @server_bar.setStatus "running",@app.translator.get("Running")
          else
            @server_bar.setStatus "stopped",@app.translator.get("Server is not running")
      catch err
        console.error err

    @socket.onopen = ()=>
      @sendCheck()

class @FloatingRunWindow
  constructor:(@app)->
    origin = "#{location.origin.replace(".dev",".io")}"
    if @app.project.properties and @app.project.properties.embedder_policy
      console.info "replacing origin to .dev"
      origin = origin.replace(".io",".dev")

    code = if @app.project.public then "" else "#{@app.project.code}/"
    url = "#{origin}/#{@app.project.owner.nick}/#{@app.project.slug}/#{code}"

    bounds = document.querySelector("#device").getBoundingClientRect()
    if not FloatingRunWindow.offset?
      FloatingRunWindow.offset = 0
      FloatingRunWindow.id = 1

    width = bounds.width/2
    height = bounds.height/2
    left = FloatingRunWindow.offset
    top = FloatingRunWindow.offset

    if FloatingRunWindow.id < 5
      id = FloatingRunWindow.id-1
      left = (id%2)*bounds.width/2
      top = Math.floor(id/2)*bounds.height/2

    FloatingRunWindow.offset = (FloatingRunWindow.offset+40) % 200

    div = document.createElement "div"
    div.style = "top: #{top}px; left: #{left}px; width: #{width}px; height: #{height}px; display: block; z-index: 11;"
    div.classList.add "floating-window"
    div.classList.add "fw-run"
    div.style.position = "absolute"
    div.id = id = "fw-run-"+FloatingRunWindow.id++
    div.innerHTML = """
<div class="content" style="padding: 1px ; top: 0px ; bottom: 0px ; left: 0 ; right: 0 ;">
  <iframe allow="autoplay #{origin}; gamepad #{origin}; midi #{origin}" src="#{url}?debug" style="width: 100% ; height: 100% ; border: none ;" class=""></iframe>
</div>
<div class="titlebar" style="background: rgba(128,128,128,.25)">
  <div class="title">Client #{FloatingRunWindow.id-1}</div>
  <i class="minify fas fa-times-circle" style="background:none;"></i>
</div>
<div class="navigation" style="background: none ; pointer-events: none ;"><i class="resize fa fa-grip-horizontal" style="pointer-events: auto ; color: rgba(255,255,255,.5) ; background: rgba(0,0,0,.25) ; border-radius: 40px ; right: -5px ; bottom: -5px ;"></i></div>
"""
    parent = document.querySelector "#runtime .devicecontainer"
    parent.appendChild(div)
    div.querySelector(".titlebar").addEventListener "mouseup",()=>
      console.info "focusing window"
      div.querySelector("iframe").contentWindow.focus()

    new FloatingWindow @app,id,{
      floatingWindowClosed:()=>
        parent.removeChild div
    }



class @Player
  constructor:(@listener)->
    #src = document.getElementById("code").innerText
    @source_count = 0
    @sources = {}
    @resources = resources
    @request_id = 1
    @pending_requests = {}
    if resources.sources?
      for source in resources.sources
        @loadSource(source)
    else if window.ms_sources? and Object.keys(window.ms_sources).length > 0
      @sources[name] = code for name,code of window.ms_sources
      @start()
    else
      @sources.main = if window.ms_code? then window.ms_code else document.getElementById("code").innerText
      @start()

  loadSource:(source)->
    req = new XMLHttpRequest()
    req.onreadystatechange = (event) =>
      if req.readyState == XMLHttpRequest.DONE
        if req.status == 200
          name = source.file.split(".")[0]
          @sources[name] = req.responseText
          @source_count++
          if @source_count>=resources.sources.length and not @runtime?
            @start()

    req.open "GET",location.origin+location.pathname+"ms/#{source.file}?v=#{source.version}"
    req.send()

  loadTiberLibraries:(next)->
    window.ms_tiber_libraries = {}
    done = false
    finish = ()=>
      return if done
      done = true
      next()
    fetch(location.origin+location.pathname+"tiber-libraries.json").then((r)-> if r.ok then r.json() else []).then((list)=>
      for lib in (list or []) when lib? and typeof lib.source == "string"
        window.ms_tiber_libraries[lib.name] = { source: lib.source, exports: lib.exports or [], project: lib.project }
      finish()
    ).catch(()=> finish())
    setTimeout finish,3000

  start:()->
    if typeof TiberLib != "undefined" and not window.ms_tiber_libraries? and not window.exported_project
      return @loadTiberLibraries ()=> @start()
    @runtime = new Runtime((if window.exported_project then "" else location.origin+location.pathname),@sources,resources,@)

    @client = new PlayerClient @

    wrapper = document.getElementById("canvaswrapper")
    wrapper.appendChild @runtime.screen.canvas

    window.addEventListener "resize",()=>@resize()
    @resize()
    #@runtime.start()

    touchStartListener = (event)=>
      event.preventDefault()
      #event.stopPropagation()
      #event.stopImmediatePropagation()
      @runtime.screen.canvas.removeEventListener "touchstart",touchStartListener
      true

    touchListener = (event)=>
      #event.preventDefault()
      #event.stopPropagation()
      #event.stopImmediatePropagation()
      #@runtime.screen.canvas.removeEventListener "touchend",touchListener
      if @runtime? and @runtime.vm? and @runtime.vm.context.global.system.disable_autofullscreen
        return true
      else
        @setFullScreen()
      true

    @runtime.screen.canvas.addEventListener "touchstart",touchStartListener
    @runtime.screen.canvas.addEventListener "touchend",touchListener
    @runtime.start()

    window.addEventListener "message",(msg)=>@messageReceived(msg)

    @postMessage
      name: "focus"

  resize:()->
    @runtime.screen.resize()
    if @runtime.vm?
      if not @runtime.vm.context.global.draw? and not @runtime.vm.runner.keepsDrawing?()
        @runtime.update_memory = {}
        for file,src of @runtime.sources
          @runtime.updateSource(file,src,false)
      else if @runtime.stopped
        @runtime.drawCall()

  setFullScreen:()->
    if document.documentElement.webkitRequestFullScreen? and not document.webkitIsFullScreen
      document.documentElement.webkitRequestFullScreen()
    else if document.documentElement.requestFullScreen? and not document.fullScreen
      document.documentElement.requestFullScreen()
    else if document.documentElement.mozRequestFullScreen? and not document.mozFullScreen
      document.documentElement.mozRequestFullScreen()

    if window.screen? and window.screen.orientation? and window.ms_orientation in ["portrait","landscape"]
      window.screen.orientation.lock(window.ms_orientation).then(null, (error)->
        #console.error error
      )

  reportError:(err)->
    @postMessage
      name:"error"
      data: err

  log:(text)->
    @postMessage
      name:"log"
      data: text

  codePaused:()->
    @postMessage
      name:"code_paused"

  exit:()->
    @postMessage
      name: "exit"

  messageReceived:(msg)->
    data = msg.data
    return if typeof data != "string"
    try
      data = JSON.parse data
      switch data.name
        when "command"
          @runtime.runCommand data.line,(res)=>
            if not data.line.trim().startsWith("print")
              @postMessage
                name: "output"
                data: res
                id: data.id

        when "pause"
          @runtime.stop()

        when "step_forward"
          @runtime.stepForward()

        when "resume"
          @runtime.resume()

        when "code_updated"
          code = data.code
          file = data.file.split(".")[0]
          if @runtime.vm?
            @runtime.vm.clearWarnings()
          @runtime.updateSource(file,code,true)

        when "sprite_updated"
          file = data.file
          @runtime.updateSprite(file,0,data.data,data.properties)

        when "map_updated"
          file = data.file
          @runtime.updateMap(file,0,data.data)

        when "toggle_dev_overlay"
          if @runtime.hasPerfMonitor()
            @runtime.dev ?= new DevOverlay @runtime
            @runtime.dev.toggle()

        when "take_picture"
          @runtime.screen.takePicture ((pic)=>
            @postMessage
              name: "picture_taken"
              data: pic
          ),data.long_side

          if @runtime.stopped and not data.long_side
            @runtime.drawCall()

        when "start_recording"
          @recorder.stop() if @recorder?
          @recorder = new GameRecorder @,data
          info = @recorder.start()
          @postMessage
            name: "recording_started"
            data: info

        when "stop_recording"
          if @recorder?
            recorder = @recorder
            @recorder = null
            recorder.stop()

        when "time_machine"
          @runtime.time_machine.messageReceived data

        when "tiber"
          runner = @runtime.vm?.runner
          if runner?.tiberMessage?
            runner.tiberMessage data,(reply)=> @postMessage reply

        when "watch"
          @runtime.watch(data.list)

        when "stop_watching"
          @runtime.stopWatching()

        else
          if data.request_id?
            if @pending_requests[data.request_id]?
              @pending_requests[data.request_id](data)
              delete @pending_requests[data.request_id]

    catch err
      console.error err


  call:(name,args)->
    if @runtime? and @runtime.vm?
      @runtime.vm.call(name,args)

  setGlobal:(name,value)->
    if @runtime? and @runtime.vm?
      @runtime.vm.context.global[name] = value

  exec:(command,callback)->
    if @runtime?
      @runtime.runCommand command,callback

  postMessage:(data)->
    if window != window.parent
      window.parent.postMessage JSON.stringify(data),"*"
    if @listener?
      try
        @listener(data)
      catch err
        console.error err

  postRequest:(data,callback)->
    data.request_id = @request_id
    @pending_requests[@request_id++] = callback
    @postMessage(data)

class @GameRecorder
  @TYPES = [
    "video/mp4;codecs=avc1.640034,mp4a.40.2"
    "video/mp4;codecs=avc1.640028,mp4a.40.2"
    "video/mp4;codecs=avc1,mp4a.40.2"
    "video/webm;codecs=vp9,opus"
    "video/webm;codecs=vp8,opus"
    "video/mp4"
    "video/webm"
  ]

  constructor:(@player,@options)->
    @runtime = @player.runtime
    @screen = @runtime.screen

  bestType:(audio)->
    return null if not window.MediaRecorder?
    for t in GameRecorder.TYPES
      type = if audio then t else t.replace(/,(mp4a\.40\.2|opus)/,"")
      return type if MediaRecorder.isTypeSupported(type)
    null

  start:()->
    @fps = @options.fps or 60
    @page = window.PageCapture? and PageCapture.needed(@screen.canvas)
    if @page
      size = PageCapture.sizeFor(@options.long_side or 0)
      canvas = @page_canvas = document.createElement "canvas"
      canvas.width = Math.max(2,size.w - size.w%2)
      canvas.height = Math.max(2,size.h - size.h%2)
      PageCapture.paint canvas
    else
      @screen.setCapture (@options.long_side or 0),@options.aspect if @screen.setCapture?
      @runtime.drawCall() if @runtime.stopped
      canvas = @screen.canvas

    if not canvas.captureStream? or not window.MediaRecorder?
      @screen.setCapture 0,null if not @page and @screen.setCapture?
      return { error: "This browser cannot record video." }

    @stream = canvas.captureStream(0)
    @track = @stream.getVideoTracks()[0]
    manual = @track? and @track.requestFrame? and (@page or @screen.afterDraw?)
    if not manual
      @stream = canvas.captureStream(@fps)
      @track = @stream.getVideoTracks()[0]
    if @page
      last = 0
      step = (t)=>
        return if @finished or not @page_loop?
        if t-last >= 1000/@fps-2
          last = t
          PageCapture.paint canvas
          @track.requestFrame() if manual
        @page_loop = requestAnimationFrame step
      @page_loop = requestAnimationFrame step
    else if manual
      @screen.frame_listener = ()=> @track.requestFrame()

    audio = null
    if @options.audio != false and @runtime.audio?
      audio = @runtime.audio.startRecordingStream()
      if audio?
        @stream.addTrack t for t in audio.getAudioTracks()

    @type = @bestType(audio?)
    pixels = canvas.width*canvas.height
    bits = @options.bitrate or Math.round(Math.min(120e6,Math.max(12e6,pixels*@fps*0.19)))
    options = { videoBitsPerSecond: bits, audioBitsPerSecond: 320000 }
    options.mimeType = @type if @type?
    try
      @media = new MediaRecorder @stream,options
    catch err
      @media = new MediaRecorder @stream
    @chunks = []
    @media.ondataavailable = (e)=> @chunks.push e.data if e.data? and e.data.size > 0
    @media.onstop = ()=> @finish()
    @started = Date.now()
    @media.start 1000
    {
      type: @media.mimeType or @type or ""
      width: canvas.width
      height: canvas.height
      fps: @fps
      bitrate: bits
      audio: audio?
    }

  stop:()->
    @screen.frame_listener = null
    if @page_loop?
      cancelAnimationFrame @page_loop
      @page_loop = null
    if @media? and @media.state != "inactive"
      @media.stop()
    else
      @finish()

  finish:()->
    return if @finished
    @finished = true
    canvas = @page_canvas or @screen.canvas
    width = canvas.width
    height = canvas.height
    if @page_loop?
      cancelAnimationFrame @page_loop
      @page_loop = null
    @runtime.audio.stopRecordingStream() if @runtime.audio?.stopRecordingStream?
    @screen.setCapture 0,null if @screen.setCapture?
    @runtime.drawCall() if @runtime.stopped
    t.stop() for t in @stream.getVideoTracks() if @stream?
    type = (@media?.mimeType or @type or "video/webm").split(";")[0]
    blob = new Blob @chunks or [],{ type: type }
    message =
      name: "recording_done"
      blob: blob
      type: type
      codec: @media?.mimeType or ""
      width: width
      height: height
      duration: (Date.now()-@started)/1000
    if window != window.parent
      window.parent.postMessage message,"*"

if navigator.serviceWorker? and not window.skip_service_worker
  navigator.serviceWorker.register('sw.js', { scope: location.pathname }).then((reg)->
    console.log('Registration succeeded. Scope is' + reg.scope)
  ).catch (error)->
    console.log('Registration failed with' + error)


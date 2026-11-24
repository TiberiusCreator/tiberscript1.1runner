class @Music
  constructor:(@audio,@url)->
    @tag = new Audio()
    @tag.preload = "none"
    @tag.src = @url
    @tag.addEventListener "error", ()=> Sound.cannotPlay(@url) if not @released and Sound?.cannotPlay? and @tag.error? and @tag.error.code in [3,4]
    @playing = false

  route:()->
    return if @routed or not @audio.context? or not @audio.context.createMediaElementSource?
    try
      source = @audio.context.createMediaElementSource(@tag)
      source.connect @audio.getOutput()
      @routed = true
    catch err
      console.error err

  start:()->
    if @released
      @released = false
      @tag.src = @url
    @tag.preload = "auto"
    try
      p = @tag.play()
      p.catch((err)=> @audio.addToWakeUpList(@) if err? and err.name == "NotAllowedError" and @playing) if p? and p.catch?
    catch err
    return

  release:()->
    return if @released or @playing or not @tag.currentSrc
    @released = true
    @tag.pause()
    @tag.removeAttribute "src"
    @tag.load()

  play:(volume=1,loopit=false)->
    @route() if @audio.recording
    @playing = true
    @tag.loop = if loopit then true else false
    @tag.volume = volume

    if @audio.isStarted()
      @start()
    else
      @audio.addToWakeUpList @

    @audio.addPlaying @

    {
      play:()=>
        @playing = true
        @audio.addPlaying @
        if @audio.isStarted() then @start() else @audio.addToWakeUpList @
      stop:()=>
        @playing = false
        @tag.pause()
        @audio.removePlaying @
      setVolume:(volume)=> @tag.volume = Math.max(0,Math.min(1,volume))
      getPosition: ()=> @tag.currentTime
      getDuration: ()=> @tag.duration
      setPosition: (pos)=>
        pos = Math.max(0,Number(pos) or 0)
        pos = Math.min(@tag.duration,pos) if isFinite(@tag.duration)
        return if Math.abs(@tag.currentTime-pos) < 0.001
        @tag.pause()
        try
          @tag.currentTime = pos
        catch err
        if @playing
          @start()
    }

  wakeUp:()->
    if @playing
      @start()

  stop:()->
    @playing = false
    @tag.pause()


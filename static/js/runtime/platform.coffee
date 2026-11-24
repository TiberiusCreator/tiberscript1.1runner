class @Platform
  constructor:(@runtime)->
    @defined = {}
    @order = []
    @state = null
    @backend = null
    @board_cache = {}
    @toasts = []
    @show_toasts = 1
    @events = []
    if window.microstudioPlatform?
      try
        info = window.microstudioPlatform.info()
      catch err
        info = null
      @backend = new PlatformBridgeBackend @, window.microstudioPlatform, info if info? and info.name

  storage:()->
    try
      s = @runtime.vm.context.global.storage
    catch err
      s = null
    s

  load:()->
    return @state if @state?
    s = @storage()
    return (@early ?= @fill({})) if not s?
    v = s.get("ms_platform")
    @state = @fill(if v? and typeof v == "object" then v else {})
    if @early?
      for part in ["achievements", "stats", "cloud"]
        for k,v of @early[part]
          @state[part][k] ?= v
      @early = null
    @state

  fill:(st)->
    st.achievements ?= {}
    st.stats ?= {}
    st.boards ?= {}
    st.cloud ?= {}
    st.user ?= { id: "local", name: "Player" }
    st

  save:()->
    s = @storage()
    s.set("ms_platform", @state) if s? and @state?

  name:()-> if @backend? then @backend.name else "web"

  note:(type,id,extra)->
    @events.push { type: type, id: id, extra: extra, time: Date.now() }
    @events.splice(0, @events.length - 20) if @events.length > 20

  define:(id,name,description,icon)->
    id = String(id)
    @order.push id if not @defined[id]?
    @defined[id] =
      id: id
      name: (if name? then String(name) else id)
      description: (if description? then String(description) else "")
      icon: icon or null
    1

  unlock:(id)->
    id = String(id)
    st = @load()
    return 0 if st.achievements[id]
    st.achievements[id] = Date.now()
    @save()
    @note "achievement", id
    @backend.unlock(id) if @backend?
    @toast id if @show_toasts and (not @backend? or not @backend.ownToasts)
    1

  unlocked:(id)-> if @load().achievements[String(id)] then 1 else 0

  clearAchievement:(id)->
    id = String(id)
    st = @load()
    delete st.achievements[id]
    @save()
    @backend.clearAchievement(id) if @backend?
    1

  achievementList:()->
    st = @load()
    ids = @order.slice()
    ids.push(id) for id of st.achievements when ids.indexOf(id) < 0
    for id in ids
      d = @defined[id] or { id: id, name: id, description: "" }
      { id: id, name: d.name, description: d.description, unlocked: (if st.achievements[id] then 1 else 0) }

  stat:(name)->
    v = @load().stats[String(name)]
    if typeof v == "number" then v else 0

  setStat:(name,value)->
    value = Number(value)
    return 0 if not isFinite(value)
    @load().stats[String(name)] = value
    @save()
    @backend.setStat(String(name), value) if @backend?
    value

  addStat:(name,amount=1)-> @setStat name, @stat(name)+Number(amount or 0)

  submitScore:(board,score)->
    board = String(board)
    score = Number(score)
    return 0 if not isFinite(score)
    st = @load()
    list = st.boards[board] ?= []
    list.push { name: st.user.name, score: score, time: Date.now() }
    list.sort (a,b)-> b.score - a.score
    list.splice(10)
    @save()
    @note "score", board, score
    @backend.submitScore(board, score) if @backend?
    1

  scores:(board)->
    board = String(board)
    cached = @board_cache[board]
    @refreshScores(board) if @backend? and (not cached? or Date.now() - cached.time > 30000)
    list = if cached? then cached.list else (@load().boards[board] or [])
    for e,i in list
      { rank: e.rank or i+1, name: e.name, score: e.score }

  refreshScores:(board)->
    return 0 if not @backend?
    board = String(board)
    @board_cache[board] ?= { time: 0, list: @load().boards[board] or [] }
    @board_cache[board].time = Date.now()
    @backend.scores board, (list)=>
      @board_cache[board] = { time: Date.now(), list: list } if Array.isArray(list)
    1

  cloudSave:(name,value)->
    name = String(name)
    @load().cloud[name] = JSON.parse(JSON.stringify(if value? then value else 0))
    @save()
    @backend.cloudSave(name, @state.cloud[name]) if @backend?
    1

  cloudLoad:(name)->
    name = String(name)
    if @backend?
      v = @backend.cloudLoad(name)
      return v if v?
    v = @load().cloud[name]
    if v? then v else 0

  cloudDelete:(name)->
    name = String(name)
    delete @load().cloud[name]
    @save()
    @backend.cloudDelete(name) if @backend?
    1

  user:()->
    u = if @backend? and @backend.user? then @backend.user() else null
    u = @load().user if not u?
    { id: String(u.id), name: String(u.name) }

  setPlayerName:(name)->
    @load().user.name = String(name)
    @save()
    1

  setPresence:(text)->
    @presence = String(if text? then text else "")
    @backend.setPresence(@presence) if @backend?
    1

  openOverlay:(what)->
    return 0 if not @backend? or not @backend.openOverlay?
    if @backend.openOverlay(String(what or "")) then 1 else 0

  use:(backend)->
    return 0 if not backend? or typeof backend != "object"
    @backend = new PlatformCustomBackend @, backend
    1

  toast:(id)->
    d = @defined[id] or { name: id, description: "" }
    return if not document? or not document.body?
    @toast_queue = [] if not @toast_queue?
    @toast_queue.push d
    @nextToast() if not @toast_showing

  nextToast:()->
    d = if @toast_queue? then @toast_queue.shift() else null
    if not d?
      @toast_showing = false
      return
    @toast_showing = true
    box = document.createElement "div"
    box.style.cssText = "position:fixed;left:50%;top:14px;transform:translate(-50%,-30px);opacity:0;z-index:1000;background:rgba(14,14,30,0.92);color:#fff;border:1px solid #FFD750;border-radius:8px;padding:8px 14px;font:13px sans-serif;box-shadow:0 4px 18px rgba(0,0,0,0.5);transition:transform .25s,opacity .25s;pointer-events:none;text-align:center;max-width:80vw"
    title = document.createElement "div"
    title.style.cssText = "color:#FFD750;font-weight:bold;font-size:11px;letter-spacing:1px;margin-bottom:2px"
    waiting = @toast_queue.length
    title.innerText = "ACHIEVEMENT UNLOCKED" + (if waiting>0 then "  (+#{waiting})" else "")
    text = document.createElement "div"
    text.innerText = d.name + (if d.description then ": " + d.description else "")
    box.appendChild title
    box.appendChild text
    document.body.appendChild box
    requestAnimationFrame =>
      box.style.transform = "translate(-50%,0)"
      box.style.opacity = "1"
    stay = if waiting>2 then 1400 else if waiting>0 then 2000 else 3200
    setTimeout (=>
      box.style.opacity = "0"
      box.style.transform = "translate(-50%,-30px)"
      setTimeout (=>
        box.remove()
        @nextToast()
      ), 300
    ), stay

  getInterface:()->
    return @interface if @interface?
    p = @
    @interface =
      define: (id,name,description,icon)-> p.define(id,name,description,icon)
      unlock: (id)-> p.unlock(id)
      unlocked: (id)-> p.unlocked(id)
      clearAchievement: (id)-> p.clearAchievement(id)
      achievementList: ()-> p.achievementList()
      stat: (name)-> p.stat(name)
      setStat: (name,value)-> p.setStat(name,value)
      addStat: (name,amount)-> p.addStat(name,amount)
      submitScore: (board,score)-> p.submitScore(board,score)
      scores: (board)-> p.scores(board)
      refreshScores: (board)-> p.refreshScores(board)
      cloudSave: (name,value)-> p.cloudSave(name,value)
      cloudLoad: (name)-> p.cloudLoad(name)
      cloudDelete: (name)-> p.cloudDelete(name)
      user: ()-> p.user()
      setPlayerName: (name)-> p.setPlayerName(name)
      setPresence: (text)-> p.setPresence(text)
      openOverlay: (what)-> p.openOverlay(what)
      showToasts: (value)-> p.show_toasts = (if value then 1 else 0)
      use: (backend)-> p.use(backend)
      events: ()-> p.events.slice()
    Object.defineProperty @interface, "name", { get: (-> p.name()), enumerable: true }
    Object.defineProperty @interface, "ready", { get: (-> if not p.backend? or p.backend.ready then 1 else 0), enumerable: true }
    Object.defineProperty @interface, "__engine", { value: true, enumerable: false }
    @interface

class @PlatformBridgeBackend
  constructor:(@platform,@bridge,info)->
    @name = info.name
    @ownToasts = !!info.ownToasts
    @cached_user = info.user if info.user?
    @ready = true
    try
      st = @platform.load()
      if info.achievements?
        for id,value of info.achievements when value
          st.achievements[id] ?= Date.now()
      @platform.save()
    catch err
      console.info "platform bridge: #{err}"

  call:(method,args...)->
    try
      @bridge.call method, args
    catch err
      console.info "platform #{method}: #{err}"

  unlock:(id)-> @call "unlock", id
  clearAchievement:(id)-> @call "clearAchievement", id
  setStat:(name,value)-> @call "setStat", name, value
  submitScore:(board,score)-> @call "submitScore", board, score
  scores:(board,done)->
    try
      p = @bridge.request "scores", [board]
      p.then(done).catch(-> done(null)) if p? and p.then?
    catch err
      done(null)
  cloudSave:(name,value)-> @call "cloudSave", name, JSON.stringify(value)
  cloudLoad:(name)->
    try
      v = @bridge.read "cloudLoad", [name]
      return if v? and v != "" then JSON.parse(v) else null
    catch err
      null
  cloudDelete:(name)-> @call "cloudDelete", name
  user:()-> @cached_user or null
  setPresence:(text)-> @call "setPresence", text
  openOverlay:(what)->
    try
      @bridge.read "openOverlay", [what]
    catch err
      false

class @PlatformCustomBackend
  constructor:(@platform,@impl)->
    @name = String(@impl.name or "custom")
    @ready = true
    @ownToasts = !!@impl.ownToasts

  try:(method,args...)->
    f = @impl[method]
    return null if typeof f != "function"
    try
      f.apply @impl, args
    catch err
      console.info "platform #{method}: #{err}"
      null

  unlock:(id)-> @try "unlock", id
  clearAchievement:(id)-> @try "clearAchievement", id
  setStat:(name,value)-> @try "setStat", name, value
  submitScore:(board,score)-> @try "submitScore", board, score
  scores:(board,done)->
    if typeof @impl.scores != "function" then done(null) else @try "scores", board, done
  cloudSave:(name,value)-> @try "cloudSave", name, value
  cloudLoad:(name)-> @try "cloudLoad", name
  cloudDelete:(name)-> @try "cloudDelete", name
  user:()-> @try "user"
  setPresence:(text)-> @try "setPresence", text
  openOverlay:(what)-> @try "openOverlay", what


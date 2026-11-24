compression = require "compression"
express = require "express"
cookieParser = require('cookie-parser')
fs = require "fs"
path = require "path"
DB = require __dirname+"/db/db.js"
FileStorage = require __dirname+"/filestorage/filestorage.js"
TiberLibraries = require(__dirname+"/tiberlibraries.js").TiberLibraries
Content = require __dirname+"/content/content.js"
WebApp = require __dirname+"/webapp.js"
Session = require __dirname+"/session/session.js"
RateLimiter = require __dirname+"/ratelimiter.js"
BuildManager = require __dirname+"/build/buildmanager.js"
WebSocket = require "ws"
process = require "process"
morgan = require "morgan"

BanIP = require __dirname+"/banip.js"
HidBridge = require __dirname+"/hidbridge.js"

class @Server
  constructor:(@config={},@callback)->
    process.chdir __dirname

    @app_data = @config.app_data or ".."

    @mailer =    # STUB
      sendMail:(recipient,subject,text)->
        console.info "send mail to:#{recipient} subject:#{subject} text:#{text}"

    @ip_ban_enabled = @config?.enable_ip_ban == true
    @ban_ip = new BanIP(this,@config?.ip_ban or {})

    @stats =    # STUB
      set:(name,value)->
      max:(name,value)->
      unique:(name,id)->
      inc:(name)->
      stop:()->

    @last_backup_time = 0

    @PROXY = @config.proxy or false

    if @config.realm == "production" and @PROXY
      @PORT = @config.port or 8080
      @PROD = true
    else if @config.realm == "production"
      @PORT = 443
      @PROD = true
    else if @config.standalone
      @PORT = @config.port or 0
    else
      @PORT = @config.port or 8080
      @PROD = false

    @loadPlugins ()=>
      @create()

  create:()->
    app = express()
    if @PROXY
      app.set('trust proxy', true)

    if fs.existsSync( path.join(__dirname, "../logs") )
      accessLogStream = fs.createWriteStream(path.join(__dirname, "../logs/access.log"), { flags: 'a' })

      # setup the logger
      app.use(morgan('combined', { stream: accessLogStream }))

    static_files = "../static"

    @date_started = Date.now()

    @rate_limiter = new RateLimiter @
    app.use (req,res,next)=>
      if @ip_ban_enabled
        if @ban_ip.isBanned( req.ip )
          return res.status(429).send "Too many requests"

        if req.path == "/"
          @ban_ip.request( req.ip )

      if @rate_limiter.accept("request","general") and @rate_limiter.accept("request_ip",req.ip)
        next()
      else
        res.status(500).send ""
      @stats.inc("http_requests")
      @stats.unique("ip_addresses",req.ip)
      referrer = req.get("Referrer")
      if referrer? and not referrer.startsWith("http://localhost") and not referrer.startsWith("https://microstudio.io") and not referrer.startsWith("https://microstudio.dev")
        if referrer.includes("=")
          referrer = referrer.substring(0,referrer.indexOf("="))

        if referrer.length > 120
          referrer = referrer.substring(0,120)
        @stats.unique("referrer|"+referrer,req.ip)

    app.use(compression())

    app.use(cookieParser())

    for plugin in @plugins
      if plugin.getStaticFolder?
        folder = plugin.getStaticFolder()
        app.use(express.static(folder))

    app.use(express.static(static_files))
    app.use("/microstudio.wiki",express.static("../microstudio.wiki",{dotfiles:"ignore"}))
    app.use("/docs",express.static("../docs",{dotfiles:"ignore"}))
    app.use("/lib/fontlib/ubuntu",express.static("node_modules/@fontsource/ubuntu"))
    app.use("/lib/fontlib/ubuntu-mono",express.static("node_modules/@fontsource/ubuntu-mono"))
    app.use("/lib/fontlib/source-sans-pro",express.static("node_modules/@fontsource/source-sans-pro"))
    app.use("/lib/fontlib/fontawesome",express.static("node_modules/@fortawesome/fontawesome-free"))
    app.use("/lib/ace",express.static("node_modules/ace-builds/src-min"))
    app.use("/lib/typescript",express.static("node_modules/typescript/lib"))
    app.use("/lib/marked/marked.js",express.static("node_modules/marked/marked.min.js"))
    app.use("/lib/dompurify/purify.js",express.static("node_modules/dompurify/dist/purify.min.js"))
    app.use("/lib/jquery/jquery.js",express.static("node_modules/jquery/dist/jquery.min.js"))
    app.use("/lib/jquery-ui",express.static("node_modules/jquery-ui-dist"))
    if @config.brython_path
      app.use("/lib/brython",express.static(@config.brython_path))
    else
      app.use("/lib/brython",express.static("node_modules/brython"))
    app.use("/lib/qrcode",express.static("node_modules/qrcode/build"))
    app.use("/lib/wavefile",express.static("node_modules/wavefile/dist"))
    app.use("/lib/lamejs/lame.min.js",express.static("node_modules/lamejs/lame.min.js"))

    @db = new DB "#{@app_data}/data",(db)=>
      for plugin in @plugins
        if plugin.dbLoaded?
          plugin.dbLoaded(db)

      if @PROD and @PROXY
        @httpserver = require("http").createServer(app).listen(@PORT,"localhost")
        @use_cache = true
        @start(app,db)
      else if @PROD
        require('greenlock-express').init
          packageRoot: __dirname
          configDir: "./greenlock.d"
          maintainerEmail: "contact@microstudio.dev"
          cluster: false
        .ready (glx)=>
          @httpserver = glx.httpsServer()
          @use_cache = true
          glx.serveApp app
          @start(app,db)
      else if @config.standalone
        @use_cache = false
        host = if process.env.MS_LAN == "1" or @config.lan then "0.0.0.0" else "127.0.0.1"
        @httpserver = require("http").createServer(app).listen @PORT,host,()=>
          @PORT = @httpserver.address().port
          @start(app,db)
          console.info "standalone running on port #{@PORT}"
          @callback() if @callback?
        @explainListenError ()=> @httpserver.listen @PORT,host
      else
        @httpserver = require("http").createServer(app).listen(@PORT)
        @explainListenError ()=> @httpserver.listen(@PORT)
        @use_cache = false
        @start(app,db)

  explainListenError:(listen)->
    retried = false
    @httpserver.on "error",(err)=>
      if err.code == "EADDRINUSE"
        if not retried and @stopOlderCopy()
          retried = true
          console.info "microStudio was already running on port #{@PORT}: that copy was stopped, this one takes its place"
          listen()
          return
        console.info "\nSomething else is already running on port #{@PORT}: open http://localhost:#{@PORT}"
        console.info "To start microStudio here, stop that program first, then run this again.\n"
        process.exit(1)
      else
        throw err

  stopOlderCopy:()->
    return false if process.platform == "win32"
    child = require "child_process"
    run = (cmd,args)->
      try
        child.execFileSync(cmd,args,{ encoding: "utf8", stdio: ["ignore","pipe","ignore"] }).trim()
      catch err
        ""
    pid = parseInt(run("lsof",["-nP","-t","-iTCP:#{@PORT}","-sTCP:LISTEN"]).split("\n")[0])
    return false if not (pid > 0) or pid == process.pid
    command = run "ps",["-o","command=","-p","#{pid}"]
    cwd = run("lsof",["-a","-p","#{pid}","-d","cwd","-Fn"]).split("\n").filter((l)-> l.charAt(0) == "n").map((l)-> l.slice(1))[0]
    return false if not /\bapp(\.js)?\b/.test(command) or not /node/.test(command) or cwd != __dirname
    try
      process.kill pid,"SIGTERM"
    catch err
      return false
    wait = new Int32Array(new SharedArrayBuffer(4))
    for i in [0...60] by 1
      Atomics.wait wait,0,0,100
      return true if run("lsof",["-nP","-t","-iTCP:#{@PORT}","-sTCP:LISTEN"]) == ""
    false

  start:(app,db)->
    @active_users = 0

    @io = new WebSocket.Server
      server: @httpserver
      maxPayload: if @config.standalone then 1000000000 else 40000000

    @sessions = []

    @hid_bridge = new HidBridge()
    console.info "controller bridge: " + (if @hid_bridge.available then "on (controllers are read on this computer as their reports arrive, for every browser, by #{@hid_bridge.way})" else "off. To turn it on: npm install node-hid in the server folder, then start the server again")

    @io.on "connection",(socket,request)=>
      if @ip_ban_enabled and @ban_ip.isBanned(request.ip)
        try
          socket.close()
        catch err
        return

      if request.url? and request.url.split("?")[0] == "/hidbridge"
        return @hid_bridge.connection socket,request

      socket.request = request
      if @PROXY
        socket.remoteAddress = request.headers['x-forwarded-for'] or request.connection.remoteAddress
      else
        socket.remoteAddress = request.connection.remoteAddress
      @sessions.push new Session @,socket

    console.info "MAX PAYLOAD = "+@io.options.maxPayload

    @session_check = setInterval (()=>@sessionCheck()),10000

    @content = new Content @,db,new FileStorage "#{@app_data}/files"
    @tiber_libraries = new TiberLibraries @content.files.folder
    @build_manager = new BuildManager @
    @webapp = new WebApp @,app

    for l in @webapp.languages
      @content.translator.createLanguage l

    process.on 'SIGINT', ()=>
      console.log "caught INT signal"
      @exit()

    process.on 'SIGTERM', ()=>
      console.log "caught TERM signal"
      @exit()

    #process.on 'SIGKILL', ()=>
    #  console.log "caught KILL signal"
    #  @exit()

    @exitcheck = setInterval (()=>
      if fs.existsSync("exit")
        @exit()
        fs.unlinkSync("exit")

      if fs.existsSync("update")
        @webapp.concatenator.refresh()
        fs.unlinkSync("update")
    ),2000

  exit:()=>
    if @exited
      process.exit(0)
    @httpserver.close()
    @stats.stop()
    @rate_limiter.close()
    @io.close()
    @db.close()
    @content.close()
    clearInterval @exitcheck
    clearInterval @session_check
    @exited = true
    setTimeout (()=>@exit()),5000

  sessionCheck:()->
    for s in @sessions
      if s?
        s.timeCheck()
    return

  sessionClosed:(session)->
    index = @sessions.indexOf(session)
    if index>=0
      @sessions.splice index,1

  loadPlugins:(callback)->
    @plugins = []

    fs.readdir "../plugins",(err,files)=>
      files = [] if not files?

      funk = ()=>
        if files.length==0
          callback()
        else
          f = files.splice(0,1)[0]
          @loadPlugin "../plugins/#{f}",funk

      funk()

  loadPlugin:(folder,callback)->
    if fs.existsSync "#{folder}/index.js"
      try
        Plugin = require "#{folder}/index.js"
        p = new Plugin(@)
        @plugins.push p
        console.info "loaded plugin #{folder}"
      catch err
        console.error err
      callback()
    else
      console.info "plugin #{folder} has no index.js"
      callback()

module.exports = @Server


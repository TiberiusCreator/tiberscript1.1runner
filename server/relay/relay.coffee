WebSocket = require "ws"
RelaySession = require __dirname + "/relaysession.js"

class Relay
  @TOKEN_REQUEST_TIMEOUT = 30000

  constructor:(@config={})->
    @sessions = []
    @token_requests = {}
    @create()

  create:()->
    @io = new WebSocket.Server { port: @config.relay_port }

    @sessions = []

    @io.on "connection",(socket,request)=>

      socket.request = request
      socket.remoteAddress = request.connection.remoteAddress
      @sessions.push new RelaySession @,socket

    @startClient()


  startClient:()->
    try
      console.info "connecting to main server..."
      @client = new WebSocket(@config.microstudio_server_address)

      msg = JSON.stringify
        name: "relay_server_available"
        key: @config.key
        address: @config.relay_address

      @client.on "open",()=>
        console.info "connected to main server"
        try
          @client.send msg
        catch err

      @client.on "message",(msg)=>
        try
          data = JSON.parse(msg.data)
          if data.name == "check_server_token"
            @resolveTokenCheck data
        catch err
          console.error "relay: bad message from main server",err

      interval = setInterval (()=>
        try
          @client.send msg
        catch err
      ),60000

      @client.on "error",(err)=>
        console.info err
        clearInterval(interval)
        setTimeout (()=>@startClient()),5000
        @client.close()

      @client.on "close",(msg)=>
        clearInterval(interval)
        setTimeout (()=>@startClient()),5000
    catch err
      console.error err
      if interval?
        clearInterval(interval)
      setTimeout (()=>@startClient()),5000

  sessionClosed:(session)->
    index = @sessions.indexOf(session)
    if index >= 0
      @sessions.splice index,1

  serverTokenCheck:(token,server_id,callback)->
    try
      return if not token? or not server_id? or typeof callback != "function"

      return if @token_requests[token]?

      entry =
        callback: callback
        server_id: server_id
        timeout: setTimeout (()=>
          delete @token_requests[token]
        ),Relay.TOKEN_REQUEST_TIMEOUT

      @token_requests[token] = entry

      @client.send JSON.stringify
        name: "check_server_token"
        server_id: server_id
        token: token
    catch err
      console.error "relay: could not send token check",err
      if @token_requests[token]?
        clearTimeout @token_requests[token].timeout
        delete @token_requests[token]

  resolveTokenCheck:(data)->
    return if not data? or not data.token?
    entry = @token_requests[data.token]
    return if not entry?

    clearTimeout entry.timeout
    delete @token_requests[data.token]

    return if not data.valid

    if data.server_id? and data.server_id != entry.server_id
      console.error "relay: token check answered for the wrong server"
      return

    try
      entry.callback()
    catch err
      console.error "relay: server start failed after token check",err

fs = require "fs"

fs.readFile __dirname + "/config.json",(err,data)=>
  if not err
    @config = JSON.parse(data)
    console.info "config.json loaded"
  else
    console.info "No config.json file found, running with default settings"

  @relay = new Relay(@config)


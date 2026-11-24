fs = require('fs')
path = require('path')


BLOCKED_IPS_FILE = path.join(__dirname, 'blocked_ips.txt')

DEFAULT_BURST_COUNT = 12
DEFAULT_BURST_WINDOW = 2000
DEFAULT_BAN_DURATION = 3600000
IDLE_FORGET = 600000
SWEEP_INTERVAL = 300000

class KnownIP
  constructor:(@banip,@ip)->
    @times = []
    @last_seen = Date.now()

  request:()->
    now = Date.now()
    @last_seen = now
    cutoff = now - @banip.burst_window

    while @times.length>0 and @times[0] <= cutoff
      @times.shift()

    @times.push now
    if @times.length >= @banip.burst_count
      @times = []
      @banip.banIP(@ip)

class @BanIP
  constructor:(@server,options={})->
    @known_ips = {}
    @banned = {}
    @burst_count = options.burst_count or DEFAULT_BURST_COUNT
    @burst_window = options.burst_window or DEFAULT_BURST_WINDOW
    @ban_duration = options.ban_duration or DEFAULT_BAN_DURATION

    if fs.existsSync( BLOCKED_IPS_FILE )
      try
        lines = fs.readFileSync(BLOCKED_IPS_FILE, 'utf-8').split('\n')
        for line in lines
          ip = line.trim()
          continue if ip == "" or ip.charAt(0) == "#"
          @banned[ip] = { permanent: true }
      catch err
        console.error "BanIP: could not read #{BLOCKED_IPS_FILE}:",err

    try
      @write_stream = fs.createWriteStream(BLOCKED_IPS_FILE, { flags: 'a' })
    catch err
      console.error "BanIP: could not open #{BLOCKED_IPS_FILE} for writing:",err

    @sweep_interval = setInterval (()=>@sweep()),SWEEP_INTERVAL
    @sweep_interval.unref?()

  banIP:(ip,permanent=false)->
    return if not ip
    return if @banned[ip]?.permanent

    if permanent
      @banned[ip] = { permanent: true }
      try
        @write_stream?.write(ip + '\n')
      catch err
        console.error "BanIP: could not record #{ip}:",err
    else
      @banned[ip] = { until: Date.now()+@ban_duration }

    console.info "BanIP: #{ip} blocked#{if permanent then " permanently" else " for #{Math.round(@ban_duration/60000)} min"}"

  isBanned:(ip)->
    return false if not ip
    entry = @banned[ip]
    return false if not entry?
    return true if entry.permanent
    if entry.until? and Date.now() >= entry.until
      delete @banned[ip]
      return false
    true

  request:(ip)->
    return if not ip
    knownip = @known_ips[ip]
    if not knownip
      knownip = @known_ips[ip] = new KnownIP @, ip

    knownip.request()

  sweep:()->
    now = Date.now()
    for ip,known of @known_ips
      delete @known_ips[ip] if now-known.last_seen > IDLE_FORGET
    for ip,entry of @banned
      delete @banned[ip] if not entry.permanent and entry.until? and now >= entry.until
    return

  close:()->
    clearInterval @sweep_interval if @sweep_interval?
    try
      @write_stream?.end()
    catch err
    return

module.exports = @BanIP


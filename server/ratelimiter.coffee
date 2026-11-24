CONTENT_LIMITS = [
  "create_project_user"
  "import_project_user"
  "file_upload_user"
  "create_file_user"
  "post_comment_user"
  "create_forum_post"
  "create_forum_reply"
  "search_forum"
]

class @RateLimiter
  constructor:(@server)->
    @map = {}
    @standalone = @server?.config?.standalone == true

    @map.request = new RateLimiterClass(@,1,1000*100) # > 1000 home page loads per minute (> 5000 realtime)
    @map.request_ip = new RateLimiterClass(@,1,100*100) # > 100 home page loads per minute per ip (> 500 realtime)

    @map.page_load_ip = new RateLimiterClass(@,1,30) # > 30 page loads per minute per ip

    @map.login_ip = new RateLimiterClass(@,1,20) # 20 tentatives de login par minute de la même IP
    @map.login_user = new RateLimiterClass(@,2,10) # 10 tentatives de login par username par 2 minutes
    @map.delete_account = new RateLimiterClass(@,5,5) # 5 tentatives de suppression par user par 5 minutes

    @map.send_mail_user = new RateLimiterClass(@,5,5) # 5 mails max en 5 minutes

    @map.create_account_ip = new RateLimiterClass(@,30,30) # 30 comptes pour 30 minutes => classroom check

    @map.create_project_user = new RateLimiterClass(@,60,10) # max 10 projects per hour
    @map.import_project_user = new RateLimiterClass(@,60,10) # max 10 projects per hour
    @map.file_upload_user = new RateLimiterClass(@,10,10) # max 10 large file uploads per ten minutes

    @map.create_file_user = new RateLimiterClass(@,5,40) # max 40 new files per 5 minutes
    #@map.change_file_user = new RateLimiterClass(@,10,200)

    @map.post_comment_user = new RateLimiterClass(@,10,10) # max 10 new comments per 10 minutes

    @map.create_forum_post = new RateLimiterClass(@,60,10) # max 10 new posts per hour
    @map.create_forum_reply = new RateLimiterClass(@,10,10) # max 10 new replies per 10 minutes
    @map.search_forum = new RateLimiterClass(@,1,15) # max 15 searches per minute

    if @standalone
      for name in CONTENT_LIMITS
        delete @map[name]

    @interval = setInterval (()=>@log()),5000

  accept:(type,key)->
    if @map[type]?
      @map[type].accept(key)
    else if @standalone and type in CONTENT_LIMITS
      true
    else
      false

  close:()->
    clearInterval @interval

  log:()->
    for key,limiter of @map
      limiter.checkTime()
      max = Math.round(limiter.max_count/limiter.quantity*100)
      if max>10
        console.info "rate limiter #{key} at #{max}% for #{limiter.maxer}"
    return

class RateLimiterClass
  constructor:(@rate_limiter,@minutes,@quantity)->
    @window = @minutes*60000
    @requests = {}
    @max_count = 0
    @maxer = ""
    @last_sweep = Date.now()

  checkTime:()->
    now = Date.now()
    return if now-@last_sweep < @window
    @last_sweep = now
    cutoff = now-@window
    for key,times of @requests
      while times.length>0 and times[0] <= cutoff
        times.shift()
      delete @requests[key] if times.length == 0

    @max_count = 0
    @maxer = ""
    for key,times of @requests
      if times.length>@max_count
        @max_count = times.length
        @maxer = key
    return

  accept:(key)->
    return false if not key?

    now = Date.now()
    cutoff = now-@window

    times = @requests[key]
    if not times?
      times = @requests[key] = []

    while times.length>0 and times[0] <= cutoff
      times.shift()

    if times.length >= @quantity
      return false

    times.push now
    if times.length>@max_count
      @max_count = times.length
      @maxer = key
    true

module.exports = @RateLimiter


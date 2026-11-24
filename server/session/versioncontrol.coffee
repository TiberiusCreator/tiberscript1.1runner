crypto = require "crypto"

FOLDERS = ["ms","sprites","maps","sounds","music","assets","doc"]
THUMBS = ["sounds_th","music_th","assets_th"]
TEXT = /\.(ms|json|md|txt|csv|html)$/
MAX_VERSIONS = 400
AUTO_KEEP = 25

class @VersionControl
  constructor:(@project)->
    @queue = []
    @busy = false
    @index = null

  root:()-> "#{@project.owner.id}/#{@project.id}"
  base:()-> "#{@root()}/.versions"
  store:()-> @project.content.files
  blobPath:(h)-> "#{@base()}/blobs/#{h.substring(0,2)}/#{h}"

  run:(job)->
    @queue.push job
    @next() if not @busy

  next:()->
    if @queue.length == 0
      @busy = false
      return
    @busy = true
    job = @queue.shift()
    finished = false
    done = ()=>
      return if finished
      finished = true
      setTimeout (()=>@next()),0
    try
      job done
    catch err
      console.error err
      done()

  loadIndex:(callback)->
    return callback(@index) if @index?
    @store().read "#{@base()}/index.json","text",(content)=>
      index = null
      if content?
        try
          index = JSON.parse content
        catch err
          console.error "versions index unreadable for project #{@project.id}"
      index = index or {}
      index.versions ?= []
      index.settings ?= { auto: 0 }
      index.blobs ?= {}
      index.cache ?= {}
      index.counter ?= 0
      @index = index
      callback index

  saveIndex:(callback)->
    return callback?() if @project.deleted
    @store().write "#{@base()}/index.json",JSON.stringify(@index),()=> callback?()

  hash:(buffer)->
    crypto.createHash("sha1").update(buffer).digest("hex")

  snapshot:(callback,storeBlobs = true)->
    manifest = { files: {}, thumbs: {} }
    folders = FOLDERS.concat THUMBS
    entries = []

    listNext = ()=>
      if folders.length == 0
        return hashNext()
      folder = folders.shift()
      @store().list "#{@root()}/#{folder}",(list)=>
        for f in list or []
          continue if f.startsWith(".")
          entries.push { folder: folder, path: "#{folder}/#{f}", thumb: folder in THUMBS }
        listNext()

    hashNext = ()=>
      if entries.length == 0
        return callback manifest
      e = entries.shift()
      @store().stat "#{@root()}/#{e.path}",(stat)=>
        return hashNext() if not stat? or not stat.isFile()
        cached = @index.cache[e.path]
        finish = (h,size)=>
          @index.cache[e.path] = { s: size, m: stat.mtimeMs, h: h }
          if e.thumb
            manifest.thumbs[e.path] = h
          else
            info = @project.getFileInfo(e.path)
            manifest.files[e.path] =
              h: h
              s: size
              v: info.version or 0
              p: info.properties or {}
          hashNext()

        keep = storeBlobs or TEXT.test(e.path)
        if cached? and cached.s == stat.size and cached.m == stat.mtimeMs and (not keep or @index.blobs[cached.h]?)
          return finish cached.h,stat.size

        @store().read "#{@root()}/#{e.path}","binary",(content)=>
          return hashNext() if not content?
          h = @hash content
          if keep and not @index.blobs[h]? and not @project.deleted
            @store().write @blobPath(h),content,()=>
              @index.blobs[h] = content.length
              finish h,content.length
          else
            finish h,content.length

    listNext()

  signature:(manifest)->
    keys = Object.keys(manifest.files).sort()
    @hash Buffer.from(("#{k}:#{manifest.files[k].h}" for k in keys).join("\n"))

  changes:(a,b,callback)->
    a = a or {}
    res = { added: [], changed: [], removed: [], plus: 0, minus: 0 }
    texts = []
    for path,f of b
      if not a[path]?
        res.added.push path
        texts.push [null,f.h,path] if TEXT.test(path)
      else if a[path].h != f.h
        res.changed.push path
        texts.push [a[path].h,f.h,path] if TEXT.test(path)
    for path of a
      res.removed.push path if not b[path]?

    countNext = ()=>
      return callback(res) if texts.length == 0
      [ha,hb,path] = texts.shift()
      @readBlobText ha,(ta)=>
        @readBlobText hb,(tb)=>
          d = VersionControl.lineStats(ta or "",tb or "")
          res.plus += d.plus
          res.minus += d.minus
          countNext()
    countNext()

  readBlobText:(h,callback)->
    return callback(null) if not h?
    @store().read @blobPath(h),"text",callback

  @lineStats:(a,b)->
    la = if a.length then a.split("\n") else []
    lb = if b.length then b.split("\n") else []
    s = 0
    s++ while s < la.length and s < lb.length and la[s] == lb[s]
    ea = la.length-1
    eb = lb.length-1
    while ea >= s and eb >= s and la[ea] == lb[eb]
      ea--
      eb--
    bag = {}
    for i in [s..ea] by 1
      bag[la[i]] = (bag[la[i]] or 0)+1
    plus = 0
    for i in [s..eb] by 1
      if bag[lb[i]] > 0
        bag[lb[i]]--
      else
        plus++
    minus = 0
    for k,n of bag
      minus += n
    { plus: plus, minus: minus }

  summary:(v)->
    id: v.id
    name: v.name
    note: v.note
    date: v.date
    author: v.author
    auto: v.auto
    star: v.star
    kind: v.kind
    count: Object.keys(v.files).length
    size: v.size
    changes: v.changes
    meta: v.meta

  listing:()->
    versions: (@summary(v) for v in @index.versions)
    settings: @index.settings

  meta:()->
    title: @project.title
    language: @project.language
    graphics: @project.graphics
    libs: @project.libs

  addVersion:(options,callback)->
    @snapshot (manifest)=>
      sig = @signature manifest
      latest = @index.versions[@index.versions.length-1]
      if latest? and latest.sig == sig and not options.force
        return callback { unchanged: true, version: @summary(latest) }
      if options.auto
        for v in @index.versions by -1
          if v.sig == sig
            return callback { unchanged: true, version: @summary(v) }

      @changes (if latest? then latest.files else {}),manifest.files,(changes)=>
        @index.counter += 1
        size = 0
        size += f.s for path,f of manifest.files
        v =
          id: @index.counter
          name: (options.name or "").toString().substring(0,80) or "Version #{@index.counter}"
          note: (options.note or "").toString().substring(0,2000)
          date: Date.now()
          author: options.author
          auto: options.auto == true
          kind: options.kind or (if options.auto then "auto" else "manual")
          star: false
          files: manifest.files
          thumbs: manifest.thumbs
          sig: sig
          size: size
          changes: changes
          meta: @meta()
        @index.versions.push v
        @prune()
        @collect ()=>
          @saveIndex ()=>
            callback { version: @summary(v) }

  prune:()->
    autos = (v for v in @index.versions when v.auto and not v.star)
    if autos.length > AUTO_KEEP
      drop = autos.slice(0,autos.length-AUTO_KEEP)
      @index.versions = (v for v in @index.versions when drop.indexOf(v) < 0)
    while @index.versions.length > MAX_VERSIONS
      i = 0
      i++ while i < @index.versions.length-1 and @index.versions[i].star
      @index.versions.splice(i,1)

  collect:(callback)->
    used = {}
    for v in @index.versions
      used[f.h] = true for path,f of v.files
      used[h] = true for path,h of (v.thumbs or {})
    unused = (h for h of @index.blobs when not used[h])
    funk = ()=>
      return callback() if unused.length == 0
      h = unused.shift()
      delete @index.blobs[h]
      @store().delete @blobPath(h),funk
    funk()

  find:(id)->
    for v in @index.versions
      return v if v.id == id
    null


  list:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        session.send
          name: "version_list"
          data: @listing()
          request_id: data.request_id
        done()

  status:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        @snapshot ((manifest)=>
          sig = @signature manifest
          latest = @index.versions[@index.versions.length-1]
          at = null
          for v in @index.versions by -1
            if v.sig == sig
              at = v.id
              break
          send = (changes)=>
            @saveIndex ()=>
              session.send
                name: "version_status"
                latest: if latest? then latest.id else null
                at: at
                dirty: not at?
                changes: changes
                request_id: data.request_id
              done()
          if latest? and not at?
            @changes latest.files,manifest.files,send
          else
            send { added: [], changed: [], removed: [], plus: 0, minus: 0 }
        ),false

  save:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        @addVersion {
          name: data.version_name
          note: data.note
          auto: data.auto == true
          force: data.force == true
          author: session.user.nick
        },(res)=>
          session.send
            name: "version_save"
            version: res.version
            unchanged: res.unchanged or false
            data: @listing()
            request_id: data.request_id
          done()

  update:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        v = @find data.id
        if v?
          v.name = data.version_name.toString().substring(0,80) if data.version_name?
          v.note = data.note.toString().substring(0,2000) if data.note?
          v.star = data.star == true if data.star?
          if v.star
            v.auto = false
        if data.settings? and typeof data.settings.auto == "number"
          @index.settings.auto = Math.max(0,Math.min(240,data.settings.auto))
        @saveIndex ()=>
          session.send
            name: "version_update"
            data: @listing()
            request_id: data.request_id
          done()

  delete:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        @index.versions = (v for v in @index.versions when v.id != data.id)
        @collect ()=>
          @saveIndex ()=>
            session.send
              name: "version_delete"
              data: @listing()
              request_id: data.request_id
            done()

  compare:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        v = @find data.id
        if not v?
          session.sendError "no such version",data.request_id
          return done()
        @snapshot ((manifest)=>
          @changes manifest.files,v.files,(changes)=>
            files = []
            for path in changes.added
              files.push { path: path, status: "only_in_version", text: TEXT.test(path), size: v.files[path].s }
            for path in changes.changed
              files.push { path: path, status: "changed", text: TEXT.test(path), size: v.files[path].s, now: manifest.files[path].s }
            for path in changes.removed
              files.push { path: path, status: "only_now", text: TEXT.test(path), now: manifest.files[path].s }
            files.sort (a,b)-> if a.path < b.path then -1 else if a.path > b.path then 1 else 0
            @saveIndex ()=>
              session.send
                name: "version_compare"
                version: @summary(v)
                files: files
                request_id: data.request_id
              done()
        ),false

  readFile:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        v = @find data.id
        f = if v? then v.files[data.file] else null
        if not f?
          session.send
            name: "version_read_file"
            content: null
            request_id: data.request_id
          return done()
        text = TEXT.test(data.file)
        @store().read @blobPath(f.h),(if text then "text" else "base64"),(content)=>
          session.send
            name: "version_read_file"
            content: content
            text: text
            request_id: data.request_id
          done()

  restore:(session,data)->
    @run (done)=>
      @loadIndex ()=>
        target = @find data.id
        if not target?
          session.sendError "no such version",data.request_id
          return done()
        only = if Array.isArray(data.files) and data.files.length > 0 then data.files else null
        label = if only? and only.length == 1 then only[0] else "v#{target.id} #{target.name}"
        @addVersion {
          name: "Before going to #{label}".substring(0,80)
          auto: true
          kind: "backup"
          author: session.user.nick
        },(backup)=>
          current = @find(backup.version.id).files
          @apply target,current,only,session,(counts)=>
            @project.touch()
            @saveIndex ()=>
              session.send
                name: "version_restore"
                written: counts.written
                deleted: counts.deleted
                backup: if backup.unchanged then null else backup.version
                data: @listing()
                request_id: data.request_id
              done()

  apply:(target,current,only,session,callback)->
    manager = @project.manager
    ops = []
    wanted = (path)-> not only? or only.indexOf(path) >= 0
    for path,f of target.files when wanted(path)
      if not current[path]? or current[path].h != f.h
        ops.push { op: "write", path: path, f: f }
    for path,f of current when wanted(path)
      if not target.files[path]?
        ops.push { op: "delete", path: path }

    thumbFor = (path)->
      parts = path.split("/")
      return null if parts[0] not in ["sounds","music","assets"]
      "#{parts[0]}_th/#{parts[1].split(".")[0]}.png"

    counts = { written: 0, deleted: 0 }
    funk = ()=>
      return callback(counts) if ops.length == 0
      op = ops.shift()
      file = "#{@root()}/#{op.path}"
      th = thumbFor op.path
      if op.op == "write"
        @store().read @blobPath(op.f.h),"binary",(content)=>
          return funk() if not content?
          @store().write file,content,()=>
            version = (manager.getFileVersion(op.path) or 0)+1
            manager.setFileVersion op.path,version
            manager.setFileSize op.path,content.length
            manager.setFileProperties op.path,op.f.p or {}
            counts.written++
            text = if TEXT.test(op.path) then content.toString("utf8") else undefined
            manager.propagateFileChange null,op.path,version,text,op.f.p or {}
            h = if th? then target.thumbs?[th] else null
            if h?
              @store().read @blobPath(h),"binary",(tc)=>
                if tc?
                  @store().write "#{@root()}/#{th}",tc,funk
                else
                  funk()
            else
              funk()
      else
        @store().delete file,()=>
          @project.deleteFileInfo op.path
          counts.deleted++
          manager.propagateFileDeleted null,op.path
          if th?
            @store().delete "#{@root()}/#{th}",funk
          else
            funk()
    funk()

module.exports = @VersionControl


fs = require "fs"
nodepath = require "path"
getDirName = nodepath.dirname
JobQueue = require __dirname+"/../app/jobqueue.js"

class @FileStorage
  constructor:(@folder="../files")->
    if not fs.existsSync(@folder)
      fs.mkdir(@folder,=>)

  list:(file,callback)->
    file = @sanitize file

    f = @folder+"/#{file}"
    fs.readdir f,(err,files)=>
      callback(files)

  write:(file,content,callback)->
    file = @sanitize file

    @mkdirs getDirName(file),()=>
      f = @folder+"/#{file}"
      fs.writeFile f,content,()=>
        callback() if callback?

  stat:(file,callback)->
    file = @sanitize file

    fs.stat @folder+"/#{file}",(err,stat)=>
      callback(if err? then null else stat)

  delete:(file,callback)->
    file = @sanitize file

    f = @folder+"/#{file}"
    fs.unlink f,()=>
      callback() if callback?

  deleteFolder:(srcfile,callback)->
    file = @sanitize srcfile

    queue = new JobQueue()
    queue.conclude = ()=>
      fs.rmdir "#{@folder}/#{file}",(err)=>
        callback() if callback?

    addFile = (f)=>
      queue.add ()=>
        fs.lstat "#{@folder}/#{file}/#{f}",(err,stats)=>
          if err?
            queue.next()
          else if stats.isDirectory()
            @deleteFolder "#{srcfile}/#{f}",()=>queue.next()
          else
            @delete "#{srcfile}/#{f}",()=>queue.next()

    queue.add ()=>
      fs.readdir "#{@folder}/#{file}",(err,files)=>
        #console.info "#{@folder}/#{file} => "+JSON.stringify files
        if files?
          for f in files
            addFile f
        queue.next()

    queue.start()

  mkdirs:(folder,callback)->
    f = @folder+"/#{folder}"
    fs.stat f,(err,stat)=>
      if err?
        if folder.indexOf("/") > 0
          @mkdirs getDirName(folder),()=>
            fs.mkdir f,()=>
              callback()
        else
          fs.mkdir f,()=>
            callback()
      else
        callback()

    return

  sanitize:(file)->
    s = file.split("/")
    for i in [s.length-1..0] by -1
      if s[i].indexOf("..")>=0 or s[i] == ""
        s.splice i,1

    throw new Error "FileStorage: empty path after sanitizing '#{file}'" if s.length == 0
    id = parseInt s[0],10
    if not isFinite(id) or id<0 or "#{id}" != "#{s[0]}".trim()
      throw new Error "FileStorage: path must start with a numeric id, got '#{s[0]}' (from '#{file}')"

    d1 = Math.floor(id/10000)
    d2 = Math.floor(id/100)%100
    d3 = id%100

    s[0] = d3
    s.splice(0,0,d2)
    s.splice(0,0,d1)

    #console.info "input #{file} sanitized to #{s.join("/")}"

    s.join("/")

  read:(file,encoding,callback)->
    file = @sanitize file

    f = @folder+"/#{file}"
    fs.readFile f,(err,data)=>
      if data? and not err?
        switch encoding
          when "base64"
            callback data.toString "base64"
          when "binary"
            callback data
          else
            callback data.toString "utf8"
      else
        callback(null)

  copyFile:(source,file,callback)->
    if typeof source != "string" or source.indexOf("\u0000") >= 0
      console.error "FileStorage.copyFile: refusing invalid source path"
      return callback?(null)

    resolved = nodepath.resolve source
    roots = [ nodepath.resolve(@folder), nodepath.resolve(__dirname,"../..") ]
    inside = roots.some (root)->
      resolved == root or resolved.indexOf(root+nodepath.sep) == 0

    if not inside
      console.error "FileStorage.copyFile: refusing source outside the install and storage roots: '#{source}'"
      return callback?(null)

    fs.readFile resolved,(err,data)=>
      if data? and not err?
        @write(file,data,callback)
      else
        console.error "FileStorage.copyFile: could not read '#{source}':",err
        callback?(null)

  copy:(source,dest,callback)->
    @read source,"binary",(data)=>
      @write dest,data,()=>
        callback() if callback?

module.exports = @FileStorage


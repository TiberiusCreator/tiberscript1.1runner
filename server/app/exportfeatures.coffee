JsStrip = require __dirname+"/../jsstrip.js"
JsMangle = require __dirname+"/../jsmangle.js"

TIBER_PARTS =
  "time12.js": [/\btime\s*\./, /\bswarm\s+of\b/, /\btimeless\b/, /\bforecast\b/, /\bwhatif\b/, /\bretro\b/, /\breplay\b/, /\bnetwork\b/, /\bonline\b/, /\bshowDebugOverlay\b/, /\.each\b/, /\bsave\s*\.\s*(game|loadGame|hasGame|gameInfo|deleteGame)\b/, /\bTiber\s*\.\s*(frameRate|renderScale|fps|smooth|tickRate|resolution|frameWidth|frameHeight|shaderScale)\b/]
  "net12.js": [/\bnetwork\b/, /\bonline\b/]
  "gpu12.js": [/\bshader\s+\w+\s*\(/, /\bglsl\s+\w+\s*\(/, /\.drawPoints\s*\(/, /\.moveOnChip\s*\(/, /\beffects\s*\.\s*(filter|filters|clearFilters)\b/]
  "light12.js": [/\blighting\s*\./, /\beffects\s*\./, /\bscreen\s*\.\s*(light|spotlight|sunlight|glow|mirror|water|lens|shockwave|reflect)\b/, /\.lights\s*\(/]
  "physics12.js": [/\bphysics\s*\./]
  "capture12.js": [/\bcapture\s*\./]
  "translate12.js": [/\bTiber\s*\.\s*(translate|translated|translateFrom)\b/]
  "html12.js": [/(?:^|\n)[ \t]*html[ \t]+[A-Za-z_][\w-]*[ \t\r]*(?:\n|$)/, /\bTiber\s*\.\s*html\b/]
  "check12.js": []
  "fast12.js": [/\bfast\b/, /\bbuffer\s*\(/, /\bwasm\s*\./, /\bTiber\s*\.\s*forge\b/]

tiberCodeOnly = (src)->
  out = ""
  i = 0
  n = src.length
  while i < n
    c = src[i]
    if c == '"' or c == "'"
      q = c
      i++
      while i < n and src[i] != q and src[i] != "\n"
        i += if src[i] == "\\" then 2 else 1
      i++
      out += '""'
    else if c == "/" and src[i+1] == "/"
      i++ while i < n and src[i] != "\n"
    else if c == "/" and src[i+1] == "*"
      j = src.indexOf("*/",i+2)
      i = if j < 0 then n else j+2
      out += " "
    else
      out += c
      i++
  out

tiberPartsNotNeeded = (language,source)->
  return [] if language != "tiberscript"
  code = tiberCodeOnly(source)
  (name for name,list of TIBER_PARTS when not list.some((re)-> re.test(code)))

tiberShrink = (data)-> JsStrip.stripSafe(JsMangle.mangleSafe(data))
fs = require "fs"
Jimp = require __dirname+"/../jimpcompat.js"
JSZip = require "jszip"
pug = require "pug"
JobQueue = require __dirname+"/jobqueue.js"
LanguageExtensions = require __dirname+"/../languageextensions.js"
Mp3Encoder = require __dirname+"/mp3encoder.js"

class @ExportFeatures
  constructor:(@webapp)->
    @addSpritesExport()
    @addPublishHTML()
    @addProjectFilesExport()

  addProjectFilesExport:()->
    # /user/project[/code]/export/project/
    @webapp.app.get /^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?export\/project\/$/,(req,res)=>
      access = @webapp.getProjectAccess req,res
      return if not access?

      user = access.user
      project = access.project
      manager = @webapp.getProjectManager(project)
      folders = @getFoldersWithTypes()
      projectInfo = @prepareExportProjectInfo(project)
      if projectInfo.files?
        files = {}
        for key,value of projectInfo.files
          files[if /^music\/.*\.wav$/i.test(key) then key.replace(/\.wav$/i,".mp3") else key] = value
        projectInfo.files = files

      date = new Date()
      if project.last_modified
        date.setTime(project.last_modified)

      yyyy = (date.getFullYear()).toString().padStart(4,'0000')
      mm = (date.getMonth()+1).toString().padStart(2,'0')
      dd = (date.getDate()).toString().padStart(2,'0')
      HH = (date.getHours()).toString().padStart(2,'0')
      MM = (date.getMinutes()).toString().padStart(2,'0')
      SS = (date.getSeconds()).toString().padStart(2,'0')
      last_modified = "#{yyyy}#{mm}#{dd}-#{HH}#{MM}#{SS}"

      zip = new JSZip

      queue = new JobQueue ()=>
        zip.generateAsync({type:"nodebuffer"}).then (content)=>
          res.setHeader("Content-Type", "application/zip")
          res.setHeader("Content-Disposition","attachement; filename=\"#{project.slug}_#{last_modified}_archive.zip\"")
          res.send content

      zip.file("project.json", JSON.stringify projectInfo)
      for f in folders
        do (f) =>
          @enqueueFolderZipping(zip, queue, manager, user, project, f.name, f.fileType)

      queue.start()

  enqueueFolderZipping:(zip, queue, manager, user, project, folder, fileType) ->
      queue.add ()=>
        manager.listFiles folder,(files)=>
          for f in files
            do (f)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify f
                @webapp.server.content.files.read "#{user.id}/#{project.id}/#{folder}/#{f.file}",fileType,(content)=>
                  if content?
                    name = f.file.replace(/-/g,"/")
                    name = LanguageExtensions.toExportName(name, project.language)

                    if folder == "music" and /\.wav$/i.test(f.file)
                      Mp3Encoder.encode "#{user.id}/#{project.id}/music/#{f.file}@#{f.version}@#{content.length}",content,(mp3)=>
                        if mp3?
                          zip.folder(folder).file(name.replace(/\.wav$/i,".mp3"),mp3)
                        else
                          zip.folder(folder).file(name,content)
                        queue.next()
                      return

                    zip.folder(folder).file(name,content)
                    #zip.folder(folder).file("#{f.file}.meta", JSON.stringify f)
                  queue.next()
          queue.next()

  getFoldersWithTypes:()->
    folders = [
        {
          name: "sprites",
          fileType: "binary"
        },
        {
          name: "ms",
          fileType: "text"
        },
        {
          name: "doc",
          fileType: "text"
        },
        {
          name: "maps",
          fileType: "text"
        },
        {
          name: "sounds",
          fileType: "binary"
        },
        {
          name: "sounds_th",
          fileType: "binary"
        },
        {
          name: "music",
          fileType: "binary"
        },
        {
          name: "music_th",
          fileType: "binary"
        },
        {
          name: "assets",
          fileType: "binary"
        },
        {
          name: "assets_th",
          fileType: "binary"
        }
      ]

  prepareExportProjectInfo:(project)->
    owner: project.owner.nick
    title: project.title
    slug: project.slug
    tags: project.tags
    orientation: project.orientation
    aspect: project.aspect
    platforms: project.platforms
    controls: project.controls
    type: project.type
    language: project.language
    graphics: project.graphics
    networking: project.networking
    libs: project.libs
    tabs: project.tabs
    plugins: project.plugins
    libraries: project.libraries
    date_created: project.date_created
    last_modified: project.last_modified
    first_published: project.first_published
    files: project.files
    description: project.description

  addSpritesExport:()->
    # /user/project[/code]/export/sprites/
    @webapp.app.get /^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?export\/sprites\/$/,(req,res)=>
      access = @webapp.getProjectAccess req,res
      return if not access?

      user = access.user
      project = access.project
      manager = @webapp.getProjectManager(project)

      zip = new JSZip

      queue = new JobQueue ()=>
        zip.generateAsync({type:"nodebuffer"}).then (content)=>
          res.setHeader("Content-Type", "application/zip")
          res.setHeader("Content-Disposition","attachement; filename=\"#{project.slug}_sprites.zip\"")
          res.send content

      queue.add ()=>
        manager.listFiles "sprites",(sprites)=>
          for s in sprites
            do (s)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify s
                @webapp.server.content.files.read "#{user.id}/#{project.id}/sprites/#{s.file}","binary",(content)=>
                  if content?
                    zip.file(s.file.replace(/-/g,"/"),content)
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "doc",(docs)=>
          for doc in docs
            do (doc)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify doc
                @webapp.server.content.files.read "#{user.id}/#{project.id}/doc/#{doc.file}","text",(content)=>
                  if content?
                    zip.file(doc.file,content)
                  queue.next()
          queue.next()

      queue.start()

  addPublishHTML:()->
    # /user/project[/code]/publish/html/
    @webapp.app.get /^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?publish\/html\/$/,(req,res)=>
      if req.query? and req.query.server?
        return @publishServer(req,res)

      access = @webapp.getProjectAccess req,res
      return if not access?

      user = access.user
      project = access.project
      manager = @webapp.getProjectManager(project)

      zip = new JSZip
      # icon16,32,64,180,192,512,1024.png
      # manifest.json
      maps_dict = {}
      images = []
      assets_list = []
      fonts = []
      sounds_list = []
      music_list = []
      fullsource = "\n\n"
      sources = {}
      as_build = null
      tiber_libraries = []
      offline = {}

      wrapsource = (s)->s
      if project.language == "microscript_v2" # this is to prevent local variables contamination between files
        wrapsource = (s,f)->
          if /^\s*\/\/\s*javascript\s*\n/.test s
            '\nsystem.javascript("""\n\n'+ s.replace(/\\/g,"\\\\") + '\n\n""")\n'
          else
            "\n// file: #{f}\nfunction()\n#{s}\nend()\n"

      libs = []
      if project.graphics? and typeof project.graphics == "string"
        g = project.graphics.toLowerCase()
        p = @webapp.concatenator.findAltPlayer g
        if p
          libs = [].concat p.lib_path # clone the array, will be modified

      for optlib in project.libs
        lib = @webapp.concatenator.findOptionalLib(optlib)
        if lib
          libs.push lib.lib_path

      proglang = @webapp.concatenator.language_engines[project.language]
      if proglang? and proglang.scripts
        for s in proglang.scripts
          libs.push "../static#{s}"

      if proglang? and proglang.lib_path?
        for s in proglang.lib_path
          libs.push s

      queue = new JobQueue ()=>
        resources = JSON.stringify
          images: images
          assets: assets_list
          maps: maps_dict
          sounds: sounds_list
          music: music_list


        resources = "var resources = #{resources};\n"
        resources += "var graphics = \"#{project.graphics}\";\n"
        resources += "window.ms_as_wasm = #{JSON.stringify(as_build)};\n" if as_build? and as_build.ok
        if project.language == "tiberscript" and tiber_libraries.length > 0
          code = tiberCodeOnly(fullsource)
          used = {}
          for lib in tiber_libraries when new RegExp("\\bTiber\\s*\\.\\s*#{lib.name}\\b").test(code)
            used[lib.name] = { source: lib.source, exports: lib.exports, project: lib.project }
          resources += "window.ms_tiber_libraries = #{JSON.stringify(used).replace(/</g,"\\u003c")};\n"

        export_funk = pug.compileFile "../templates/export/html.pug"

        for part in tiberPartsNotNeeded(project.language,fullsource)
          idx = libs.indexOf part
          if idx >= 0
            libs.splice idx,1
            zip.remove part

        html = export_funk
          user: user
          javascript_files: libs.concat ["microengine.js"]
          fonts: fonts
          game:
            name: project.slug
            title: project.title
            author: user.nick
            iconversion: (project.files? and project.files["sprites/icon.png"]? and project.files["sprites/icon.png"].version) or Date.now()
            resources: resources
            orientation: project.orientation
            aspect: project.aspect
            libs: JSON.stringify project.libs
            code: JSON.stringify(fullsource).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029")
            sources: JSON.stringify(sources).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029")
            language: project.language
            use_server: project.networking or false

        zip.file("index.html",html)

        mani = @webapp.manifest_template.toString().replace(/SCOPE/g,"")
        mani = mani.toString().replace("APPNAME",project.title)
        mani = mani.toString().replace("APPSHORTNAME",project.title)
        mani = mani.toString().replace("ORIENTATION",project.orientation)
        mani = mani.toString().replace(/USER/g,user.nick)
        mani = mani.toString().replace(/PROJECT/g,project.slug)
        mani = mani.toString().replace(/ICONVERSION/g,"0")
        mani = mani.replace("START_URL",".")

        zip.file("manifest.json",mani)

        zip.file("microengine.js",@webapp.concatenator.getEngineExport(project.graphics))
        zip.file("offline.js","window.ms_offline = #{JSON.stringify offline};\n")

        zip.generateAsync({type:"nodebuffer"}).then (content)=>
          res.setHeader("Content-Type", "application/zip")
          res.setHeader("Content-Disposition","attachement; filename=\"#{project.slug}.zip\"")
          res.setHeader("Cache-Control","no-cache")
          res.send content

      zipped = {}
      for lib,i in libs
        do (lib,i)=>
          queue.add ()=>
            fs.readFile lib,(err,data)=>
              if data?
                data = data.toString "utf-8"
                if /languages\/tiberscript(11)?\//.test(lib)
                  data = tiberShrink data
                parts = lib.split("/")
                lib = parts[parts.length-1]
                lib = "#{parts[parts.length-2]}-#{lib}" if zipped[lib]
                zipped[lib] = true
                libs[i] = lib
                zip.file lib,data

              queue.next()

      if project.language == "tiberscript"
        queue.add ()=>
          @webapp.server.tiber_libraries.list user.id,true,(list)=>
            tiber_libraries = list or []
            queue.next()

      queue.add ()=>
        manager.listFiles "sprites",(sprites)=>
          for s in sprites
            do (s)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify s
                @webapp.server.content.files.read "#{user.id}/#{project.id}/sprites/#{s.file}","binary",(content)=>
                  if content?
                    zip.file("sprites/#{s.file}",content)
                    images.push s
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "maps",(maps)=>
          for map in maps
            do (map)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify map
                @webapp.server.content.files.read "#{user.id}/#{project.id}/maps/#{map.file}","text",(content)=>
                  if content?
                    maps_dict[map.file.split(".")[0].replace(/-/g,"/")] = content
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "sounds",(sounds)=>
          for s in sounds
            do (s)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify s
                @webapp.server.content.files.read "#{user.id}/#{project.id}/sounds/#{s.file}","binary",(content)=>
                  if content?
                    zip.file("sounds/#{s.file}",content)
                    offline["sounds/#{s.file}"] = Buffer.from(content).toString("base64")
                    sounds_list.push s
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "music",(music)=>
          for m in music
            do (m)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify m
                @webapp.server.content.files.read "#{user.id}/#{project.id}/music/#{m.file}","binary",(content)=>
                  if not content?
                    return queue.next()
                  if /\.wav$/i.test(m.file)
                    Mp3Encoder.encode "#{user.id}/#{project.id}/music/#{m.file}@#{m.version}@#{content.length}",content,(mp3)=>
                      if mp3?
                        name = m.file.replace(/\.wav$/i,".mp3")
                        zip.file("music/#{name}",mp3)
                        music_list.push Object.assign({},m,{file: name})
                      else
                        zip.file("music/#{m.file}",content)
                        music_list.push m
                      queue.next()
                  else
                    zip.file("music/#{m.file}",content)
                    music_list.push m
                    queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "assets",(assets)=>
          for asset in assets
            do (asset)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify asset
                @webapp.server.content.files.read "#{user.id}/#{project.id}/assets/#{asset.file}","binary",(content)=>
                  if content?
                    zip.file("assets/#{asset.file}",content)
                    offline["assets/#{asset.file}"] = Buffer.from(content).toString("base64")
                    assets_list.push asset
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "doc",(docs)=>
          for doc in docs
            do (doc)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify doc
                @webapp.server.content.files.read "#{user.id}/#{project.id}/doc/#{doc.file}","text",(content)=>
                  if content?
                    zip.file(doc.file,content)
                  queue.next()
          queue.next()

      queue.add ()=>
        manager.listFiles "ms",(ms)=>
          for src in ms
            do (src)=>
              queue.add ()=>
                #console.info "reading: "+JSON.stringify src
                @webapp.server.content.files.read "#{user.id}/#{project.id}/ms/#{src.file}","text",(content)=>
                  if content?
                    fullsource += wrapsource(content,src.file.replace(/-/g,"/"))+"\n\n"
                    sources[src.file.split(".")[0]] = content
                  queue.next()

          queue.add ()=>
            return queue.next() if project.language != "assemblyscript" or not @webapp.as_compiler?
            names = Object.keys(sources).filter((n)-> not /^lib-/.test n).sort (a,b)->
              if a == "main" then -1 else if b == "main" then 1 else if a < b then -1 else 1
            names = names.concat Object.keys(sources).filter((n)-> /^lib-/.test n)
            own = (path)->
              base = path.replace(/^.*\//,"").replace(/\.ts$/,"")
              sources[base]? or sources["lib-#{base}"]?
            joined = names.map((n)-> sources[n].replace /^[ \t]*import\s+[\s\S]*?\s+from\s+(["'])([^"']+)\1[ \t]*;?/gm,(all,q,path)-> if own(path) then all.replace(/[^\n]/g,"") else all).join("\n")
            @webapp.as_compiler.compileSource(joined).then (built)=>
              as_build = built
              queue.next()
            .catch ()=> queue.next()

          queue.add ()=>
            for font in @webapp.fonts.fonts
              if font == "BitCell" or fullsource.indexOf("\"#{font}\"")>=0
                fonts.push font
                do (font)=>
                  queue.add ()=>
                    #console.info "reading font: #{font}"
                    @webapp.fonts.read font,(data)=>
                      if data?
                        zip.file "fonts/#{font}.ttf",data
                      queue.next()

            queue.next()

          queue.next()

      queue.add ()=>
        path = "#{user.id}/#{project.id}/sprites/icon.png"
        path = @webapp.server.content.files.folder+"/"+@webapp.server.content.files.sanitize path

        Jimp.read path,(err,img)=>
          if not err
            for size in [16,32,64,180,192,512,1024]
              do (size)=>
                queue.add ()=>
                  img.clone().resize(size,size,Jimp.RESIZE_NEAREST_NEIGHBOR).getBuffer Jimp.MIME_PNG,(err,buffer)=>
                    if err
                      queue.next()
                    else
                      zip.file "icon#{size}.png",buffer
                      queue.next()
          queue.next()

      queue.start()

  publishServer:(req,res)->
    access = @webapp.getProjectAccess req,res
    return if not access?

    user = access.user
    project = access.project
    manager = @webapp.getProjectManager(project)

    zip = new JSZip
    maps_dict = {}
    images = []
    assets_list = []
    fonts = []
    sounds_list = []
    music_list = []
    fullsource = "\n\n"
    sources = {}

    server_src = ""

    wrapsource = (s)->s
    if project.language == "microscript_v2" # this is to prevent local variables contamination between files
      wrapsource = (s,f)->
        if /^\s*\/\/\s*javascript\s*\n/.test s
          '\nsystem.javascript("""\n\n'+ s.replace(/\\/g,"\\\\") + '\n\n""")\n'
        else
          "\n// file: #{f}\nfunction()\n#{s}\nend()\n"

    libs = []
    if project.graphics? and typeof project.graphics == "string"
      g = project.graphics.toLowerCase()
      if @webapp.concatenator.alt_players[g]?
        libs = [].concat @webapp.concatenator.alt_players[g].lib_path # clone the array, will be modified

    for optlib in project.libs
      lib = @webapp.concatenator.optional_libs[optlib]
      if lib?
        libs.push lib.lib_path

    proglang = @webapp.concatenator.language_engines[project.language]
    if proglang? and proglang.scripts
      for s in proglang.scripts
        libs.push "../static#{s}"

    if proglang? and proglang.lib_path?
      for s in proglang.lib_path
        libs.push s

    as_build = null

    queue = new JobQueue ()=>
      resources = JSON.stringify
        images: images
        assets: assets_list
        maps: maps_dict
        sounds: sounds_list
        music: music_list

      server_src += "\n\n#{@webapp.concatenator.getServerEngineExport(project.graphics)}"
      as_line = if as_build? and as_build.ok then "window.ms_as_wasm = #{JSON.stringify(as_build)} ;" else ""
      start_call = "start() ;"
      if project.language == "python"
        py_boot = "import traceback\nimport sys\n\ndef execute(str,filename):\n  try:\n    code = compile(str,filename,\"exec\")\n    return exec(code,globals())\n  except BaseException as err:\n    exp = traceback.format_exception(err)\n    try:\n      sys.stderr.write(exp)\n    except BaseException:\n      print(\"\".join(exp))\n"
        start_call = "global.__BRYTHON__ = __BRYTHON__ ; global.$B = __BRYTHON__ ; brython({ debug: 0 }) ; __BRYTHON__.run_script(#{JSON.stringify(py_boot)}, \"__main__\", \"\", true) ; var py_main = __BRYTHON__.imported[\"__main__\"] ; py_main.window = __BRYTHON__.jsobj2pyobj(global) ; global.python = function(src, name) { return py_main.execute(src, name) ; } ; start() ;"
      doc_line = if project.language == "python" then 'global.document = { readyState: "complete", currentScript: { src: "brython.js", getAttribute: function() { return null } }, documentElement: {}, head: { appendChild: function() {} }, body: { appendChild: function() {} }, getElementsByTagName: function() { return [{ src: "brython.js", getAttribute: function() { return null } }] }, querySelectorAll: function() { return [] }, querySelector: function() { return null }, getElementById: function() { return null }, createElement: function() { return { style: {}, setAttribute: function() {}, appendChild: function() {} } }, addEventListener: function() {}, removeEventListener: function() {}, dispatchEvent: function() { return true } } ;' else ""

      server_src = """
var window = global ;
global.window = global ;
global.self = global ;
#{doc_line}

var start = function() {
  window.player = new this.Player(function(event) {
    if (event.name == "started") {
      // signal that the game is started
    }
    else if (event.name == "log") {
      // console.info(event.data) ;
    }
  }) ;
}

var resources = #{resources};
var graphics = "#{project.graphics}";
#{as_line}

global.location = {
  pathname: "",
  hash: ""
}
global.navigator = {
  language: "en"
}

window.ms_libs = [] ;

server_code = #{JSON.stringify(fullsource)} ;
server_sources = #{JSON.stringify(sources)} ;
      #{server_src}

for (const prop in this) {
  global[prop] = this[prop] ;
}

var fs = require("fs") ;
fs.readFile("./config.json",(err,data)=> {
  global.server_port = 3000 ;
  if (! err) {
    console.info("config.json loaded") ;
    try {
      var config = JSON.parse(data) ;
      global.server_port = config.port || 3000 ;
    } catch (err) {
      console.info("could not parse config file") ;
    }
  } else {
    console.info("could not read config file") ;
  }
  console.info( "starting with port set to: "+global.server_port ) ;
  #{start_call}
}) ;
      """

      zip.file("server.js",server_src)

      package_json =
        name: project.slug
        version: "1.0.0"
        description: ""
        main: "server.js"
        scripts:
          start: "node server.js"
        author: project.owner.nick
        license: ""
        dependencies:
          ws: "^8.10.0"

      config_json =
        port: 3000

      zip.file "package.json", JSON.stringify(package_json, null, 2 )
      zip.file "config.json", JSON.stringify(config_json, null, 2 )

      zip.file("README.md",SERVER_EXPORT_README)

      zip.generateAsync({type:"nodebuffer"}).then (content)=>
        res.setHeader("Content-Type", "application/zip")
        res.setHeader("Content-Disposition","attachement; filename=\"#{project.slug}.zip\"")
        res.setHeader("Cache-Control","no-cache")
        res.send content

    for lib,i in libs
      do (lib,i)=>
        queue.add ()=>
          fs.readFile lib,(err,data)=>
            if data?
              data = data.toString "utf-8"
              data = tiberShrink(data) if /languages\/tiberscript(11)?\//.test(lib)
              if /^!function\(\w,\w\)\{"object"==typeof exports/.test(data)
                data = "(function(){ var exports, module, define ;\n#{data}\n}).call(global) ;"
              server_src += "\n\n#{data}"

            queue.next()

    queue.add ()=>
      manager.listFiles "maps",(maps)=>
        for map in maps
          do (map)=>
            queue.add ()=>
              @webapp.server.content.files.read "#{user.id}/#{project.id}/maps/#{map.file}","text",(content)=>
                if content?
                  maps_dict[map.file.split(".")[0].replace(/-/g,"/")] = content
                queue.next()
        queue.next()

    queue.add ()=>
      manager.listFiles "ms",(ms)=>
        for src in ms
          do (src)=>
            queue.add ()=>
              @webapp.server.content.files.read "#{user.id}/#{project.id}/ms/#{src.file}","text",(content)=>
                if content?
                  fullsource += wrapsource(content,src.file.replace(/-/g,"/"))+"\n\n"
                  sources[src.file.split(".")[0]] = content
                queue.next()

        queue.add ()=>
          return queue.next() if project.language != "assemblyscript" or not @webapp.as_compiler?
          names = Object.keys(sources).filter((n)-> not /^lib-/.test n).sort (a,b)->
            if a == "main" then -1 else if b == "main" then 1 else if a < b then -1 else 1
          names = names.concat Object.keys(sources).filter((n)-> /^lib-/.test n)
          own = (path)->
            base = path.replace(/^.*\//,"").replace(/\.ts$/,"")
            sources[base]? or sources["lib-#{base}"]?
          joined = names.map((n)-> sources[n].replace /^[ \t]*import\s+[\s\S]*?\s+from\s+(["'])([^"']+)\1[ \t]*;?/gm,(all,q,path)-> if own(path) then all.replace(/[^\n]/g,"") else all).join("\n")
          @webapp.as_compiler.compileSource(joined).then (built)=>
            as_build = built
            queue.next()
          .catch ()=> queue.next()

        queue.next()

    queue.start()

SERVER_EXPORT_README = """
# Running your microStudio game server

Preliminary step: you should have NodeJS installed on your server.

After unzipping the server export and changing directory to the folder containing this README:

* Run `npm install`
* Edit `config.json` to set the desired port for your game server
* Run `npm run start` to start your game server

You can test your server by running your game locally. You should set the address of your own server
when creating a new ServerConnection from the client, example: `connection = new ServerConnection('ws://127.0.0.1:3000')`.

What runs on the server: the game's own `serverInit()` and `serverUpdate()`, written in microScript,
JavaScript or Python, with `server = new Server()` (`Server.new()` in Python). A TiberScript 1.2 game that
plays `online` needs no server code of its own: the engine's relay runs here, with its rooms.

Every file of the game is loaded, libraries first, and the game's maps are there. The screen, the sound,
the keys and the pages over the game are not: code that touches them as the game loads does nothing here.
"""

module.exports = @ExportFeatures


BUILTIN_LIBS = [
  ["vec2","Vec2","fa-arrows-alt","Two dimensional vectors: adding, length, distance, angles and turning."]
  ["tween","Tween","fa-wave-square","A value that glides to a target over some frames, with eight easings."]
  ["timers","Timers","fa-stopwatch","Something done after some frames, or every some frames."]
  ["collide","Collide","fa-object-ungroup","Overlaps of boxes, circles and points, and how far to push a box out."]
  ["rng","Rng","fa-dice","Random numbers from a seed, the same in every language, and smooth noise."]
  ["statemachine","StateMachine","fa-project-diagram","One state at a time (title, play, pause) and how long it has lasted."]
  ["particles","Particles","fa-certificate","Bursts of small dots that fly, fall and fade."]
  ["camera","Camera2D","fa-video","A camera that follows, eases, shakes and turns world places into screen ones."]
  ["gui","Gui","fa-mouse-pointer","Buttons for the mouse and fingers, panels and bars."]
  ["savedata","SaveData","fa-save","Values kept from one play to the next, each with a default."]
  ["perfmon","PerfMonitor","fa-tachometer-alt","The performance monitor: the frame rate the screen really shows, its refresh, the 1% low and the frames dropped, on a key the game chooses."]
]
RECOMMENDED_LIBS = [
  ["settings","Settings","fa-sliders-h","The settings screen and pause of a TiberScript 1.2 game: pictures, sound, a new key for each action, how a controller feels, and a Controller Check. It opens on the key the game chooses.",["tiberscript"]]
]
ALL_BUILTIN = BUILTIN_LIBS.concat RECOMMENDED_LIBS
BUILTIN_FILES =
  microscript_v2: "microscript.ms"
  javascript: "javascript.js"
  typescript: "typescript.ts"
  lua: "lua.lua"
  python: "python.py"
  tiberscript: "tiberscript.tbs"
  tiberscript_v11: "tiberscript11.tbs"
  html: "html.js"
  gdscript: "gdscript.gd"
  zig: "zig.zig"
  rust: "rust.rs"
  csharp: "csharp.cs"
  java: "java.java"
  assemblyscript: "assemblyscript.ts"

class @LibManager
  constructor:(@app)->
    @known_libs = {}

  builtinFile:(name)->
    BUILTIN_FILES[@app.project?.language]

  builtinFor:(lib)->
    langs = lib[4]
    not langs? or (@app.project?.language in langs)

  hasSource:(name)->
    for f in (@app.project?.source_list or [])
      return true if f.name == name
    false

  createBuiltinBox:(lib)->
    [name,title,icon,desc] = lib
    div = document.createElement "div"
    div.classList.add "lib-box","builtin"
    div.dataset.builtin = name
    div.innerHTML = """
    <i class="fa #{icon} icon builtin-icon"></i>
    <div class="description md dark">
      <h4>#{title}</h4>
      <p>#{@app.translator.get(desc)}</p>
      <div class="docbutton"><i class="fa fa-book-open"></i> #{@app.translator.get("Documentation")}</div>
      <i class="fa fa-check check"></i>
    </div>
    """
    div.addEventListener "click",()=>@toggleBuiltin name,title
    div.querySelector(".docbutton").addEventListener "click",(event)=>
      event.stopPropagation()
      @app.documentation.setSection "builtin-libs",(()=>),"#{location.origin}/libs/doc.md"
      @app.appui.setMainSection "help",true
    div

  toggleBuiltin:(name,title)->
    file = "lib-builtin-#{name}"
    if @hasSource file
      ConfirmDialog.confirm @app.translator.get("Remove the library %LIB% from this project? Its file is deleted.").replace("%LIB%",title),@app.translator.get("Remove"),@app.translator.get("Cancel"),()=>
        @app.client.sendRequest {
          name: "delete_project_file"
          project: @app.project.id
          file: "ms/#{file}.ms"
        },(msg)=>
          @app.project.updateSourceList()
          setTimeout (()=>@updateLibSelection()),300
    else
      source = @builtinFile()
      return if not source?
      fetch("#{location.origin}/libs/#{name}/#{source}").then((r)-> if r.ok then r.text() else throw new Error(r.status)).then (content)=>
        @app.client.sendRequest {
          name: "write_project_file"
          project: @app.project.id
          file: "ms/#{file}.ms"
          content: content
        },(msg)=>
          @app.project.updateSourceList()
          setTimeout (()=>@updateLibSelection()),300
    return

  projectOpened:()->
    # @active_libs = {}
    # @updateLibSelection()

  tabOpened:()->
    @active_libs = {}
    @updateLibSelection()

  createLibBox:(project,own=false)->
    console.info project

    nick = if typeof project.owner == "string" then project.owner else project.owner.nick
    id = project.id
    path = "/#{nick}/#{project.slug}"

    if project.code?
      path += "/#{project.code}"

    @known_libs[id] =
      nick: nick
      slug: project.slug
      title: project.title
      code: project.code
      url: "#{location.origin}#{path}/"
      language: project.language

    div = document.createElement "div"
    div.classList.add "lib-box"
    div.dataset.id = id
    desc = project.description
    if desc.length>300
      desc = desc.substring(0,300)+" (...)"
    div.innerHTML = """
    <img class="pixelated icon" src="#{location.origin}#{path}/sprites/icon.png"/>
    <div class="description md dark">
      <div class="plugin-author"></div>
      <h4>#{project.title}</h4>
      <p>#{DOMPurify.sanitize marked desc}</p>
      <div class="docbutton"><i class="fa fa-book-open"></i> #{@app.translator.get("Documentation")}</div>
#{if not project.code? then """<a class="docbutton" href="#{location.origin}/i/#{nick}/#{project.slug}/" target="_blank"><i class="fa fa-eye"></i> #{@app.translator.get("Library Details")}</a>""" else ""}
      <i class="fa fa-check check"></i>
    </div>
    """

    list = div.getElementsByTagName "a"
    for e in list
      e.target = "_blank"
      e.addEventListener "click",(event)=>event.stopPropagation()

    if own
      div.querySelector(".plugin-author").style.display = "none"
    else
      if project.owner_info
        user = @app.appui.createUserTag(nick,project.owner_info.tier,project.owner_info.profile_image,20)
      else if project.owner.nick == @app.user.nick
        user = @app.appui.createUserTag(@app.user.nick,@app.user.flags.tier or "",@app.user.flags.profile_image,20)
      else
        user = @app.appui.createUserTag(project.owner.nick,"",false,20)
      div.querySelector(".plugin-author").appendChild user
    div.id = "lib-box-#{id}"

    div.addEventListener "click",()=>
      if div.querySelector("input") != document.activeElement
        @toggleLib id

    div.querySelector(".docbutton").addEventListener "click",(event)=>
      event.stopPropagation()
      @openDoc id
    div

  toggleLib:(id)->
    if @isLibActive(id)
      @setLibActive id,false
    else
      @setLibActive id,true

  resetLibs:()->
    @libs_fetched = false

  fetchAvailableLibs:(callback)->
    return callback() if @libs_fetched

    @libs_fetched = true

    builtin_list = document.querySelector "#builtin-libs .lib-list"
    builtin_list.innerHTML = ""
    for lib in BUILTIN_LIBS
      builtin_list.appendChild @createBuiltinBox lib
    recommended_list = document.querySelector "#recommended-libs .lib-list"
    recommended_list.innerHTML = ""
    for lib in RECOMMENDED_LIBS
      recommended_list.appendChild @createBuiltinBox lib

    your_libs = document.querySelector "#your-libs"
    your_list = document.querySelector "#your-libs .lib-list"

    your_list.innerHTML = ""

    for p in @app.projects
      if p.type == "library"
        box = @createLibBox(p,true)
        your_list.appendChild box

    if your_list.childNodes.length == 0
      your_libs.style.display = "none"
    else
      your_libs.style.display = "block"

    @app.client.sendRequest {
      name:"get_public_libraries"
    },(msg)=>
      console.info msg.list

      public_libs = document.querySelector "#public-libs"
      public_list = document.querySelector "#public-libs .lib-list"

      for p in msg.list
        if not @known_libs[p.id]?
          box = @createLibBox p
          public_list.appendChild box

      if public_list.childNodes.length == 0
        public_libs.style.display = "none"
      else
        public_libs.style.display = "block"

      callback()

  tiberLibrariesChanged:()->
    @showTiberLibraries() if @app.project?.language == "tiberscript"

  showTiberLibraries:()->
    section = document.getElementById "tiber-libs"
    return if not section?
    if @app.project?.language != "tiberscript"
      section.style.display = "none"
      return
    @app.client.sendRequest { name: "list_tiber_libraries" },(msg)=>
      list = section.querySelector ".lib-list"
      list.innerHTML = ""
      libs = msg.libraries or []
      section.style.display = "block"
      if libs.length == 0
        list.innerHTML = "<p class='builtin-libs-info'>#{@app.translator.get("None yet: write Tiber.create(\"name\") at the top of a file of a project, run the game, and that file is kept.")}</p>"
        return
      for lib in libs
        do (lib)=>
          div = document.createElement "div"
          div.classList.add "lib-box","builtin"
          exports = if lib.exports.length > 0 then lib.exports.join(", ") else @app.translator.get("nothing exported yet")
          div.innerHTML = """
          <i class="fa fa-cubes icon builtin-icon"></i>
          <div class="description md dark">
            <h4>Tiber.#{lib.name}</h4>
            <p>#{exports}</p>
            <p class="builtin-libs-info">#{@app.translator.get("from")} #{lib.project or "?"} / #{lib.file or "main"}, #{@app.translator.get("version")} #{lib.version}</p>
            <div class="docbutton"><i class="fa fa-trash"></i> #{@app.translator.get("Forget")}</div>
          </div>
          """
          div.addEventListener "click",()=>
            navigator.clipboard?.writeText("Tiber.#{lib.name}.")
            div.querySelector("h4").innerText = "Tiber.#{lib.name}  (#{@app.translator.get("copied")})"
            setTimeout (()=> div.querySelector("h4").innerText = "Tiber.#{lib.name}"),1500
          div.querySelector(".docbutton").addEventListener "click",(event)=>
            event.stopPropagation()
            ConfirmDialog.confirm @app.translator.get("Forget the Tiber library %LIB% on this computer? Its file stays in its own project.").replace("%LIB%",lib.name),@app.translator.get("Forget"),@app.translator.get("Cancel"),()=>
              @app.client.sendRequest { name: "delete_tiber_library", library: lib.name },()=> @showTiberLibraries()
          list.appendChild div
    return

  updateLibSelection:()->
    @showTiberLibraries()
    @fetchAvailableLibs ()=>
      shown = @builtinFile()?
      document.querySelector("#builtin-libs").style.display = if shown then "block" else "none"
      recommended = shown and RECOMMENDED_LIBS.some((l)=> @builtinFor(l))
      document.querySelector("#recommended-libs").style.display = if recommended then "block" else "none"
      for e in document.querySelectorAll ".lib-box.builtin"
        lib = (l for l in ALL_BUILTIN when l[0] == e.dataset.builtin)[0]
        e.style.display = if not lib? or @builtinFor(lib) then "" else "none"
        if @hasSource "lib-builtin-#{e.dataset.builtin}"
          e.classList.add "selected"
        else
          e.classList.remove "selected"

      list = document.querySelectorAll ".lib-box:not(.builtin)"
      libs = @app.project.libraries or {}
      for e in list
        if libs[e.dataset.id]
          e.classList.add "selected"
        else
          e.classList.remove "selected"

        lib = @known_libs[e.dataset.id]
        if lib? and lib.language.split("_")[0] == @app.project.language.split("_")[0]
          e.style.display = "block"
        else
          e.style.display = "none"

      for id in ["your-libs","public-libs"]
        section = document.getElementById id
        boxes = section.querySelectorAll ".lib-box"
        section.style.display = if [boxes...].some((b)-> b.style.display != "none") then "block" else "none"

      for key,value of libs
        if not @active_libs[key]
          @active_libs[key] = value
          @createLibUI key

      for key,value of @active_libs
        if not libs[key]
          delete @active_libs[key]
          @app.documentation.removeLib key
      return

  isLibActive:(id)->
    p = @app.project
    return false if not p
    libs = p.libraries or {}
    libs[id]?

  setLibActive:(id,active)->
    p = @app.project
    if not p.libraries?
      p.libraries = {}
    if active
      p.libraries[id] =
        active: true
    else
      delete p.libraries[id]

    @updateLibSelection()

    if active
      @install id
    else
      @remove id

    @app.client.sendRequest {
      name: "set_project_option"
      project: @app.project.id
      option: "libraries"
      value: p.libraries
    },(msg)=>

  createLibUI:(id)->
    data = @known_libs[id]
    return if not data?
    if data.code?
      path = "#{data.nick}/#{data.slug}/#{data.code}"
    else
      path = "#{data.nick}/#{data.slug}"

    doc_url = "#{location.origin}/#{path}/doc/doc.md"
    @app.documentation.addLib id,data.title,doc_url

  openDoc:(id)->
    @createLibUI id
    data = @known_libs[id]
    return if not data?
    if data.code?
      path = "#{data.nick}/#{data.slug}/#{data.code}"
    else
      path = "#{data.nick}/#{data.slug}"

    doc_url = "#{location.origin}/#{path}/doc/doc.md"
    @app.documentation.setSection id,(()=>),doc_url
    @app.appui.setMainSection "help",true

  projectClosed:()->
    @app.documentation.removeAllLibs()
    return

  install:(id)->
    lib = @known_libs[id]
    if lib?
      @app.client.sendRequest {
        name: "list_project_files"
        project: id
        folder: "ms"
      },(msg)=>
        console.info msg.files
        files = []
        for f in msg.files
          if f.file.startsWith "lib-"
            files.push f

        if files.length == 0
          for f in msg.files
            if not f.file.includes("demo") and not f.file.includes("main") and not f.file.includes("test") and not f.file.includes("example")
              files.push f

        if files.length == 0
          files = msg.files

        for f in files
          do (f)=>
            name = f.file
            if name.startsWith "lib-"
              name = name.substring(4)
            name = "lib-#{RegexLib.fixFilename lib.nick}-#{RegexLib.fixFilename lib.slug}-#{name.substring(0,name.length-3)}"
            @app.client.sendRequest {
              name: "read_project_file"
              project: id
              file: "ms/#{f.file}"
            },(msg)=>
              console.info msg.content
              @app.project.writeSourceFile name,msg.content

  remove:(id)->
    lib = @known_libs[id]
    if lib?
      start = "lib-#{RegexLib.fixFilename lib.nick}-#{RegexLib.fixFilename lib.slug}"
      list = []
      for file in @app.project.source_list
        if file.name.startsWith start
          list.push file

      for file in list
        @app.client.sendRequest {
          name: "delete_project_file"
          project: @app.project.id
          file: "ms/#{file.name}.ms"
        },(msg)=>
          console.info msg
          @app.project.updateSourceList()


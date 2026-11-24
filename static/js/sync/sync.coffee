class @Sync
  constructor:(@app)->
    @select = document.getElementById "project-sync-source"
    @project_sync_list = document.getElementById "project-sync-list"
    @project_sync_proceed = document.getElementById "project-sync-proceed"
    @project_sync_input = document.querySelector "#project-sync-proceed input"
    @project_sync_button = document.querySelector "#project-sync-proceed .proceed"

    @project_sync_button.addEventListener "click",()=>
      console.info @checklist
      @app.client.sendRequest {
        name: "sync_project_files"
        ops: @checklist
        source: @source.id
        dest: @app.project.id

      },(msg)=>
        console.info msg
        @app.project.load()
        @diff()

    @select.addEventListener "change", (event)=>
      id = @select.options[@select.selectedIndex].value*1
      for p in @app.projects
        if p.id == id
          @source = p
          @diff()
          @app.client.sendRequest
            name: "set_project_property"
            project: @app.project.id
            property: "sync_source"
            value: p.id
          return

      @app.client.sendRequest
        name: "set_project_property"
        project: @app.project.id
        property: "sync_source"

      @project_sync_list.innerHTML = ""
      @project_sync_proceed.style.display = "none"


    @project_sync_input.addEventListener "input",(event)=>
      if @project_sync_input.value == "SYNC NOW"
        @project_sync_button.style.display = "inline-block"
      else
        @project_sync_button.style.display = "none"

  projectOpened:()->
    @reset()

  reset:()->
    @select.innerHTML = ""
    @project_sync_list.innerHTML = ""
    @project_sync_proceed.style.display = "none"
    @project_sync_input.value = ""
    @project_sync_button.style.display = "none"


  update:()->
    @select.innerHTML = ""
    if @app.projects?
      option_none = document.createElement "option"
      option_none.value = -1
      option_none.innerText = @app.translator.get("No source project")
      option_none.name = ""
      option_none.selected = true
      @select.appendChild option_none

      for p in @app.projects
        if p.id != @app.project.id
          option = document.createElement "option"
          option.value = p.id
          option.innerText = p.title + "    - [#{p.slug}]"
          option.name = p.slug
          @select.appendChild option

          if @app.project? and @app.project.properties.sync_source == p.id
            option_none.selected = false
            option.selected = true
            @source = p
            @diff()


  diff:()->
    text = @app.translator.get("The following changes will be made to your project %PROJECT%:").replace("%PROJECT%","#{@app.project.title}  - [#{@app.project.slug}]")
    @project_sync_list.innerHTML = """<h3>#{text}</h3>"""

    @source_view = new Sync.ProjectView(@app,@source.id)

    @checklist = []

    @source_view.load ()=>
      @dest_view = new Sync.ProjectView(@app,@app.project.id)
      @dest_view.load ()=>
        for path,file of @source_view.files
          f = @dest_view.files[path]
          hr_path = path.replace(/-/g,"/")
          if not f?
            @addSyncLine "create",@app.translator.get("File %FILE% will be created").replace("%FILE%",hr_path)
            @checklist.push
              op: "sync"
              file: file
          else if file.version > f.version
            @addSyncLine "upgrade",@app.translator.get("File %FILE% will be upgraded from version %V1% to version %V2%").replace("%FILE%",hr_path).replace("%V1%",f.version).replace("%V2%",file.version)
            @checklist.push
              op: "sync"
              file: file
          else if file.version < f.version
            @addSyncLine "downgrade",@app.translator.get("File %FILE% will be downgraded from version %V1% to version %V2%").replace("%FILE%",hr_path).replace("%V1%",f.version).replace("%V2%",file.version)
            @checklist.push
              op: "sync"
              file: file
          else if file.size != f.size
            @addSyncLine "sync",@app.translator.get("File %FILE% will be changed").replace("%FILE%",hr_path)
            @checklist.push
              op: "sync"
              file: file

        for path,file of @dest_view.files
          s = @source_view.files[path]
          hr_path = path.replace(/-/g,"/")
          if not s?
            @addSyncLine "delete",@app.translator.get("File %FILE% will be deleted").replace("%FILE%",hr_path)
            @checklist.push
              op: "delete"
              file: file

        if @checklist.length == 0
          text = @app.translator.get("Your project is 100% in sync with %PROJECT%").replace("%PROJECT%","#{@source.title}  - [#{@source.slug}]")
          @project_sync_list.innerHTML = """<h3>#{text}</h3>"""
          @project_sync_proceed.style.display = "none"
        else
          @project_sync_proceed.style.display = "block"

  addSyncLine:(type,text)->
    div = document.createElement "div"
    div.classList.add type
    div.innerHTML = """<i class="fa"></i> #{text}"""
    @project_sync_list.appendChild div

  fetchList:(folder)->
    @app.client.sendRequest {
      name: "list_project_files"
      project: @app.project.id
      folder: folder
    },(msg)=>
      @[callback] msg.files

class @Sync.ProjectView
  constructor:(@app,@id)->
    @files = {}

  load:(callback)->
    list = ["ms","sprites","maps","sounds","music","assets","doc"]

    funk = ()=>
      if list.length>0
        e = list.splice(0,1)[0]
        @fetch e,funk
      else
        callback()

    funk()

  fetch:(folder,next)->
    @app.client.sendRequest {
      name: "list_project_files"
      project: @id
      folder: folder
    },(msg)=>
      for f in msg.files
        console.info f
        path = "#{folder}/#{f.file}"
        @files[path] = f
        f.path = path

      next()


class @VersionControlUI
  constructor:(@app)->
    @versions = []
    @settings = { auto: 0 }
    @status = null
    @selected = null
    @compare_data = null
    @last_auto_check = 0

    @root = document.getElementById "vc"
    @now_box = document.getElementById "vc-now"
    @timeline = document.getElementById "vc-timeline"
    @detail = document.getElementById "vc-detail"
    @show_auto = document.getElementById "vc-show-auto"
    @header_button = document.getElementById "save-version-button"
    @pop = document.getElementById "save-version-pop"
    @pop_name = document.getElementById "svp-name"
    @pop_note = document.getElementById "svp-note"
    @pop_changes = document.getElementById "svp-changes"
    @modal = document.getElementById "vc-modal"

    @show_auto.addEventListener "change",()=> @renderTimeline()

    @header_button.addEventListener "click",(e)=>
      e.stopPropagation()
      if @pop.classList.contains "open" then @closePop() else @openPop()
    document.getElementById("svp-cancel").addEventListener "click",()=> @closePop()
    document.getElementById("svp-save").addEventListener "click",()=> @saveFromPop()
    @pop.addEventListener "click",(e)=> e.stopPropagation()
    @pop_name.addEventListener "keydown",(e)=>
      if e.key == "Enter"
        e.preventDefault()
        @saveFromPop()
      else if e.key == "Escape"
        @closePop()
    document.addEventListener "click",()=> @closePop()

    document.getElementById("vc-modal-cancel").addEventListener "click",()=> @closeModal(false)
    document.getElementById("vc-modal-ok").addEventListener "click",()=> @closeModal(true)
    @modal.addEventListener "click",(e)=> @closeModal(false) if e.target == @modal

    document.addEventListener "keydown",(e)=>
      return if not @app.project?
      return if document.getElementById("projectview").style.display == "none"
      if (e.ctrlKey or e.metaKey) and e.shiftKey and (e.key == "S" or e.key == "s")
        e.preventDefault()
        e.stopPropagation()
        @openPop()
    ,true

    setInterval (()=> @tick()),30000

  t:(s)-> @app.translator.get(s)

  request:(name,data,callback)->
    return if not @app.project?
    data.name = name
    data.project = @app.project.id
    project = @app.project
    @app.client.sendRequest data,(msg)=>
      return if project != @app.project
      if msg.name == "error"
        @notify "#{@t("Version Control")}: #{msg.error}"
        return
      callback(msg) if callback?

  notify:(text)->
    @app.appui.showNotification text

  flush:(callback)->
    if @app.project? then @app.project.savePendingChanges(callback) else callback()

  projectOpened:()->
    @versions = []
    @status = null
    @selected = null
    @compare_data = null
    @settings = { auto: 0 }
    @closePop()
    @header_button.classList.remove "dirty"
    @header_button.style.display = "inline-flex"
    @placeHeaderButton()
    @last_version_time = Date.now()
    setTimeout (()=>
      @load ()=> @refreshStatus()
    ),1500

  placeHeaderButton:()->
    back = document.getElementById "backtoprojects"
    right = if back? and back.offsetWidth > 0 then back.offsetWidth + 22 else 170
    @header_button.style.right = "#{right}px"
    @pop.style.right = "#{right}px"

  update:()->
    @placeHeaderButton()
    @load ()=>
      @refreshStatus()
    @render()

  load:(callback)->
    @request "version_list",{},(msg)=>
      @setListing msg.data
      callback() if callback?

  setListing:(data)->
    return if not data?
    @versions = data.versions or []
    @settings = data.settings or { auto: 0 }
    if @versions.length > 0
      @last_version_time = Math.max(@last_version_time or 0,@versions[@versions.length-1].date)
    @render()

  refreshStatus:(callback)->
    @flush ()=>
      @request "version_status",{},(msg)=>
        @status = msg
        @header_button.classList.toggle "dirty",!!msg.dirty and @versions.length > 0
        @header_button.title = if msg.dirty and @versions.length > 0
          "#{@t("Changed since the last version")}: #{@changeText(msg.changes)}  (Ctrl+Shift+S)"
        else
          @t("Save this project as a version (Ctrl+Shift+S)")
        @renderNow()
        @renderTimeline()
        callback() if callback?

  tick:()->
    return if not @app.project?
    return if document.hidden
    visible = document.getElementById("sync-section")?.style.display == "block"
    auto = @settings.auto or 0
    due = auto > 0 and Date.now() - (@last_version_time or 0) > auto*60000
    if visible or due or Date.now() - @last_auto_check > 120000
      @last_auto_check = Date.now()
      @refreshStatus ()=>
        if due and @status? and @status.dirty
          @save "",@t("Saved automatically"),true


  openPop:()->
    return if not @app.project?
    @placeHeaderButton()
    @pop.classList.add "open"
    @pop_name.value = ""
    @pop_note.value = ""
    @pop_name.placeholder = "#{@t("Version")} #{@nextNumber()}  ·  #{@t("name it, e.g. Final boss works")}"
    @pop_changes.innerText = @t("Looking at what changed...")
    setTimeout (()=> @pop_name.focus()),30
    @refreshStatus ()=>
      if @status?
        @pop_changes.innerText = if @versions.length == 0
          @t("This will be the first version of the project.")
        else if @status.dirty
          "#{@t("Since the last version")}: #{@changeText(@status.changes)}"
        else
          "#{@t("Nothing changed since")} v#{@status.at}. #{@t("Saving anyway keeps a named copy.")}"

  closePop:()->
    @pop.classList.remove "open"

  nextNumber:()->
    n = 0
    n = Math.max(n,v.id) for v in @versions
    n+1

  saveFromPop:()->
    name = @pop_name.value.trim()
    note = @pop_note.value.trim()
    @closePop()
    @save name,note,false,true

  save:(name,note,auto,force=false)->
    @flush ()=>
      @request "version_save",{ version_name: name, note: note, auto: auto, force: force and not auto },(msg)=>
        @setListing msg.data
        if msg.unchanged
          @notify "#{@t("Nothing changed: the project is already")} v#{msg.version.id} \"#{msg.version.name}\"" if not auto
        else
          @last_version_time = Date.now()
          if not auto
            @notify "#{@t("Saved")} v#{msg.version.id} \"#{msg.version.name}\""
            @selected = msg.version.id
        @refreshStatus ()=>
          @showCompare @selected if @selected? and not auto


  position:()->
    list = @versions
    return -1 if list.length == 0
    if @status? and @status.at?
      for v,i in list
        return i if v.id == @status.at
    list.length-1

  goTo:(v)->
    here = if @status? and @status.at? then "v#{@status.at}" else @t("your current work")
    body = """
      <p>#{@t("The project will become")} <b>v#{v.id} #{@escape v.name}</b> #{@t("from")} #{@ago v.date}.</p>
      <p class="vc-safe"><i class="fas fa-shield-alt"></i> #{@t("Nothing is lost")}: #{here} #{@t("is kept as a version first, so you can come straight back.")}</p>
    """
    @ask "#{@t("Go to")} v#{v.id}?",body,@t("Go to this version"),()=>
      @restore v,null

  restore:(v,files)->
    @flush ()=>
      @app.stopStudioAudio()
      @busy true
      @request "version_restore",{ id: v.id, files: files },(msg)=>
        @busy false
        @setListing msg.data
        @afterRestore()
        what = if files? and files.length == 1 then files[0] else "v#{v.id} \"#{v.name}\""
        text = "#{@t("Brought back")} #{what}: #{msg.written} #{@t("written")}, #{msg.deleted} #{@t("removed")}."
        text += " #{@t("What you had is")} v#{msg.backup.id}." if msg.backup?
        @notify text
        @refreshStatus ()=>
          @showCompare @selected if @selected? and @detail.dataset.mode == "compare"

  afterRestore:()->
    project = @app.project
    return if not project?
    stamp = Date.now()
    for list in [project.sound_list or [], project.music_list or [], project.asset_list or []]
      for item in list
        item.stopPreview() if item.stopPreview?
        item.audio = null if item.audio?
        item.thumbnail_url = null if item.thumbnail_url? and not item.uploading
        item.cache_stamp = stamp
    project.load()
    chip = @app.music_editor?.chip_editor
    chip.openSaved(chip.openedName) if chip? and chip.openedName?
    sfx = @app.sound_editor?.chip_editor
    sfx.openSaved(sfx.openedName) if sfx? and sfx.openedName?

  busy:(on_)->
    @root.classList.toggle "busy",on_


  ask:(title,html,ok_label,callback,danger=false)->
    document.getElementById("vc-modal-title").innerText = title
    document.getElementById("vc-modal-body").innerHTML = html
    ok = document.getElementById("vc-modal-ok")
    ok.innerText = ok_label
    ok.classList.toggle "vc-danger",danger
    @modal_callback = callback
    @modal.classList.add "open"

  closeModal:(ok)->
    @modal.classList.remove "open"
    cb = @modal_callback
    @modal_callback = null
    cb() if ok and cb?


  escape:(s)->
    div = document.createElement "div"
    div.innerText = s or ""
    div.innerHTML

  ago:(date)->
    d = (Date.now()-date)/1000
    if d < 45 then return @t("just now")
    if d < 90 then return @t("a minute ago")
    if d < 3600 then return "#{Math.round(d/60)} #{@t("minutes ago")}"
    if d < 5400 then return @t("an hour ago")
    if d < 86400 then return "#{Math.round(d/3600)} #{@t("hours ago")}"
    date = new Date(date)
    date.toLocaleDateString(undefined,{ month: "short", day: "numeric" })+" "+date.toLocaleTimeString(undefined,{ hour: "2-digit", minute: "2-digit" })

  kindOf:(path)->
    folder = path.split("/")[0]
    {
      ms: ["code","fa-code"]
      sprites: ["sprites","fa-image"]
      maps: ["maps","fa-map"]
      sounds: ["sounds","fa-volume-up"]
      music: ["music","fa-music"]
      assets: ["assets","fa-cube"]
      doc: ["doc","fa-book"]
    }[folder] or ["files","fa-file"]

  changeText:(c)->
    return @t("no changes") if not c?
    parts = []
    groups = {}
    for list in [c.added,c.changed,c.removed]
      for p in list or []
        k = @kindOf(p)[0]
        groups[k] = (groups[k] or 0)+1
    for k,n of groups
      parts.push "#{n} #{k}"
    lines = if c.plus or c.minus then " (+#{c.plus} −#{c.minus} #{@t("lines")})" else ""
    if parts.length == 0 then @t("no changes") else parts.join(", ")+lines

  chips:(c)->
    return "" if not c?
    html = ""
    for [list,cls,sign] in [[c.added,"add","+"],[c.changed,"chg","~"],[c.removed,"del","−"]]
      groups = {}
      for p in list or []
        [k,icon] = @kindOf(p)
        groups[k] ?= { n: 0, icon: icon }
        groups[k].n++
      for k,g of groups
        html += """<span class="vc-chip #{cls}" title="#{sign} #{k}"><i class="fas #{g.icon}"></i>#{sign}#{g.n}</span>"""
    if c.plus or c.minus
      html += """<span class="vc-chip lines"><b>+#{c.plus}</b> <em>−#{c.minus}</em></span>"""
    html

  render:()->
    @renderNow()
    @renderTimeline()
    @renderDetail()

  renderNow:()->
    return if not @now_box?
    idx = @position()
    at = if @status? and @status.at? then @status.at else null
    older = if idx > 0 then @versions[idx-1] else null
    newer = if idx >= 0 and idx < @versions.length-1 then @versions[idx+1] else null
    if at? and not @status.dirty
      state = """<div class="vc-state clean"><i class="fas fa-check-circle"></i> #{@t("The project is")} <b>v#{at}</b>. #{@t("Every change is saved in a version.")}</div>"""
    else if @status? and @versions.length > 0
      state = """<div class="vc-state dirty"><i class="fas fa-pen"></i> #{@t("Not saved as a version yet")}: #{@changeText(@status.changes)}</div>"""
    else if @versions.length == 0
      state = """<div class="vc-state"><i class="fas fa-seedling"></i> #{@t("No versions yet. Save one, and it is always there to come back to.")}</div>"""
    else
      state = """<div class="vc-state"><i class="fas fa-spinner fa-spin"></i> #{@t("Looking at the project...")}</div>"""
    auto = @settings.auto or 0
    options = ""
    for [m,label] in [[0,@t("off")],[10,"10 min"],[30,"30 min"],[60,"1 h"]]
      options += """<option value="#{m}" #{if m == auto then "selected" else ""}>#{label}</option>"""
    @now_box.innerHTML = """
      #{state}
      <div class="vc-now-row">
        <div class="vc-btn vc-big" id="vc-save-now"><i class="fas fa-save"></i> #{@t("Save version")}</div>
        <div class="vc-btn vc-ghost #{if older? then "" else "disabled"}" id="vc-back" title="#{if older? then "v#{older.id} #{@escape older.name}" else ""}"><i class="fas fa-step-backward"></i> #{@t("Back")}</div>
        <div class="vc-btn vc-ghost #{if newer? then "" else "disabled"}" id="vc-forward" title="#{if newer? then "v#{newer.id} #{@escape newer.name}" else ""}">#{@t("Forward")} <i class="fas fa-step-forward"></i></div>
        <label class="vc-auto">#{@t("Automatic versions")} <select class="select1" id="vc-auto">#{options}</select></label>
      </div>
    """
    document.getElementById("vc-save-now").addEventListener "click",(e)=>
      e.stopPropagation()
      @openPop()
    if older?
      document.getElementById("vc-back").addEventListener "click",()=> @goTo older
    if newer?
      document.getElementById("vc-forward").addEventListener "click",()=> @goTo newer
    document.getElementById("vc-auto").addEventListener "change",(e)=>
      @request "version_update",{ settings: { auto: parseInt(e.target.value) } },(msg)=> @setListing msg.data

  renderTimeline:()->
    return if not @timeline?
    @timeline.innerHTML = ""
    at = if @status? then @status.at else null
    list = @versions.slice().reverse()
    shown = 0
    for v in list
      continue if v.auto and not @show_auto.checked and v.id != at
      shown++
      do (v)=>
        div = document.createElement "div"
        div.className = "vc-item"
        div.classList.add "auto" if v.auto
        div.classList.add "star" if v.star
        div.classList.add "at" if v.id == at
        div.classList.add "selected" if v.id == @selected
        badge = if v.kind == "backup" then """<span class="vc-tag backup" title="#{@t("saved before the project changed version")}"><i class="fas fa-shield-alt"></i></span>"""
        else if v.auto then """<span class="vc-tag auto"><i class="fas fa-clock"></i></span>"""
        else ""
        div.innerHTML = """
          <div class="vc-rail"><span class="vc-node"></span></div>
          <div class="vc-card">
            <div class="vc-line1">
              <span class="vc-num">v#{v.id}</span>
              <span class="vc-name">#{@escape v.name}</span>
              #{badge}
              #{if v.star then """<i class="fas fa-star vc-starred"></i>""" else ""}
              #{if v.id == at then """<span class="vc-here">#{@t("you are here")}</span>""" else ""}
            </div>
            #{if v.note then """<div class="vc-note">#{@escape v.note}</div>""" else ""}
            <div class="vc-line2"><span>#{@ago v.date}</span><span>#{@escape v.author or ""}</span><span>#{v.count} #{@t("files")}</span></div>
            <div class="vc-chips">#{@chips v.changes}</div>
          </div>
        """
        div.addEventListener "click",()=>
          @selected = v.id
          @renderTimeline()
          @showCompare v.id
        @timeline.appendChild div
    if shown == 0
      @timeline.innerHTML = """<div class="vc-empty"><i class="fas fa-code-branch"></i><br/>#{@t("Your versions will appear here.")}</div>"""

  selectedVersion:()->
    for v in @versions
      return v if v.id == @selected
    null

  renderDetail:()->
    v = @selectedVersion()
    if not v?
      @detail.dataset.mode = ""
      @detail.innerHTML = """
        <div class="vc-hint">
          <p><i class="fas fa-mouse-pointer"></i> #{@t("Pick a version to see what is different from now, file by file and line by line.")}</p>
          <p><i class="fas fa-undo"></i> #{@t("Go to any version, or bring back just one file from it.")}</p>
          <p><i class="fas fa-keyboard"></i> #{@t("Ctrl+Shift+S saves a version from anywhere in the project.")}</p>
        </div>
      """

  showCompare:(id)->
    v = null
    v = x for x in @versions when x.id == id
    return @renderDetail() if not v?
    @detail.dataset.mode = "compare"
    @detail.innerHTML = """<div class="vc-loading"><i class="fas fa-spinner fa-spin"></i></div>"""
    @flush ()=>
      @request "version_compare",{ id: id },(msg)=>
        return if @selected != id
        @compare_data = msg
        @drawCompare v,msg.files

  drawCompare:(v,files)->
    at = if @status? then @status.at else null
    head = """
      <div class="vc-dhead">
        <div>
          <div class="vc-dtitle"><span class="vc-num">v#{v.id}</span> #{@escape v.name}</div>
          <div class="vc-dsub">#{@ago v.date} · #{@escape v.author or ""} · #{v.count} #{@t("files")} · #{@app.appui.displayByteSize(v.size or 0)}#{if v.meta?.language then " · "+@escape(v.meta.language) else ""}</div>
          #{if v.note then """<div class="vc-dnote">#{@escape v.note}</div>""" else ""}
        </div>
        <div class="vc-dactions">
          #{if v.id != at then """<div class="vc-btn" id="vc-go"><i class="fas fa-history"></i> #{@t("Go to this version")}</div>""" else """<span class="vc-here big">#{@t("you are here")}</span>"""}
          <div class="vc-btn vc-ghost" id="vc-rename" title="#{@t("Rename or edit the note")}"><i class="fas fa-pen"></i></div>
          <div class="vc-btn vc-ghost #{if v.star then "on" else ""}" id="vc-star" title="#{@t("Star: never removed automatically")}"><i class="fas fa-star"></i></div>
          <div class="vc-btn vc-ghost" id="vc-delete" title="#{@t("Delete this version")}"><i class="fas fa-trash"></i></div>
        </div>
      </div>
    """
    if files.length == 0
      body = """<div class="vc-same"><i class="fas fa-equals"></i> #{@t("This version is exactly the project as it is now.")}</div>"""
    else
      rows = ""
      for f,i in files
        [k,icon] = @kindOf(f.path)
        label = {
          changed: @t("different")
          only_in_version: @t("only in this version")
          only_now: @t("only now")
        }[f.status]
        rows += """
          <div class="vc-file #{f.status}" data-i="#{i}">
            <i class="fas #{icon}"></i>
            <span class="vc-path">#{@escape f.path}</span>
            <span class="vc-fstatus">#{label}</span>
            #{if f.text and f.status != "only_now" then """<span class="vc-link vc-diff" data-i="#{i}">#{@t("see lines")}</span>""" else ""}
            #{if f.status != "only_now" then """<span class="vc-link vc-one" data-i="#{i}">#{@t("bring back")}</span>""" else ""}
          </div>
          <div class="vc-diffbox" id="vc-diff-#{i}"></div>
        """
      body = """<div class="vc-files-title">#{files.length} #{@t("files differ from now")}</div><div class="vc-files">#{rows}</div>"""
    @detail.innerHTML = head+body

    document.getElementById("vc-go")?.addEventListener "click",()=> @goTo v
    document.getElementById("vc-star").addEventListener "click",()=>
      @request "version_update",{ id: v.id, star: not v.star },(msg)=>
        @setListing msg.data
        @showCompare v.id
    document.getElementById("vc-rename").addEventListener "click",()=>
      @ask "#{@t("Edit")} v#{v.id}","""
        <input class="svp-name" id="vc-edit-name" maxlength="80" value="#{@escape(v.name).replace(/"/g,"&quot;")}"/>
        <textarea class="svp-note" id="vc-edit-note" maxlength="2000">#{@escape v.note}</textarea>
      """,@t("Save"),()=>
        @request "version_update",{ id: v.id, version_name: document.getElementById("vc-edit-name").value, note: document.getElementById("vc-edit-note").value },(msg)=>
          @setListing msg.data
          @showCompare v.id
    document.getElementById("vc-delete").addEventListener "click",()=>
      @ask "#{@t("Delete")} v#{v.id}?","""<p>#{@t("The version")} <b>#{@escape v.name}</b> #{@t("will be gone for good. The project itself does not change.")}</p>""",@t("Delete"),(()=>
        @request "version_delete",{ id: v.id },(msg)=>
          @selected = null
          @setListing msg.data
          @refreshStatus()
      ),true

    for el in @detail.querySelectorAll(".vc-diff")
      do (el)=>
        el.addEventListener "click",()=> @toggleDiff v,files[parseInt(el.dataset.i)],parseInt(el.dataset.i)
    for el in @detail.querySelectorAll(".vc-one")
      do (el)=>
        f = files[parseInt(el.dataset.i)]
        el.addEventListener "click",()=>
          @ask "#{@t("Bring back")} #{f.path}?","""<p>#{@t("Only this file becomes what it was in")} <b>v#{v.id}</b>. #{@t("Everything else stays as it is, and the project as it is now is kept as a version first.")}</p>""",@t("Bring it back"),()=>
            @restore v,[f.path]

  toggleDiff:(v,f,i)->
    box = document.getElementById "vc-diff-#{i}"
    if box.classList.contains "open"
      box.classList.remove "open"
      return
    box.classList.add "open"
    box.innerHTML = """<div class="vc-loading"><i class="fas fa-spinner fa-spin"></i></div>"""
    @request "version_read_file",{ id: v.id, file: f.path },(old)=>
      showDiff = (now)=>
        box.innerHTML = VersionControlUI.diffHTML (old.content or ""),(now or ""),"v#{v.id}",@t("now")
      if f.status == "only_in_version"
        showDiff ""
      else
        @request "read_project_file",{ file: f.path },(msg)=> showDiff msg.content

  @diff:(a,b)->
    n = a.length
    m = b.length
    max = n+m
    v = { 1: 0 }
    trace = []
    for d in [0..max] by 1
      trace.push Object.assign({},v)
      for k in [-d..d] by 2
        if k == -d or (k != d and v[k-1] < v[k+1])
          x = v[k+1]
        else
          x = v[k-1]+1
        y = x-k
        while x < n and y < m and a[x] == b[y]
          x++
          y++
        v[k] = x
        if x >= n and y >= m
          return VersionControlUI.backtrack trace,a,b,d
      if d > 1500
        break
    ops = []
    ops.push { t: "-", a: i } for i in [0...n] by 1
    ops.push { t: "+", b: j } for j in [0...m] by 1
    ops

  @backtrack:(trace,a,b,dmax)->
    x = a.length
    y = b.length
    ops = []
    for d in [dmax..0] by -1
      v = trace[d]
      k = x-y
      if k == -d or (k != d and v[k-1] < v[k+1])
        pk = k+1
      else
        pk = k-1
      px = v[pk]
      py = px-pk
      while x > px and y > py
        x--
        y--
        ops.push { t: " ", a: x, b: y }
      if d > 0
        if x == px
          y--
          ops.push { t: "+", b: y }
        else
          x--
          ops.push { t: "-", a: x }
    ops.reverse()

  @diffHTML:(oldText,newText,oldLabel,newLabel)->
    esc = (s)-> s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    a = oldText.split("\n")
    b = newText.split("\n")
    ops = VersionControlUI.diff a,b
    keep = []
    for op,i in ops
      if op.t != " "
        for j in [Math.max(0,i-3)..Math.min(ops.length-1,i+3)] by 1
          keep[j] = true
    html = """<div class="vc-diffhead"><span class="old">− #{oldLabel}</span><span class="new">+ #{newLabel}</span></div><div class="vc-code">"""
    gap = false
    shown = 0
    for op,i in ops
      if not keep[i]
        gap = true
        continue
      if gap and shown > 0
        html += """<div class="vc-gap">⋯</div>"""
      gap = false
      shown++
      if shown > 1500
        html += """<div class="vc-gap">…</div>"""
        break
      if op.t == " "
        html += """<div class="l"><span class="n">#{op.a+1}</span><span class="n">#{op.b+1}</span><span class="c"> #{esc a[op.a]}</span></div>"""
      else if op.t == "-"
        html += """<div class="l del"><span class="n">#{op.a+1}</span><span class="n"></span><span class="c">−#{esc a[op.a]}</span></div>"""
      else
        html += """<div class="l add"><span class="n"></span><span class="n">#{op.b+1}</span><span class="c">+#{esc b[op.b]}</span></div>"""
    if shown == 0
      html += """<div class="vc-gap">#{"="}</div>"""
    html+"</div>"


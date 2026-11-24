fs = require "fs"
path = require "path"
http = require "http"
https = require "https"
childProcess = require "child_process"
JSZip = require "jszip"

class @LocalBuilder
  ELECTRON_TARGETS:
    windows: { platform: "win32", arch: "x64", binary: "electron.exe", suffix: "windows" }
    linux: { platform: "linux", arch: "x64", binary: "electron", suffix: "linux" }
    raspbian: { platform: "linux", arch: "arm64", binary: "electron", suffix: "raspberry-pi" }
    macos: { platform: "darwin", arch: "arm64", binary: "Electron.app", suffix: "macos" }

  constructor:(@server)->
    @root = path.join __dirname, "local"
    @cache = path.join @root, "cache"
    @work = path.join @root, "work"
    @out = path.join @root, "out"
    for dir in [@root, @cache, @work, @out]
      fs.mkdirSync dir, { recursive: true }
    @electron_version = @server.config["electron_version"] or null
    @downloads = {}
    @swift = process.platform == "darwin" and @which("xcrun")
    @android = @findAndroid()
    @csharp = @findCSharp()

  supports:(target)->
    return !!@swift if target == "macoslite"
    return @csharp? or fs.existsSync(path.join(__dirname, "player", "windows-player.exe")) if target == "windowslite"
    return process.platform == "darwin" if target == "macos"
    return @android? if target == "android"
    @ELECTRON_TARGETS[target]?

  findAndroid:()->
    home = process.env.HOME or process.env.USERPROFILE or ""
    sdks = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, path.join(home, "Library", "Android", "sdk"), path.join(home, "Android", "Sdk")]
    sdks.push path.join(process.env.LOCALAPPDATA, "Android", "Sdk") if process.env.LOCALAPPDATA?
    sdk = null
    for s in sdks
      if s? and fs.existsSync(path.join(s, "build-tools")) and fs.existsSync(path.join(s, "platforms"))
        sdk = s
        break
    return null if not sdk?
    version = (a, b)->
      pa = a.replace(/^android-/, "").split(/[.-]/).map((x)-> parseInt(x) or 0)
      pb = b.replace(/^android-/, "").split(/[.-]/).map((x)-> parseInt(x) or 0)
      for i in [0...Math.max(pa.length, pb.length)]
        d = (pa[i] or 0) - (pb[i] or 0)
        return d if d != 0
      0
    tools = fs.readdirSync(path.join(sdk, "build-tools")).filter((d)=> fs.existsSync(path.join(sdk, "build-tools", d, "aapt2"))).sort(version)
    platforms = fs.readdirSync(path.join(sdk, "platforms")).filter((d)=> fs.existsSync(path.join(sdk, "platforms", d, "android.jar"))).sort(version)
    return null if tools.length == 0 or platforms.length == 0
    javas = [process.env.JAVA_HOME,
      "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
      "/opt/android-studio/jbr",
      path.join(home, "android-studio", "jbr")]
    javas.push path.join(process.env.ProgramFiles, "Android", "Android Studio", "jbr") if process.env.ProgramFiles?
    java = null
    exe = if process.platform == "win32" then ".exe" else ""
    for j in javas
      if j? and fs.existsSync(path.join(j, "bin", "javac" + exe))
        java = j
        break
    return null if not java?
    tools: path.join(sdk, "build-tools", tools[tools.length - 1])
    jar: path.join(sdk, "platforms", platforms[platforms.length - 1], "android.jar")
    java: java
    exe: exe

  findCSharp:()->
    refs = path.join @cache, "netfx48"
    return null if not fs.existsSync path.join(refs, "mscorlib.dll")
    roots = [process.env.DOTNET_ROOT, "/usr/local/share/dotnet", "/opt/homebrew/share/dotnet", "/usr/share/dotnet", "/usr/lib/dotnet"]
    roots.push path.join(process.env.ProgramFiles, "dotnet") if process.env.ProgramFiles?
    exe = if process.platform == "win32" then "dotnet.exe" else "dotnet"
    for root in roots when root? and fs.existsSync(path.join(root, exe)) and fs.existsSync(path.join(root, "sdk"))
      sdks = fs.readdirSync(path.join(root, "sdk")).filter((d)-> fs.existsSync(path.join(root, "sdk", d, "Roslyn", "bincore", "csc.dll"))).sort()
      if sdks.length > 0
        return { dotnet: path.join(root, exe), csc: path.join(root, "sdk", sdks[sdks.length - 1], "Roslyn", "bincore", "csc.dll"), refs: refs }
    null

  isActive:()-> true

  which:(cmd)->
    try
      childProcess.execFileSync "/usr/bin/which", [cmd], { stdio: "ignore" }
      true
    catch err
      false

  run:(build)->
    build.builder = @
    build.local = true
    build.status = "building"
    build.progress = 1
    build.status_text = if @busy then "Waiting" else "Exporting"
    @queue = (@queue or Promise.resolve()).then => @runNow(build)

  runNow:(build)->
    @busy = true
    build.status_text = "Exporting"
    project = build.project
    step = (text, progress)=>
      build.status_text = text
      build.progress = progress

    @exportHTML(project).then (zip)=>
      step "Packing", 20
      if build.target == "macoslite"
        @buildMacOS(project, zip, step)
      else if build.target == "windowslite"
        @buildWindowsLite(project, zip, step)
      else if build.target == "macos"
        @buildElectronMac(project, zip, step)
      else if build.target == "android"
        @buildAndroid(project, zip, step)
      else
        @buildElectron(project, zip, build.target, step)
    .then (file)=>
      stat = fs.statSync file
      build.file_info =
        file: path.basename(file)
        path: file
        length: stat.size
      build.status = "done"
      build.status_text = "Download"
      build.progress = 100
    .catch (err)=>
      console.error err
      build.status = "error"
      build.error = (err and err.message) or String(err)
      build.status_text = "Error"
      build.progress = 0
    .then =>
      @busy = false

  exportHTML:(project)->
    loc = "/#{project.owner.nick}/#{project.slug}/"
    loc += "#{project.code}/" if not project.public
    @fetch("http://127.0.0.1:#{@server.PORT}#{loc}publish/html/").then (buffer)=>
      JSZip.loadAsync buffer

  fetch:(url, onProgress, redirects = 0)->
    new Promise (resolve, reject)=>
      lib = if url.startsWith("https:") then https else http
      req = lib.get url, { headers: { "User-Agent": "microStudio-builder" } }, (res)=>
        if res.statusCode >= 300 and res.statusCode < 400 and res.headers.location? and redirects < 8
          res.resume()
          resolve @fetch(new URL(res.headers.location, url).toString(), onProgress, redirects + 1)
          return
        if res.statusCode != 200
          res.resume()
          reject new Error "#{url} answered #{res.statusCode}"
          return
        total = parseInt(res.headers["content-length"] or "0", 10)
        chunks = []
        got = 0
        res.on "data", (c)=>
          chunks.push c
          got += c.length
          onProgress(got, total) if onProgress? and total > 0
        res.on "end", ()=> resolve Buffer.concat(chunks)
        res.on "error", reject
      req.on "error", reject

  exec:(cmd, args, options = {})->
    new Promise (resolve, reject)=>
      childProcess.execFile cmd, args, options, (err, stdout, stderr)=>
        if err?
          reject new Error "#{path.basename(cmd)} failed: #{(stderr or err.message).toString().trim().split("\n").slice(-3).join(" ")}"
        else
          resolve stdout

  safeName:(project)->
    name = (project.title or project.slug).replace(/[\\\/:*?"<>|\x00-\x1f]/g, "").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 80)
    if name.length > 0 then name else project.slug

  writeZipTo:(zip, dir)->
    root = path.resolve dir
    entries = []
    zip.forEach (relative, entry)-> entries.push [relative, entry]
    chain = Promise.resolve()
    for [relative, entry] in entries
      do (relative, entry)=>
        target = path.resolve root, relative
        return if target != root and not target.startsWith(root + path.sep)
        chain = chain.then =>
          if entry.dir
            fs.mkdirSync target, { recursive: true }
            return
          entry.async("nodebuffer").then (data)=>
            fs.mkdirSync path.dirname(target), { recursive: true }
            fs.writeFileSync target, data
            mode = entry.unixPermissions
            fs.chmodSync(target, mode & 0o777) if typeof mode == "number" and (mode & 0o111)
    chain

  listFiles:(dir, base = dir, out = [])->
    for name in fs.readdirSync(dir)
      full = path.join dir, name
      stat = fs.lstatSync full
      if stat.isDirectory()
        @listFiles full, base, out
      else if stat.isFile()
        out.push [path.relative(base, full).split(path.sep).join("/"), full, stat.mode & 0o777]
    out


  macPlayer:()->
    source = path.join __dirname, "player", "macos.swift"
    binary = path.join @cache, "macos-player"
    if fs.existsSync(binary) and fs.statSync(binary).mtimeMs > fs.statSync(source).mtimeMs
      return Promise.resolve binary
    arm = binary + "-arm64"
    intel = binary + "-x86_64"
    @exec("xcrun", ["swiftc", "-O", "-target", "arm64-apple-macos13", source, "-o", arm]).then =>
      @exec("xcrun", ["swiftc", "-O", "-target", "x86_64-apple-macos13", source, "-o", intel]).then =>
        @exec("xcrun", ["lipo", "-create", arm, intel, "-output", binary])
      , =>
        fs.copyFileSync arm, binary
    .then => binary

  buildMacOS:(project, zip, step)->
    name = @safeName project
    dir = path.join @work, "#{project.id}-macos"
    fs.rmSync dir, { recursive: true, force: true }
    app = path.join dir, "#{name}.app"
    contents = path.join app, "Contents"
    resources = path.join contents, "Resources"
    fs.mkdirSync path.join(contents, "MacOS"), { recursive: true }
    fs.mkdirSync path.join(resources, "game"), { recursive: true }
    output = path.join @out, "#{project.slug}-macos-small.zip"
    step "Compiling the player", 30
    @macPlayer().then (binary)=>
      fs.copyFileSync binary, path.join(contents, "MacOS", "game")
      fs.chmodSync path.join(contents, "MacOS", "game"), 0o755
      step "Copying the game", 50
      @writeZipTo zip, path.join(resources, "game")
    .then =>
      fs.writeFileSync path.join(contents, "Info.plist"), @infoPlist(project, name)
      step "Making the icon", 65
      @macIcon(path.join(resources, "game", "icon1024.png"), resources).catch (err)=> console.info "no icon: #{err.message}"
    .then =>
      step "Signing", 80
      @exec "codesign", ["--force", "--deep", "--sign", "-", app]
    .then =>
      step "Zipping", 90
      fs.rmSync output, { force: true }
      @exec "ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", app, output]
    .then =>
      fs.rmSync dir, { recursive: true, force: true }
      output

  infoPlist:(project, name)->
    esc = (s)-> String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    id = "dev.microstudio.#{project.owner.nick}.#{project.slug}".toLowerCase().replace(/[^a-z0-9.\-]/g, "-")
    """
    <?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
    <plist version="1.0">
    <dict>
      <key>CFBundleName</key><string>#{esc name}</string>
      <key>CFBundleDisplayName</key><string>#{esc name}</string>
      <key>CFBundleIdentifier</key><string>#{esc id}</string>
      <key>CFBundleExecutable</key><string>game</string>
      <key>CFBundleIconFile</key><string>AppIcon</string>
      <key>CFBundlePackageType</key><string>APPL</string>
      <key>CFBundleShortVersionString</key><string>1.0</string>
      <key>CFBundleVersion</key><string>#{project.last_modified or 1}</string>
      <key>LSMinimumSystemVersion</key><string>13.0</string>
      <key>LSApplicationCategoryType</key><string>public.app-category.games</string>
      <key>NSHighResolutionCapable</key><true/>
    </dict>
    </plist>
    """

  macIcon:(png, resources)->
    return Promise.reject(new Error("no icon1024.png")) if not fs.existsSync png
    set = path.join resources, "AppIcon.iconset"
    fs.mkdirSync set, { recursive: true }
    sizes = [[16, "16x16"], [32, "16x16@2x"], [32, "32x32"], [64, "32x32@2x"], [128, "128x128"], [256, "128x128@2x"], [256, "256x256"], [512, "256x256@2x"], [512, "512x512"], [1024, "512x512@2x"]]
    chain = Promise.resolve()
    for [size, label] in sizes
      do (size, label)=>
        chain = chain.then => @exec "sips", ["-z", String(size), String(size), png, "--out", path.join(set, "icon_#{label}.png")]
    chain.then =>
      @exec "iconutil", ["-c", "icns", set, "-o", path.join(resources, "AppIcon.icns")]
    .then =>
      fs.rmSync set, { recursive: true, force: true }


  windowsIcon:(png, target)->
    return Promise.reject(new Error("no icon1024.png")) if not fs.existsSync png
    Jimp = require path.join(__dirname, "..", "jimpcompat.js")
    new Promise (resolve, reject)=>
      Jimp.read png, (err, img)=>
        return reject(err) if err
        sizes = [256, 64, 48, 32, 16]
        jobs = sizes.map (size)=>
          new Promise (done, fail)=>
            img.clone().resize(size, size, Jimp.RESIZE_NEAREST_NEIGHBOR).getBuffer Jimp.MIME_PNG, (err, buffer)=>
              if err then fail(err) else done(buffer)
        Promise.all(jobs).then (pngs)=>
          header = Buffer.alloc 6
          header.writeUInt16LE 0, 0
          header.writeUInt16LE 1, 2
          header.writeUInt16LE pngs.length, 4
          offset = 6 + 16 * pngs.length
          entries = []
          for buffer, i in pngs
            entry = Buffer.alloc 16
            entry.writeUInt8 (if sizes[i] >= 256 then 0 else sizes[i]), 0
            entry.writeUInt8 (if sizes[i] >= 256 then 0 else sizes[i]), 1
            entry.writeUInt16LE 1, 4
            entry.writeUInt16LE 32, 6
            entry.writeUInt32LE buffer.length, 8
            entry.writeUInt32LE offset, 12
            offset += buffer.length
            entries.push entry
          fs.writeFileSync target, Buffer.concat([header].concat(entries, pngs))
          resolve target
        , reject

  windowsLauncher:(name)->
    folder = name.replace(/%/g, "%%")
    [
      "@echo off"
      "setlocal"
      "set \"GAME=%~dp0game\\index.html\""
      "set \"GAME=%GAME:\\=/%\""
      "set \"DATA=%LOCALAPPDATA%\\microStudio games\\#{folder}\\browser\""
      "set \"EDGE=\""
      "for %%e in (\"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe\") do if not defined EDGE if exist \"%%~e\" set \"EDGE=%%~e\""
      "if not defined EDGE ("
      "  echo This game plays in Microsoft Edge, which was not found on this computer."
      "  pause"
      "  exit /b 1"
      ")"
      "start \"\" \"%EDGE%\" --app=\"file:///%GAME%\" --user-data-dir=\"%DATA%\" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --window-size=1280,760"
      ""
    ].join("\r\n")

  windowsPlayer:(work, name, icon)->
    prebuilt = path.join __dirname, "player", "windows-player.exe"
    target = path.join work, "#{name}.exe"
    if not @csharp?
      fs.copyFileSync prebuilt, target
      return Promise.resolve target
    args = ["-nologo", "-noconfig", "-nostdlib+", "-target:winexe", "-platform:anycpu", "-optimize+", "-langversion:7.3"]
    for dll in ["mscorlib.dll", "System.dll", "System.Core.dll"]
      args.push "-r:" + path.join(@csharp.refs, dll)
    args.push "-win32icon:" + icon if icon? and fs.existsSync icon
    args.push "-out:" + target, path.join(__dirname, "player", "windows.cs")
    @exec(@csharp.dotnet, [@csharp.csc].concat(args)).then =>
      target
    , (err)=>
      console.info "the small Windows player was not compiled: #{err.message}"
      fs.copyFileSync prebuilt, target
      target

  buildWindowsLite:(project, gameZip, step)->
    name = @safeName project
    work = path.join @work, "#{project.id}-windowslite"
    output = path.join @out, "#{project.slug}-windows-small.zip"
    fs.rmSync work, { recursive: true, force: true }
    fs.mkdirSync work, { recursive: true }
    step "Copying the game", 35
    @writeZipTo(gameZip, path.join(work, "game")).then =>
      step "Making the icon", 50
      @windowsIcon(path.join(work, "game", "icon1024.png"), path.join(work, "game.ico")).catch (err)=>
        console.info "no icon: #{err.message}"
        null
    .then (icon)=>
      step "Compiling the player", 65
      @windowsPlayer work, name, icon
    .then (exe)=>
      step "Zipping", 85
      out = new JSZip()
      top = out.folder name
      top.file "#{name}.exe", fs.readFileSync(exe), { binary: true }
      for [relative, full] in @listFiles(path.join(work, "game"))
        top.file "game/#{relative}", fs.createReadStream(full), { binary: true }
      top.file "Play #{name}.cmd", @windowsLauncher(name)
      top.file "README.txt", "Run #{name}.exe to play #{name}. Keep the folder named game next to it.\r\nIf Windows says it blocked #{name}.exe (Smart App Control blocks programs it does not know yet), run Play #{name}.cmd instead: it starts the same game with Windows' own programs.\r\nThe game plays in a Microsoft Edge app window, as Windows 10 and 11 have Edge built in. F11 switches full screen.\r\nSaves are kept in %LOCALAPPDATA%\\microStudio games\\#{name}.\r\n"
      new Promise (resolve, reject)=>
        fs.rmSync output, { force: true }
        out.generateNodeStream({ type: "nodebuffer", streamFiles: true, compression: "DEFLATE", compressionOptions: { level: 6 } })
          .pipe(fs.createWriteStream(output))
          .on("finish", => resolve output)
          .on("error", reject)
    .then (file)=>
      fs.rmSync work, { recursive: true, force: true }
      file


  javaEnv:()->
    env = Object.assign {}, process.env
    env.JAVA_HOME = @android.java
    env.PATH = path.join(@android.java, "bin") + path.delimiter + (env.PATH or "")
    env

  tool:(name)->
    file = path.join @android.tools, name
    if process.platform == "win32"
      for ext in [".exe", ".bat"]
        return file + ext if fs.existsSync(file + ext)
    file

  androidDex:()->
    source = path.join __dirname, "player", "android", "dev", "microstudio", "player", "MainActivity.java"
    dex = path.join @cache, "android-player.dex"
    if fs.existsSync(dex) and fs.statSync(dex).mtimeMs > fs.statSync(source).mtimeMs
      return Promise.resolve dex
    classes = path.join @cache, "android-classes"
    out = path.join @cache, "android-dex"
    fs.rmSync classes, { recursive: true, force: true }
    fs.rmSync out, { recursive: true, force: true }
    fs.mkdirSync classes, { recursive: true }
    fs.mkdirSync out, { recursive: true }
    env = @javaEnv()
    @exec(path.join(@android.java, "bin", "javac" + @android.exe), ["--release", "11", "-nowarn", "-Xlint:none", "-cp", @android.jar, "-d", classes, source], { env: env }).then =>
      list = []
      walk = (d)-> for f in fs.readdirSync(d)
        full = path.join d, f
        if fs.statSync(full).isDirectory() then walk(full) else list.push(full) if f.endsWith(".class")
      walk classes
      @exec @tool("d8"), ["--release", "--min-api", "24", "--lib", @android.jar, "--output", out].concat(list), { env: env }
    .then =>
      fs.copyFileSync path.join(out, "classes.dex"), dex
      dex

  androidKey:()->
    key = path.join @root, "android-signing.keystore"
    return Promise.resolve(key) if fs.existsSync key
    @exec(path.join(@android.java, "bin", "keytool" + @android.exe), ["-genkeypair", "-keystore", key, "-alias", "microstudio", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-storepass", "microstudio", "-keypass", "microstudio", "-dname", "CN=microStudio game, O=microStudio"], { env: @javaEnv() }).then => key

  androidManifest:(project, name, id)->
    esc = (s)-> String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    orientation = switch project.orientation
      when "landscape" then "sensorLandscape"
      when "portrait" then "sensorPortrait"
      else "unspecified"
    code = Math.max 1, Math.floor((project.last_modified or Date.now()) / 60000) % 2000000000
    """
    <?xml version="1.0" encoding="utf-8"?>
    <manifest xmlns:android="http://schemas.android.com/apk/res/android" package="#{id}" android:versionCode="#{code}" android:versionName="1.0">
      <uses-permission android:name="android.permission.INTERNET" />
      <uses-permission android:name="android.permission.VIBRATE" />
      <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
      <uses-feature android:name="android.hardware.gamepad" android:required="false" />
      <application android:label="#{esc name}" android:icon="@mipmap/ic_launcher" android:hardwareAccelerated="true" android:isGame="true" android:allowBackup="true" android:theme="@android:style/Theme.Black.NoTitleBar.Fullscreen">
        <activity android:name="dev.microstudio.player.MainActivity" android:exported="true" android:launchMode="singleTask" android:screenOrientation="#{orientation}" android:configChanges="orientation|screenSize|smallestScreenSize|screenLayout|keyboard|keyboardHidden|navigation|uiMode|density">
          <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
          </intent-filter>
        </activity>
      </application>
    </manifest>
    """

  buildAndroid:(project, zip, step)->
    name = @safeName project
    id = "dev.microstudio.#{project.owner.nick}.#{project.slug}".toLowerCase().replace(/[^a-z0-9.]/g, "_").split(".").map((p)-> if /^[a-z]/.test(p) then p else "g" + p).join(".")
    dir = path.join @work, "#{project.id}-android"
    fs.rmSync dir, { recursive: true, force: true }
    assets = path.join dir, "assets", "game"
    res = path.join dir, "res"
    fs.mkdirSync assets, { recursive: true }
    output = path.join @out, "#{project.slug}-android.apk"
    env = @javaEnv()
    step "Compiling the player", 25
    @androidDex().then =>
      step "Copying the game", 40
      @writeZipTo zip, assets
    .then =>
      step "Making the icon", 50
      Jimp = require path.join(__dirname, "..", "jimpcompat.js")
      icon = path.join assets, "icon512.png"
      icon = path.join(assets, "icon1024.png") if not fs.existsSync icon
      new Promise (resolve, reject)=>
        Jimp.read icon, (err, img)=>
          return reject(err) if err
          jobs = []
          for [folder, size] in [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]
            do (folder, size)=>
              target = path.join res, "mipmap-#{folder}", "ic_launcher.png"
              fs.mkdirSync path.dirname(target), { recursive: true }
              jobs.push new Promise (done, fail)=>
                img.clone().resize(size, size, Jimp.RESIZE_BILINEAR).getBuffer Jimp.MIME_PNG, (err, buffer)=>
                  return fail(err) if err
                  fs.writeFileSync target, buffer
                  done()
          Promise.all(jobs).then(resolve, reject)
    .then =>
      fs.writeFileSync path.join(dir, "AndroidManifest.xml"), @androidManifest(project, name, id)
      step "Linking", 60
      @exec @tool("aapt2"), ["compile", "--dir", res, "-o", path.join(dir, "res.zip")]
    .then =>
      @exec @tool("aapt2"), ["link", "-o", path.join(dir, "unsigned.apk"), "-I", @android.jar,
        "--manifest", path.join(dir, "AndroidManifest.xml"), "-A", path.join(dir, "assets"),
        "--min-sdk-version", "24", "--target-sdk-version", "35",
        "-0", "wav", "-0", "mp3", "-0", "ogg", "-0", "m4a", "-0", "png", "-0", "jpg", "-0", "glb",
        path.join(dir, "res.zip")]
    .then =>
      step "Adding the code", 72
      fs.copyFileSync path.join(@cache, "android-player.dex"), path.join(dir, "classes.dex")
      fs.copyFileSync path.join(dir, "unsigned.apk"), path.join(dir, "with-code.apk")
      @exec @tool("aapt"), ["add", "with-code.apk", "classes.dex"], { cwd: dir }
    .then =>
      step "Aligning", 80
      @exec @tool("zipalign"), ["-f", "-p", "4", path.join(dir, "with-code.apk"), path.join(dir, "aligned.apk")]
    .then =>
      step "Signing", 90
      @androidKey()
    .then (key)=>
      fs.rmSync output, { force: true }
      @exec @tool("apksigner"), ["sign", "--ks", key, "--ks-pass", "pass:microstudio", "--key-pass", "pass:microstudio", "--out", output, path.join(dir, "aligned.apk")], { env: env }
    .then =>
      fs.rmSync dir, { recursive: true, force: true }
      output


  electronVersion:()->
    return Promise.resolve(@electron_version) if @electron_version?
    @fetch("https://api.github.com/repos/electron/electron/releases/latest").then (data)=>
      @electron_version = JSON.parse(data.toString()).tag_name.replace(/^v/, "")

  electronZip:(target, step)->
    t = @ELECTRON_TARGETS[target]
    @electronVersion().then (version)=>
      name = "electron-v#{version}-#{t.platform}-#{t.arch}.zip"
      file = path.join @cache, name
      return file if fs.existsSync file
      key = name
      if not @downloads[key]?
        url = "https://github.com/electron/electron/releases/download/v#{version}/#{name}"
        @downloads[key] = @fetch(url, (got, total)=>
          step "Downloading Electron #{Math.round(got / total * 100)}%", 20 + Math.round(got / total * 40)
        ).then (buffer)=>
          fs.writeFileSync file + ".part", buffer
          fs.renameSync file + ".part", file
          delete @downloads[key]
          file
        , (err)=>
          delete @downloads[key]
          throw err
      @downloads[key]

  electronDir:(target, step)->
    @electronZip(target, step).then (file)=>
      dir = file.replace(/\.zip$/, "")
      return dir if fs.existsSync path.join(dir, ".complete")
      step "Unpacking Electron", 62
      fs.rmSync dir, { recursive: true, force: true }
      fs.mkdirSync dir, { recursive: true }
      unpack = if process.platform == "win32"
        @exec "tar", ["-xf", file, "-C", dir]
      else
        @exec "unzip", ["-q", "-o", file, "-d", dir]
      unpack.catch =>
        fs.rmSync dir, { recursive: true, force: true }
        JSZip.loadAsync(fs.readFileSync(file)).then (zip)=> @writeZipTo(zip, dir)
      .then =>
        fs.writeFileSync path.join(dir, ".complete"), ""
        dir

  platformConfig:(project)->
    p = project.properties?.platform
    return {} if not p? or typeof p != "object"
    out = {}
    out.steamAppId = String(p.steamAppId).replace(/[^0-9]/g, "") if p.steamAppId? and /[0-9]/.test(String(p.steamAppId))
    if p.epic? and typeof p.epic == "object" and p.epic.productId
      out.epic = {}
      for k in ["productId", "sandboxId", "deploymentId", "clientId", "clientSecret"]
        out.epic[k] = String(p.epic[k]) if p.epic[k]?
    out

  electronPackage:(project, name)->
    pack = { name: project.slug.toLowerCase(), productName: name, version: "1.0.0", main: "main.js" }
    config = @platformConfig(project)
    pack.platform = config if Object.keys(config).length > 0
    pack

  platformFiles:(project)->
    config = @platformConfig(project)
    files = []
    sdk = path.join @root, "sdk"
    if config.steamAppId
      dir = path.join sdk, "steamworks.js"
      if fs.existsSync dir
        for [relative, full] in @listFiles(dir)
          files.push ["node_modules/steamworks.js/#{relative}", full]
    if config.epic?
      bridge = path.join sdk, "eos-bridge.js"
      files.push ["eos-bridge.js", bridge] if fs.existsSync bridge
    files

  buildElectron:(project, gameZip, target, step)->
    t = @ELECTRON_TARGETS[target]
    name = @safeName project
    exe = project.slug
    output = path.join @out, "#{project.slug}-#{t.suffix}.zip"
    work = path.join @work, "#{project.id}-#{target}"
    step "Getting Electron", 20
    electronDir = null
    @electronDir(target, step).then (dir)=>
      electronDir = dir
      step "Packing the game", 70
      fs.rmSync work, { recursive: true, force: true }
      @writeZipTo gameZip, path.join(work, "game")
    .then =>
      out = new JSZip()
      top = out.folder name
      for [relative, full, mode] in @listFiles(electronDir)
        continue if relative == "resources/default_app.asar" or relative == ".complete"
        renamed = relative
        renamed = (if t.platform == "win32" then "#{exe}.exe" else exe) if relative == t.binary
        top.file renamed, fs.createReadStream(full), { unixPermissions: mode, binary: true }
      app = top.folder "resources/app"
      app.file "package.json", JSON.stringify(@electronPackage(project, name), null, 2)
      app.file "main.js", fs.readFileSync(path.join(__dirname, "player", "electron-main.js"))
      app.file "preload.js", fs.readFileSync(path.join(__dirname, "player", "electron-preload.js"))
      for [relative, full] in @platformFiles(project)
        app.file relative, fs.createReadStream(full), { binary: true }
      top.file "steam_appid.txt", String(@platformConfig(project).steamAppId) if @platformConfig(project).steamAppId
      for [relative, full] in @listFiles(path.join(work, "game"))
        app.file "game/#{relative}", fs.createReadStream(full), { binary: true }
      if t.platform != "win32"
        top.file "README.txt", "Run #{exe} to play #{name}.\nIf it does not start, make it executable first: chmod +x #{exe}\n"
      else
        top.file "README.txt", "Run #{exe}.exe to play #{name}. F11 switches full screen.\r\n"
      step "Zipping", 85
      new Promise (resolve, reject)=>
        fs.rmSync output, { force: true }
        out.generateNodeStream({ type: "nodebuffer", streamFiles: true, compression: "DEFLATE", compressionOptions: { level: 6 }, platform: "UNIX" })
          .pipe(fs.createWriteStream(output))
          .on("finish", => resolve output)
          .on("error", reject)
    .then (file)=>
      fs.rmSync work, { recursive: true, force: true }
      file

  buildElectronMac:(project, gameZip, step)->
    name = @safeName project
    work = path.join @work, "#{project.id}-macos"
    app = path.join work, "#{name}.app"
    output = path.join @out, "#{project.slug}-macos.zip"
    id = "dev.microstudio.#{project.owner.nick}.#{project.slug}".toLowerCase().replace(/[^a-z0-9.\-]/g, "-")
    step "Getting Electron", 20
    @electronDir("macos", step).then (dir)=>
      step "Packing the game", 65
      fs.rmSync work, { recursive: true, force: true }
      fs.mkdirSync work, { recursive: true }
      @exec "ditto", [path.join(dir, "Electron.app"), app]
    .then =>
      resources = path.join app, "Contents", "Resources"
      fs.rmSync path.join(resources, "default_app.asar"), { force: true }
      appDir = path.join resources, "app"
      fs.mkdirSync appDir, { recursive: true }
      fs.writeFileSync path.join(appDir, "package.json"), JSON.stringify(@electronPackage(project, name), null, 2)
      fs.copyFileSync path.join(__dirname, "player", "electron-main.js"), path.join(appDir, "main.js")
      fs.copyFileSync path.join(__dirname, "player", "electron-preload.js"), path.join(appDir, "preload.js")
      for [relative, full] in @platformFiles(project)
        fs.mkdirSync path.dirname(path.join(appDir, relative)), { recursive: true }
        fs.copyFileSync full, path.join(appDir, relative)
      fs.writeFileSync path.join(appDir, "steam_appid.txt"), String(@platformConfig(project).steamAppId) if @platformConfig(project).steamAppId
      @writeZipTo(gameZip, path.join(appDir, "game")).then =>
        plist = path.join app, "Contents", "Info.plist"
        chain = Promise.resolve()
        for [k, v] in [["CFBundleName", name], ["CFBundleDisplayName", name], ["CFBundleIdentifier", id], ["LSApplicationCategoryType", "public.app-category.games"]]
          do (k, v)=>
            chain = chain.then => @exec "plutil", ["-replace", k, "-string", v, plist]
        chain
      .then =>
        step "Making the icon", 75
        @macIcon(path.join(appDir, "game", "icon1024.png"), resources).then =>
          fs.renameSync path.join(resources, "AppIcon.icns"), path.join(resources, "electron.icns")
        .catch (err)=> console.info "no icon: #{err.message}"
    .then =>
      step "Signing", 85
      @exec "codesign", ["--force", "--deep", "--sign", "-", app]
    .then =>
      step "Zipping", 92
      fs.rmSync output, { force: true }
      @exec "ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", app, output]
    .then =>
      fs.rmSync work, { recursive: true, force: true }
      output

  startDownload:(build, res)->
    info = build.file_info
    res.setHeader "Content-Type", if info.file.endsWith(".apk") then "application/vnd.android.package-archive" else "application/zip"
    res.setHeader "Content-Disposition", "attachment; filename=\"#{info.file}\""
    res.setHeader "Content-Length", info.length
    fs.createReadStream(info.path).pipe res

module.exports = @LocalBuilder


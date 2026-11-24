import Cocoa
import WebKit

final class GameFiles: NSObject, WKURLSchemeHandler {
    let root: URL
    init(root: URL) { self.root = root.standardizedFileURL }

    static let types: [String: String] = [
        "html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json",
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "svg": "image/svg+xml",
        "wav": "audio/wav", "mp3": "audio/mpeg", "ogg": "audio/ogg", "m4a": "audio/mp4",
        "ttf": "font/ttf", "woff": "font/woff", "woff2": "font/woff2", "glb": "model/gltf-binary",
        "txt": "text/plain", "md": "text/markdown", "wasm": "application/wasm"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var relative = url.path.removingPercentEncoding ?? url.path
        if relative.isEmpty || relative == "/" { relative = "/index.html" }
        let file = root.appendingPathComponent(String(relative.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path), let data = try? Data(contentsOf: file) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: [:])!)
            task.didFinish()
            return
        }
        let type = GameFiles.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                        headerFields: ["Content-Type": type, "Content-Length": String(data.count)])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

func allowFullFrameRate(_ preferences: WKPreferences) {
    let list = NSSelectorFromString("_features")
    let set = NSSelectorFromString("_setEnabled:forFeature:")
    guard (WKPreferences.self as AnyObject).responds(to: list), preferences.responds(to: set),
          let features = (WKPreferences.self as AnyObject).perform(list)?.takeUnretainedValue() as? [NSObject] else { return }
    for feature in features where (feature.value(forKey: "key") as? String) == "PreferPageRenderingUpdatesNear60FPSEnabled" {
        typealias SetEnabled = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        let imp = unsafeBitCast(preferences.method(for: set), to: SetEnabled.self)
        imp(preferences, set, false, feature)
    }
}

final class Player: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    let selfTest = ProcessInfo.processInfo.environment["MICROSTUDIO_PLAYER_SELFTEST"] != nil

    func applicationDidFinishLaunching(_ notification: Notification) {
        let title = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Game"
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(GameFiles(root: Bundle.main.resourceURL!.appendingPathComponent("game")), forURLScheme: "game")
        config.mediaTypesRequiringUserActionForPlayback = []
        allowFullFrameRate(config.preferences)
        if let probe = ProcessInfo.processInfo.environment["MICROSTUDIO_PLAYER_PROBE"], let js = try? String(contentsOfFile: probe, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if selfTest {
            config.userContentController.addUserScript(WKUserScript(source: "window.__errors = []; window.addEventListener('error', e => window.__errors.push(String(e.message)));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if #available(macOS 12.3, *) { config.preferences.isElementFullscreenEnabled = true }

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 720),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = title
        window.backgroundColor = .black
        window.collectionBehavior = [.fullScreenPrimary]
        window.center()
        window.setFrameAutosaveName("GameWindow")

        web = WKWebView(frame: window.contentView!.bounds, configuration: config)
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        window.contentView!.addSubview(web)
        web.load(URLRequest(url: URL(string: "game://app/index.html")!))

        let menu = NSMenu()
        let appItem = NSMenuItem()
        menu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        appMenu.items.last!.keyEquivalentModifierMask = [.command, .control]
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit \(title)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        NSApp.mainMenu = menu

        if selfTest {
            window.orderFront(nil)
        } else {
            window.makeKeyAndOrderFront(nil)
            window.makeFirstResponder(web)
            NSApp.activate(ignoringOtherApps: true)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard selfTest else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + (ProcessInfo.processInfo.environment["MICROSTUDIO_PLAYER_PROBE"] != nil ? 40 : 8)) {
            webView.evaluateJavaScript("(function(){var c=document.querySelector('canvas');var lit=0;try{var g=c.getContext('2d');var d=g.getImageData(0,0,c.width,c.height).data;for(var i=0;i<d.length;i+=4000)if(d[i]+d[i+1]+d[i+2]>30)lit++;}catch(e){lit='?'+e}return [document.title,c?c.width+'x'+c.height:'no canvas',typeof player!=='undefined','lit '+lit,'errors '+JSON.stringify(window.__errors), 'frame '+(window.player && player.runtime ? player.runtime.current_frame : -1), 'visible '+document.visibilityState, (window.__probe || 'no probe')].join('|')})()") { result, error in
                print("selftest " + (result as? String ?? "error: \(String(describing: error))"))
                if let report = ProcessInfo.processInfo.environment["MICROSTUDIO_PLAYER_REPORT"] {
                    try? ("selftest " + (result as? String ?? "error")).write(toFile: report, atomically: true, encoding: .utf8)
                }
                guard let out = ProcessInfo.processInfo.environment["MICROSTUDIO_PLAYER_SNAPSHOT"] else { exit(0) }
                webView.takeSnapshot(with: nil) { image, _ in
                    if let image = image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                       let png = rep.representation(using: .png, properties: [:]) {
                        try? png.write(to: URL(fileURLWithPath: out))
                    }
                    exit(0)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if selfTest { print("selftest failed: \(error)"); exit(1) }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let player = Player()
app.delegate = player
app.setActivationPolicy(.regular)
app.run()

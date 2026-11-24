KEY_NAMES = do ->
  names = [
    "SPACE","ENTER","ESCAPE","TAB","BACKSPACE","DELETE","INSERT",
    "ARROW_UP","ARROW_DOWN","ARROW_LEFT","ARROW_RIGHT",
    "UP","DOWN","LEFT","RIGHT",
    "SHIFT_LEFT","SHIFT_RIGHT","CONTROL_LEFT","CONTROL_RIGHT",
    "ALT_LEFT","ALT_RIGHT","META_LEFT","META_RIGHT",
    "CAPS_LOCK","HOME","END","PAGE_UP","PAGE_DOWN",
    "MINUS","EQUAL","BRACKET_LEFT","BRACKET_RIGHT","BACKSLASH",
    "SEMICOLON","QUOTE","BACKQUOTE","COMMA","PERIOD","SLASH",
    "NUMPAD_ADD","NUMPAD_SUBTRACT","NUMPAD_MULTIPLY","NUMPAD_DIVIDE",
    "NUMPAD_DECIMAL","NUMPAD_ENTER"
  ]
  for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split ""
    names.push c
    names.push "KEY_#{c}"
  for d in [0..9]
    names.push "#{d}"
    names.push "DIGIT_#{d}"
    names.push "NUMPAD_#{d}"
  for n in [1..12]
    names.push "F#{n}"
  names.push "SHIFT","CONTROL","ALT","META","PRIMARY"
  names

KeyboardPlatform = do ->
  ua = if navigator? then String(navigator.userAgent or "") else ""
  pf = if navigator? then String((navigator.userAgentData? and navigator.userAgentData.platform) or navigator.platform or "") else ""
  if /CrOS/.test(ua) or /Chrome OS|ChromeOS/i.test(pf) then "chromeos"
  else if /iPhone|iPad|iPod/.test(ua) or (/Mac/.test(pf) and navigator.maxTouchPoints > 1) then "ios"
  else if /Android/.test(ua) then "android"
  else if /Mac/.test(pf) or /Macintosh/.test(ua) then "mac"
  else if /Win/.test(pf) or /Windows/.test(ua) then "windows"
  else if /Linux/.test(pf) or /Linux/.test(ua) then "linux"
  else "other"
@KeyboardPlatform = KeyboardPlatform

class @Keyboard
  constructor:()->
    document.addEventListener "keydown",(event)=>@keydown(event)
    document.addEventListener "keyup",(event)=>@keyup(event)
    window.addEventListener "blur",()=>@reset()
    document.addEventListener "visibilitychange",()=>@reset() if document.hidden
    @platform = KeyboardPlatform
    @downKey = {}
    @keyboard =
      press: {}
      release: {}

    for name in KEY_NAMES
      @keyboard[name] = 0
      @keyboard.press[name] = 0
      @keyboard.release[name] = 0

    @previous = {}

  convertCode:(code)->
    res = ""
    low = false
    for i in [0..code.length-1]
      c = code.charAt(i)
      if c == c.toUpperCase() and low
        res += "_"
        low = false
      else
        low = true
      res += c.toUpperCase()
    res

  keydown:(event)->
    if not event.altKey and not event.ctrlKey and not event.metaKey and not /Escape|(F\d+)/.test event.key
      event.preventDefault()

    code = event.code
    key = event.key

    @keyboard[@convertCode(code)] = 1
    @downKey[code] = key.toUpperCase() if code
    @keyboard[key.toUpperCase()] = 1

    fk = @functionKeyOf(event)
    if fk?
      event.preventDefault()
      @keyboard[fk] = 1
      @virtualF = fk

    @updateDirectional()

  keyup:(event)->
    code = event.code
    key = event.key

    @keyboard[@convertCode(code)] = 0
    @keyboard[key.toUpperCase()] = 0
    if code and @downKey[code]?
      @keyboard[@downKey[code]] = 0
      delete @downKey[code]
    if @virtualF? and (/^Digit|^Control|^Shift/.test(code) or not (event.ctrlKey and event.shiftKey))
      @keyboard[@virtualF] = 0
      @virtualF = null
    @reset() if key == "Meta" and @platform in ["mac","ios"]

    @updateDirectional()

  functionKeyOf:(event)->
    return null if not (event.ctrlKey and event.shiftKey) or event.altKey or event.metaKey
    m = /^Digit(\d)$/.exec(event.code or "")
    return null if not m?
    n = m[1]|0
    "F#{if n == 0 then 10 else n}"

  updateDirectional:()->
    k = @keyboard
    k.SHIFT = if k.SHIFT_LEFT or k.SHIFT_RIGHT then 1 else 0
    k.CONTROL = if k.CONTROL_LEFT or k.CONTROL_RIGHT then 1 else 0
    k.ALT = if k.ALT_LEFT or k.ALT_RIGHT then 1 else 0
    k.META = if k.META_LEFT or k.META_RIGHT then 1 else 0
    k.PRIMARY = if @platform in ["mac","ios"] then k.META else k.CONTROL
    @keyboard.UP = @keyboard.KEY_W or @keyboard.ARROW_UP
    @keyboard.DOWN = @keyboard.KEY_S or @keyboard.ARROW_DOWN
    @keyboard.LEFT = @keyboard.KEY_A or @keyboard.ARROW_LEFT
    @keyboard.RIGHT = @keyboard.KEY_D or @keyboard.ARROW_RIGHT

  update:()->
    for key of @keyboard.press
      @keyboard.press[key] = 0

    for key of @keyboard.release
      @keyboard.release[key] = 0

    for key of @previous
      if @previous[key] and not @keyboard[key]
        @keyboard.release[key] = 1

    for key of @keyboard
      continue if key == "press" or key == "release"
      if @keyboard[key] and not @previous[key]
        @keyboard.press[key] = 1

    for key of @previous
      @previous[key] = 0

    for key of @keyboard
      continue if key == "press" or key == "release"
      @previous[key] = @keyboard[key]

    return

  reset:()->
    for key of @keyboard
      continue if key in ["press","release"]
      @keyboard[key] = 0
    @downKey = {}
    @virtualF = null
    return

  @functionKeyName:(n)->
    if KeyboardPlatform in ["mac","chromeos","ios"] then "F#{n} (or Control Shift #{n % 10})" else "F#{n}"


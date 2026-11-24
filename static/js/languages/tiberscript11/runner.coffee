class @Runner
  constructor:(@microvm)->

  init:()->
    @initialized = true
    @engine = createTiberEngine
      global: @microvm.context.global
      onLog: (type,text,meta)=>
        if type == "print" or type == "debug"
          @microvm.context.meta.print text
        else if type == "warn"
          return if meta?.repeat
          @microvm.context.meta.print "Warning: #{text}"
      onLocationError: (loc)=>
        @microvm.context.location = loc

  run:(program,name="",callback)->
    if not @initialized
      @init()

    result = @engine.load(program, { file: name or "main", keep: @loaded_once == true })
    @loaded_once = true
    if not result.ok
      throw result.error or "TiberScript error"

    null

  keepsDrawing:()-> true

  call:(name,args=[])->
    if not @initialized
      @init()

    try
      @engine.callFunction(name,args)
    catch err
      message = if err? and err.message? then err.message else String(err)
      throw message

  getFunctionSource:(name)->
    return null if not @engine?
    fn = @engine._engine.GLOBALS[name]
    return null if not fn? or not fn.__tiberFn
    fn.ctx.lines.slice(fn.startIdx,fn.endIdx).join("\n")

  toString:(obj)->
    if obj?
      if typeof obj == "object"
        if Array.isArray(obj) then "[" + obj.map(((o)=>@toString(o))).join(", ") + "]" else "[object]"
      else
        String(obj)
    else
      "null"


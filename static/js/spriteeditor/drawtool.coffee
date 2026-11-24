class @DrawTool
  constructor:(@name,@icon)->
    @parameters = {}
    @hsymmetry = false
    @vsymmetry = false
    @tile = true

  getSize:(sprite)->
    if @parameters["Size"]
      size = Math.min(sprite.width-1,sprite.height-1,99)*@parameters["Size"].value/100
      size = 1+Math.floor(size)
      return size
    else
      return 1

  getRoundness:()->
    if @shape == "round"
      1
    else
      0

  start:(sprite,x,y,button,shiftkey)->
    @pixels = {}
    if not shiftkey
      @last_x = x
      @last_y = y
    @move(sprite,x,y,button)

  move:(sprite,x,y,button,pass=0)->
    if Math.abs(x-@last_x) < 2 and Math.abs(y-@last_y) < 2
      @domove(sprite,x,y,button,pass)
    else
      d = Math.max(Math.abs(x-@last_x),Math.abs(y-@last_y))
      for i in [1..d] by 1
        xx = Math.round(@last_x + (x-@last_x)*i/d)
        yy = Math.round(@last_y + (y-@last_y)*i/d)
        @domove(sprite,xx,yy,button,pass)

    @last_x = x
    @last_y = y

  domove:(sprite,x,y,button,pass=0)->
    size = @getSize(sprite)
    dn = if size%2 == 0 then 1 else 0
    if pass < 1 and @vsymmetry
      nx = sprite.width-1-x-dn
      @domove(sprite,nx,y,button,1)
    if pass < 2 and @hsymmetry
      ny = sprite.height-1-y-dn
      @domove(sprite,x,ny,button,2)

    d = (size-1)/2
    d1 = Math.ceil(-d)
    d2 = Math.ceil(d)
    m = (d1+d2)/2
    roundness = @getRoundness()
    r2 = (d+.5)*(d+.5)
    r2 *= (1+(1-roundness))

    for i in [d1..d2] by 1
      for j in [d1..d2] by 1
        di = (i-m)
        dj = (j-m)
        continue if di*di+dj*dj > r2

        xx = x+i
        yy = y+j
        if @tile
          for ii in [-1..1] by 1
            for jj in [-1..1] by 1
              @preprocessPixel(sprite,xx+ii*sprite.width,yy+jj*sprite.height,button)
        else
          @preprocessPixel(sprite,xx,yy,button)

  preprocessPixel:(sprite,x,y,button)->
    return if x<0 or x>=sprite.width or y<0 or y>=sprite.height
    if not @pixels["#{x}-#{y}"]?
      @pixels["#{x}-#{y}"] = true
      @processPixel(sprite,x,y,button)

  processPixel:(sprite,x,y)->

  @tools: []

class @PencilTool extends @DrawTool
  constructor:()->
    super("Pencil","fa-pencil-alt")

    @parameters["Size"] =
      type: "size_shape"
      value: 0

    @parameters["Opacity"] =
      type: "range"
      value: 100

    @parameters["Pixel perfect"] =
      type: "check"
      value: false
      title: "Takes out the doubled corner pixels of 1-pixel lines as you draw"

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  start:(sprite,x,y,button,shiftkey)->
    @path = []
    @snapshot = null
    if @parameters["Pixel perfect"].value and @getSize(sprite) == 1
      @snapshot = sprite.getContext().getImageData(0,0,sprite.width,sprite.height)
    super(sprite,x,y,button,shiftkey)

  domove:(sprite,x,y,button,pass=0)->
    super(sprite,x,y,button,pass)
    return if not @snapshot? or pass != 0
    last = @path[@path.length-1]
    return if last? and last[0] == x and last[1] == y
    @path.push [x,y]
    n = @path.length
    return if n < 3
    a = @path[n-3]
    b = @path[n-2]
    c = @path[n-1]
    if Math.abs(a[0]-c[0]) == 1 and Math.abs(a[1]-c[1]) == 1 and (b[0] == a[0] or b[1] == a[1])
      @unpaint sprite,b[0],b[1]
      @path.splice n-2,1

  unpaint:(sprite,x,y)->
    spots = [[x,y]]
    spots.push [sprite.width-1-x,y] if @vsymmetry
    spots.push [x,sprite.height-1-y] if @hsymmetry
    spots.push [sprite.width-1-x,sprite.height-1-y] if @vsymmetry and @hsymmetry
    c = sprite.getContext()
    for p in spots
      px = (p[0]+sprite.width)%sprite.width
      py = (p[1]+sprite.height)%sprite.height
      c.putImageData @snapshot,0,0,px,py,1,1
      delete @pixels["#{px}-#{py}"]
    return

  processPixel:(sprite,x,y,button)->
    if button == 2
      sprite.erasePixel x,y,@parameters["Opacity"].value/100
    else
      c = sprite.getContext()
      c.globalAlpha = @parameters["Opacity"].value/100
      c.fillStyle = @parameters["Color"].value
      c.fillRect x,y,1,1
      c.globalAlpha = 1

@DrawTool.tools.push new @PencilTool()

class @EraserTool extends @DrawTool
  constructor:()->
    super("Eraser","fa-eraser")

    @parameters["Size"] =
      type: "size_shape"
      value: 0

    @parameters["Opacity"] =
      type: "range"
      value: 100

  processPixel:(sprite,x,y)->
    sprite.erasePixel x,y,@parameters["Opacity"].value/100

@DrawTool.tools.push new @EraserTool()

class @FillTool extends @DrawTool
  constructor:()->
    super("Fill","fa-fill-drip")

    @parameters["Threshold"] =
      type: "range"
      value: 0

    @parameters["Opacity"] =
      type: "range"
      value: 100

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  start:(sprite,x,y)->
    return if x<0 or y<0 or x>=sprite.width or y>=sprite.height
    threshold = @parameters["Threshold"].value/100*255+1
    alpha = @parameters["Opacity"].value/100

    c = sprite.getContext()
    ref = c.getImageData(x,y,1,1)

    data = c.getImageData(0,0,sprite.width,sprite.height)
    c.clearRect(x,y,1,1)
    c.globalAlpha = alpha
    c.fillStyle = @parameters["Color"].value
    c.fillRect(x,y,1,1)
    c.globalAlpha = 1

    fill = c.getImageData(x,y,1,1)

    list = [[x,y]]
    table = {}
    table["#{x}-#{y}"] = true
    check = (x,y)->
      return false if x<0 or y<0 or x>=sprite.width or y>=sprite.height
      return false if table["#{x}-#{y}"]
      index = 4*(x+y*sprite.width)
      dr = Math.abs(data.data[index]-ref.data[0])
      dg = Math.abs(data.data[index+1]-ref.data[1])
      db = Math.abs(data.data[index+2]-ref.data[2])
      da = Math.abs(data.data[index+3]-ref.data[3])
      Math.max(dr,dg,db,da)<threshold

    while list.length>0
      p = list.splice(0,1)[0]
      x = p[0]
      y = p[1]
      index = 4*(x+y*sprite.width)
      data.data[index] = fill.data[0]
      data.data[index+1] = fill.data[1]
      data.data[index+2] = fill.data[2]
      data.data[index+3] = fill.data[3]

      if check(x-1,y)
        table["#{x-1}-#{y}"] = true
        list.push [x-1,y]
      if check(x+1,y)
        table["#{x+1}-#{y}"] = true
        list.push [x+1,y]
      if check(x,y-1)
        table["#{x}-#{y-1}"] = true
        list.push [x,y-1]
      if check(x,y+1)
        table["#{x}-#{y+1}"] = true
        list.push [x,y+1]

    c.putImageData(data,0,0)
    return

  move:(sprite,x,y)->

@DrawTool.tools.push new @FillTool()


class @ShapeTool extends @DrawTool
  constructor:(name,icon,fill)->
    super(name,icon)

    @parameters["Size"] =
      type: "size_shape"
      value: 0

    if fill
      @parameters["Filled"] =
        type: "check"
        value: false

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  start:(sprite,x,y,button,shiftkey)->
    @sx = x
    @sy = y
    @button = button
    @snapshot = sprite.getContext().getImageData(0,0,sprite.width,sprite.height)
    @drawShape sprite,x,y

  move:(sprite,x,y,button)->
    return if not @snapshot?
    @drawShape sprite,x,y

  end:()->
    @snapshot = null

  drawShape:(sprite,x,y)->
    sprite.getContext().putImageData(@snapshot,0,0)
    @pixels = {}
    if @shift_key
      dx = x-@sx
      dy = y-@sy
      if @square
        d = Math.max(Math.abs(dx),Math.abs(dy))
        x = @sx+(if dx<0 then -d else d)
        y = @sy+(if dy<0 then -d else d)
      else
        if Math.abs(dx) > 2*Math.abs(dy) then y = @sy
        else if Math.abs(dy) > 2*Math.abs(dx) then x = @sx
        else
          d = Math.max(Math.abs(dx),Math.abs(dy))
          x = @sx+(if dx<0 then -d else d)
          y = @sy+(if dy<0 then -d else d)
    for p in @points(@sx,@sy,x,y)
      DrawTool.prototype.domove.call(@,sprite,p[0],p[1],@button,0)
    return

  processPixel:(sprite,x,y,button)->
    if button == 2
      sprite.erasePixel x,y,1
    else
      c = sprite.getContext()
      c.fillStyle = @parameters["Color"].value
      c.fillRect x,y,1,1

  filled:()-> @parameters["Filled"]? and @parameters["Filled"].value

class @LineTool extends @ShapeTool
  constructor:()->
    super("Line","fa-slash",false)

  points:(x0,y0,x1,y1)->
    list = []
    dx = Math.abs(x1-x0)
    dy = -Math.abs(y1-y0)
    sx = if x0<x1 then 1 else -1
    sy = if y0<y1 then 1 else -1
    err = dx+dy
    loop
      list.push [x0,y0]
      break if x0 == x1 and y0 == y1
      e2 = 2*err
      if e2 >= dy
        err += dy
        x0 += sx
      if e2 <= dx
        err += dx
        y0 += sy
    list

@DrawTool.tools.push new @LineTool()

class @RectangleTool extends @ShapeTool
  constructor:()->
    super("Rectangle","fa-vector-square",true)
    @icon = "fa-square"
    @square = true

  points:(x0,y0,x1,y1)->
    list = []
    ax = Math.min(x0,x1)
    bx = Math.max(x0,x1)
    ay = Math.min(y0,y1)
    bottom = Math.max(y0,y1)
    for y in [ay..bottom] by 1
      for x in [ax..bx] by 1
        if @filled() or x == ax or x == bx or y == ay or y == bottom
          list.push [x,y]
    list

@DrawTool.tools.push new @RectangleTool()

class @EllipseTool extends @ShapeTool
  constructor:()->
    super("Ellipse","fa-circle",true)
    @icon = "far fa-circle"
    @square = true

  points:(x0,y0,x1,y1)->
    list = []
    ax = Math.min(x0,x1)
    bx = Math.max(x0,x1)
    ay = Math.min(y0,y1)
    bottom = Math.max(y0,y1)
    cx = (ax+bx+1)/2
    cy = (ay+bottom+1)/2
    rx = (bx-ax+1)/2
    ry = (bottom-ay+1)/2
    inside = (x,y)->
      u = (x+.5-cx)/rx
      v = (y+.5-cy)/ry
      u*u+v*v <= 1.05
    for y in [ay..bottom] by 1
      for x in [ax..bx] by 1
        continue if not inside(x,y)
        if @filled() or not inside(x-1,y) or not inside(x+1,y) or not inside(x,y-1) or not inside(x,y+1)
          list.push [x,y]
    list

@DrawTool.tools.push new @EllipseTool()

class @GradientTool extends @DrawTool
  constructor:()->
    super("Gradient","fa-fill")

    @parameters["To"] =
      type: "choice"
      value: "darker"
      options: [
        { value: "darker", label: "Darker" }
        { value: "lighter", label: "Lighter" }
        { value: "fade", label: "Fade" }
      ]

    @parameters["Style"] =
      type: "choice"
      value: "dither"
      options: [
        { value: "dither", label: "Dither" }
        { value: "steps", label: "Steps" }
        { value: "smooth", label: "Smooth" }
      ]

    @parameters["Area"] =
      type: "choice"
      value: "region"
      options: [
        { value: "region", label: "Region", title: "the area of one colour you start on" }
        { value: "all", label: "All" }
      ]

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  start:(sprite,x,y)->
    return if x<0 or y<0 or x>=sprite.width or y>=sprite.height
    c = sprite.getContext()
    @snapshot = c.getImageData(0,0,sprite.width,sprite.height)
    pix = new PixelKit.Pix(sprite.width,sprite.height,@snapshot.data)
    @mask = if @parameters["Area"].value == "region" then PixelKit.flood(pix,x,y,0,false) else null
    @sx = x
    @sy = y
    @paint sprite,x,y

  move:(sprite,x,y)->
    return if not @snapshot?
    @paint sprite,x,y

  end:()->
    @snapshot = null

  paint:(sprite,x,y)->
    data = new ImageData(new Uint8ClampedArray(@snapshot.data),sprite.width,sprite.height)
    pix = new PixelKit.Pix(sprite.width,sprite.height,data.data)
    base = PixelKit.rgb(@parameters["Color"].value)
    x1 = if x == @sx and y == @sy then @sx+Math.max(1,sprite.width/2) else x
    y1 = if x == @sx and y == @sy then @sy else y
    style = @parameters["Style"].value
    switch @parameters["To"].value
      when "lighter" then colors = PixelKit.ramp(base,4,{ at: 0 })
      when "fade" then colors = null
      else colors = PixelKit.ramp(base,4,{ at: 3 }).reverse()
    if colors?
      PixelKit.gradient pix,@mask,@sx+.5,@sy+.5,x1+.5,y1+.5,colors,{ style: style }
    else
      dx = x1-@sx
      dy = y1-@sy
      len2 = Math.max(1e-6,dx*dx+dy*dy)
      for yy in [0..sprite.height-1] by 1
        for xx in [0..sprite.width-1] by 1
          continue if @mask? and not @mask[xx+yy*sprite.width]
          t = Math.max(0,Math.min(1,((xx-@sx)*dx+(yy-@sy)*dy)/len2))
          if style == "smooth"
            pix.set xx,yy,base,Math.round(255*(1-t))
          else if style == "steps"
            pix.set xx,yy,base,Math.round(255*(1-Math.round(t*3)/3))
          else if PixelKit.bayer(xx,yy) >= t
            pix.set xx,yy,base,255
          else
            pix.clear xx,yy
    sprite.getContext().putImageData(data,0,0)

@DrawTool.tools.push new @GradientTool()

class @DitherTool extends @DrawTool
  constructor:()->
    super("Dither","fa-chess-board")

    @parameters["Size"] =
      type: "size_shape"
      value: 20

    @parameters["Density"] =
      type: "range"
      value: 50

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  processPixel:(sprite,x,y,button)->
    return if PixelKit.bayer(x,y) >= @parameters["Density"].value/100
    if button == 2
      sprite.erasePixel x,y,1
    else
      c = sprite.getContext()
      c.fillStyle = @parameters["Color"].value
      c.fillRect x,y,1,1

@DrawTool.tools.push new @DitherTool()

class @ShadeTool extends @DrawTool
  constructor:()->
    super("Shade","fa-adjust")

    @parameters["Mode"] =
      type: "choice"
      value: "darken"
      options: [
        { value: "darken", label: "Darken" }
        { value: "lighten", label: "Lighten" }
      ]

    @parameters["Size"] =
      type: "size_shape"
      value: 10

    @parameters["Amount"] =
      type: "range"
      value: 40

    @parameters["Stay in palette"] =
      type: "check"
      value: true

  start:(sprite,x,y,button,shiftkey)->
    @palette = null
    if @parameters["Stay in palette"].value
      data = sprite.getContext().getImageData(0,0,sprite.width,sprite.height)
      @palette = PixelKit.colorsOf(new PixelKit.Pix(sprite.width,sprite.height,data.data),48)
    super(sprite,x,y,button,shiftkey)

  processPixel:(sprite,x,y,button)->
    c = sprite.getContext()
    data = c.getImageData(x,y,1,1)
    return if data.data[3] < 8
    dir = if @parameters["Mode"].value == "lighten" then 1 else -1
    dir = -dir if button == 2
    col = [data.data[0],data.data[1],data.data[2]]
    target = PixelKit.shade(col,dir,.02+@parameters["Amount"].value/100*.14)
    if @palette? and @palette.length > 1
      lab = PixelKit.rgbToLch(col)
      best = null
      bestd = 1e9
      for p in @palette
        l2 = PixelKit.rgbToLch(p)
        continue if (l2[0]-lab[0])*dir <= .01
        d = PixelKit.distance(p,target)
        if d < bestd
          bestd = d
          best = p
      target = best if best? and bestd < .12
    data.data[0] = target[0]
    data.data[1] = target[1]
    data.data[2] = target[2]
    c.putImageData data,x,y

@DrawTool.tools.push new @ShadeTool()

class @ReplaceTool extends @DrawTool
  constructor:()->
    super("Replace","fa-exchange-alt")

    @parameters["Tolerance"] =
      type: "range"
      value: 0

    @parameters["All frames"] =
      type: "check"
      value: false

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

  start:(sprite,x,y,button)->
    return if x<0 or y<0 or x>=sprite.width or y>=sprite.height
    ref = sprite.getContext().getImageData(x,y,1,1).data
    to = if button == 2 then null else PixelKit.rgb(@parameters["Color"].value)
    tol = Math.round(@parameters["Tolerance"].value/100*128)
    frames = if @parameters["All frames"].value and sprite.sprite? then sprite.sprite.frames else [sprite]
    for f in frames
      c = f.getContext()
      data = c.getImageData(0,0,f.width,f.height)
      pix = new PixelKit.Pix(f.width,f.height,data.data)
      if ref[3] < 128
        continue if not to?
        for i in [0..data.data.length-1] by 4
          if data.data[i+3] < 128
            data.data[i] = to[0]
            data.data[i+1] = to[1]
            data.data[i+2] = to[2]
            data.data[i+3] = 255
      else
        PixelKit.replaceColor pix,[ref[0],ref[1],ref[2]],to,tol
      c.putImageData data,0,0
    return

  move:()->

@DrawTool.tools.push new @ReplaceTool()


class @BrightenTool extends @DrawTool
  constructor:(parent)->
    super("Brighten","fa-sun")

    @parameters = parent.parameters

  processPixel:(sprite,x,y)->
    amount = @parameters["Amount"].value/100
    c = sprite.getContext()
    data = c.getImageData(x,y,1,1)
    r = data.data[0]
    g = data.data[1]
    b = data.data[2]
    v = (r+g+b)/3
    dr = r-v
    dg = g-v
    db = b-v
    v = v*(1+amount*.5)
    data.data[0] = Math.min(255,v+dr)
    data.data[1] = Math.min(255,v+dg)
    data.data[2] = Math.min(255,v+db)
    c.putImageData data,x,y

#@DrawTool.tools.push new @BrightenTool()

class @DarkenTool extends @DrawTool
  constructor:(parent)->
    super("Darken","fa-moon")

    @parameters = parent.parameters

  processPixel:(sprite,x,y)->
    amount = @parameters["Amount"].value/100
    c = sprite.getContext()
    data = c.getImageData(x,y,1,1)
    r = data.data[0]
    g = data.data[1]
    b = data.data[2]
    v = (r+g+b)/3
    dr = r-v
    dg = g-v
    db = b-v
    v = v*(1-amount*.5)
    data.data[0] = Math.max(0,v+dr)
    data.data[1] = Math.max(0,v+dg)
    data.data[2] = Math.max(0,v+db)
    c.putImageData data,x,y

#@DrawTool.tools.push new @DarkenTool()

class @SmoothenTool extends @DrawTool
  constructor:(parent)->
    super("Smoothen","fa-brush")

    @parameters = parent.parameters

  processPixel:(sprite,x,y)->
    amount = @parameters["Amount"].value/100
    c = sprite.getContext()
    sum = [0,0,0,0]
    coef = 0
    ref = c.getImageData(x,y,1,1)
    for i in [-1..1] by 1
      for j in [-1..1] by 1
        xx = x+i
        yy = y+j
        continue if xx<0 or yy<0 or xx>=sprite.width or yy>=sprite.height
        data = c.getImageData xx,yy,1,1
        co = 1/(1+i*i+j*j)*(1+data.data[3])
        coef += co
        sum[0] += data.data[0]*co
        sum[1] += data.data[1]*co
        sum[2] += data.data[2]*co
        sum[3] += data.data[3]*co

    data.data[0] = sum[0]/coef*amount+(1-amount)*ref.data[0]
    data.data[1] = sum[1]/coef*amount+(1-amount)*ref.data[1]
    data.data[2] = sum[2]/coef*amount+(1-amount)*ref.data[2]
    data.data[3] = sum[3]/coef*amount+(1-amount)*ref.data[3]
    c.putImageData data,x,y

#@DrawTool.tools.push new @SmoothenTool()

class @SharpenTool extends @DrawTool
  constructor:(parent)->
    super("Sharpen","fa-adjust")

    @parameters = parent.parameters

  processPixel:(sprite,x,y)->
    amount = @parameters["Amount"].value/100
    c = sprite.getContext()
    sum = [0,0,0,0]
    coef = 0
    ref = c.getImageData(x,y,1,1)
    for i in [-1..1] by 1
      for j in [-1..1] by 1
        continue if i==0 and j==0
        xx = x+i
        yy = y+j
        continue if xx<0 or yy<0 or xx>=sprite.width or yy>=sprite.height
        data = c.getImageData xx,yy,1,1
        co = 1/(1+i*i+j*j)*(1+data.data[3])
        coef += co
        sum[0] += (ref.data[0]-data.data[0])*co
        sum[1] += (ref.data[1]-data.data[1])*co
        sum[2] += (ref.data[2]-data.data[2])*co
        sum[3] += (ref.data[3]-data.data[3])*co

    ref.data[0] += sum[0]/coef*amount
    ref.data[1] += sum[1]/coef*amount
    ref.data[2] += sum[2]/coef*amount
    ref.data[3] += sum[3]/coef*amount
    c.putImageData ref,x,y

#@DrawTool.tools.push new @EnhanceTool()

class @SaturationTool extends @DrawTool
  constructor:(parent)->
    super("Saturation","fa-palette")

    @parameters = parent.parameters

  processPixel:(sprite,x,y)->
    amount = @parameters["Amount"].value/100
    amount = if amount>.5 then amount*2 else .5+amount
    c = sprite.getContext()
    data = c.getImageData(x,y,1,1)
    r = data.data[0]
    g = data.data[1]
    b = data.data[2]
    v = (r+g+b)/3
    dr = r-v
    dg = g-v
    db = b-v
    data.data[0] = Math.max(0,v+dr*amount)
    data.data[1] = Math.max(0,v+dg*amount)
    data.data[2] = Math.max(0,v+db*amount)
    c.putImageData data,x,y

#@DrawTool.tools.push new @SaturationTool()

class @EnhanceTool extends @DrawTool
  constructor:()->
    super("Enhance","fa-magic")

    @parameters["Tool"] =
      type: "tool"
      set: [new BrightenTool(@),new DarkenTool(@),new SmoothenTool(@),new SharpenTool(@),new SaturationTool(@)]
      value: 0

    @parameters["Size"] =
      type: "size_shape"
      value: 0

    @parameters["Amount"] =
      type: "range"
      value: 50

  processPixel:(sprite,x,y)->
    @parameters.Tool.set[@parameters.Tool.value].processPixel(sprite,x,y)

@DrawTool.tools.push new @EnhanceTool()

class @BlockoutTool extends @DrawTool
  constructor:()->
    super("Blockout","fa-cubes")

    @parameters["Shape"] =
      type: "choice"
      value: "sphere"
      options: [
        { value: "box", icon: "fa-square", title: "Box (rounded by Bevel)" }
        { value: "sphere", icon: "fa-circle", title: "Sphere" }
        { value: "cylinder", icon: "fa-database", title: "Cylinder, standing" }
        { value: "hcylinder", icon: "fa-grip-lines", title: "Cylinder, lying (a pipe)" }
        { value: "capsule", icon: "fa-capsules", title: "Capsule" }
        { value: "cone", icon: "fa-caret-up", title: "Cone" }
        { value: "torus", icon: "fa-ring", title: "Torus (a ring)" }
        { value: "pyramid", icon: "fa-gem", title: "Pyramid (facets)" }
        { value: "cube", icon: "fa-cube", title: "Cube seen from above" }
      ]

    @parameters["Operation"] =
      type: "choice"
      value: "add"
      options: [
        { value: "add", icon: "fa-plus", title: "Add" }
        { value: "cut", icon: "fa-cut", title: "Cut a hole" }
        { value: "carve", icon: "fa-minus", title: "Carve a dent" }
        { value: "intersect", icon: "fa-object-group", title: "Keep only where it overlaps" }
      ]

    @parameters["Bevel"] =
      type: "range"
      value: 40

    @parameters["Light"] =
      type: "choice"
      value: 125
      options: [
        { value: 125, label: "↖" }
        { value: 90, label: "↑" }
        { value: 45, label: "↗" }
        { value: 180, label: "←" }
        { value: 0, label: "→" }
        { value: 225, label: "↙" }
        { value: 270, label: "↓" }
        { value: 315, label: "↘" }
      ]

    @parameters["Tones"] =
      type: "range"
      min: 1
      max: 4
      value: 2

    @parameters["Outline"] =
      type: "choice"
      value: "dark"
      options: [
        { value: "none", label: "None" }
        { value: "dark", label: "Dark" }
        { value: "black", label: "Black" }
      ]

    @parameters["Dither"] =
      type: "check"
      value: false

    @parameters["Gloss"] =
      type: "check"
      value: false

    @parameters["Shapes"] =
      type: "actions"
      actions: [
        { label: "Bake", icon: "fa-check", action: "bake", title: "Make the shapes plain pixels (Enter)" }
        { label: "Clear", icon: "fa-trash", action: "clearShapes", title: "Remove every shape" }
      ]

    @parameters["Color"] =
      type: "color"
      value: "#FFF"

    @shapes = []
    @selected = null

  begin:(frame)->
    @commit() if @frame? and @frame != frame
    if not @frame?
      @frame = frame
      @base = frame.getContext().getImageData(0,0,frame.width,frame.height)
      @shapes = []
      @selected = null

  hitTest:(x,y)->
    for i in [@shapes.length-1..0] by -1
      s = @shapes[i]
      return s if s? and x >= s.x and y >= s.y and x < s.x+s.w and y < s.y+s.h
    null

  start:(frame,x,y,button,shiftkey)->
    @begin frame
    hit = @hitTest(x,y)
    if button == 2
      if hit?
        @shapes.splice @shapes.indexOf(hit),1
        @selected = null if @selected == hit
        @render()
      @drag = null
      return
    if hit? and not @shift_key
      @selected = hit
      corner = hit.w > 2 and hit.h > 2 and x >= hit.x+hit.w-2 and y >= hit.y+hit.h-2
      @drag =
        mode: if corner then "resize" else "move"
        x0: x
        y0: y
        orig:
          x: hit.x
          y: hit.y
          w: hit.w
          h: hit.h
      @syncOptions()
    else
      s =
        type: @parameters["Shape"].value
        op: @parameters["Operation"].value
        x: x
        y: y
        w: 1
        h: 1
        bevel: @parameters["Bevel"].value/100
        color: PixelKit.rgb(@parameters["Color"].value)
      @shapes.push s
      @selected = s
      @drag =
        mode: "new"
        x0: x
        y0: y
    @render()

  move:(frame,x,y)->
    return if not @drag? or not @selected? or frame != @frame
    s = @selected
    d = @drag
    switch d.mode
      when "new"
        w = Math.abs(x-d.x0)+1
        h = Math.abs(y-d.y0)+1
        if @shift_key
          w = h = Math.max(w,h)
        s.x = if x < d.x0 then d.x0-w+1 else d.x0
        s.y = if y < d.y0 then d.y0-h+1 else d.y0
        s.w = w
        s.h = h
      when "move"
        s.x = d.orig.x+x-d.x0
        s.y = d.orig.y+y-d.y0
      when "resize"
        s.w = Math.max(1,d.orig.w+x-d.x0)
        s.h = Math.max(1,d.orig.h+y-d.y0)
        if @shift_key
          s.w = s.h = Math.max(s.w,s.h)
    @render()

  end:()->
    @drag = null

  render:()->
    return if not @frame? or not @base?
    w = @frame.width
    h = @frame.height
    data = new ImageData(new Uint8ClampedArray(@base.data),w,h)
    if @shapes.length > 0
      img = PixelKit.renderBlockout @shapes,w,h,
        light: @parameters["Light"].value
        tones: @parameters["Tones"].value
        outline: @parameters["Outline"].value
        dither: @parameters["Dither"].value
        gloss: @parameters["Gloss"].value
      new PixelKit.Pix(w,h,data.data).blit(img)
    @frame.getContext().putImageData(data,0,0)

  parameterChanged:(key)->
    if @selected?
      switch key
        when "Shape" then @selected.type = @parameters["Shape"].value
        when "Operation" then @selected.op = @parameters["Operation"].value
        when "Bevel" then @selected.bevel = @parameters["Bevel"].value/100
    if @frame?
      @render()
      @changed()

  colorChanged:(color)->
    if @selected? and @frame?
      @selected.color = PixelKit.rgb(color)
      @render()
      @changed()

  changed:()->
    if @editor?
      @editor.spriteview.update()
      @editor.spriteChanged()

  syncOptions:()->
    return if not @selected?
    @parameters["Shape"].value = @selected.type
    @parameters["Operation"].value = @selected.op
    @parameters["Bevel"].value = Math.round((@selected.bevel or 0)*100)
    for key in ["Shape","Operation","Bevel"]
      @parameters[key].refresh() if @parameters[key].refresh?
    return

  bake:()->
    if @frame? and @shapes.length > 0 and @editor?
      sprite = @editor.spriteview.sprite
      sprite.undo = new Undo() if not sprite.undo?
      sprite.undo.pushState sprite.clone()
    @commit()
    @changed()

  clearShapes:()->
    return if not @frame?
    @shapes = []
    @selected = null
    @render()
    @changed()

  commit:()->
    @frame = null
    @base = null
    @shapes = []
    @selected = null
    @drag = null

  deactivate:()-> @commit()

  reset:()-> @commit()

  keyDown:(event)->
    return false if not @frame?
    if (event.key == "Delete" or event.key == "Backspace") and @selected?
      @shapes.splice @shapes.indexOf(@selected),1
      @selected = null
      @render()
      @changed()
      return true
    if event.key == "Enter"
      @bake()
      return true
    false

  drawOverlay:(context,wblock,hblock,view)->
    return if not @frame? or view.tile or view.getFrame() != @frame
    context.save()
    for s in @shapes
      sel = s == @selected
      context.lineWidth = if sel then 2 else 1
      context.setLineDash(if sel then [] else [3,3])
      context.strokeStyle = if s.op == "add" then "rgba(255,255,255,.7)" else "rgba(255,120,120,.8)"
      context.strokeRect s.x*wblock+.5,s.y*hblock+.5,s.w*wblock-1,s.h*hblock-1
      if sel
        context.fillStyle = "#FFF"
        context.fillRect (s.x+s.w)*wblock-7,(s.y+s.h)*hblock-7,6,6
    context.restore()

@DrawTool.tools.push new @BlockoutTool()


class @SelectTool extends @DrawTool
  constructor:()->
    super("Select","fa-vector-square")
    @selectiontool = true

  processPixel:(sprite,x,y)->

@DrawTool.tools.push new @SelectTool()


# Built In Libraries

Eleven libraries written in TiberScript 1.1. Pick one in the Libraries panel of a project and its file is added to the project, where you can read it and change it. Pick it again to take it out.

## Vec2

A point or a direction with an `x` and a `y`. Every method gives back a new `Vec2` and leaves the old one as it was.

```tiberscript
a = new Vec2(3, 4)
print(a.length())
b = a.add(new Vec2(1, 0)).scale(2)
```

`add(o)`, `sub(o)`, `scale(k)`, `dot(o)`, `length()`, `distanceTo(o)`, `normalize()`, `lerpTo(o, t)`, `angle()` in degrees, `rotate(degrees)`.

## Tween

A value that glides from one number to another over some frames. TiberScript 1.1 already has `tween()`, so this one is called `Tweener`.

```tiberscript
fade = new Tweener(0, 1, 30, "out")
update() = function
  fade.step()
end
```

Easings: `"linear"`, `"in"`, `"out"`, `"inout"`, `"smooth"`, `"back"`, `"bounce"`, `"elastic"`. `step()` moves one frame and gives the value, `value` holds it, `done()` and `restart()`.

## Timers

```tiberscript
spawn = new Timer(60, true)
update() = function
  if spawn.tick() then addEnemy() end
end
```

`Timer(frames, repeating)`: `tick()` is true on the frame it fires, `progress()` from 0 to 1, `reset()`, `stop()`, `fired` counts how many times.

## Collide

Overlap tests for boxes and circles given by their middle, so they match `screen.fillRect` and `screen.fillCircle`.

`boxesOverlap(ax, ay, aw, ah, bx, by, bw, bh)`, `circlesOverlap(ax, ay, ar, bx, by, br)`, `pointInBox(px, py, bx, by, bw, bh)`, `pointInCircle(px, py, cx, cy, r)`, `circleBoxOverlap(cx, cy, r, bx, by, bw, bh)`, `pushOutX(ax, aw, bx, bw)`.

## Rng

Random numbers from a seed: the same seed gives the same numbers every time, for levels that are the same on every play.

```tiberscript
dice = new Rng(2026)
roll = dice.int(1, 6)
```

`next()` from 0 to 1, `int(low, high)`, `chance(p)`, `pick(list)`, `shuffle(list)`.

## StateMachine

One state at a time for an object of its own, such as an enemy, beside the game's own `transit` and `during`.

```tiberscript
guard = new StateMachine("patrol")
update() = function
  guard.tick()
  if guard.is("patrol") and guard.seconds() > 3 then guard.go("rest") end
end
```

`go(name)`, `is(name)`, `tick()`, `justEntered()`, `seconds()`, `frames`, `last`.

## Particles

Bursts of small dots that fly, fall and fade.

```tiberscript
sparks = new Particles(0.05)
sparks.burst(x, y, 20, "#FFD750", 2)
update() = function
  sparks.update()
end
draw() = function
  sparks.draw()
end
```

`Particles(gravityPull)`, `burst(x, y, count, color, speed)`, `update()`, `draw()`, `count()`.

## Camera

A camera that follows and shakes. Draw the world inside `view` with its place:

```tiberscript
cam = new Camera2D()
update() = function
  cam.follow(hero.x, hero.y, 0.1)
  cam.update()
end
draw() = function
  view x=cam.viewX(), y=cam.viewY() do
    drawWorld()
  end
end
```

`follow(x, y, ease)`, `snap(x, y)`, `shakeFor(power, frames)`, `update()`, `viewX()`, `viewY()`, `toScreenX(x)`, `toScreenY(y)`, `toWorldX(x)`, `toWorldY(y)`.

## Gui

A button for the mouse and fingers, a bar and a panel.

```tiberscript
play = new Button(0, 0, 60, 16, "PLAY")
update() = function
  if play.update() then transit("game") end
end
draw() = function
  play.draw()
  drawBar(0, -60, 100, 6, hp / 10, "#78DC8C")
end
```

`Button(x, y, w, h, label)` with `update()` true when it is clicked or touched, `draw()`, and `color`, `hoverColor`, `textColor`. `drawBar(x, y, w, h, fraction, color)`, `drawPanel(x, y, w, h)`.

## SaveData

Values kept from one play to the next, through microStudio's `storage`.

```tiberscript
save = new SaveData("mygame")
best = save.get("best", 0)
if save.best("best", score) then print("new best!") end
```

`get(field, fallback)`, `set(field, value)`, `has(field)`, `forget(field)`, `best(field, value)` keeps the larger value and is true when it is new.

## PerfMonitor

microStudio's performance monitor over the game: the frame rate the screen really shows, the screen's own refresh, the 1% low and the frames dropped. It is drawn on a layer of its own, so it never shows in a picture or a video of the game. The gauge button beside the picture and video buttons of the run window shows it too.

```tiberscript
init() = function
  PerfMonitor.useKey("m")
end
```

No key shows it until the game picks one, so it never takes a key the game uses. `PerfMonitor.useKey(name)`, `show()`, `hide()`, `toggle()`, `visible()`, `fps()`, `low()`, `screen()` in Hz, `dropped()`, and `note(name, value)` for a line of your own on it.

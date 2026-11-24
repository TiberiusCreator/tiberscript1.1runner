"use strict";
const express = require("express");

const PRELUDE = `
@external("env", "screenClear")
declare function __screenClear(color: string): void;
@external("env", "screenFillRect")
declare function __screenFillRect(x: f64, y: f64, w: f64, h: f64, color: string): void;
@external("env", "screenFillCircle")
declare function __screenFillCircle(x: f64, y: f64, r: f64, color: string): void;
@external("env", "screenFillRound")
declare function __screenFillRound(x: f64, y: f64, w: f64, h: f64, roundness: f64, color: string): void;
@external("env", "screenFillTriangle")
declare function __screenFillTriangle(x1: f64, y1: f64, x2: f64, y2: f64, x3: f64, y3: f64, color: string): void;
@external("env", "screenDrawLine")
declare function __screenDrawLine(x1: f64, y1: f64, x2: f64, y2: f64, width: f64, color: string): void;
@external("env", "screenDrawText")
declare function __screenDrawText(text: string, x: f64, y: f64, size: f64, color: string): void;
@external("env", "screenDrawSprite")
declare function __screenDrawSprite(id: string, x: f64, y: f64, size: f64): void;
@external("env", "keyHeld")
declare function __keyHeld(name: string): bool;
@external("env", "keyHit")
declare function __keyHit(name: string): bool;
@external("env", "mouseX")
declare function __mouseX(): f64;
@external("env", "mouseY")
declare function __mouseY(): f64;
@external("env", "mouseHeld")
declare function __mouseHeld(): bool;
@external("env", "mouseHit")
declare function __mouseHit(): bool;
@external("env", "mouseSimulate")
declare function __mouseSimulate(x: f64, y: f64, click: bool): void;
@external("env", "playSound")
declare function __playSound(id: string): void;
@external("env", "playMusic")
declare function __playMusic(id: string): void;
@external("env", "silenceMusic")
declare function __silenceMusic(): void;
@external("env", "screenDrawMap")
declare function __screenDrawMap(id: string, x: f64, y: f64, w: f64, h: f64): void;
@external("env", "screenDrawSpritePart")
declare function __screenDrawSpritePart(id: string, sx: f64, sy: f64, sw: f64, sh: f64, x: f64, y: f64, w: f64, h: f64): void;
@external("env", "screenDrawRect")
declare function __screenDrawRect(x: f64, y: f64, w: f64, h: f64, color: string): void;
@external("env", "screenDrawRound")
declare function __screenDrawRound(x: f64, y: f64, w: f64, h: f64, roundness: f64, color: string): void;
@external("env", "screenDrawArc")
declare function __screenDrawArc(x: f64, y: f64, r: f64, color: string): void;
@external("env", "screenTextWidth")
declare function __screenTextWidth(text: string, size: f64): f64;
@external("env", "screenSetFont")
declare function __screenSetFont(name: string): void;
@external("env", "screenSetAlpha")
declare function __screenSetAlpha(alpha: f64): void;
@external("env", "screenSetTranslation")
declare function __screenSetTranslation(x: f64, y: f64): void;
@external("env", "screenSetScale")
declare function __screenSetScale(x: f64, y: f64): void;
@external("env", "screenSetRotation")
declare function __screenSetRotation(a: f64): void;
@external("env", "screenSetPixelated")
declare function __screenSetPixelated(on: bool): void;
@external("env", "screenWidth")
declare function __screenWidth(): f64;
@external("env", "screenHeight")
declare function __screenHeight(): f64;
@external("env", "spriteWidth")
declare function __spriteWidth(id: string): f64;
@external("env", "spriteHeight")
declare function __spriteHeight(id: string): f64;
@external("env", "spriteReady")
declare function __spriteReady(id: string): bool;
@external("env", "mapCreate")
declare function __mapCreate(id: string, w: i32, h: i32, bw: i32, bh: i32): void;
@external("env", "mapWidth")
declare function __mapWidth(id: string): f64;
@external("env", "mapHeight")
declare function __mapHeight(id: string): f64;
@external("env", "mapGet")
declare function __mapGet(id: string, x: i32, y: i32): string;
@external("env", "mapSet")
declare function __mapSet(id: string, x: i32, y: i32, value: string): void;
@external("env", "storageSetNumber")
declare function __storageSetNumber(key: string, value: f64): void;
@external("env", "storageGetNumber")
declare function __storageGetNumber(key: string): f64;
@external("env", "storageSetString")
declare function __storageSetString(key: string, value: string): void;
@external("env", "storageGetString")
declare function __storageGetString(key: string): string;
@external("env", "platformName")
declare function __platformName(): string;
@external("env", "platformDefine")
declare function __platformDefine(id: string, name: string, description: string): void;
@external("env", "platformUnlock")
declare function __platformUnlock(id: string): bool;
@external("env", "platformUnlocked")
declare function __platformUnlocked(id: string): bool;
@external("env", "platformClearAchievement")
declare function __platformClearAchievement(id: string): void;
@external("env", "platformShowToasts")
declare function __platformShowToasts(on: bool): void;
@external("env", "platformStat")
declare function __platformStat(name: string): f64;
@external("env", "platformSetStat")
declare function __platformSetStat(name: string, value: f64): void;
@external("env", "platformAddStat")
declare function __platformAddStat(name: string, amount: f64): void;
@external("env", "platformSubmitScore")
declare function __platformSubmitScore(board: string, score: f64): void;
@external("env", "platformScoreCount")
declare function __platformScoreCount(board: string): i32;
@external("env", "platformScoreName")
declare function __platformScoreName(board: string, index: i32): string;
@external("env", "platformScoreValue")
declare function __platformScoreValue(board: string, index: i32): f64;
@external("env", "platformCloudSave")
declare function __platformCloudSave(name: string, value: string): void;
@external("env", "platformCloudLoad")
declare function __platformCloudLoad(name: string): string;
@external("env", "platformCloudDelete")
declare function __platformCloudDelete(name: string): void;
@external("env", "platformUserName")
declare function __platformUserName(): string;
@external("env", "platformUserId")
declare function __platformUserId(): string;
@external("env", "platformSetPresence")
declare function __platformSetPresence(text: string): bool;
@external("env", "platformSetPlayerName")
declare function __platformSetPlayerName(name: string): void;
@external("env", "platformAchievementCount")
declare function __platformAchievementCount(): i32;
@external("env", "platformAchievementId")
declare function __platformAchievementId(index: i32): string;
@external("env", "platformAchievementName")
declare function __platformAchievementName(index: i32): string;
@external("env", "platformAchievementUnlocked")
declare function __platformAchievementUnlocked(index: i32): bool;
@external("env", "platformOpenOverlay")
declare function __platformOpenOverlay(what: string): bool;
@external("env", "htmlShow")
declare function __htmlShow(name: string): void;
@external("env", "htmlHud")
declare function __htmlHud(name: string): void;
@external("env", "htmlHide")
declare function __htmlHide(name: string): void;
@external("env", "htmlSend")
declare function __htmlSend(name: string, text: string): void;
@external("env", "htmlReceive")
declare function __htmlReceive(name: string): string;
@external("env", "htmlSet")
declare function __htmlSet(name: string, id: string, text: string): void;
@external("env", "htmlPage")
declare function __htmlPage(name: string, text: string): void;
@external("env", "touchTouching")
declare function __touchTouching(): bool;
@external("env", "touchX")
declare function __touchX(): f64;
@external("env", "touchY")
declare function __touchY(): f64;
@external("env", "gamepadButton")
declare function __gamepadButton(name: string): bool;
@external("env", "systemTime")
declare function __systemTime(): f64;
@external("env", "systemLanguage")
declare function __systemLanguage(): string;
@external("env", "systemPlatform")
declare function __systemPlatform(): string;
@external("env", "systemInput")
declare function __systemInput(kind: string): bool;
@external("env", "audioBeep")
declare function __audioBeep(sequence: string): void;
@external("env", "audioStopMusic")
declare function __audioStopMusic(): void;

@external("env", "screenDrawTriangle")
declare function __screenDrawTriangle(x1: f64, y1: f64, x2: f64, y2: f64, x3: f64, y3: f64, color: string): void;
@external("env", "screenFillArc")
declare function __screenFillArc(x: f64, y: f64, r: f64, a1: f64, a2: f64, color: string): void;
@external("env", "screenDrawArcRange")
declare function __screenDrawArcRange(x: f64, y: f64, r: f64, a1: f64, a2: f64, color: string): void;
@external("env", "screenDrawTextOutline")
declare function __screenDrawTextOutline(text: string, x: f64, y: f64, size: f64, color: string): void;
@external("env", "screenLoadFont")
declare function __screenLoadFont(name: string): void;
@external("env", "screenFontReady")
declare function __screenFontReady(name: string): bool;
@external("env", "screenSetDrawAnchor")
declare function __screenSetDrawAnchor(x: f64, y: f64): void;
@external("env", "screenSetBlending")
declare function __screenSetBlending(mode: string): void;
@external("env", "screenSetLineWidth")
declare function __screenSetLineWidth(w: f64): void;
@external("env", "screenSetLinearGradient")
declare function __screenSetLinearGradient(x1: f64, y1: f64, x2: f64, y2: f64, c1: string, c2: string): void;
@external("env", "screenSetRadialGradient")
declare function __screenSetRadialGradient(x: f64, y: f64, r: f64, c1: string, c2: string): void;
@external("env", "screenFillGradientRect")
declare function __screenFillGradientRect(x: f64, y: f64, w: f64, h: f64): void;
@external("env", "spriteCount")
declare function __spriteCount(): i32;
@external("env", "spriteName")
declare function __spriteName(index: i32): string;
@external("env", "soundCount")
declare function __soundCount(): i32;
@external("env", "soundName")
declare function __soundName(index: i32): string;
@external("env", "musicCount")
declare function __musicCount(): i32;
@external("env", "musicName")
declare function __musicName(index: i32): string;
@external("env", "assetCount")
declare function __assetCount(): i32;
@external("env", "mapBlockWidth")
declare function __mapBlockWidth(id: string): f64;
@external("env", "mapBlockHeight")
declare function __mapBlockHeight(id: string): f64;
@external("env", "keyReleased")
declare function __keyReleased(name: string): bool;
@external("env", "mouseLeft")
declare function __mouseLeft(): bool;
@external("env", "mouseRight")
declare function __mouseRight(): bool;
@external("env", "mouseMiddle")
declare function __mouseMiddle(): bool;
@external("env", "touchCount")
declare function __touchCount(): i32;
@external("env", "systemUpdateRate")
declare function __systemUpdateRate(): f64;
@external("env", "systemMonitor")
declare function __systemMonitor(what: string): f64;

@external("env", "screenPoint")
declare function __screenPoint(x: f64, y: f64): void;
@external("env", "screenDrawPolyline")
declare function __screenDrawPolyline(color: string): void;
@external("env", "screenDrawPolygon")
declare function __screenDrawPolygon(color: string): void;
@external("env", "screenFillPolygon")
declare function __screenFillPolygon(color: string): void;
@external("env", "screenSetLineDash")
declare function __screenSetLineDash(dash: f64, gap: f64): void;
@external("env", "screenSetDrawRotation")
declare function __screenSetDrawRotation(a: f64): void;
@external("env", "screenSetDrawScale")
declare function __screenSetDrawScale(x: f64, y: f64): void;
@external("env", "screenSetColor")
declare function __screenSetColor(color: string): void;
@external("env", "audioPlay")
declare function __audioPlay(id: string, volume: f64, pitch: f64, pan: f64): bool;
@external("env", "audioStopSound")
declare function __audioStopSound(): void;
@external("env", "audioMusic")
declare function __audioMusic(id: string, volume: f64): bool;
@external("env", "audioCancelBeeps")
declare function __audioCancelBeeps(): void;
@external("env", "mouseWheel")
declare function __mouseWheel(): f64;
@external("env", "mouseReleased")
declare function __mouseReleased(): bool;
@external("env", "gamepadValue")
declare function __gamepadValue(name: string): f64;
@external("env", "storageSetJson")
declare function __storageSetJson(key: string, text: string): bool;
@external("env", "storageGetJson")
declare function __storageGetJson(key: string): string;
@external("env", "systemFps")
declare function __systemFps(): f64;
@external("env", "systemVisible")
declare function __systemVisible(): bool;
@external("env", "systemFocused")
declare function __systemFocused(): bool;

@external("env", "hostPrint")
declare function __hostPrint(msg: string): void;
@external("env", "hostRandom")
declare function __hostRandom(min: f64, max: f64): f64;

export namespace Screen {
  export function clear(color: string): void { __screenClear(color); }
  export function fillRect(x: f64, y: f64, w: f64, h: f64, color: string): void { __screenFillRect(x, y, w, h, color); }
  export function fillCircle(x: f64, y: f64, r: f64, color: string): void { __screenFillCircle(x, y, r, color); }
  export function fillRound(x: f64, y: f64, w: f64, h: f64, roundness: f64, color: string): void { __screenFillRound(x, y, w, h, roundness, color); }
  export function fillTriangle(x1: f64, y1: f64, x2: f64, y2: f64, x3: f64, y3: f64, color: string): void { __screenFillTriangle(x1, y1, x2, y2, x3, y3, color); }
  export function drawLine(x1: f64, y1: f64, x2: f64, y2: f64, width: f64, color: string): void { __screenDrawLine(x1, y1, x2, y2, width, color); }
  export function drawText(text: string, x: f64, y: f64, size: f64, color: string): void { __screenDrawText(text, x, y, size, color); }
  export function drawSprite(id: string, x: f64, y: f64, size: f64): void { __screenDrawSprite(id, x, y, size); }
  export function drawSpritePart(id: string, sx: f64, sy: f64, sw: f64, sh: f64, x: f64, y: f64, w: f64, h: f64): void { __screenDrawSpritePart(id, sx, sy, sw, sh, x, y, w, h); }
  export function drawMap(id: string, x: f64, y: f64, w: f64, h: f64): void { __screenDrawMap(id, x, y, w, h); }
  export function drawRect(x: f64, y: f64, w: f64, h: f64, color: string): void { __screenDrawRect(x, y, w, h, color); }
  export function drawRound(x: f64, y: f64, w: f64, h: f64, roundness: f64, color: string): void { __screenDrawRound(x, y, w, h, roundness, color); }
  export function drawCircle(x: f64, y: f64, r: f64, color: string): void { __screenDrawArc(x, y, r, color); }
  export function textWidth(text: string, size: f64): f64 { return __screenTextWidth(text, size); }
  export function setFont(name: string): void { __screenSetFont(name); }
  export function setAlpha(alpha: f64): void { __screenSetAlpha(alpha); }
  export function setTranslation(x: f64, y: f64): void { __screenSetTranslation(x, y); }
  export function setScale(x: f64, y: f64): void { __screenSetScale(x, y); }
  export function setRotation(a: f64): void { __screenSetRotation(a); }
  export function setPixelated(on: bool): void { __screenSetPixelated(on); }
  export function drawTriangle(x1: f64, y1: f64, x2: f64, y2: f64, x3: f64, y3: f64, color: string): void { __screenDrawTriangle(x1, y1, x2, y2, x3, y3, color); }
  export function fillArc(x: f64, y: f64, r: f64, a1: f64, a2: f64, color: string): void { __screenFillArc(x, y, r, a1, a2, color); }
  export function drawArc(x: f64, y: f64, r: f64, a1: f64, a2: f64, color: string): void { __screenDrawArcRange(x, y, r, a1, a2, color); }
  export function drawTextOutline(text: string, x: f64, y: f64, size: f64, color: string): void { __screenDrawTextOutline(text, x, y, size, color); }
  export function loadFont(name: string): void { __screenLoadFont(name); }
  export function isFontReady(name: string): bool { return __screenFontReady(name); }
  export function setDrawAnchor(x: f64, y: f64): void { __screenSetDrawAnchor(x, y); }
  export function setBlending(mode: string): void { __screenSetBlending(mode); }
  export function setLineWidth(w: f64): void { __screenSetLineWidth(w); }
  export function setLinearGradient(x1: f64, y1: f64, x2: f64, y2: f64, c1: string, c2: string): void { __screenSetLinearGradient(x1, y1, x2, y2, c1, c2); }
  export function setRadialGradient(x: f64, y: f64, r: f64, c1: string, c2: string): void { __screenSetRadialGradient(x, y, r, c1, c2); }
  export function fillGradientRect(x: f64, y: f64, w: f64, h: f64): void { __screenFillGradientRect(x, y, w, h); }
  export function width(): f64 { return __screenWidth(); }
  export function height(): f64 { return __screenHeight(); }
  export function point(x: f64, y: f64): void { __screenPoint(x, y); }
  export function drawPolyline(color: string): void { __screenDrawPolyline(color); }
  export function drawPolygon(color: string): void { __screenDrawPolygon(color); }
  export function fillPolygon(color: string): void { __screenFillPolygon(color); }
  export function setLineDash(dash: f64, gap: f64 = 0): void { __screenSetLineDash(dash, gap); }
  export function setDrawRotation(a: f64): void { __screenSetDrawRotation(a); }
  export function setDrawScale(x: f64, y: f64): void { __screenSetDrawScale(x, y); }
  export function setColor(color: string): void { __screenSetColor(color); }
}
export namespace Key {
  export function held(name: string): bool { return __keyHeld(name); }
  export function hit(name: string): bool { return __keyHit(name); }
  export function released(name: string): bool { return __keyReleased(name); }
}
export namespace Mouse {
  export function x(): f64 { return __mouseX(); }
  export function y(): f64 { return __mouseY(); }
  export function held(): bool { return __mouseHeld(); }
  export function hit(): bool { return __mouseHit(); }
  export function simulate(x: f64, y: f64, click: bool): void { __mouseSimulate(x, y, click); }
  export function left(): bool { return __mouseLeft(); }
  export function right(): bool { return __mouseRight(); }
  export function middle(): bool { return __mouseMiddle(); }
  export function released(): bool { return __mouseReleased(); }
  export function wheel(): f64 { return __mouseWheel(); }
}
export namespace Audio {
  export function sfx(id: string): void { __playSound(id); }
  export function tune(id: string): void { __playMusic(id); }
  export function silence(): void { __silenceMusic(); }
  export function beep(sequence: string): void { __audioBeep(sequence); }
  export function stopMusic(): void { __audioStopMusic(); }
  export function play(id: string, volume: f64 = 1, pitch: f64 = 1, pan: f64 = 0): bool { return __audioPlay(id, volume, pitch, pan); }
  export function stopSound(): void { __audioStopSound(); }
  export function music(id: string, volume: f64 = 1): bool { return __audioMusic(id, volume); }
  export function cancelBeeps(): void { __audioCancelBeeps(); }
}
export namespace Sprites {
  export function width(id: string): f64 { return __spriteWidth(id); }
  export function height(id: string): f64 { return __spriteHeight(id); }
  export function ready(id: string): bool { return __spriteReady(id); }
  export function count(): i32 { return __spriteCount(); }
  export function name(index: i32): string { return __spriteName(index); }
}
export namespace Maps {
  export function create(id: string, w: i32, h: i32, bw: i32, bh: i32): void { __mapCreate(id, w, h, bw, bh); }
  export function draw(id: string, x: f64, y: f64, w: f64, h: f64): void { __screenDrawMap(id, x, y, w, h); }
  export function width(id: string): f64 { return __mapWidth(id); }
  export function height(id: string): f64 { return __mapHeight(id); }
  export function get(id: string, x: i32, y: i32): string { return __mapGet(id, x, y); }
  export function set(id: string, x: i32, y: i32, value: string): void { __mapSet(id, x, y, value); }
  export function blockWidth(id: string): f64 { return __mapBlockWidth(id); }
  export function blockHeight(id: string): f64 { return __mapBlockHeight(id); }
}
export namespace Storage {
  export function setNumber(key: string, value: f64): void { __storageSetNumber(key, value); }
  export function getNumber(key: string): f64 { return __storageGetNumber(key); }
  export function setString(key: string, value: string): void { __storageSetString(key, value); }
  export function getString(key: string): string { return __storageGetString(key); }
  export function setJson(key: string, json: string): bool { return __storageSetJson(key, json); }
  export function getJson(key: string): string { return __storageGetJson(key); }
}
export namespace Platform {
  export function name(): string { return __platformName(); }
  export function define(id: string, name: string, description: string = ""): void { __platformDefine(id, name, description); }
  export function unlock(id: string): bool { return __platformUnlock(id); }
  export function unlocked(id: string): bool { return __platformUnlocked(id); }
  export function clearAchievement(id: string): void { __platformClearAchievement(id); }
  export function stat(name: string): f64 { return __platformStat(name); }
  export function setStat(name: string, value: f64): void { __platformSetStat(name, value); }
  export function addStat(name: string, amount: f64 = 1): void { __platformAddStat(name, amount); }
  export function submitScore(board: string, score: f64): void { __platformSubmitScore(board, score); }
  export function scoreCount(board: string): i32 { return __platformScoreCount(board); }
  export function scoreName(board: string, index: i32): string { return __platformScoreName(board, index); }
  export function scoreValue(board: string, index: i32): f64 { return __platformScoreValue(board, index); }
  export function cloudSave(name: string, value: string): void { __platformCloudSave(name, value); }
  export function cloudLoad(name: string): string { return __platformCloudLoad(name); }
  export function cloudDelete(name: string): void { __platformCloudDelete(name); }
  export function userName(): string { return __platformUserName(); }
  export function userId(): string { return __platformUserId(); }
  export function setPresence(text: string): bool { return __platformSetPresence(text); }
  export function setPlayerName(name: string): void { __platformSetPlayerName(name); }
  export function achievementCount(): i32 { return __platformAchievementCount(); }
  export function achievementId(index: i32): string { return __platformAchievementId(index); }
  export function achievementName(index: i32): string { return __platformAchievementName(index); }
  export function achievementUnlocked(index: i32): bool { return __platformAchievementUnlocked(index); }
  export function openOverlay(what: string): bool { return __platformOpenOverlay(what); }
  export function showToasts(on: bool): void { __platformShowToasts(on); }
}
export namespace Html {
  export function show(name: string): void { __htmlShow(name); }
  export function hud(name: string): void { __htmlHud(name); }
  export function hide(name: string): void { __htmlHide(name); }
  export function send(name: string, text: string): void { __htmlSend(name, text); }
  export function receive(name: string): string { return __htmlReceive(name); }
  export function set(name: string, id: string, text: string): void { __htmlSet(name, id, text); }
  export function page(name: string, text: string): void { __htmlPage(name, text); }
}
export namespace Sounds {
  export function count(): i32 { return __soundCount(); }
  export function name(index: i32): string { return __soundName(index); }
}
export namespace Music {
  export function count(): i32 { return __musicCount(); }
  export function name(index: i32): string { return __musicName(index); }
}
export namespace Assets {
  export function count(): i32 { return __assetCount(); }
}
export namespace Touch {
  export function touching(): bool { return __touchTouching(); }
  export function count(): i32 { return __touchCount(); }
  export function x(): f64 { return __touchX(); }
  export function y(): f64 { return __touchY(); }
}
export namespace Gamepad {
  export function button(name: string): bool { return __gamepadButton(name); }
  export function value(name: string): f64 { return __gamepadValue(name); }
}
export namespace System {
  export function time(): f64 { return __systemTime(); }
  export function language(): string { return __systemLanguage(); }
  export function updateRate(): f64 { return __systemUpdateRate(); }
  export function platform(): string { return __systemPlatform(); }
  export function hasKeyboard(): bool { return __systemInput("keyboard"); }
  export function hasMouse(): bool { return __systemInput("mouse"); }
  export function hasTouch(): bool { return __systemInput("touch"); }
  export function hasGamepad(): bool { return __systemInput("gamepad"); }
  export function monitor(what: string): f64 { return __systemMonitor(what); }
  export function fps(): f64 { return __systemFps(); }
  export function visible(): bool { return __systemVisible(); }
  export function focused(): bool { return __systemFocused(); }
}

export function print(msg: string): void { __hostPrint(msg); }
export function random(min: f64, max: f64): f64 { return __hostRandom(min, max); }
export function clamp(v: f64, lo: f64, hi: f64): f64 { return v < lo ? lo : (v > hi ? hi : v); }
`;

const PRELUDE_LINE_COUNT = PRELUDE.split("\n").length - 1;

class AssemblyScriptCompiler {
  constructor(app) {
    this.asc = null;

    app.post("/compile-assemblyscript", express.json({ limit: "2mb" }), (req, res) => {
      this.handleCompile(req, res);
    });
  }

  async loadAsc() {
    if (!this.asc) this.asc = await import("assemblyscript/asc");
    return this.asc;
  }

  async handleCompile(req, res) {
    res.json(await this.compileSource(req.body && req.body.source));
  }

  async compileSource(userSource) {
    let asc;
    try {
      asc = await this.loadAsc();
    } catch (err) {
      return { ok: false, error: "AssemblyScript compiler unavailable on the server: " + err.message };
    }
    if (typeof userSource !== "string" || userSource.length === 0) return { ok: false, error: "No source provided" };
    if (userSource.length > 200000) return { ok: false, error: "Source too large" };

    const fullSource = PRELUDE + userSource;

    let result;
    try {
      result = await asc.compileString(fullSource, {
        optimize: true,
        runtime: "incremental",
        exportRuntime: true
      });
    } catch (err) {
      return { ok: false, error: "Compiler crashed: " + err.message };
    }

    if (result.error) {
      const errorText = result.stderr.toString();
      const errorMatch = /ERROR\s+\S+:\s*(.+?)\n[\s\S]*?in input\.ts\((\d+),(\d+)\)/.exec(errorText);
      const message = errorMatch ? errorMatch[1].trim() : result.error.message;
      const line = errorMatch ? Math.max(1, parseInt(errorMatch[2], 10) - PRELUDE_LINE_COUNT) : 0;
      const column = errorMatch ? parseInt(errorMatch[3], 10) : 0;
      return { ok: false, error: message, line: line, column: column };
    }

    return {
      ok: true,
      wasm: Buffer.from(result.binary).toString("base64"),
      prelude_lines: PRELUDE_LINE_COUNT
    };
  }
}

module.exports = AssemblyScriptCompiler;


# microStudio: TiberScript 1.1 Edition

A copy of microStudio, the free game engine and code editor made by Gilles Pommereuil, where every project is written in TiberScript 1.1.

TiberScript is a small language inspired by microScript. Its guides are in the docs folder: the TiberScript 1.1 Handbook and the TiberScript 1.1 Tutorial.

## Run it

* Install Node.js (https://nodejs.org)
* `cd server`
* `npm install`
* `npm start`
* Open `http://localhost:8081` in a browser

`npm run dev` instead of `npm start` also rebuilds the CoffeeScript sources while you work.

## What is in this edition

* The code editor, sprites, maps, sounds and music of microStudio
* TiberScript 1.1 as the one language: new projects, imports and exports are all TiberScript 1.1
* Export to HTML, a project zip, and the desktop and phone builds of microStudio
* The TiberScript 1.1 Test Lab in the examples folder: import it from the projects page to see every part of the language checked and running, with Tiber Bench on its last page to measure how fast this computer runs it
* Hollow Crown in the examples folder: a full game of three dungeon floors, a shop and a boss, made to show everything TiberScript 1.1 has, from every built in library to saves, sounds, music and maps
* Three small games in the examples folder to import and play or change: Star Dodger, Glass Breaker and Garden Snake
* Eleven built in libraries for TiberScript 1.1 in each project's Libraries panel
* Learn and Handbook in the main menu: the TiberScript 1.1 Tutorial and Handbook

## Configuration

`config.json` beside this file sets the port (8081, so it can run beside another microStudio on 8080) and runs the server as a standalone app on this computer. The original microStudio configuration options all work, as described in the microStudio repository.

## License

MIT, as microStudio itself: see LICENSE.txt.

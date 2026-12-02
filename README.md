# TiberScript 1.1 Runner

TiberScript 1.1 Runner is a game engine and code editor that runs on your own computer. You write games in TiberScript 1.1, a small and friendly language inspired by microScript, and you draw their sprites, maps, sounds and music in the same place.

It is built on microStudio, the free game engine made by Gilles Pommereuil, with TiberScript 1.1 as its one language. Everything runs locally: a small server on your computer, and the editor in your web browser. You need no account and no internet connection to make and play games.

![The code editor with Hollow Crown running beside its code](docs/images/editor.png)

## Contents

* [What you need](#what-you-need)
* [Install and run](#install-and-run)
* [Your first game](#your-first-game)
* [Learn TiberScript 1.1](#learn-tiberscript-11)
* [The examples](#the-examples)
* [Controllers](#controllers)
* [Share your game](#share-your-game)
* [Where your work is saved](#where-your-work-is-saved)
* [Settings](#settings)
* [Problems and fixes](#problems-and-fixes)
* [What is in this folder](#what-is-in-this-folder)
* [Work on the Runner itself](#work-on-the-runner-itself)
* [Credits](#credits)
* [License](#license)

## What you need

* A computer with Windows, macOS or Linux
* Node.js, from https://nodejs.org (the Runner is made and tested with Node.js 24)
* A current web browser: Chrome, Edge, Firefox or Safari
* About 300 MB of free disk space after the install

## Install and run

1. Get the Runner: clone this repository with Git, or download it as a ZIP from its GitHub page and unzip it.
2. Open a terminal in the Runner's folder: Terminal on macOS and Linux, Command Prompt on Windows. To open Command Prompt there, open the folder in File Explorer, type `cmd` in the address bar and press Enter.
3. Install it once:

   ```
   cd server
   npm install
   ```

4. Start it:

   ```
   npm start
   ```

5. Open http://localhost:8081 in your browser.

To stop the Runner, press Control and C in the terminal. To start it again later, open a terminal in the `server` folder and run `npm start`.

## Your first game

1. Click **Create Project** and give your game a name.
2. The **Code** tab opens with three empty functions:

   ```
   init() = function
   end

   update() = function
   end

   draw() = function
   end
   ```

   `init` runs once when the game starts, `update` runs 60 times a second to move things, and `draw` paints the screen.
3. Write a few lines in `draw`, for example:

   ```
   draw() = function
     screen.clear("#102040")
     screen.text("Hello!", 0, 0, 20, "#FFFFFF")
   end
   ```

4. The game runs beside the code and changes as you type. Use the **Sprites**, **Maps**, **Sounds** and **Music** tabs to make the art and sound of your game.

![The sprite editor](docs/images/sprites.png)

## Learn TiberScript 1.1

* **Learn** in the main menu opens the TiberScript 1.1 Tutorial: lessons that build up one step at a time, from your first line to a whole game.
* **Handbook** in the main menu opens the TiberScript 1.1 Handbook: every part of the language and its built in functions, with examples.
* The same two texts are in the `docs` folder as Markdown files, so you can read them on GitHub or offline.
* Each project's **Libraries** panel has eleven built in libraries for TiberScript 1.1 that you can add to a game in one click.

## The examples

The `examples` folder has five projects. To open one, click **Import Project** on the projects page and choose its ZIP file.

* **TiberScript-1.1-Test-Lab.zip**: every part of the language checked and running, page by page. Its last page is Tiber Bench, which measures how fast your computer runs TiberScript.
* **Hollow-Crown.zip**: a full game of three dungeon floors, a shop and a boss. It uses every built in library, saves, sounds, music and maps, so it is a good place to see how a bigger game is put together.
* **Star-Dodger.zip**, **Glass-Breaker.zip** and **Garden-Snake.zip**: three small games to play, read and change.

![Hollow Crown's title screen](docs/images/game-title.png)

![Hollow Crown in play](docs/images/game-play.png)

## Controllers

* Controllers that your browser sees work in every game: Xbox, PlayStation, 8BitDo and most other gamepads. Press a button once after the page opens, since browsers only show a controller after its first press.
* On a Mac, the Runner also reads the Nintendo Switch Pro Controller, Joy-Con and Joy-Con 2 directly. It builds two small helper programs for this the first time it starts, which needs Apple's command line tools (run `xcode-select --install` once if you do not have them). macOS may ask for permission to use Bluetooth or input devices.
* Keyboard, mouse and touch always work as well.

## Share your game

Open your project's **Publish** tab:

* **Export to HTML5** makes a ZIP of web files. Unzip it and open `index.html`, or upload it to a site that hosts web games, such as itch.io.
* **Build for Windows**, **Build for Linux** and **Build for Raspberry Pi** make desktop apps from any computer. **Build for macOS** makes an app for Apple Silicon Macs and is built on a Mac. The first build for each system downloads Electron (about 100 MB) once, so it needs an internet connection that one time.
* **Build for Windows (small)** makes a small app that opens the game in a Microsoft Edge app window. It needs no download.
* **Build for macOS (small)** makes a small Mac app that plays the game in the Mac's own web view. It is built on a Mac with Apple's command line tools.
* **Build for Android** makes an APK file. It needs the Android SDK from Android Studio and Java on your computer.

On the projects page, each project has an **Export** button that saves the whole project as one ZIP file, to back it up or give it to a friend, who can open it with **Import Project**.

## Where your work is saved

* Your projects are saved in the `files` folder, and your account and settings in the `data` folder, both inside the Runner's folder.
* Both folders are listed in `.gitignore`, so your games never go into Git by accident.
* To back up your work, copy those two folders. To move to a new version of the Runner, keep them and put them in the new version's folder.

## Settings

`config.json` in the Runner's folder holds the settings:

```
{
  "realm": "local",
  "standalone": true,
  "port": 8081,
  "dev_domain": "http://localhost:8081",
  "run_domain": "http://localhost:8081",
  "default_project_language": "tiberscript_v11"
}
```

* `port` is the port the Runner listens on. It is 8081, so the Runner can run beside another copy of microStudio on 8080. If you change it, change the two addresses below it to match.
* `standalone` runs the Runner as an app for one person on this computer.
* The other microStudio configuration options work as described in the microStudio repository.

## Problems and fixes

* **`npm` is not found**: install Node.js, then close the terminal and open a new one.
* **Windows says that running scripts is disabled**: this is PowerShell with the default Windows settings. Use Command Prompt instead, or type `npm.cmd` in place of `npm`.
* **The page does not open**: check that the terminal still shows the Runner running, and that you opened http://localhost:8081 (or the port in `config.json`).
* **The port is in use**: another program uses port 8081. Close it, or change the port in `config.json`. Starting a second copy of the Runner on the same port stops the first one.
* **No sound**: browsers only start sound after you click or press a key in the page.
* **A controller does nothing**: press one of its buttons while the game page is open.
* **`npm install` fails**: check your internet connection and run it again. If it still fails, delete the `server/node_modules` folder and run `npm install` once more.

## What is in this folder

* `server`: the Runner's server, run by `npm start`
* `static`: the editor and the game engine, including TiberScript 1.1, that run in the browser
* `templates`: the pages of the editor
* `docs`: the TiberScript 1.1 Tutorial and Handbook, and the pictures in this README
* `examples`: the example projects to import
* `config.json`: the settings
* `LICENSE.txt`: the MIT license

## Work on the Runner itself

* Run `npm run dev` in the `server` folder instead of `npm start` to rebuild the CoffeeScript sources while you work.
* TiberScript 1.1 is meant to stay as the Handbook describes it. When you change the engine, import the Test Lab and check that every page still passes.
* Bug reports and pull requests are welcome.

## Credits

* TiberScript, TiberScript 1.1 Runner, the Test Lab and the example games: TiberiusCreator
* microStudio, the engine and editor the Runner is built on: Gilles Pommereuil and the microStudio contributors
* The libraries in `server/node_modules` and `static/lib` keep their own licenses.

## License

MIT, like microStudio itself. See LICENSE.txt.

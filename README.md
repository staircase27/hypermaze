# README #

Welcome to the repository for Hypermaze by staircase (staircase27 on bitbucket)

### What is this repository for? ###

This is the repository for hypermaze. Hypermaze is a 3D maze like puzzle where you 
have to get a "string" through a "maze". For more explanations run the puzzle or
for information about hypermazes in general see 
http://www.astrolog.org/labyrnth/hypermaz.htm

### How do I get set up? ###

For details of building and installing hypermaze see the file INSTALL. This repo
contains the code for three programs. The three programs are:

* hypermaze - the actual puzzle and the default program to build
* scriptedit - a scripteditor for making scripted levels (mainly used for tutorials)
* test - a test program that is the starting block for making a level file generator

### Contribution guidelines ###

This is a project by staircase and is open source under the GLP2 licence. I am not
actively looking for contributions at this time but if people find interesting bugs
and want to fix them then I would be grateful if you could send me the code to be
included in the official version. I will of course acknowledge you on the changelog.

For anything else please contact me on the address below.

### Who do I talk to? ###

This code is by staircase ([staircase@darkfieldgames.com](mailto:staircase@darkfieldgames.com))

## Play in your web browser

You need Python 3.7 or newer, git, GNU make and [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) (the port was made with 5.0.7, on Linux). Set `EMSDK` if emsdk is not in your home folder. The browser changes are in `web_build/browser.patch`, and are applied to a copy. The first build downloads the Irrlicht source from GitHub, so it needs an internet connection.

```sh
python3 play_local.py
```

Your browser opens the game. Press Ctrl+C in the terminal to stop it. The first run builds the browser version into `web/`. Later runs start straight away.

**Controls:** Arrow keys and Page Up/Page Down move the string. Comma and period select segments. U undoes. F1 opens help.

Opening and saving level files is turned off in the browser version.

To build the browser version again, run `make -f web.mk web`. `make -f web.mk play` does the same as `play_local.py`. To use another port, add `--port 9000`.

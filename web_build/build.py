#!/usr/bin/env python3
"""Compile Hypermaze to WebAssembly, into web/.

Needs git, GNU make and Emscripten. The port was made with Emscripten 5.0.7 on
Linux. The first build also needs an internet connection, to fetch the
third-party source below from GitHub. Emscripten is found through EMSDK, then PATH, then ~/emsdk.
Install it from https://emscripten.org/docs/getting_started/downloads.html

The game source is copied to build/web and patched there. Your checkout is not
modified.
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "web"
STAGE = ROOT / "build/web"
GAME = STAGE / "game"
IRRLICHT = STAGE / "irrlicht"
# Third-party source, fetched at exactly these commits.
IRRLICHT_SOURCE = ("https://github.com/DarkFieldGames/irrlicht-web.git", "a6a94b611d4b65f26530144c6c4a6bc559b0b29b")


def publish(source, target):
    """Copy a file so that an interrupted build never leaves half of one."""
    target.parent.mkdir(parents=True, exist_ok=True)
    partial = target.with_name(target.name + ".partial")
    shutil.copyfile(source, partial)
    os.replace(partial, target)


def publish_folder(source, target):
    for path in sorted(source.rglob("*")):
        if path.is_file():
            publish(path, target / path.relative_to(source))


def find_emscripten():
    folders = []
    if os.environ.get("EMSDK"):
        folders.append(Path(os.environ["EMSDK"]) / "upstream/emscripten")
    if shutil.which("em++"):
        folders.append(Path(shutil.which("em++")).resolve().parent)
    folders.append(Path.home() / "emsdk/upstream/emscripten")
    for folder in folders:
        if (folder / "em++").is_file():
            return folder
    sys.exit("Emscripten was not found. Install emsdk, then set EMSDK to its folder.\n"
             "https://emscripten.org/docs/getting_started/downloads.html")


def run(command, cwd=None, env=None):
    command = [str(part) for part in command]
    print(" ".join(command), flush=True)
    try:
        subprocess.run(command, cwd=cwd, env=env, check=True)
    except subprocess.CalledProcessError as error:
        sys.exit(f"{Path(command[0]).name} failed with exit code {error.returncode}.")


def apply_patch(name, folder):
    # Without the ceiling, git would resolve the patch against this repository.
    env = dict(os.environ, GIT_CEILING_DIRECTORIES=str(folder.parent))
    run(["git", "apply", "--whitespace=nowarn", HERE / name], cwd=folder, env=env)


def fetch(source, folder):
    """Download one commit. Git checks that the content matches the commit id."""
    url, commit = source
    marker = folder / ".git/fetched-commit"
    if marker.is_file() and marker.read_text() == commit:
        return
    partial = folder.with_name(folder.name + ".partial")
    shutil.rmtree(partial, ignore_errors=True)
    run(["git", "init", "-q", partial])
    run(["git", "fetch", "-q", "--depth", "1", url, commit], cwd=partial)
    run(["git", "checkout", "-q", commit], cwd=partial)
    (partial / ".git/fetched-commit").write_text(commit)
    shutil.rmtree(folder, ignore_errors=True)
    partial.rename(folder)


def stage_sources():
    # Third-party source is kept between builds, so only the first one is slow.
    shutil.rmtree(GAME, ignore_errors=True)
    GAME.mkdir(parents=True)
    for name in (
        "config", "irrlicht", "levels", "src",
    ):
        source = ROOT / name
        if source.is_dir():
            shutil.copytree(source, GAME / name)
        else:
            shutil.copyfile(source, GAME / name)
    apply_patch("browser.patch", GAME)
    fetch(IRRLICHT_SOURCE, IRRLICHT)


def main():
    emscripten = find_emscripten()
    for tool in ("git", "make"):
        if not shutil.which(tool):
            sys.exit(f"{tool} was not found. Install it and try again.")
    stage_sources()

    run([sys.executable, IRRLICHT / "web/build.py"])

    built = STAGE / "output"
    shutil.rmtree(built, ignore_errors=True)
    built.mkdir()
    command = [emscripten / "em++", "-w", f"-I{IRRLICHT}/include", f"-I{IRRLICHT}/web",
               IRRLICHT / "lib/Web/libIrrlicht.a",
               "-O2", "-std=c++11", "-sUSE_SDL=1", "-sALLOW_MEMORY_GROWTH=1", "-sASYNCIFY=1",
               "-sASYNCIFY_STACK_SIZE=262144", "-sSTACK_SIZE=1048576"]
    for folder in ("core", "hypermaze", "irrshared"):
        command += sorted((GAME / "src" / folder).glob("*.cc"))
    command += [GAME / "src/irrshared/iMyCamera.cpp"]
    command += [GAME / "src/shared" / name for name in ("bufhypio.cc", "irrhypioimp.cc", "sound.cc")]
    command += ["-DIRRLICHT", "-DIOSTREAM", "-DUNIX", '-DDATADIR="/data"', '-DSYSTEMCONFDIR="/data/config/"']
    for folder in ("irrlicht", "levels", "config"):
        command += ["--preload-file", f"{GAME / folder}@/data/{folder}"]
    run(command + ["-o", built / "index.js"])

    publish_folder(HERE / "page", OUT)
    for name in ("index.js", "index.data", "index.wasm"):
        publish(built / name, OUT / name)
    print("Built web/")


if __name__ == "__main__":
    main()

# Browser version. The game itself is built with CMake, which generates
# its own Makefile, so use: make -f web.mk play
PYTHON ?= python3

.PHONY: web play

# Build the browser version into web/.
web:
	$(PYTHON) web_build/build.py

# Play it locally, building first if there is no build yet.
play:
	$(PYTHON) play_local.py

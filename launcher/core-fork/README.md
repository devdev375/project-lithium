# Project Lithium Launcher — Core engine fork

This directory is built from the upstream Core Launcher source at commit
`0b04224e3acb07738e1d77abbfdfd81f5920f691`.

The build workflow checks out that exact upstream revision, applies the Project Lithium
branding patch, runs the upstream test suite, and publishes a standalone Windows x64
launcher. The Core hosting/launch engine, server pool, backend setup, settings, logs,
islands and profile-transfer pages remain upstream implementations.

## Data compatibility

The branded build intentionally keeps Core's existing data directory
(`%LOCALAPPDATA%\Core-Launcher`) so a user's existing build selection, backend,
servers and settings are not discarded. Its single-instance mutex is renamed so the
Lithium app can be tested separately. Do not run both apps against the same backend
at the same time.

## License and attribution

Core Launcher is licensed under GNU GPL v3.0. This derivative must remain GPL-3.0
and ship the complete corresponding source and license. See `LICENSE` in the
upstream source checkout. This project is an independent community project and is
not affiliated with or endorsed by Epic Games.

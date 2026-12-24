# Widget Studio

Live wallpapers and desktop widgets for Linux and Windows, customised in a visual editor.

![The editor](docs/screenshot.jpg)

## Features

- **15 wallpaper types:** gradient, image, folder slideshow, video, web page/HTML, album cover, audio spectrum, aurora, silk waves, nebula, synthwave, connected particles, starfield, snow/rain/cherry blossom/fireflies, and matrix rain. You can also keep your current wallpaper and only use the widgets.
- **Adjustments:** brightness, contrast, saturation, hue, blur, vignette, mouse parallax, and an overlay of rain, snow, cherry blossom or fireflies on any wallpaper.
- **11 widgets with 34 ready-made styles:** music player, clock, date, weekday, text/quote, visualizer, weather, to-do, system, calendar and image. Drag them into place, then change the font, colours, size, rotation and glass panel.
- **Layouts and palettes:** replace or recolour every widget in one click while the wallpaper stays the same.
- **Presets:** 12 built in. Save your own, and export or import them as JSON files.
- **English and Vietnamese:** switch the language in Settings. Translations live in `src/shared/i18n.js`.
- **Light on resources:** FPS limit, lower effect resolution, and automatic pausing behind fullscreen windows or on battery. Heavy videos get a lighter copy (screen size, 900p or 720p; needs `ffmpeg`), and the original file is left alone.

## Install

Packages are on the Releases page.

### Windows 10/11 (64-bit)

Run `widget-studio-setup-<version>.exe`. The installer is not signed, so SmartScreen shows a warning: choose **More info → Run anyway**.

The wallpaper sits behind the desktop icons; the widgets sit above the icons and below every other window. With [ffmpeg](https://ffmpeg.org) on the PATH, the app makes lighter copies of videos. Without it, the original file is played, which uses more video memory.

### Ubuntu/Debian (X11)

```bash
sudo apt install ./widget-studio_<version>_amd64.deb
```

## Run from source

Needs Node.js 22 or later. On Linux it also needs an X11 session (tested on Ubuntu with GNOME 46) and:

```bash
sudo apt install playerctl pulseaudio-utils x11-utils python3 ffmpeg
```

Then:

```bash
npm install
npm start
```

On Ubuntu 24.04 and later, run `npm run setup:sandbox` once first. It uses `sudo` to set the permissions of Electron's sandbox.

The wallpaper keeps running when you close the editor. Reopen it or quit from the tray icon. Settings are stored in `~/.config/widget-studio/config.json` on Linux and `%APPDATA%\widget-studio\config.json` on Windows.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run dist` | Builds the `.deb` |
| `npm run dist:win` | Builds the Windows installer (on Windows) |

The `Windows` workflow on GitHub Actions builds the installer and tries it on a real Windows desktop.

## Wallpaper collection

40 videos are backed up in this repo's `wallpapers` release, and their presets are in `presets/`. To restore them on another machine, quit the app and run:

```bash
gh auth login
npm run wallpapers
```

The videos belong to their creators and are for personal use only. Keep this repo private, or delete that release before making it public.

## Network use

The app only goes online for features that need it: the weather widget sends the city you enter to [Open-Meteo](https://open-meteo.com), a web wallpaper loads the page you choose, and cover art is loaded from the address the music player provides.

## Limitations

- Wayland is not supported.
- On Linux, desktop icons only stay above the wallpaper on GNOME (Desktop Icons NG extension).
- All monitors share one wallpaper, and widgets only appear on the primary monitor.
- Some websites refuse to be embedded and cannot be used as a wallpaper.
- Wallpaper Engine wallpapers cannot be imported.

## Project structure

- `src/shared/schema.js`: declares every wallpaper, widget and option. The editor is generated from it.
- `src/stage/`: drawing code shared by the desktop and the preview.
- `src/studio/`: the editor.
- `src/main/`: windows, music, audio, system readings and saved settings.
- `src/main/platform/`: the parts that differ between Linux and Windows.

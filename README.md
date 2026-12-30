# claude-code-project

Animated short films rendered in a headless browser with three.js, then assembled with ffmpeg.

| Folder | Film |
| --- | --- |
| `orange_cafe` | Orange café |
| `ali_maryam` | Love story, first 3D version |
| `ali_maryam_blocky` | Same story, blocky toy style |
| `ali_maryam_popup` | Same story, paper pop-up book (latest version: v2) |
| `ali_maryam_knit` | Same story, knitted world |
| `popup_end` | Test of the pop-up ending that turns into real footage |

Each film folder has the scene code, `build_audio.py` (sound mix and lip-sync timeline), `render.js` (frames)
and a compose script (captions and final MP4).

## Not in this repository

It is public, so photos, real footage, voice recordings, some text that names family members,
and the finished films are left out. A fresh clone therefore cannot rebuild the films without those files.

## Setup

Run `npm install` in `orange_cafe`, then link `node_modules` from the other folders to `../orange_cafe/node_modules`.
Rendering also needs Playwright with Chromium, Python 3 and ffmpeg.

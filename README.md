# AI Games

Jocuri 3D în browser: modele din Blender sau Tripo, afișate cu Three.js (WebGL).

## Pornire

```powershell
npm install
npm run dev
```

## Structură

- `src/` – codul jocului
- `blender/` – fișierele sursă `.blend`
- `public/models/` – modelele exportate ca `.glb`
- `public/music/` – muzica; autorii și licențele sunt în [CREDITS.md](CREDITS.md)
- `public/voices/` – vocile, înregistrate cu `npm run dev` la http://localhost:5173/voci.html
- `tools/` – scripturi pentru Blender
- `.mcp.json` – conexiunea Claude Code la Blender

## Blender MCP

Instalarea add-on-ului, cu Blender închis:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\setup-blender-mcp.ps1
```

Blender trebuie să fie deschis când Claude lucrează în el. Serverul folosește portul local 9876.

## Tripo

Cheia API se introduce în Blender: **Edit → Preferences → Add-ons → MCP for Blender**.
Nu pune cheia în fișierele proiectului.

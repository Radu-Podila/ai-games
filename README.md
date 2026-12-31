# AI Games

Jocuri 3D în browser: modele din Blender sau Tripo, afișate cu Three.js (WebGL).

## Pornire

```powershell
npm install
npm run dev
```

## Publicare

Jocul e la https://nexti.ro/ai/. Fiecare push pe `main` îl publică singur, în câteva minute:
[deploy.yml](.github/workflows/deploy.yml) construiește imaginea din [Dockerfile](Dockerfile)
și scrie versiunea nouă în repo-ul `gitops-stargate`, de unde o instalează Argo CD.
Modificările care ating doar `blender/`, `tools/` sau fișiere `.md` nu pornesc publicarea.

Jocul e servit de sub `/ai/`, deci fișierele din `public/` se cer cu
`import.meta.env.BASE_URL` în față, nu cu `/` simplu.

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

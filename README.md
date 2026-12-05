# Home Planner

Plan furniture layouts on a to-scale floor plan of your home.

- Draw walls (with thickness) by clicking corners and typing exact lengths, or create a rectangular room from its inside measurements.
- Add doors (with swing arcs) and rooms (name + area).
- Build a library of furniture: rectangle, round/oval, L- and U-shapes, with clearance zones.
- Place, drag, snap and rotate furniture. See distances to walls, overlap and blocked-clearance warnings.
- Several layout options per home (tabs, duplicate), undo/redo, autosave, PNG and to-scale PDF export.

## Run locally

```bash
npm install
npm run dev:local   # no Firebase needed; data stays in this browser's localStorage
npm test            # geometry unit tests
```

## Shortcuts

| Key | Action |
|---|---|
| V / W / D / A (or 1–4) | Select · Walls · Door · Room tool |
| Type digits + Enter | Exact length for the wall being drawn |
| Shift (while drawing) | Free angle (otherwise 15° steps) |
| Enter / Esc / double-click | Finish drawing |
| R / Shift+R | Rotate selected object ±90° |
| Arrows / Shift+Arrows | Nudge 1 cm / 10 cm |
| ⌘D | Duplicate object |
| ⌘Z / ⌘⇧Z | Undo / redo |
| Delete | Delete selection |
| F | Zoom to fit |
| Space + drag, or drag empty space | Pan · mouse wheel zooms |

## Firebase setup (for the real, synced app)

1. Create a Firebase project. Enable **Authentication → Google** and **Firestore**.
2. Add a Web app and copy its config into `.env.local` (see `.env.example`).
3. Deploy the rules: `npx firebase-tools deploy --only firestore:rules --project <id>`.
4. In Authentication → Settings → Authorized domains, add `<github-user>.github.io`.
5. In the GitHub repo, set the four `VITE_FIREBASE_*` values as Actions **variables**, and set Pages to deploy from GitHub Actions.

Data model: `users/{uid}/homes/{homeId}` (name + blueprint), `users/{uid}/homes/{homeId}/layouts/{id}`, `users/{uid}/library/{id}`. All lengths are in cm.

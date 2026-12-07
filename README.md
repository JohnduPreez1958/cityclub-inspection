# City Club Premises Inspection – own website version

Runs on Netlify with its own storage (Netlify Blobs). No Claude account needed –
staff sign in with their name and a team PIN.

## Folders
- public/            the app (index.html, icon, manifest)
- netlify/functions/ api.mjs – saves inspections and photos
- netlify.toml, package.json – Netlify settings

## Setup (once)
1. GitHub → New repository "cityclub-inspection" → "uploading an existing file"
   → drag in everything from this folder → Commit.
2. Netlify → Add new site → Import an existing project → GitHub → pick the repo → Deploy.
3. Netlify → Site configuration → Environment variables → add:
   - TEAM_PIN = PIN for inspectors/managers (can edit)
   - VIEW_PIN = optional PIN for look-only access
   Then Deploys → Trigger deploy → Deploy site.
4. Site configuration → Change site name → e.g. cityclubinspection

To change a PIN (e.g. when staff leave): edit the variable, then Trigger deploy.

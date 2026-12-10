# Our Christmas Wrapped 2026

React + Vite + Supabase. Public site at `/`, password-protected editor at `/admin`.

## 1. Supabase (free tier is enough)
1. Create a project at supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql` (safe to run again).
3. Authentication > Sign In / Providers > Email: turn OFF "Allow new users to sign up".
4. Authentication > Users > Add user: your email and a strong password (tick auto-confirm). This is your only admin login.
5. Project Settings > API: copy the Project URL and the `anon public` key.

## 2. Run locally (optional)
```
cp .env.example .env     # paste the two values
npm install
npm run dev              # open http://localhost:5173/admin, sign in, upload, Publish
```
Without a `.env` the public page still opens with the built-in default text, and `/admin` tells you which variables are missing.

## 3. GitHub
```
git init && git add . && git commit -m "Christmas Wrapped"
git branch -M main
git remote add origin https://github.com/YOU/winter-experience.git
git push -u origin main
```

## 4. Vercel
1. vercel.com > Add New > Project > import the GitHub repo (Vite is auto-detected).
2. Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. You get `https://<name>.vercel.app` immediately. Share that link with Eunice.

`vercel.json` rewrites every path to `index.html`, so opening `/admin` directly or refreshing it works.

## 5. Your own domain (winterexperience.com)
Buy the name at a registrar (Namecheap, Cloudflare, etc.; Vercel can sell it too), then Vercel > Project > Settings > Domains > add it and follow the DNS instructions. If it is taken, pick a variation such as winterexperience.love.

## Using the editor
Go to `/admin`, sign in, upload photos and songs, assign them to slides, write the letter. Changes autosave to a private draft. Tap **Preview** to test, then **Publish** to update what Eunice sees. Use **Download backup** regularly.

## Project map
| File | Purpose |
| --- | --- |
| `src/main.jsx` | Entry point. `/admin*` renders the editor, everything else the public page (reads the `live` row). |
| `src/Experience.jsx` | The 10-slide winter experience, music player and photo slideshow. |
| `src/Snow.jsx` | Canvas snowfall. Move the pointer to blow the flakes, tap to scatter them. |
| `src/Admin.jsx` | Login, draft autosave, uploads, ordering, preview, publish, backup. |
| `src/content.js` | Content model, defaults and `merge()`. |
| `src/supabase.js` | Supabase client built from the `VITE_` variables. |
| `supabase/schema.sql` | `site_content` table (rows `draft` and `live`), RLS policies, `media` bucket. |

## Privacy notes
- The anon key is meant to be public. It can only read the published copy; writing needs your login (enforced by Row Level Security).
- Uploaded files use unguessable URLs but are technically public links, because the public page must load them. Do not upload anything you would not want a link-holder to see. Unpublished drafts are not exposed.
- Only use music you have the right to use.
- Editing the default text (timeline moments, character blurbs) is done in `src/content.js` and `src/Experience.jsx`.

## Troubleshooting
- **"Save failed" or "Publish" errors:** the SQL was not run, or you are not signed in as the admin user.
- **Upload rejected:** the bucket allows JPG, PNG, WebP and common audio types up to 30 MB per file.
- **Music does not start on the first slide:** browsers block autoplay until a tap. The "Open your Christmas gift" button starts it.

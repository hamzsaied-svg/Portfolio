# Hamza Sayed Mahmoud — 3D Designer Portfolio

Interactive bilingual (Arabic / English) 3D Design & Architectural Visualization portfolio for **Hamza Sayed Mahmoud** (Cairo, Egypt — Information Systems Student).

## Features
- **15 Animated Portfolio Cards** with 3D pointer tilt and category filtering.
- **Interactive 360° Viewer** for every render (Panorama 360° seamless wrap + Spatial 360° Turntable orbit, zoom, auto-rotate, keyboard navigation).
- **Scroll-Assembling 3D Segmented Snowman** (12 parts that converge smoothly as you scroll down the page + manual controls + 360° drag rotation, alongside the original Blender source `blender/snowman.blend` and `assets/models/snowman.glb`).
- **Bilingual AR / EN Switcher**: Arabic uses `Merienda` + `Cairo`, English uses `Cormorant Garamond` + `Outfit`.
- **Direct Social & Contact Links**: LinkedIn, Instagram, Email, plus Developer credit (**Mind Fastar — CEO MOHAMED KAREM**, `+201140351196`).

## Deploying to GitHub Pages
This project uses pure HTML, CSS, and vanilla JavaScript with relative paths (`.nojekyll` included), so no build step is needed:

```bash
cd hamza-portfolio
git init
git add .
git commit -m "Initial Hamza Sayed Mahmoud 3D Portfolio"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

Then in GitHub:
1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch `main` and folder `/ (root)`, then click **Save**.
4. Your live website will be published at `https://<USERNAME>.github.io/<REPO_NAME>/`.

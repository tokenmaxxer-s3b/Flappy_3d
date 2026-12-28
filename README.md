# Flappy Duck

A polished 3D Flappy Bird game that runs in any modern browser — phone, tablet, or desktop.
Built with three.js (vendored locally, so it works offline). All graphics and sounds are
generated in code; there are no external assets or network dependencies.

## Play

Tap / click / press **Space** to flap. Fly through the pipe gaps, don't hit the pipes or the ground.
The pipes get faster and the gaps get tighter as your score grows.

Features: stylized water shader with rolling vertex waves, analytic wave normals, fine ripple
normal map and Fresnel sky reflections; warm sun with soft real-time shadows (duck and pipes on
water and pipes); image-based lighting from a procedural sky; ACES tone mapping; glossy PBR
pipes with soft foam rings and gentle bobbing; layered fogged mountains; drifting volumetric-
style clouds; duck squash-and-stretch, velocity pitch and wing flaps; feather/droplet particles,
splash and celebration rings; camera smoothing, screen shake and hit-stop on impact; glassmorphic
mute toggle; medal tiers (Bronze/Silver/Gold); rising-pitch combo scoring sounds; haptics and a
persistent high score. All assets are generated in code — no external files.

Two difficulty modes: **Normal** and **Easy** (wider gaps, slower pipes, floatier physics,
forgiving hitbox). Pick a mode on the start screen; the choice is remembered.

## Run locally

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server
```

## Host on GitHub Pages (play from your phone)

1. Push this repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **`main`**, folder **`/ (root)`**, and click **Save**.
5. After a minute, open `https://<your-username>.github.io/<repo>/` on your phone.

You can also add it to your phone's home screen for fullscreen, app-like play.

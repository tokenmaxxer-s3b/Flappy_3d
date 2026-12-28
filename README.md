# Flappy 3D

A polished 3D Flappy Bird game that runs in any modern browser — phone, tablet, or desktop.
Built with three.js (vendored locally, so it works offline). All graphics and sounds are
generated in code; there are no external assets or network dependencies.

## Play

Tap / click / press **Space** to flap. Fly through the pipe gaps, don't hit the pipes or the ground.
The pipes get faster and the gaps get tighter as your score grows.

Features: 3D bird with animated wings, parallax clouds and sky, particle effects, screen shake,
synthesised sound effects with a mute button, haptic feedback on supported phones, and a
persistent high score.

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

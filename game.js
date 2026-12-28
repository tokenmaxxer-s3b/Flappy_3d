(() => {
  'use strict';

  const CFG = {
    birdR: 0.42,
    pipeR: 1.15,
    waterY: -4,
    ceilY: 12,
    spawnZ: -78,
    firstPipeZ: -48,
    despawnZ: 16,
    dyingGravity: 24,
  };

  const MODES = {
    normal: { speed: 13, maxSpeed: 23, growth: 0.35, gap: 3.6, minGap: 2.7, gapShrink: 0.03, spacing: 21, gravity: 24, flapV: 8.4, hitR: 0.42 },
    easy: { speed: 9, maxSpeed: 14, growth: 0.2, gap: 5.6, minGap: 4.6, gapShrink: 0.02, spacing: 26, gravity: 20, flapV: 8.0, hitR: 0.3 },
  };

  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'),
    menu: $('menu'),
    over: $('over'),
    menuBest: $('menuBest'),
    finalScore: $('finalScore'),
    bestScore: $('bestScore'),
    newBest: $('newBest'),
    overMode: $('overMode'),
    mute: $('mute'),
    modeSwitch: $('modeSwitch'),
    modeNormal: $('modeNormal'),
    modeEasy: $('modeEasy'),
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  $('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe4f2fc, 50, 160);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 3.2, 9);

  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x2a4a5a, 0.45));
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sunLight.position.set(-30, 35, -40);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x9ec8ff, 0.35);
  fillLight.position.set(20, 10, 30);
  scene.add(fillLight);

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeSkyTexture() {
    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const stops = [
      { t: 0.0, c: [38, 100, 198] },
      { t: 0.42, c: [112, 176, 238] },
      { t: 0.7, c: [180, 218, 248] },
      { t: 1.0, c: [228, 242, 252] },
    ];
    const sample = (t) => {
      let i = 0;
      while (i < stops.length - 2 && t > stops[i + 1].t) i++;
      const a = stops[i];
      const b = stops[i + 1];
      const f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
      return [
        a.c[0] + (b.c[0] - a.c[0]) * f,
        a.c[1] + (b.c[1] - a.c[1]) * f,
        a.c[2] + (b.c[2] - a.c[2]) * f,
      ];
    };
    for (let y = 0; y < h; y++) {
      const col = sample(y / (h - 1));
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = (Math.random() - 0.5) * 3;
        img.data[i] = col[0] + n;
        img.data[i + 1] = col[1] + n;
        img.data[i + 2] = col[2] + n;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const skyTex = makeSkyTexture();
  scene.background = skyTex;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(skyTex).texture;
  pmrem.dispose();

  function makeGlowTexture(inner, mid) {
    return canvasTex(128, 128, (g, w, h) => {
      const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grd.addColorStop(0, inner);
      grd.addColorStop(0.3, mid);
      grd.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    });
  }
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,252,235,1)', 'rgba(255,244,200,0.9)'),
    transparent: true, depthWrite: false, fog: false,
  }));
  sunCore.scale.set(13, 13, 1);
  sunCore.position.set(-20, 22, -75);
  scene.add(sunCore);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,246,210,0.55)', 'rgba(255,240,180,0.25)'),
    transparent: true, depthWrite: false, fog: false,
  }));
  sunHalo.scale.set(44, 44, 1);
  sunHalo.position.copy(sunCore.position);
  scene.add(sunHalo);

  function makeWaterNormalTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const waves = [
      { fx: 2, fy: 1, a: 1.0, p: 0.0 },
      { fx: -1, fy: 3, a: 0.7, p: 1.7 },
      { fx: 4, fy: -2, a: 0.45, p: 4.2 },
      { fx: 3, fy: 5, a: 0.3, p: 2.4 },
      { fx: -6, fy: 2, a: 0.22, p: 5.1 },
      { fx: 8, fy: 7, a: 0.12, p: 0.8 },
    ];
    const S = 5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let dx = 0;
        let dy = 0;
        for (const wv of waves) {
          const arg = (2 * Math.PI * (wv.fx * x + wv.fy * y)) / size + wv.p;
          const cs = Math.cos(arg);
          dx += wv.a * ((2 * Math.PI * wv.fx) / size) * cs;
          dy += wv.a * ((2 * Math.PI * wv.fy) / size) * cs;
        }
        let nx = -dx * S;
        let ny = -dy * S;
        let nz = 1;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx /= len;
        ny /= len;
        nz /= len;
        const i = (y * size + x) * 4;
        img.data[i] = (nx * 0.5 + 0.5) * 255;
        img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
        img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(48, 48);
    return t;
  }
  const waterNormalTex = makeWaterNormalTexture();

  const pipeTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3fae5a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#49c465';
    g.fillRect(0, h * 0.3, w, h * 0.4);
    g.fillStyle = '#358f4c';
    g.fillRect(0, 0, w, h * 0.08);
    g.fillRect(0, h * 0.92, w, h * 0.08);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(w * 0.18, 0, w * 0.1, h);
  });
  pipeTex.wrapS = pipeTex.wrapT = THREE.RepeatWrapping;

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshStandardMaterial({
      color: 0x0e5a78,
      roughness: 0.12,
      metalness: 0.0,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      envMapIntensity: 1.25,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = CFG.waterY;
  scene.add(water);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x86b89b, roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const hh = 6 + Math.random() * 5;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(10 + Math.random() * 10, hh, 24), hillMat);
    hill.position.set(-45 + i * 15 + Math.random() * 6, CFG.waterY + hh / 2 - 1.2, -92 - Math.random() * 8);
    scene.add(hill);
  }

  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
  for (let i = 0; i < 9; i++) {
    const cl = new THREE.Group();
    const n = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(cloudGeo, cloudMat);
      s.position.set(j * 1.3 - n * 0.6, Math.random() * 0.5, Math.random() * 0.8);
      const sc = 0.8 + Math.random() * 0.8;
      s.scale.set(sc * 1.5, sc * 0.75, sc);
      cl.add(s);
    }
    cl.position.set((Math.random() - 0.5) * 50, 8 + Math.random() * 10, -20 - Math.random() * 70);
    cl.userData.speed = 1.2 + Math.random() * 2;
    scene.add(cl);
    clouds.push(cl);
  }

  function buildBird() {
    const g = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.35, metalness: 0.05, envMapIntensity: 0.7 });
    const darkYellow = new THREE.MeshStandardMaterial({ color: 0xf0b429, roughness: 0.4, envMapIntensity: 0.7 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.4, envMapIntensity: 0.6 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const black = new THREE.MeshBasicMaterial({ color: 0x1a1a2a });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 18), yellow);
    body.scale.set(1, 0.92, 1.18);
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), yellow);
    head.position.set(0, 0.34, -0.38);
    g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.38, 16), orange);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.3, -0.82);
    g.add(beak);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), white);
      eye.position.set(0.17 * s, 0.48, -0.6);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), black);
      pupil.position.set(0.17 * s, 0.48, -0.71);
      g.add(pupil);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12), darkYellow);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.18, 0.68);
    g.add(tail);

    const wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(0.48 * s, 0.12, 0.05);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), darkYellow);
      wing.scale.set(0.85, 0.16, 0.55);
      wing.position.set(0.28 * s, 0, 0.05);
      pivot.add(wing);
      g.add(pivot);
      wings.push({ pivot, s });
    }

    for (const s of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), orange);
      foot.position.set(0.18 * s, -0.5, -0.05);
      g.add(foot);
    }

    scene.add(g);
    return { group: g, wings };
  }
  const bird = buildBird();

  const shadowTex = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(0,20,30,0.55)');
    grd.addColorStop(1, 'rgba(0,20,30,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
  const birdShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  birdShadow.rotation.x = -Math.PI / 2;
  birdShadow.visible = false;
  scene.add(birdShadow);

  const pipes = [];
  const pipeGeo = new THREE.CylinderGeometry(CFG.pipeR, CFG.pipeR, 1, 24);
  const pipeMat = new THREE.MeshPhysicalMaterial({
    map: pipeTex, roughness: 0.3, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.25, envMapIntensity: 1.0,
  });
  const rimGeo = new THREE.TorusGeometry(CFG.pipeR + 0.03, 0.13, 12, 36);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2e9e4f, emissive: 0x144d28, roughness: 0.4 });
  const foamGeo = new THREE.TorusGeometry(CFG.pipeR + 0.28, 0.09, 8, 32);
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });

  let mode = localStorage.getItem('flappy3d.mode') === 'easy' ? 'easy' : 'normal';
  let state = 'MENU';
  let score = 0;
  let best = parseInt(localStorage.getItem('flappy3d.best') || '0', 10) || 0;
  let vy = 0;
  let flapTimer = 0;
  let dyingTime = 0;
  let restartLock = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let camY = 3.2;
  let time = 0;

  function currentSpeed() {
    const m = MODES[mode];
    return Math.min(m.speed + score * m.growth, m.maxSpeed);
  }
  function currentGap() {
    const m = MODES[mode];
    return Math.max(m.gap - score * m.gapShrink, m.minGap);
  }

  function spawnPipe(z) {
    const gap = currentGap();
    const center = 0.6 + Math.random() * 4.6;
    const gapBottom = center - gap / 2;
    const gapTop = center + gap / 2;
    const g = new THREE.Group();

    const hB = Math.max(gapBottom - CFG.waterY, 0.5);
    const bottom = new THREE.Mesh(pipeGeo, pipeMat);
    bottom.scale.y = hB;
    bottom.position.y = CFG.waterY + hB / 2;
    g.add(bottom);

    const hT = 42;
    const top = new THREE.Mesh(pipeGeo, pipeMat);
    top.scale.y = hT;
    top.position.y = gapTop + hT / 2;
    g.add(top);

    const rimB = new THREE.Mesh(rimGeo, rimMat);
    rimB.rotation.x = Math.PI / 2;
    rimB.position.y = gapBottom;
    g.add(rimB);
    const rimT = new THREE.Mesh(rimGeo, rimMat);
    rimT.rotation.x = Math.PI / 2;
    rimT.position.y = gapTop;
    g.add(rimT);

    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.rotation.x = Math.PI / 2;
    foam.position.y = CFG.waterY + 0.04;
    g.add(foam);

    g.position.z = z;
    g.userData = { gapBottom, gapTop, scored: false };
    scene.add(g);
    pipes.push(g);
  }

  function clearPipes() {
    for (const p of pipes) scene.remove(p);
    pipes.length = 0;
  }

  const particles = [];
  const pGeo = new THREE.SphereGeometry(0.09, 6, 6);
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    m.visible = false;
    scene.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, max: 1 });
  }

  function burst(pos, count, colors, speed) {
    let spawned = 0;
    for (const p of particles) {
      if (spawned >= count) break;
      if (p.life > 0) continue;
      spawned++;
      p.mesh.visible = true;
      p.mesh.position.copy(pos);
      p.mesh.position.x += (Math.random() - 0.5) * 0.4;
      p.mesh.position.y += (Math.random() - 0.5) * 0.4;
      p.mesh.position.z += (Math.random() - 0.5) * 0.4;
      p.mesh.material.color.set(colors[(Math.random() * colors.length) | 0]);
      p.mesh.material.opacity = 1;
      p.mesh.scale.setScalar(1);
      p.vel.set(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.9 + 1,
        (Math.random() - 0.5) * speed
      );
      p.life = p.max = 0.45 + Math.random() * 0.5;
    }
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 13 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = p.life / p.max;
      p.mesh.scale.setScalar(0.4 + 0.6 * (p.life / p.max));
    }
  }

  let actx = null;
  let muted = localStorage.getItem('flappy3d.muted') === '1';

  function initAudio() {
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        actx = null;
      }
    }
    if (actx && actx.state === 'suspended') actx.resume();
  }

  function blip(f0, f1, dur, type, vol, delay) {
    if (!actx || muted) return;
    const t0 = actx.currentTime + (delay || 0);
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(actx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function sfxFlap() {
    blip(260, 540, 0.09, 'square', 0.05);
  }
  function sfxScore() {
    blip(660, 660, 0.08, 'triangle', 0.14);
    blip(990, 990, 0.14, 'triangle', 0.14, 0.09);
  }
  function sfxHit() {
    if (!actx || muted) return;
    const dur = 0.3;
    const buf = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const f = actx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 600;
    const g = actx.createGain();
    g.gain.value = 0.3;
    src.connect(f);
    f.connect(g);
    g.connect(actx.destination);
    src.start();
    blip(150, 40, 0.3, 'sawtooth', 0.12);
  }
  function sfxSplash() {
    if (!actx || muted) return;
    const dur = 0.4;
    const buf = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const f = actx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 900;
    const g = actx.createGain();
    g.gain.value = 0.22;
    src.connect(f);
    f.connect(g);
    g.connect(actx.destination);
    src.start();
  }

  function vibrate(p) {
    if (navigator.vibrate) navigator.vibrate(p);
  }

  function updateMuteIcon() {
    ui.mute.textContent = muted ? '🔇' : '🔊';
  }
  function updateModeUI() {
    ui.modeNormal.classList.toggle('active', mode === 'normal');
    ui.modeEasy.classList.toggle('active', mode === 'easy');
  }
  function setMode(m) {
    mode = m;
    localStorage.setItem('flappy3d.mode', m);
    updateModeUI();
  }
  updateMuteIcon();
  updateModeUI();
  ui.menuBest.textContent = best;
  ui.bestScore.textContent = best;

  ui.mute.addEventListener('click', (e) => {
    e.stopPropagation();
    muted = !muted;
    localStorage.setItem('flappy3d.muted', muted ? '1' : '0');
    updateMuteIcon();
    if (!muted) {
      initAudio();
      sfxScore();
    }
  });
  ui.mute.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.modeSwitch.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.modeNormal.addEventListener('click', () => setMode('normal'));
  ui.modeEasy.addEventListener('click', () => setMode('easy'));

  function setScoreUI() {
    ui.score.textContent = score;
    ui.score.classList.remove('pop');
    void ui.score.offsetWidth;
    ui.score.classList.add('pop');
  }

  function startGame() {
    score = 0;
    ui.score.textContent = '0';
    ui.score.classList.add('visible');
    clearPipes();
    bird.group.position.set(0, 2, 0);
    bird.group.rotation.set(0, 0, 0);
    vy = MODES[mode].flapV;
    flapTimer = 0.3;
    spawnPipe(CFG.firstPipeZ);
    state = 'PLAYING';
    ui.menu.classList.add('hidden');
    ui.over.classList.add('hidden');
    initAudio();
    sfxFlap();
    vibrate(8);
  }

  function crash(cause) {
    if (state !== 'PLAYING') return;
    state = 'DYING';
    dyingTime = 0;
    shakeTime = 0.5;
    shakeMag = 0.35;
    if (cause === 'water') {
      sfxSplash();
      vibrate([20, 30, 60]);
      burst(new THREE.Vector3(0, CFG.waterY + 0.2, 0), 24, [0xffffff, 0xbfe8ff, 0x7fc4e8], 6);
    } else {
      sfxHit();
      vibrate([30, 40, 90]);
      burst(bird.group.position, 26, [0xff8c1a, 0xffd23f, 0xff5a3c, 0x999999], 7);
      burst(bird.group.position, 10, [0xffffff, 0xfff2cc], 4);
    }
  }

  function gameOver() {
    state = 'GAMEOVER';
    const isBest = score > best;
    if (isBest) {
      best = score;
      localStorage.setItem('flappy3d.best', String(best));
    }
    ui.finalScore.textContent = score;
    ui.bestScore.textContent = best;
    ui.menuBest.textContent = best;
    ui.overMode.textContent = mode === 'easy' ? 'EASY MODE' : 'NORMAL MODE';
    ui.newBest.classList.toggle('hidden', !isBest);
    ui.over.classList.remove('hidden');
    restartLock = performance.now() + 650;
  }

  function flap() {
    initAudio();
    if (state === 'MENU') {
      startGame();
      return;
    }
    if (state === 'PLAYING') {
      vy = MODES[mode].flapV;
      flapTimer = 0.3;
      sfxFlap();
      vibrate(8);
      burst(bird.group.position, 5, [0xffffff, 0xeaf6ff], 2.5);
    } else if (state === 'GAMEOVER' && performance.now() > restartLock) {
      startGame();
    }
  }

  window.addEventListener('pointerdown', (e) => {
    if (e.target === ui.mute) return;
    flap();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') {
      e.preventDefault();
      flap();
    }
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();

  function updateBirdVisual(dt) {
    let amp;
    let speed;
    if (state === 'MENU') {
      amp = 0.35;
      speed = 6;
      flapTimer = 0;
    } else if (flapTimer > 0) {
      flapTimer -= dt;
      amp = 0.9;
      speed = 32;
    } else {
      amp = 0.12;
      speed = 5;
    }
    const w = Math.sin(time * speed) * amp;
    for (const { pivot, s } of bird.wings) pivot.rotation.z = w * s;
  }

  function update(dt) {
    time += dt;

    waterNormalTex.offset.x = (waterNormalTex.offset.x + dt * 0.008) % 1;
    const flow = state === 'PLAYING' ? currentSpeed() * 0.0015 : 0;
    waterNormalTex.offset.y = (waterNormalTex.offset.y + dt * (0.012 + flow)) % 1;

    for (const cl of clouds) {
      cl.position.z += cl.userData.speed * dt;
      if (cl.position.z > 25) {
        cl.position.z = -95;
        cl.position.x = (Math.random() - 0.5) * 50;
        cl.position.y = 8 + Math.random() * 10;
      }
    }
    updateParticles(dt);

    if (state === 'MENU') {
      bird.group.position.y = 2 + Math.sin(time * 2) * 0.25;
      bird.group.rotation.x = Math.sin(time * 2) * 0.08;
      camY += (3.4 - camY) * Math.min(1, dt * 3);
      camera.position.x = Math.sin(time * 0.25) * 1.4;
      birdShadow.visible = false;
    } else if (state === 'PLAYING') {
      birdShadow.visible = true;
      camera.position.x += (0 - camera.position.x) * Math.min(1, dt * 3);
      const m = MODES[mode];
      vy -= m.gravity * dt;
      const b = bird.group.position;
      b.y += vy * dt;
      if (b.y > CFG.ceilY) {
        b.y = CFG.ceilY;
        vy = Math.min(vy, 0);
      }
      const targetRot = Math.max(-0.55, Math.min(0.65, vy * 0.07));
      bird.group.rotation.x += (targetRot - bird.group.rotation.x) * Math.min(1, dt * 8);

      const speed = currentSpeed();

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.position.z += speed * dt;
        const ud = p.userData;

        if (!ud.scored && p.position.z - CFG.pipeR > CFG.birdR) {
          ud.scored = true;
          score++;
          setScoreUI();
          sfxScore();
          burst(
            new THREE.Vector3(0, (ud.gapBottom + ud.gapTop) / 2, 0),
            12,
            [0xffd23f, 0xfff2cc, 0xffb02e],
            5
          );
        }

        const hitR = m.hitR;
        if (Math.abs(p.position.z) < CFG.pipeR + hitR) {
          const b2 = bird.group.position;
          if (b2.y - hitR < ud.gapBottom || b2.y + hitR > ud.gapTop) crash('pipe');
        }

        if (p.position.z > CFG.despawnZ) {
          scene.remove(p);
          pipes.splice(i, 1);
        }
      }

      if (state === 'PLAYING') {
        const last = pipes[pipes.length - 1];
        if (!last || last.position.z > CFG.spawnZ + m.spacing) spawnPipe(CFG.spawnZ);
        if (bird.group.position.y - m.hitR <= CFG.waterY) {
          bird.group.position.y = CFG.waterY + m.hitR;
          crash('water');
        }
      }
      camY += (2.6 + bird.group.position.y * 0.35 - camY) * Math.min(1, dt * 3);
    } else if (state === 'DYING') {
      birdShadow.visible = true;
      dyingTime += dt;
      vy -= CFG.dyingGravity * dt;
      const b = bird.group.position;
      b.y += vy * dt;
      bird.group.rotation.z += dt * 7;
      if (b.y - CFG.birdR <= CFG.waterY || dyingTime > 1.6) {
        b.y = Math.max(b.y, CFG.waterY + CFG.birdR);
        gameOver();
      }
    } else if (state === 'GAMEOVER') {
      birdShadow.visible = true;
    }

    if (birdShadow.visible) {
      const b = bird.group.position;
      const hAbove = Math.max(0, b.y - CFG.waterY);
      birdShadow.position.set(b.x, CFG.waterY + 0.05, b.z);
      const s = 0.8 + hAbove * 0.12;
      birdShadow.scale.set(s, s, s);
      birdShadow.material.opacity = Math.max(0.05, 0.4 - hAbove * 0.025);
    }

    let sx = 0;
    let sy = 0;
    if (shakeTime > 0) {
      shakeTime -= dt;
      sx = (Math.random() - 0.5) * shakeMag;
      sy = (Math.random() - 0.5) * shakeMag;
    }
    camera.position.y = camY + sy;
    camera.position.z = 9;
    if (state !== 'MENU') camera.position.x += sx;
    const lookY = state === 'MENU' ? 2.4 : bird.group.position.y * 0.55 + 1.1;
    camera.lookAt(0, lookY, -12);

    updateBirdVisual(dt);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    update(dt);
    renderer.render(scene, camera);
  }
  animate();
})();

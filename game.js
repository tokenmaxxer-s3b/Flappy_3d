/* Flappy 3D — a polished 3D flappy bird built with three.js.
   All visuals and sounds are generated in code: no external assets. */
(() => {
  'use strict';

  // ===== Config =====
  const CFG = {
    gravity: 24,
    flapV: 8.4,
    birdR: 0.42,
    pipeR: 1.15,
    groundY: -4,
    ceilY: 12,
    spawnZ: -78,
    firstPipeZ: -48,
    despawnZ: 16,
    baseSpeed: 13,
    maxSpeed: 23,
    baseGap: 3.6,
    minGap: 2.7,
    spacing: 21,
  };

  // ===== DOM =====
  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'),
    menu: $('menu'),
    over: $('over'),
    menuBest: $('menuBest'),
    finalScore: $('finalScore'),
    bestScore: $('bestScore'),
    newBest: $('newBest'),
    mute: $('mute'),
  };

  // ===== Renderer / Scene =====
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  $('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe8ff, 38, 105);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 3.2, 9);

  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x4a7a4a, 0.95));
  const sunLight = new THREE.DirectionalLight(0xfff2d8, 1.15);
  sunLight.position.set(-12, 20, 8);
  scene.add(sunLight);

  // ===== Canvas-generated textures (no image assets) =====
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    return new THREE.CanvasTexture(c);
  }

  scene.background = canvasTex(16, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2f7fef');
    grd.addColorStop(0.55, '#8ec9ff');
    grd.addColorStop(1, '#eaf6ff');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });

  const sunTex = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,250,220,1)');
    grd.addColorStop(0.25, 'rgba(255,240,180,0.9)');
    grd.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTex, transparent: true, depthWrite: false, fog: false,
  }));
  sunSprite.scale.set(22, 22, 1);
  sunSprite.position.set(-20, 22, -75);
  scene.add(sunSprite);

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

  const groundTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#4da653';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#459a4b';
    g.fillRect(0, 0, w, h / 2);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, h / 2 - 2, w, 2);
  });
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(24, 24);

  // ===== World: ground, hills, clouds =====
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = CFG.groundY;
  scene.add(ground);

  const hillMat = new THREE.MeshBasicMaterial({ color: 0xa9d4b7 });
  for (let i = 0; i < 7; i++) {
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(10 + Math.random() * 10, 6 + Math.random() * 5, 24),
      hillMat
    );
    hill.position.set(-45 + i * 15 + Math.random() * 6, CFG.groundY, -92 - Math.random() * 8);
    scene.add(hill);
  }

  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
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

  // ===== Bird (built from primitives) =====
  function buildBird() {
    const g = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.55 });
    const darkYellow = new THREE.MeshStandardMaterial({ color: 0xf0b429, roughness: 0.55 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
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

  // ===== Pipes =====
  const pipes = [];
  const pipeGeo = new THREE.CylinderGeometry(CFG.pipeR, CFG.pipeR, 1, 24);
  const pipeMat = new THREE.MeshStandardMaterial({ map: pipeTex, roughness: 0.45, metalness: 0.05 });
  const rimGeo = new THREE.TorusGeometry(CFG.pipeR + 0.03, 0.13, 12, 36);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2e9e4f, emissive: 0x144d28, roughness: 0.4 });

  function currentSpeed() {
    return Math.min(CFG.baseSpeed + score * 0.35, CFG.maxSpeed);
  }
  function currentGap() {
    return Math.max(CFG.baseGap - score * 0.03, CFG.minGap);
  }

  function spawnPipe(z) {
    const gap = currentGap();
    const center = 0.6 + Math.random() * 4.6;
    const gapBottom = center - gap / 2;
    const gapTop = center + gap / 2;
    const g = new THREE.Group();

    const hB = Math.max(gapBottom - CFG.groundY, 0.5);
    const bottom = new THREE.Mesh(pipeGeo, pipeMat);
    bottom.scale.y = hB;
    bottom.position.y = CFG.groundY + hB / 2;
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

    g.position.z = z;
    g.userData = { gapBottom, gapTop, scored: false };
    scene.add(g);
    pipes.push(g);
  }

  function clearPipes() {
    for (const p of pipes) scene.remove(p);
    pipes.length = 0;
  }

  // ===== Particle pool =====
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

  // ===== Audio (synthesised with WebAudio, no sound files) =====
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

  function vibrate(p) {
    if (navigator.vibrate) navigator.vibrate(p);
  }

  function updateMuteIcon() {
    ui.mute.textContent = muted ? '🔇' : '🔊';
  }
  updateMuteIcon();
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

  // ===== Game state =====
  let state = 'MENU'; // MENU | PLAYING | DYING | GAMEOVER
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

  ui.menuBest.textContent = best;
  ui.bestScore.textContent = best;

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
    vy = CFG.flapV;
    flapTimer = 0.3;
    spawnPipe(CFG.firstPipeZ);
    state = 'PLAYING';
    ui.menu.classList.add('hidden');
    ui.over.classList.add('hidden');
    initAudio();
    sfxFlap();
    vibrate(8);
  }

  function crash() {
    if (state !== 'PLAYING') return;
    state = 'DYING';
    dyingTime = 0;
    sfxHit();
    vibrate([30, 40, 90]);
    shakeTime = 0.5;
    shakeMag = 0.35;
    burst(bird.group.position, 26, [0xff8c1a, 0xffd23f, 0xff5a3c, 0x999999], 7);
    burst(bird.group.position, 10, [0xffffff, 0xfff2cc], 4);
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
      vy = CFG.flapV;
      flapTimer = 0.3;
      sfxFlap();
      vibrate(8);
      burst(bird.group.position, 5, [0xffffff, 0xeaf6ff], 2.5);
    } else if (state === 'GAMEOVER' && performance.now() > restartLock) {
      startGame();
    }
  }

  // ===== Input =====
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

  // ===== Update loop =====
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
    } else if (state === 'PLAYING') {
      camera.position.x += (0 - camera.position.x) * Math.min(1, dt * 3);
      vy -= CFG.gravity * dt;
      const b = bird.group.position;
      b.y += vy * dt;
      if (b.y > CFG.ceilY) {
        b.y = CFG.ceilY;
        vy = Math.min(vy, 0);
      }
      const targetRot = Math.max(-0.55, Math.min(0.65, vy * 0.07));
      bird.group.rotation.x += (targetRot - bird.group.rotation.x) * Math.min(1, dt * 8);

      const speed = currentSpeed();
      groundTex.offset.y += speed * dt * 0.048;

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

        if (Math.abs(p.position.z) < CFG.pipeR + CFG.birdR) {
          const b2 = bird.group.position;
          if (b2.y - CFG.birdR < ud.gapBottom || b2.y + CFG.birdR > ud.gapTop) crash();
        }

        if (p.position.z > CFG.despawnZ) {
          scene.remove(p);
          pipes.splice(i, 1);
        }
      }

      if (state === 'PLAYING') {
        const last = pipes[pipes.length - 1];
        if (!last || last.position.z > CFG.spawnZ + CFG.spacing) spawnPipe(CFG.spawnZ);
        if (bird.group.position.y - CFG.birdR <= CFG.groundY) {
          bird.group.position.y = CFG.groundY + CFG.birdR;
          crash();
        }
      }
      camY += (2.6 + bird.group.position.y * 0.35 - camY) * Math.min(1, dt * 3);
    } else if (state === 'DYING') {
      dyingTime += dt;
      vy -= CFG.gravity * dt;
      const b = bird.group.position;
      b.y += vy * dt;
      bird.group.rotation.z += dt * 7;
      if (b.y - CFG.birdR <= CFG.groundY || dyingTime > 1.6) {
        b.y = Math.max(b.y, CFG.groundY + CFG.birdR);
        gameOver();
      }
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

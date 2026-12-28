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
    iconSound: $('iconSound'),
    iconMuted: $('iconMuted'),
    medal: $('medal'),
    medalLabel: $('medalLabel'),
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe4f2fc, 45, 150);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 3.2, 9);

  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x2a4a5a, 0.4));
  const sunLight = new THREE.DirectionalLight(0xffe9c4, 2.6);
  sunLight.position.set(-16, 26, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;
  sunLight.target.position.set(0, 0, -6);
  scene.add(sunLight);
  scene.add(sunLight.target);
  const fillLight = new THREE.DirectionalLight(0x9ec8ff, 0.3);
  fillLight.position.set(20, 10, 30);
  scene.add(fillLight);

  function canvasTex(w, h, draw, srgb) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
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
    g.fillStyle = '#45bb60';
    g.fillRect(0, h * 0.3, w, h * 0.4);
    g.fillStyle = '#379a50';
    g.fillRect(0, 0, w, h * 0.06);
    g.fillRect(0, h * 0.94, w, h * 0.06);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(w * 0.18, 0, w * 0.08, h);
  });
  pipeTex.wrapS = pipeTex.wrapT = THREE.RepeatWrapping;

  const foamTex = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0)');
    grd.addColorStop(0.72, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.88, 'rgba(255,255,255,0.25)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });

  const waterTime = { value: 0 };
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e5a78,
    roughness: 0.16,
    metalness: 0.05,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.4, 0.4),
    envMapIntensity: 1.25,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        varying float vWaveH;
        void waterWave(vec2 p, out float h, out vec2 g) {
          h = 0.0;
          g = vec2(0.0);
          float ph;
          ph = dot(p, vec2(0.35, 0.0)) + uTime * 1.1;
          h += 0.16 * sin(ph); g += 0.16 * cos(ph) * vec2(0.35, 0.0);
          ph = dot(p, vec2(0.12, 0.28)) - uTime * 0.9;
          h += 0.14 * sin(ph); g += 0.14 * cos(ph) * vec2(0.12, 0.28);
          ph = dot(p, vec2(0.5, 0.5)) + uTime * 1.6;
          h += 0.07 * sin(ph); g += 0.07 * cos(ph) * vec2(0.5, 0.5);
          ph = dot(p, vec2(0.72, -0.54)) - uTime * 2.1;
          h += 0.04 * sin(ph); g += 0.04 * cos(ph) * vec2(0.72, -0.54);
        }
      `)
      .replace('#include <beginnormal_vertex>', `
        float wh; vec2 wg;
        waterWave(position.xy, wh, wg);
        vec3 objectNormal = normalize(vec3(-wg.x, -wg.y, 1.0));
      `)
      .replace('#include <begin_vertex>', `
        float wh2; vec2 wg2;
        waterWave(position.xy, wh2, wg2);
        vec3 transformed = vec3(position);
        transformed.z += wh2;
        vWaveH = wh2;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vWaveH;
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.55, 0.62), clamp(vWaveH * 1.5 + 0.25, 0.0, 1.0) * 0.30);
      `);
  };
  waterMat.customProgramCacheKey = () => 'duck-water-v1';

  const water = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 180, 180), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = CFG.waterY;
  water.receiveShadow = true;
  scene.add(water);

  function addMountains(zBase, color, count) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
    for (let i = 0; i < count; i++) {
      const hh = 7 + Math.random() * 6;
      const m = new THREE.Mesh(new THREE.ConeGeometry(9 + Math.random() * 9, hh, 20), mat);
      m.position.set(-50 + i * (100 / count) + Math.random() * 6, CFG.waterY + hh / 2 - 1.5, zBase - Math.random() * 10);
      scene.add(m);
    }
  }
  addMountains(-82, 0x86b89b, 6);
  addMountains(-104, 0x9db8c9, 7);

  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
  for (let i = 0; i < 8; i++) {
    const cl = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const s = new THREE.Mesh(cloudGeo, cloudMat);
      s.position.set(j * 1.25 - n * 0.55, Math.random() * 0.6, Math.random() * 0.9);
      const sc = 0.9 + Math.random() * 0.9;
      s.scale.set(sc * 1.5, sc * 0.8, sc);
      cl.add(s);
    }
    const baseY = 8 + Math.random() * 10;
    cl.position.set((Math.random() - 0.5) * 50, baseY, -20 - Math.random() * 70);
    cl.userData.speed = 0.6 + Math.random() * 1.2;
    cl.userData.baseY = baseY;
    cl.userData.phase = Math.random() * Math.PI * 2;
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

    g.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(g);
    return { group: g, wings };
  }
  const bird = buildBird();

  const pipes = [];
  const pipeGeo = new THREE.CylinderGeometry(CFG.pipeR, CFG.pipeR, 1, 24);
  const pipeMat = new THREE.MeshStandardMaterial({ map: pipeTex, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.2 });
  const rimGeo = new THREE.TorusGeometry(CFG.pipeR + 0.03, 0.13, 12, 36);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2e9e4f, roughness: 0.3, metalness: 0.5, envMapIntensity: 1.1 });
  const foamGeo = new THREE.CircleGeometry(CFG.pipeR + 0.55, 32);
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false });

  function spawnPipe(z) {
    const gap = currentGap();
    const center = 0.6 + Math.random() * 4.6;
    const gapBottom = center - gap / 2;
    const gapTop = center + gap / 2;
    const g = new THREE.Group();

    const bottomGroup = new THREE.Group();
    const hB = Math.max(gapBottom - CFG.waterY, 0.5);
    const bottom = new THREE.Mesh(pipeGeo, pipeMat);
    bottom.scale.y = hB;
    bottom.position.y = CFG.waterY + hB / 2;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    bottomGroup.add(bottom);

    const rimB = new THREE.Mesh(rimGeo, rimMat);
    rimB.rotation.x = Math.PI / 2;
    rimB.position.y = gapBottom;
    bottomGroup.add(rimB);

    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = CFG.waterY + 0.06;
    bottomGroup.add(foam);

    bottomGroup.userData.phase = Math.random() * Math.PI * 2;
    g.add(bottomGroup);

    const hT = 42;
    const top = new THREE.Mesh(pipeGeo, pipeMat);
    top.scale.y = hT;
    top.position.y = gapTop + hT / 2;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const rimT = new THREE.Mesh(rimGeo, rimMat);
    rimT.rotation.x = Math.PI / 2;
    rimT.position.y = gapTop;
    g.add(rimT);

    g.position.z = z;
    g.userData = { gapBottom, gapTop, scored: false, bottomGroup };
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

  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.42, 0.55, 40);
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    rings.push({ mesh, life: 0, max: 0.6, from: 1, to: 4 });
  }

  function spawnRing(pos, color, flat, from, to, dur) {
    let r = rings[0];
    for (const cand of rings) {
      if (cand.life <= 0) {
        r = cand;
        break;
      }
    }
    r.mesh.visible = true;
    r.mesh.position.copy(pos);
    r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    r.mesh.material.color.set(color);
    r.mesh.material.opacity = 0.7;
    r.mesh.scale.set(from, from, from);
    r.life = r.max = dur;
    r.from = from;
    r.to = to;
  }

  function updateRings(dt) {
    for (const r of rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.max;
      const s = r.from + (r.to - r.from) * t;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = 0.7 * (1 - t);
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

  function noiseBurst(dur, filterType, freq, vol) {
    if (!actx || muted) return;
    const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const f = actx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = actx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(actx.destination);
    src.start();
  }

  function sfxFlap() {
    noiseBurst(0.07, 'bandpass', 1400, 0.08);
    blip(260, 540, 0.09, 'square', 0.05);
  }
  function sfxScore(combo) {
    const base = 420 + Math.min(combo, 20) * 20;
    blip(base, base, 0.07, 'triangle', 0.14);
    blip(base * 1.5, base * 1.5, 0.12, 'triangle', 0.14, 0.07);
  }
  function sfxHit() {
    noiseBurst(0.3, 'lowpass', 600, 0.3);
    blip(150, 40, 0.3, 'sawtooth', 0.12);
  }
  function sfxSplash() {
    noiseBurst(0.4, 'highpass', 900, 0.22);
    blip(320, 90, 0.25, 'sine', 0.08);
  }

  function vibrate(p) {
    if (navigator.vibrate) navigator.vibrate(p);
  }

  function updateMuteIcon() {
    ui.iconSound.style.display = muted ? 'none' : 'block';
    ui.iconMuted.style.display = muted ? 'block' : 'none';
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

  let mode = localStorage.getItem('flappy3d.mode') === 'easy' ? 'easy' : 'normal';
  let state = 'MENU';
  let score = 0;
  let best = parseInt(localStorage.getItem('flappy3d.best') || '0', 10) || 0;
  let vy = 0;
  let flapTimer = 0;
  let squash = 0;
  let nearWater = false;
  let dyingTime = 0;
  let restartLock = 0;
  let hitStop = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let camY = 3.2;
  let lookYSmooth = 2.4;
  let time = 0;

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
      sfxScore(1);
    }
  });
  ui.mute.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.modeSwitch.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.modeNormal.addEventListener('click', () => setMode('normal'));
  ui.modeEasy.addEventListener('click', () => setMode('easy'));

  function currentSpeed() {
    const m = MODES[mode];
    return Math.min(m.speed + score * m.growth, m.maxSpeed);
  }
  function currentGap() {
    const m = MODES[mode];
    return Math.max(m.gap - score * m.gapShrink, m.minGap);
  }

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
    bird.group.scale.set(1, 1, 1);
    vy = MODES[mode].flapV;
    flapTimer = 0.3;
    squash = 0;
    nearWater = false;
    hitStop = 0;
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
    hitStop = 0.09;
    shakeTime = 0.4;
    shakeMag = 0.3;
    if (cause === 'water') {
      sfxSplash();
      vibrate([20, 30, 60]);
      burst(new THREE.Vector3(0, CFG.waterY + 0.2, 0), 24, [0xffffff, 0xbfe8ff, 0x7fc4e8], 6);
      spawnRing(new THREE.Vector3(0, CFG.waterY + 0.06, 0), 0xffffff, true, 0.6, 4.5, 0.8);
    } else {
      sfxHit();
      vibrate([30, 40, 90]);
      burst(bird.group.position, 26, [0xff8c1a, 0xffd23f, 0xff5a3c, 0x999999], 7);
      burst(bird.group.position, 10, [0xffffff, 0xfff2cc], 4);
    }
  }

  function medalFor(s) {
    if (s >= 25) return 'gold';
    if (s >= 12) return 'silver';
    if (s >= 5) return 'bronze';
    return null;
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
    const tier = medalFor(score);
    ui.medal.classList.remove('gold', 'silver', 'bronze');
    if (tier) {
      ui.medal.classList.add(tier);
      ui.medalLabel.textContent = tier.toUpperCase();
      ui.medal.classList.remove('hidden');
    } else {
      ui.medal.classList.add('hidden');
    }
    ui.newBest.classList.toggle('hidden', !isBest);
    ui.over.classList.remove('hidden');
    restartLock = performance.now() + 450;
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
      squash = 1;
      sfxFlap();
      vibrate(8);
      burst(bird.group.position, 6, [0xffd23f, 0xfff2cc, 0xffffff], 3);
      if (bird.group.position.y < CFG.waterY + 3) {
        burst(bird.group.position, 4, [0xffffff, 0xbfe8ff], 3);
      }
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

    squash = Math.max(0, squash - dt / 0.18);
    const sy = 1 + 0.22 * squash;
    const sxz = 1 - 0.12 * squash;
    bird.group.scale.set(sxz, sy, sxz);
  }

  function update(dt) {
    time += dt;
    waterTime.value = time;
    waterNormalTex.offset.x = (waterNormalTex.offset.x + dt * 0.008) % 1;
    const flow = state === 'PLAYING' ? currentSpeed() * 0.0015 : 0;
    waterNormalTex.offset.y = (waterNormalTex.offset.y + dt * (0.012 + flow)) % 1;

    for (const cl of clouds) {
      cl.position.z += cl.userData.speed * dt;
      cl.position.y = cl.userData.baseY + Math.sin(time * 0.3 + cl.userData.phase) * 0.4;
      if (cl.position.z > 25) {
        cl.position.z = -95;
        cl.position.x = (Math.random() - 0.5) * 50;
        cl.userData.baseY = 8 + Math.random() * 10;
      }
    }
    updateParticles(dt);
    updateRings(dt);

    for (const p of pipes) {
      const bg = p.userData.bottomGroup;
      if (bg) bg.position.y = Math.sin(time * 1.4 + bg.userData.phase) * 0.06;
    }

    if (state === 'MENU') {
      bird.group.position.y = 2 + Math.sin(time * 2) * 0.25;
      bird.group.rotation.x = Math.sin(time * 2) * 0.08;
      camY += (3.4 - camY) * Math.min(1, dt * 3);
      camera.position.x = Math.sin(time * 0.25) * 1.4;
      lookYSmooth += (2.4 - lookYSmooth) * Math.min(1, dt * 4);
    } else if (state === 'PLAYING') {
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
      bird.group.rotation.x += (targetRot - bird.group.rotation.x) * Math.min(1, dt * 10);

      const speed = currentSpeed();

      if (vy < 0 && b.y - m.hitR < CFG.waterY + 1.1 && !nearWater) {
        nearWater = true;
        spawnRing(new THREE.Vector3(b.x, CFG.waterY + 0.06, b.z), 0xffffff, true, 0.6, 3.2, 0.7);
        burst(new THREE.Vector3(b.x, CFG.waterY + 0.15, b.z), 8, [0xffffff, 0xbfe8ff, 0x7fc4e8], 4);
      }
      if (b.y > CFG.waterY + 2.6) nearWater = false;

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.position.z += speed * dt;
        const ud = p.userData;

        if (!ud.scored && p.position.z - CFG.pipeR > CFG.birdR) {
          ud.scored = true;
          score++;
          setScoreUI();
          sfxScore(score);
          const gy = (ud.gapBottom + ud.gapTop) / 2;
          burst(new THREE.Vector3(0, gy, 0), 12, [0xffd23f, 0xfff2cc, 0xffb02e], 5);
          spawnRing(new THREE.Vector3(0, gy, 0.2), 0xffd23f, false, 0.5, 2.6, 0.5);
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
      camY += (2.6 + bird.group.position.y * 0.35 - camY) * Math.min(1, dt * 2.2);
      lookYSmooth += (bird.group.position.y * 0.55 + 1.1 - lookYSmooth) * Math.min(1, dt * 4);
    } else if (state === 'DYING') {
      dyingTime += dt;
      vy -= CFG.dyingGravity * dt;
      const b = bird.group.position;
      b.y += vy * dt;
      bird.group.rotation.z += dt * 7;
      lookYSmooth += (b.y * 0.55 + 1.1 - lookYSmooth) * Math.min(1, dt * 4);
      if (b.y - CFG.birdR <= CFG.waterY || dyingTime > 1.6) {
        b.y = Math.max(b.y, CFG.waterY + CFG.birdR);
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
    camera.lookAt(0, lookYSmooth, -12);

    updateBirdVisual(dt);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (hitStop > 0) {
      hitStop -= dt;
      renderer.render(scene, camera);
      return;
    }
    update(dt);
    renderer.render(scene, camera);
  }
  animate();
})();

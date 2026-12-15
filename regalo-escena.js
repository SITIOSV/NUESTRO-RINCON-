(() => {
  'use strict';

  /* ======================================================================
     Utilidades
  ====================================================================== */
  const $ = (id) => document.getElementById(id);
  const container = $('webgl-container');
  const rand = (a, b) => a + Math.random() * (b - a);
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORS = {
    crimson: 0xd6104a,
    crimsonDeep: 0x7a0a2a,
    hotPink: 0xff3d93,
    gold: 0xd4af37,
    goldDark: 0x9a7d1c,
    ribbon: 0xa88a1e,
    petal: 0xd8102e
  };

  function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,170,210,0.45)') {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.35, mid);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  }

  function mergeGeos(geos) {
    let n = 0;
    geos.forEach(g => n += g.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    geos.forEach(g => {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    m.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return m;
  }

  function heartShape() {
    const s = new THREE.Shape();
    s.moveTo(0.25, 0.25);
    s.bezierCurveTo(0.25, 0.25, 0.20, 0, 0, 0);
    s.bezierCurveTo(-0.30, 0, -0.30, 0.35, -0.30, 0.35);
    s.bezierCurveTo(-0.30, 0.55, -0.10, 0.77, 0.25, 0.95);
    s.bezierCurveTo(0.60, 0.77, 0.80, 0.55, 0.80, 0.35);
    s.bezierCurveTo(0.80, 0.35, 0.80, 0, 0.50, 0);
    s.bezierCurveTo(0.35, 0, 0.25, 0.25, 0.25, 0.25);
    return s;
  }

  /* ======================================================================
     Audio (música suave generada, sin archivos externos)
  ====================================================================== */
  const AudioFX = (() => {
    let ctx = null, master = null, bus = null, timer = null, step = 0;
    let enabled = true;
    /* Canciones: cambian solas por día (o por semana). Cambia MUSIC_MODE a 'semana' para rotar semanalmente. */
    const MUSIC_MODE = 'dia';
    const SEMI = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, 'G#': 8, A: 9, Bb: 10, B: 11 };
    const hz = (n) => { const m = n.match(/^([A-G][#b]?)(\d)$/); return 440 * Math.pow(2, (SEMI[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
    const mk = (notes) => notes.map(hz);
    const SONGS = [
      { name: 'original', tempo: 430, type: 'triangle', lp: 2600, // Am7 Fmaj7 Cmaj7 G
        pat: [0, 1, 2, 3, 2, 1, 3, 2],
        chords: [mk(['A3','C4','E4','G4']), mk(['F3','A3','C4','E4']), mk(['C4','E4','G4','B4']), mk(['G3','B3','D4','G4'])],
        bass: mk(['A2','F2','C3','G2']) },
      { name: 'canon', tempo: 470, type: 'triangle', lp: 2400, // C G Am Em F C F G
        pat: [0, 1, 2, 1, 3, 2, 1, 2],
        chords: [mk(['C4','E4','G4','C5']), mk(['G3','B3','D4','G4']), mk(['A3','C4','E4','A4']), mk(['E3','G3','B3','E4']), mk(['F3','A3','C4','F4']), mk(['C4','E4','G4','C5']), mk(['F3','A3','C4','F4']), mk(['G3','B3','D4','G4'])],
        bass: mk(['C3','G2','A2','E2','F2','C3','F2','G2']) },
      { name: 'caja de música', tempo: 520, type: 'sine', lp: 3600, // Dmaj7 Bm7 Gmaj7 A
        pat: [0, 2, 1, 3, 2, 3, 1, 2], hi: 2,
        chords: [mk(['D4','F#4','A4','C#5']), mk(['B3','D4','F#4','A4']), mk(['G3','B3','D4','F#4']), mk(['A3','C#4','E4','A4'])],
        bass: mk(['D3','B2','G2','A2']) },
      { name: 'pop suave', tempo: 400, type: 'triangle', lp: 2800, // Em C G D
        pat: [0, 1, 2, 3, 3, 2, 1, 0],
        chords: [mk(['E3','G3','B3','E4']), mk(['C4','E4','G4','C5']), mk(['G3','B3','D4','G4']), mk(['D4','F#4','A4','D5'])],
        bass: mk(['E2','C3','G2','D3']) },
      { name: 'atardecer', tempo: 500, type: 'triangle', lp: 2200, // Fmaj7 Em7 Dm7 Cmaj7
        pat: [0, 2, 3, 2, 1, 2, 3, 1],
        chords: [mk(['F3','A3','C4','E4']), mk(['E3','G3','B3','D4']), mk(['D3','F3','A3','C4']), mk(['C4','E4','G4','B4'])],
        bass: mk(['F2','E2','D2','C3']) },
      { name: 'nostalgia', tempo: 460, type: 'sine', lp: 3000, // Am F C E
        pat: [0, 1, 3, 2, 1, 3, 2, 1],
        chords: [mk(['A3','C4','E4','A4']), mk(['F3','A3','C4','F4']), mk(['C4','E4','G4','C5']), mk(['E3','G#3','B3','E4'])],
        bass: mk(['A2','F2','C3','E2']) },
      { name: 'ilusión', tempo: 440, type: 'triangle', lp: 3200, // G Em C D
        pat: [0, 2, 1, 3, 2, 1, 3, 2],
        chords: [mk(['G3','B3','D4','G4']), mk(['E3','G3','B3','E4']), mk(['C4','E4','G4','C5']), mk(['D4','F#4','A4','D5'])],
        bass: mk(['G2','E2','C3','D3']) },
      { name: 'para siempre', tempo: 510, type: 'sine', lp: 3400, // C G Am F lento, especial 12/12
        pat: [0, 1, 2, 3, 2, 1, 2, 3], hi: 2,
        chords: [mk(['C4','E4','G4','C5']), mk(['G3','B3','D4','G4']), mk(['A3','C4','E4','A4']), mk(['F3','A3','C4','F4'])],
        bass: mk(['C3','G2','A2','F2']) }
    ];
    let song = SONGS[0], lpNode = null;
    const FIRST = 0, LAST = SONGS.length - 1;
    // día 0 (11/11) = original · último día (12/12) = 'para siempre' · demás días rotan entre 1..6
    function songFor(i, total) {
      if (i <= 0) return SONGS[0];
      if (i >= total - 1) return SONGS[LAST];
      const k = MUSIC_MODE === 'semana' ? Math.floor((i - 1) / 7) : (i - 1);
      return SONGS[1 + (k % (SONGS.length - 2))];
    }

    function init() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.55 : 0;
      master.connect(ctx.destination);

      bus = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = song.lp; lpNode = lp;
      const delay = ctx.createDelay(1.0); delay.delayTime.value = 0.42;
      const fb = ctx.createGain(); fb.gain.value = 0.38;
      const wet = ctx.createGain(); wet.gain.value = 0.5;
      bus.connect(lp); lp.connect(master);
      lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    }

    function tone(freq, t, dur, vol, type = 'triangle') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + dur + 0.05);
    }

    function tick() {
      if (!ctx || ctx.state !== 'running') return;   // bloqueado por el navegador: no se acumulan notas
      const t = ctx.currentTime + 0.05;
      const chords = song.chords, bassNotes = song.bass;
      const chord = chords[Math.floor(step / 8) % chords.length];
      const f = chord[song.pat[step % 8]] * (step % 8 === 6 ? 2 : 1) * (song.hi && step % 8 === 4 ? 2 : 1);
      tone(f, t, 1.8, 0.11, song.type);
      if (step % 8 === 0) {
        tone(bassNotes[Math.floor(step / 8) % bassNotes.length], t, 3.2, 0.16, 'sine');
        tone(chord[0] * 2, t, 3.2, 0.04, 'sine');
      }
      step++;
    }

    return {
      start() {
        init();
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();
        if (!timer) timer = setInterval(tick, song.tempo);
      },
      toggle() {
        enabled = !enabled;
        if (enabled) this.start();
        if (master) master.gain.linearRampToValueAtTime(enabled ? 0.55 : 0, ctx.currentTime + 0.25);
        return enabled;
      },
      setDay(i, total) {
        const n = songFor(i, total);
        if (n === song) return;
        song = n; step = 0;
        if (lpNode && ctx) lpNode.frequency.setTargetAtTime(song.lp, ctx.currentTime, 0.2);
        if (timer) { clearInterval(timer); timer = setInterval(tick, song.tempo); }
      },
      isOn: () => enabled,
      /* Arranca la música sin esperar un toque; si el navegador la bloquea, suena en cuanto haya el primer toque */
      arm() {
        this.start();
        if (ctx && ctx.state !== 'running') {
          ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { if (ctx && enabled && ctx.state === 'suspended') ctx.resume(); }, { once: true, passive: true }));
        }
      },
      unlock() {
        if (!ctx || !enabled || ctx.state !== 'running') return;
        const t = ctx.currentTime;
        [1400, 900].forEach((f, i) => tone(f, t + i * 0.09, 0.12, 0.12, 'square'));
      },
      chime() {
        if (!ctx || !enabled || ctx.state !== 'running') return;
        const t = ctx.currentTime + 0.02;
        [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((f, i) => tone(f, t + i * 0.08, 1.6, 0.1, 'sine'));
      }
    };
  })();

  /* ======================================================================
     Escena
  ====================================================================== */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 140);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const cam = { dist: 11.5, ty: 1.3 };
  const fitFactor = () => 1 / Math.pow(Math.min(1, camera.aspect), 0.8);
  camera.position.set(0, 3.6, 10);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, cam.ty, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = 0.95;
  controls.maxPolarAngle = 1.62;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 1.6;

  /* ---- Luces ---- */
  scene.add(new THREE.AmbientLight(0xffc4dc, 0.55));
  const key = new THREE.DirectionalLight(0xfff0f0, 1.05);
  key.position.set(4, 8, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3a8a, 0.9);
  rim.position.set(-6, 3, -4);
  scene.add(rim);
  const goldLight = new THREE.PointLight(0xffd27a, 0.9, 24);
  goldLight.position.set(0, 6, 4);
  scene.add(goldLight);
  const innerLight = new THREE.PointLight(0xffd6ec, 0, 9);
  innerLight.position.set(0, 1.2, 0);
  scene.add(innerLight);

  /* ---- Pedestal ---- */
  const podium = new THREE.Group();
  scene.add(podium);

  const podTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.35, 0.45, 72),
    new THREE.MeshStandardMaterial({ color: COLORS.hotPink, roughness: 0.45, metalness: 0.1, emissive: 0x7a0f44, emissiveIntensity: 0.3 })
  );
  podTop.position.y = -0.225;
  podium.add(podTop);

  const podRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.055, 12, 96),
    new THREE.MeshStandardMaterial({ color: COLORS.gold, metalness: 0.85, roughness: 0.28, emissive: 0x4a3600, emissiveIntensity: 0.6 })
  );
  podRing.rotation.x = Math.PI / 2;
  podRing.position.y = 0.0;
  podium.add(podRing);

  const podBase = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 2.9, 0.4, 72),
    new THREE.MeshStandardMaterial({ color: 0x8a1038, metalness: 0.65, roughness: 0.32, emissive: 0x2a0410, emissiveIntensity: 0.6 })
  );
  podBase.position.y = -0.65;
  podium.add(podBase);

  const podGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.1, 64),
    new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,255,255,0.95)', 'rgba(255,190,225,0.35)'), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  podGlow.rotation.x = -Math.PI / 2;
  podGlow.position.y = 0.012;
  podium.add(podGlow);

  const floorGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7, 64),
    new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,40,120,0.5)', 'rgba(200,20,80,0.18)'), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = -0.9;
  podium.add(floorGlow);

  /* ---- Caja de regalo ---- */
  const gift = new THREE.Group();
  scene.add(gift);

  const boxMat = new THREE.MeshStandardMaterial({ color: COLORS.crimson, roughness: 0.52, metalness: 0.05, emissive: 0x3a0010, emissiveIntensity: 0.35 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: COLORS.ribbon, roughness: 0.42, metalness: 0.45, emissive: 0x2a2000, emissiveIntensity: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({ color: COLORS.gold, roughness: 0.28, metalness: 0.85, emissive: 0x4a3600, emissiveIntensity: 0.7 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xff8fbd, roughness: 0.6, emissive: 0xff5a9c, emissiveIntensity: 0.55, side: THREE.DoubleSide });

  /* Colores nuevos: el módulo de extras puede teñir la caja y el lazo sin tocar nada más. */
  window.RegaloTint = function (c) {
    try {
      if (!c) return;
      if (c.box) boxMat.color.set(c.box);
      if (c.ribbon) ribbonMat.color.set(c.ribbon);
      if (c.box) { boxMat.emissive.set(c.box); boxMat.emissive.multiplyScalar(0.24); }
      if (c.ribbon) { ribbonMat.emissive.set(c.ribbon); ribbonMat.emissive.multiplyScalar(0.2); }
    } catch (e) {}
  };

  const BODY_W = 2, BODY_H = 1.5, T = 0.08;
  const LID_W = 2.14, LID_H = 0.56;

  const body = new THREE.Group();
  gift.add(body);

  const addBox = (parent, w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  addBox(body, BODY_W, T, BODY_W, 0, T / 2, 0, boxMat);
  addBox(body, BODY_W, BODY_H, T, 0, BODY_H / 2, BODY_W / 2 - T / 2, boxMat);
  addBox(body, BODY_W, BODY_H, T, 0, BODY_H / 2, -BODY_W / 2 + T / 2, boxMat);
  addBox(body, T, BODY_H, BODY_W - 2 * T, BODY_W / 2 - T / 2, BODY_H / 2, 0, boxMat);
  addBox(body, T, BODY_H, BODY_W - 2 * T, -BODY_W / 2 + T / 2, BODY_H / 2, 0, boxMat);

  // interior iluminado
  const floorIn = new THREE.Mesh(new THREE.PlaneGeometry(BODY_W - 2 * T, BODY_W - 2 * T), new THREE.MeshStandardMaterial({ color: 0xffe3f0, emissive: 0xffb8d8, emissiveIntensity: 0.9 }));
  floorIn.rotation.x = -Math.PI / 2;
  floorIn.position.y = T + 0.005;
  body.add(floorIn);
  const li = BODY_W / 2 - T - 0.004;
  [[0, 0, li, 0], [0, 0, -li, Math.PI], [li, 0, 0, -Math.PI / 2], [-li, 0, 0, Math.PI / 2]].forEach(([x, , z, ry]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(BODY_W - 2 * T, BODY_H - T), innerMat);
    p.position.set(x, T + (BODY_H - T) / 2, z);
    p.rotation.y = ry;
    body.add(p);
  });

  // listón del cuerpo
  const RB = 0.3;
  addBox(body, RB, BODY_H, 0.03, 0, BODY_H / 2, BODY_W / 2 + 0.015, ribbonMat);
  addBox(body, RB, BODY_H, 0.03, 0, BODY_H / 2, -BODY_W / 2 - 0.015, ribbonMat);
  addBox(body, 0.03, BODY_H, RB, BODY_W / 2 + 0.015, BODY_H / 2, 0, ribbonMat);
  addBox(body, 0.03, BODY_H, RB, -BODY_W / 2 - 0.015, BODY_H / 2, 0, ribbonMat);

  // corazones decorativos
  const hGeo = new THREE.ShapeGeometry(heartShape());
  hGeo.translate(-0.25, -0.47, 0);
  const hMats = [
    new THREE.MeshBasicMaterial({ color: 0xffd9ea, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0xd62be0, side: THREE.DoubleSide })
  ];
  for (let side = 0; side < 4; side++) {
    const g = new THREE.Group();
    g.rotation.y = side * Math.PI / 2;
    [[-0.58, 0.45, 0], [0.58, 0.45, 1], [-0.58, 1.0, 1], [0.58, 1.0, 0]].forEach(([x, y, m]) => {
      const h = new THREE.Mesh(hGeo, hMats[m]);
      h.scale.setScalar(0.3);
      h.position.set(x, y, BODY_W / 2 + 0.036);
      g.add(h);
    });
    body.add(g);
  }

  /* ---- Tapa ---- */
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, BODY_H, -BODY_W / 2);
  gift.add(lidPivot);

  const lid = new THREE.Group();
  lid.position.set(0, 0, BODY_W / 2);
  lidPivot.add(lid);

  const lidBox = addBox(lid, LID_W, LID_H, LID_W, 0, LID_H / 2, 0, boxMat);
  addBox(lid, RB, LID_H + 0.02, LID_W + 0.03, 0, LID_H / 2, 0, ribbonMat);
  addBox(lid, LID_W + 0.03, LID_H + 0.02, RB, 0, LID_H / 2, 0, ribbonMat);

  // lazo en forma de corazones
  const bow = new THREE.Group();
  bow.position.set(0, LID_H + 0.08, 0);
  lid.add(bow);

  const heartPts = [];
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) / 16;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
    heartPts.push(new THREE.Vector3(x, y, 0));
  }
  const heartCurve = new THREE.CatmullRomCurve3(heartPts, true);
  const heartTube = new THREE.TubeGeometry(heartCurve, 96, 0.1, 10, true);
  [-1, 1].forEach(s => {
    const h = new THREE.Mesh(heartTube, goldMat);
    h.scale.setScalar(0.4);
    h.position.set(s * 0.33, 0.42, 0);
    h.rotation.z = -s * 0.55;
    bow.add(h);
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xaa1000, emissiveIntensity: 0.8, roughness: 0.4 }));
  knot.position.set(0, 0.14, 0.02);
  bow.add(knot);
  [-1, 1].forEach(s => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.7), goldMat);
    tail.position.set(s * 0.32, 0.03, 0.34);
    tail.rotation.set(0.12, s * 0.5, 0);
    bow.add(tail);
  });

  /* ---- Candado ---- */
  const lock = new THREE.Group();
  lock.position.set(0, 1.3, BODY_W / 2 + 0.07);
  gift.add(lock);

  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.12), new THREE.MeshStandardMaterial({ color: 0xe6e6ea, metalness: 0.75, roughness: 0.28, emissive: 0x303038, emissiveIntensity: 0.6 }));
  lock.add(lockBody);
  const shackle = new THREE.Group();
  shackle.position.y = 0.13;
  lock.add(shackle);
  const shackleArc = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 10, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd0d0d6, metalness: 0.9, roughness: 0.25, emissive: 0x303038, emissiveIntensity: 0.5 }));
  shackle.add(shackleArc);
  const keyhole = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), new THREE.MeshBasicMaterial({ color: 0x20202a }));
  keyhole.position.set(-0.07, 0.0, 0.062);
  lock.add(keyhole);
  const gemRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20), goldMat);
  gemRing.position.set(0.07, -0.01, 0.066);
  lock.add(gemRing);
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a00, emissiveIntensity: 1.1 }));
  gem.position.set(0.07, -0.01, 0.07);
  gem.scale.z = 0.6;
  lock.add(gem);

  /* ---- Ramo de flores ---- */
  const bouquet = new THREE.Group();
  bouquet.visible = false;
  scene.add(bouquet);

  /* ---- Diseños diarios: 20 combinaciones de flores, colores y frase ----
     Se elige por la fecha de El Salvador: el mismo día siempre sale igual.
     Para QA se puede forzar con ?diseno=1..20. */
  const D_DAY = 86400000, D_START = Date.UTC(2026, 10, 11);
  const PALETTES = {
    red:   { lo: new THREE.Color(0x8a0014), hi: new THREE.Color(0xff3a3a) },
    wine:  { lo: new THREE.Color(0x4a0414), hi: new THREE.Color(0xb02045) },
    white: { lo: new THREE.Color(0xded2cf), hi: new THREE.Color(0xffffff) },
    ivory: { lo: new THREE.Color(0xe8d8b8), hi: new THREE.Color(0xfffaf0) },
    pink:  { lo: new THREE.Color(0xd94f86), hi: new THREE.Color(0xffc2d8) },
    blush: { lo: new THREE.Color(0xf0a6bd), hi: new THREE.Color(0xffe3ec) },
    gold:  { lo: new THREE.Color(0xb8860b), hi: new THREE.Color(0xffe08a) },
    coral: { lo: new THREE.Color(0xd94f5c), hi: new THREE.Color(0xffb3a7) },
    cream: { lo: new THREE.Color(0xe8d3b0), hi: new THREE.Color(0xfff6e4) },
    lilac: { lo: new THREE.Color(0x8f63a8), hi: new THREE.Color(0xe0c8f0) },
    blue:  { lo: new THREE.Color(0x2a4fa8), hi: new THREE.Color(0x9fc6ff) },
    teal:  { lo: new THREE.Color(0x1d7f7a), hi: new THREE.Color(0x9ff0e2) },
    purple:{ lo: new THREE.Color(0x5a2f8a), hi: new THREE.Color(0xd8b8ff) },
    orange:{ lo: new THREE.Color(0xc25a1e), hi: new THREE.Color(0xffc58a) },
    mint:  { lo: new THREE.Color(0x3f9470), hi: new THREE.Color(0xcfffe4) },
    silver:{ lo: new THREE.Color(0x8a93a3), hi: new THREE.Color(0xf4f7ff) },
    navy:  { lo: new THREE.Color(0x182a5a), hi: new THREE.Color(0x8aa8ff) },
    magenta:{ lo: new THREE.Color(0x8e1a62), hi: new THREE.Color(0xffa8dc) },
    peach: { lo: new THREE.Color(0xd9785a), hi: new THREE.Color(0xffd8c8) },
    lemon: { lo: new THREE.Color(0xbca22a), hi: new THREE.Color(0xfff4a8) }
  };

  const DESIGNS = [
    { name: 'clásico vino', text: ['TE AMO MI BEBÉ'], font: 'Cinzel', weight: 700, step: 0.54, gap: 0.5, size: 0.95, colors: ['#ffffff', '#efe6ea', '#b9a4ad'], glow: 'rgba(255,110,170,.95)', stroke: 'rgba(255,255,255,.55)', mix: [['rose', 'red'], ['gerbera', 'pink'], ['lily', 'white'], ['rose', 'pink'], ['gerbera', 'white'], ['lily', 'red']], count: 18, dome: [1.05, 0.7, 1.05, 2.7], scale: 1, wrap: ['#cdf5de', 0.18, 0.36, 0.12, 0.95, 2.05], ribbon: '#d4af37', leaf: 10, baby: 34, stem: 0x3cae6c },
    { name: 'reina dorada', text: ['MI REINA'], font: 'Cinzel', weight: 700, step: 0.56, gap: 0.5, size: 1.02, colors: ['#fff7d6', '#f7d67a', '#c99a2e'], glow: 'rgba(255,206,90,.95)', stroke: 'rgba(255,250,220,.65)', mix: [['rose', 'gold'], ['lily', 'ivory'], ['gerbera', 'cream'], ['rose', 'red'], ['lily', 'gold'], ['gerbera', 'ivory']], count: 19, dome: [1.02, 0.78, 1.02, 2.82], scale: 1.04, wrap: ['#fff4d6', 0.2, 0.36, 0.12, 1.0, 2.15], ribbon: '#b8860b', leaf: 10, baby: 28, stem: 0x3f8f52 },
    { name: 'rosa eterna', text: ['TE AMO, MI VIDA'], font: 'Great Vibes', weight: 400, step: 0.48, gap: 0.38, size: 1.05, colors: ['#fff0f6', '#ffb6d0', '#d65486'], glow: 'rgba(255,120,180,.95)', stroke: 'rgba(255,240,246,.45)', mix: [['rose', 'pink'], ['lily', 'blush'], ['gerbera', 'white'], ['rose', 'blush'], ['lily', 'pink'], ['gerbera', 'coral']], count: 18, dome: [1.08, 0.7, 1.08, 2.72], scale: 1.02, wrap: ['#ffe3ee', 0.22, 0.36, 0.11, 0.96, 2.08], ribbon: '#e0508a', leaf: 11, baby: 38, stem: 0x3da36b },
    { name: 'siempre tú', text: ['SIEMPRE TÚ'], font: 'Cormorant Garamond', weight: 600, step: 0.5, gap: 0.48, size: 1.0, colors: ['#ffffff', '#f4e9e6', '#cbb7b1'], glow: 'rgba(255,220,235,.75)', stroke: 'rgba(255,255,255,.4)', mix: [['lily', 'white'], ['rose', 'ivory'], ['gerbera', 'blush'], ['lily', 'pink'], ['rose', 'white']], count: 17, dome: [1.0, 0.74, 1.0, 2.66], scale: 1, wrap: ['#fffaf4', 0.2, 0.34, 0.11, 0.94, 2.04], ribbon: '#d8b4a0', leaf: 9, baby: 36, stem: 0x4aa86e },
    { name: 'eres mi todo', text: ['ERES MI TODO'], font: 'Cinzel', weight: 700, step: 0.54, gap: 0.5, size: 0.98, colors: ['#fff1f1', '#ffb3b3', '#c94b57'], glow: 'rgba(255,80,100,.9)', stroke: 'rgba(255,240,240,.5)', mix: [['rose', 'red'], ['gerbera', 'wine'], ['lily', 'white'], ['rose', 'gold'], ['gerbera', 'red'], ['lily', 'pink']], count: 20, dome: [1.12, 0.68, 1.12, 2.74], scale: 1.03, wrap: ['#ffd9d9', 0.18, 0.38, 0.12, 0.98, 2.1], ribbon: '#d4af37', leaf: 11, baby: 26, stem: 0x3a9a5e },
    { name: 'amor eterno', text: ['MI AMOR', 'ETERNO'], font: 'Great Vibes', weight: 400, step: 0.5, gap: 0.4, size: 1.08, colors: ['#fff0f4', '#ff9fbc', '#b01f4a'], glow: 'rgba(255,90,140,.95)', stroke: 'rgba(255,230,240,.4)', mix: [['rose', 'wine'], ['lily', 'pink'], ['gerbera', 'red'], ['rose', 'red'], ['lily', 'white']], count: 19, dome: [1.0, 0.8, 1.0, 2.8], scale: 1.03, wrap: ['#ffd6e2', 0.2, 0.36, 0.12, 1.0, 2.12], ribbon: '#9a7d1c', leaf: 10, baby: 32, stem: 0x3f9f66 },
    { name: 'te amo mey', text: ['TE AMO, MEY'], font: 'Cinzel', weight: 700, step: 0.55, gap: 0.5, size: 1.0, colors: ['#fff3f8', '#ffc2dc', '#d55b8f'], glow: 'rgba(255,130,190,.95)', stroke: 'rgba(255,245,250,.5)', mix: [['gerbera', 'pink'], ['rose', 'blush'], ['lily', 'white'], ['gerbera', 'red'], ['rose', 'pink'], ['lily', 'blush']], count: 18, dome: [1.06, 0.72, 1.06, 2.7], scale: 1.02, wrap: ['#ffe6f1', 0.2, 0.35, 0.11, 0.95, 2.06], ribbon: '#e0508a', leaf: 10, baby: 34, stem: 0x43a56d },
    { name: 'mi bella', text: ['MI BELLA'], font: 'Great Vibes', weight: 400, step: 0.52, gap: 0.4, size: 1.14, colors: ['#fff8fb', '#ffd0e2', '#d77aa0'], glow: 'rgba(255,190,220,.9)', stroke: 'rgba(255,250,252,.45)', mix: [['lily', 'blush'], ['rose', 'ivory'], ['gerbera', 'pink'], ['lily', 'white'], ['rose', 'blush']], count: 17, dome: [1.0, 0.76, 1.0, 2.76], scale: 1.04, wrap: ['#fff0f6', 0.22, 0.35, 0.11, 0.98, 2.12], ribbon: '#f0b6c8', leaf: 9, baby: 40, stem: 0x47a86e },
    { name: 'por siempre', text: ['POR SIEMPRE'], font: 'Cormorant Garamond', weight: 600, step: 0.5, gap: 0.48, size: 1.0, colors: ['#fff3dc', '#e8c27a', '#9a6b2e'], glow: 'rgba(255,205,120,.8)', stroke: 'rgba(255,248,230,.45)', mix: [['rose', 'wine'], ['gerbera', 'gold'], ['lily', 'ivory'], ['rose', 'cream'], ['lily', 'red'], ['gerbera', 'white']], count: 20, dome: [1.1, 0.7, 1.1, 2.72], scale: 1.02, wrap: ['#fff2d9', 0.18, 0.37, 0.12, 0.98, 2.1], ribbon: '#c9a227', leaf: 11, baby: 28, stem: 0x3f955c },
    { name: 'tú y yo', text: ['TÚ Y YO'], font: 'Cinzel', weight: 700, step: 0.58, gap: 0.52, size: 1.08, colors: ['#ffffff', '#ffe8ef', '#cf8fa6'], glow: 'rgba(255,130,170,.9)', stroke: 'rgba(255,245,248,.55)', mix: [['rose', 'red'], ['lily', 'white'], ['gerbera', 'blush'], ['rose', 'white']], count: 15, dome: [0.92, 0.76, 0.92, 2.72], scale: 1.05, wrap: ['#fff4f7', 0.22, 0.33, 0.11, 0.94, 2.05], ribbon: '#d4af37', leaf: 9, baby: 30, stem: 0x43a36a },
    { name: 'mi corazón', text: ['MI CORAZÓN', 'ES TUYO'], font: 'Cormorant Garamond', weight: 600, step: 0.5, gap: 0.46, size: 1.02, colors: ['#fff2f5', '#ffb0c8', '#c14a72'], glow: 'rgba(255,100,150,.9)', stroke: 'rgba(255,240,245,.45)', mix: [['rose', 'pink'], ['gerbera', 'red'], ['lily', 'ivory'], ['rose', 'blush'], ['gerbera', 'wine'], ['lily', 'white']], count: 19, dome: [1.04, 0.78, 1.04, 2.78], scale: 1.02, wrap: ['#ffe0ea', 0.2, 0.36, 0.12, 0.98, 2.1], ribbon: '#b04a72', leaf: 10, baby: 36, stem: 0x3f9d66 },
    { name: 'eres mi hogar', text: ['ERES MI HOGAR'], font: 'Great Vibes', weight: 400, step: 0.48, gap: 0.38, size: 1.04, colors: ['#fffaf0', '#f3dcb5', '#b98c52'], glow: 'rgba(255,220,170,.8)', stroke: 'rgba(255,250,240,.4)', mix: [['lily', 'ivory'], ['rose', 'gold'], ['gerbera', 'cream'], ['lily', 'white'], ['rose', 'ivory']], count: 18, dome: [1.0, 0.74, 1.0, 2.7], scale: 1.02, wrap: ['#fff8e8', 0.22, 0.35, 0.11, 0.96, 2.08], ribbon: '#c9a227', leaf: 10, baby: 38, stem: 0x45a06a },
    { name: 'te elijo', text: ['TE ELIJO', 'SIEMPRE'], font: 'Cinzel', weight: 700, step: 0.55, gap: 0.5, size: 1.02, colors: ['#fff1f4', '#ffa8bf', '#b83b60'], glow: 'rgba(255,90,130,.92)', stroke: 'rgba(255,235,242,.5)', mix: [['rose', 'red'], ['gerbera', 'pink'], ['lily', 'blush'], ['rose', 'wine'], ['gerbera', 'white'], ['lily', 'red']], count: 20, dome: [1.1, 0.7, 1.1, 2.74], scale: 1.03, wrap: ['#ffdce6', 0.18, 0.37, 0.12, 0.98, 2.1], ribbon: '#d4af37', leaf: 11, baby: 30, stem: 0x3f9b62 },
    { name: 'dulce amor', text: ['MI DULCE AMOR'], font: 'Great Vibes', weight: 400, step: 0.47, gap: 0.37, size: 1.04, colors: ['#fff6fa', '#ffc9de', '#d978a0'], glow: 'rgba(255,170,205,.9)', stroke: 'rgba(255,248,251,.4)', mix: [['gerbera', 'blush'], ['lily', 'white'], ['rose', 'pink'], ['gerbera', 'cream'], ['lily', 'blush']], count: 17, dome: [1.02, 0.74, 1.02, 2.74], scale: 1.03, wrap: ['#fff0f6', 0.22, 0.35, 0.11, 0.95, 2.08], ribbon: '#e7a6bd', leaf: 9, baby: 42, stem: 0x48a66d },
    { name: 'solo tú', text: ['SOLO TÚ'], font: 'Cinzel', weight: 700, step: 0.58, gap: 0.52, size: 1.1, colors: ['#fff0f0', '#e8a0a8', '#8f2a3a'], glow: 'rgba(220,70,90,.85)', stroke: 'rgba(255,240,240,.45)', mix: [['rose', 'wine'], ['gerbera', 'red'], ['lily', 'ivory'], ['rose', 'gold'], ['gerbera', 'white']], count: 16, dome: [0.98, 0.78, 0.98, 2.76], scale: 1.04, wrap: ['#ffdada', 0.2, 0.34, 0.11, 0.95, 2.06], ribbon: '#9a7d1c', leaf: 9, baby: 28, stem: 0x3f915a },
    { name: 'amor mío', text: ['AMOR MÍO'], font: 'Cormorant Garamond', weight: 600, step: 0.54, gap: 0.5, size: 1.06, colors: ['#fff6f2', '#ffc4c0', '#c45a5e'], glow: 'rgba(255,120,120,.85)', stroke: 'rgba(255,246,242,.45)', mix: [['rose', 'coral'], ['lily', 'white'], ['gerbera', 'red'], ['rose', 'ivory'], ['lily', 'coral']], count: 18, dome: [1.04, 0.74, 1.04, 2.7], scale: 1.03, wrap: ['#fff0ec', 0.2, 0.35, 0.11, 0.96, 2.08], ribbon: '#c45a5e', leaf: 10, baby: 34, stem: 0x44a068 },
    { name: 'gracias', text: ['GRACIAS', 'POR EXISTIR'], font: 'Great Vibes', weight: 400, step: 0.46, gap: 0.36, size: 1.02, colors: ['#fffaf0', '#f2dca8', '#b88b3e'], glow: 'rgba(255,225,160,.85)', stroke: 'rgba(255,250,240,.4)', mix: [['lily', 'ivory'], ['gerbera', 'gold'], ['rose', 'cream'], ['lily', 'white'], ['gerbera', 'ivory']], count: 18, dome: [1.0, 0.76, 1.0, 2.72], scale: 1.02, wrap: ['#fff8e6', 0.22, 0.35, 0.11, 0.96, 2.08], ribbon: '#c9a227', leaf: 10, baby: 40, stem: 0x46a16a },
    { name: 'mi felicidad', text: ['MI FELICIDAD'], font: 'Cinzel', weight: 700, step: 0.5, gap: 0.46, size: 1.0, colors: ['#fff2f8', '#f7c6dc', '#c46f99'], glow: 'rgba(255,150,195,.9)', stroke: 'rgba(255,240,248,.45)', mix: [['rose', 'pink'], ['lily', 'gold'], ['gerbera', 'white'], ['rose', 'blush'], ['lily', 'ivory'], ['gerbera', 'pink']], count: 19, dome: [1.06, 0.72, 1.06, 2.72], scale: 1.02, wrap: ['#ffeaf3', 0.2, 0.36, 0.11, 0.97, 2.09], ribbon: '#d4af37', leaf: 10, baby: 36, stem: 0x42a06a },
    { name: 'infinito', text: ['TE AMO', 'INFINITO'], font: 'Cormorant Garamond', weight: 600, step: 0.55, gap: 0.5, size: 1.04, colors: ['#fff0f3', '#ffaec4', '#b73560'], glow: 'rgba(255,95,140,.9)', stroke: 'rgba(255,240,244,.45)', mix: [['rose', 'red'], ['gerbera', 'pink'], ['lily', 'white'], ['rose', 'wine'], ['gerbera', 'blush'], ['lily', 'red']], count: 20, dome: [1.1, 0.7, 1.1, 2.74], scale: 1.03, wrap: ['#ffdde7', 0.19, 0.37, 0.12, 0.98, 2.1], ribbon: '#d4af37', leaf: 11, baby: 30, stem: 0x3f9b62 },
    { name: 'para siempre', text: ['PARA SIEMPRE'], font: 'Great Vibes', weight: 400, step: 0.47, gap: 0.37, size: 1.05, colors: ['#fffaf6', '#f7d9e2', '#c995a8'], glow: 'rgba(255,200,220,.85)', stroke: 'rgba(255,250,246,.4)', mix: [['lily', 'blush'], ['rose', 'ivory'], ['gerbera', 'cream'], ['lily', 'white'], ['rose', 'gold'], ['gerbera', 'blush']], count: 19, dome: [1.04, 0.76, 1.04, 2.74], scale: 1.03, wrap: ['#fff3f5', 0.22, 0.36, 0.11, 0.97, 2.1], ribbon: '#d8b4a0', leaf: 10, baby: 42, stem: 0x47a36b },
    // ---- NUEVOS DISEÑOS (se suman a los 20 anteriores; el ciclo ahora es de 30 días) ----
    { name: 'aurora boreal', text: ['AURORA DE MI VIDA'], font: 'Cinzel', weight: 700, step: 0.48, gap: 0.42, size: 0.92, colors: ['#eaffff', '#9ff0e2', '#4aa8c8'], glow: 'rgba(110,255,230,.95)', stroke: 'rgba(235,255,255,.5)', mix: [['lily', 'teal'], ['rose', 'blue'], ['gerbera', 'mint'], ['lily', 'purple'], ['rose', 'teal'], ['gerbera', 'blue']], count: 20, dome: [1.06, 0.72, 1.06, 2.74], scale: 1.03, wrap: ['#d8fff6', 0.2, 0.36, 0.12, 0.98, 2.1], ribbon: '#2f9a8f', leaf: 11, baby: 36, stem: 0x2f9a7a },
    { name: 'atardecer', text: ['ATARDECER CONTIGO'], font: 'Cormorant Garamond', weight: 600, step: 0.48, gap: 0.44, size: 0.96, colors: ['#fff4ea', '#ffc58a', '#d9785a'], glow: 'rgba(255,170,100,.95)', stroke: 'rgba(255,246,236,.45)', mix: [['rose', 'coral'], ['gerbera', 'orange'], ['lily', 'peach'], ['rose', 'peach'], ['lily', 'ivory'], ['gerbera', 'coral']], count: 19, dome: [1.04, 0.74, 1.04, 2.72], scale: 1.03, wrap: ['#ffe6d6', 0.2, 0.36, 0.12, 0.98, 2.1], ribbon: '#c25a1e', leaf: 10, baby: 34, stem: 0x3f9a62 },
    { name: 'océano', text: ['MI OCÉANO'], font: 'Great Vibes', weight: 400, step: 0.5, gap: 0.4, size: 1.08, colors: ['#f2fbff', '#9fc6ff', '#3a6ed8'], glow: 'rgba(120,190,255,.95)', stroke: 'rgba(240,250,255,.45)', mix: [['lily', 'blue'], ['rose', 'teal'], ['gerbera', 'mint'], ['lily', 'white'], ['rose', 'blue']], count: 18, dome: [1.02, 0.76, 1.02, 2.76], scale: 1.04, wrap: ['#e0f4ff', 0.22, 0.35, 0.11, 0.97, 2.1], ribbon: '#3a6ed8', leaf: 10, baby: 38, stem: 0x3a9a86 },
    { name: 'lavanda real', text: ['MI LAVANDA'], font: 'Cormorant Garamond', weight: 600, step: 0.52, gap: 0.46, size: 1.02, colors: ['#fbf6ff', '#d8b8ff', '#8f63a8'], glow: 'rgba(205,150,255,.95)', stroke: 'rgba(250,244,255,.45)', mix: [['rose', 'purple'], ['lily', 'lilac'], ['gerbera', 'purple'], ['rose', 'lilac'], ['lily', 'white']], count: 19, dome: [1.04, 0.74, 1.04, 2.72], scale: 1.03, wrap: ['#f0e2ff', 0.2, 0.36, 0.11, 0.97, 2.1], ribbon: '#8f63a8', leaf: 10, baby: 36, stem: 0x5f8f6a },
    { name: 'medianoche', text: ['MI MEDIANOCHE'], font: 'Cinzel', weight: 700, step: 0.5, gap: 0.46, size: 0.98, colors: ['#f4f7ff', '#c2cde0', '#5a6a8a'], glow: 'rgba(150,180,255,.9)', stroke: 'rgba(244,247,255,.5)', mix: [['lily', 'navy'], ['rose', 'silver'], ['gerbera', 'blue'], ['lily', 'white'], ['rose', 'navy']], count: 18, dome: [1.0, 0.76, 1.0, 2.76], scale: 1.03, wrap: ['#e6ecfa', 0.21, 0.35, 0.11, 0.97, 2.1], ribbon: '#8a93a3', leaf: 9, baby: 38, stem: 0x4a8a6a },
    { name: 'cerezo', text: ['FLOR DE CEREZO'], font: 'Great Vibes', weight: 400, step: 0.46, gap: 0.37, size: 1.04, colors: ['#fff3f9', '#ffa8dc', '#8e1a62'], glow: 'rgba(255,130,200,.95)', stroke: 'rgba(255,244,249,.45)', mix: [['rose', 'magenta'], ['gerbera', 'pink'], ['lily', 'blush'], ['rose', 'pink'], ['lily', 'white'], ['gerbera', 'magenta']], count: 20, dome: [1.06, 0.72, 1.06, 2.74], scale: 1.03, wrap: ['#ffe4f2', 0.2, 0.37, 0.12, 0.98, 2.12], ribbon: '#c0448a', leaf: 11, baby: 36, stem: 0x3f9a66 },
    { name: 'primavera', text: ['MI PRIMAVERA'], font: 'Cormorant Garamond', weight: 600, step: 0.5, gap: 0.46, size: 1.02, colors: ['#f7fff9', '#cfffe4', '#4fae8a'], glow: 'rgba(140,255,200,.9)', stroke: 'rgba(245,255,248,.45)', mix: [['gerbera', 'mint'], ['lily', 'white'], ['rose', 'peach'], ['gerbera', 'white'], ['lily', 'mint']], count: 18, dome: [1.02, 0.76, 1.02, 2.74], scale: 1.04, wrap: ['#e8fff2', 0.22, 0.35, 0.11, 0.97, 2.1], ribbon: '#4fae8a', leaf: 10, baby: 40, stem: 0x3f9f6a },
    { name: 'fuego de amor', text: ['FUEGO DE AMOR'], font: 'Cinzel', weight: 700, step: 0.52, gap: 0.48, size: 0.98, colors: ['#fff4e6', '#ffc27a', '#c94b1e'], glow: 'rgba(255,130,60,.95)', stroke: 'rgba(255,246,236,.5)', mix: [['rose', 'red'], ['gerbera', 'orange'], ['lily', 'gold'], ['rose', 'coral'], ['lily', 'ivory'], ['gerbera', 'red']], count: 20, dome: [1.1, 0.7, 1.1, 2.74], scale: 1.03, wrap: ['#ffe0cc', 0.18, 0.37, 0.12, 0.98, 2.1], ribbon: '#c25a1e', leaf: 11, baby: 30, stem: 0x3f9a5e },
    { name: 'mi cielo', text: ['MI CIELO'], font: 'Great Vibes', weight: 400, step: 0.52, gap: 0.4, size: 1.1, colors: ['#ffffff', '#cfe0ff', '#6a8ce0'], glow: 'rgba(170,205,255,.95)', stroke: 'rgba(250,253,255,.5)', mix: [['lily', 'blue'], ['rose', 'white'], ['gerbera', 'silver'], ['lily', 'navy'], ['rose', 'blue']], count: 17, dome: [1.0, 0.76, 1.0, 2.76], scale: 1.04, wrap: ['#eff6ff', 0.22, 0.35, 0.11, 0.97, 2.1], ribbon: '#6a8ce0', leaf: 9, baby: 40, stem: 0x4a9a7a },
    { name: 'beso de luna', text: ['BESO DE LUNA'], font: 'Cormorant Garamond', weight: 600, step: 0.5, gap: 0.45, size: 1.02, colors: ['#fbfaff', '#e0d8ff', '#8f8ac8'], glow: 'rgba(210,200,255,.9)', stroke: 'rgba(251,250,255,.45)', mix: [['lily', 'silver'], ['rose', 'lilac'], ['gerbera', 'purple'], ['lily', 'white'], ['rose', 'silver']], count: 18, dome: [1.02, 0.74, 1.02, 2.74], scale: 1.03, wrap: ['#f2efff', 0.21, 0.36, 0.11, 0.97, 2.1], ribbon: '#9a93c8', leaf: 10, baby: 38, stem: 0x5a8f7a }
  ];

  function designForToday() {
    try {
      const q = /^\d+$/.exec(new URLSearchParams(location.search).get('diseno') || '');
      if (q) { const k = Number(q[0]); if (k >= 1 && k <= DESIGNS.length) return k - 1; }
    } catch (e) {}
    const n = Math.floor((todayES() - D_START) / D_DAY);
    return ((n % DESIGNS.length) + DESIGNS.length) % DESIGNS.length;
  }
  const DESIGN_IDX = designForToday();
  const D = DESIGNS[DESIGN_IDX];
  try { document.documentElement.dataset.diseno = String(DESIGN_IDX + 1); } catch (e) {}
  window.__DISENO = { n: DESIGN_IDX + 1, name: D.name, texto: D.text.join(' / ') };

  function paint(g, lo, hi, y0, y1) {
    const p = g.attributes.position;
    const arr = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      c.copy(lo).lerp(hi, Math.max(0, Math.min(1, (p.getY(k) - y0) / (y1 - y0))));
      arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  const M4 = () => new THREE.Matrix4();

  function buildFlower(type, pal) {
    const { lo, hi } = PALETTES[pal] || PALETTES.white;
    const parts = [];

    if (type === 'gerbera') {
      const rings = [
        { n: 24, tilt: 1.32, off: 0, len: 0.98, lift: 0, wid: 1.6, rad: 0.034, lenG: 0.42 },
        { n: 18, tilt: 1.08, off: 0.18, len: 0.86, lift: 0.018, wid: 1.45, rad: 0.032, lenG: 0.38 },
        { n: 12, tilt: 0.92, off: 0.36, len: 0.66, lift: 0.045, wid: 1.3, rad: 0.03, lenG: 0.3 }
      ];
      rings.forEach((r) => {
        for (let i = 0; i < r.n; i++) {
          const g = paint(new THREE.ConeGeometry(r.rad, r.lenG, 4, 1).toNonIndexed().translate(0, r.lenG / 2, 0), lo, hi, 0, r.lenG);
          g.applyMatrix4(M4().makeTranslation(0, r.lift, 0)
            .multiply(M4().makeRotationY((i / r.n) * Math.PI * 2 + r.off))
            .multiply(M4().makeRotationX(r.tilt))
            .multiply(M4().makeScale(r.wid, r.len, 0.32)));
          parts.push(g);
        }
      });
      const cen = new THREE.Color(pal === 'white' || pal === 'ivory' || pal === 'cream' ? 0xc8962e : 0x5a2a0c);
      const core = paint(new THREE.SphereGeometry(0.105, 12, 8).toNonIndexed(), cen, cen, -1, 1);
      core.applyMatrix4(M4().makeTranslation(0, 0.055, 0).multiply(M4().makeScale(1, 0.5, 1)));
      parts.push(core);
      const pollen = new THREE.Color(0xffd45e);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, rr = i % 2 ? 0.078 : 0.048;
        const b = paint(new THREE.SphereGeometry(0.018, 6, 5).toNonIndexed(), pollen, pollen, 0, 1);
        b.applyMatrix4(M4().makeTranslation(Math.cos(a) * rr, 0.105 + (i % 3) * 0.008, Math.sin(a) * rr));
        parts.push(b);
      }
    }

    if (type === 'rose') {
      const layers = [
        { n: 3, r: 0.012, tilt: 0.03, h: 0.11, w: 0.09 },
        { n: 5, r: 0.05, tilt: 0.24, h: 0.13, w: 0.12 },
        { n: 7, r: 0.09, tilt: 0.5, h: 0.145, w: 0.15 },
        { n: 9, r: 0.125, tilt: 0.78, h: 0.15, w: 0.18 },
        { n: 11, r: 0.158, tilt: 1.04, h: 0.145, w: 0.205 }
      ];
      layers.forEach((L, li) => {
        for (let i = 0; i < L.n; i++) {
          const g = paint(new THREE.SphereGeometry(1, 8, 6).toNonIndexed().scale(L.w, L.h, 0.03), lo, hi, -L.h, L.h);
          g.applyMatrix4(M4()
            .makeRotationY((i / L.n) * Math.PI * 2 + li * 0.7)
            .multiply(M4().makeRotationX(L.tilt))
            .multiply(M4().makeTranslation(0, L.h * 0.9, L.r)));
          parts.push(g);
        }
      });
      const bud = paint(new THREE.SphereGeometry(0.08, 8, 6).toNonIndexed(), lo, lo, -1, 1);
      bud.applyMatrix4(M4().makeTranslation(0, 0.1, 0));
      parts.push(bud);
    }

    if (type === 'lily') {
      for (let ring = 0; ring < 2; ring++) {
        const n = 6, len = ring ? 0.4 : 0.52, tilt = ring ? 0.68 : 1.05;
        for (let i = 0; i < n; i++) {
          const g = paint(new THREE.ConeGeometry(ring ? 0.09 : 0.11, len, 8, 1).toNonIndexed().translate(0, len / 2, 0), lo, hi, 0, len);
          g.applyMatrix4(M4()
            .makeRotationY((i / n) * Math.PI * 2 + ring * 0.5)
            .multiply(M4().makeRotationX(tilt))
            .multiply(M4().makeScale(ring ? 1.15 : 1.45, 1, 0.24)));
          parts.push(g);
        }
      }
      const stamen = new THREE.Color(0xe0a020), tip = new THREE.Color(0x8a3a10), green = new THREE.Color(0xc9d98a);
      for (let i = 0; i < 6; i++) {
        const st = paint(new THREE.CylinderGeometry(0.005, 0.005, 0.42, 4).toNonIndexed().translate(0, 0.21, 0), stamen, stamen, 0, 1);
        const an = new THREE.SphereGeometry(0.022, 6, 5).toNonIndexed().translate(0, 0.42, 0);
        paint(an, tip, tip, 0, 1);
        const m = M4().makeRotationY((i / 6) * Math.PI * 2 + 0.3).multiply(M4().makeRotationX(0.32 + (i % 2) * 0.14));
        st.applyMatrix4(m); an.applyMatrix4(m);
        parts.push(st, an);
      }
      const heart = paint(new THREE.ConeGeometry(0.05, 0.14, 6, 1).toNonIndexed().translate(0, 0.07, 0), green, green, 0, 1);
      parts.push(heart);
    }
    return mergeGeos(parts);
  }

  const FLOWER_SCALE = { rose: 1.55, gerbera: 1.18, lily: 1.3 };
  const flowerGeoCache = new Map();
  function flowerGeoFor(type, pal) {
    const key = type + '|' + pal;
    let g = flowerGeoCache.get(key);
    if (!g) { g = buildFlower(type, pal); flowerGeoCache.set(key, g); }
    return g;
  }
  const flowerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.04, emissive: 0x2a0a14, emissiveIntensity: 0.42, side: THREE.DoubleSide });
  const stemMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(D.stem || 0x3cae6c), roughness: 0.6, emissive: 0x0a3a1a, emissiveIntensity: 0.55 });

  const DOME_C = new THREE.Vector3(0, D.dome[3], 0);
  const FLOWERS = D.count;
  const flowerMeshes = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < FLOWERS; i++) {
    const cosT = 1 - (i + 0.5) / FLOWERS;
    const sinT = Math.sqrt(1 - cosT * cosT);
    const az = i * 2.39996;
    const dir = new THREE.Vector3(sinT * Math.cos(az), cosT, sinT * Math.sin(az));
    const pos = DOME_C.clone().add(new THREE.Vector3(dir.x * D.dome[0], dir.y * D.dome[1], dir.z * D.dome[2]));
    const spec = D.mix[i % D.mix.length];
    const f = new THREE.Mesh(flowerGeoFor(spec[0], spec[1]), flowerMat);
    f.position.copy(pos);
    f.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    const fs = FLOWER_SCALE[spec[0]] * D.scale * rand(0.88, 1.08);
    f.userData.s = fs;
    f.scale.setScalar(0.001);
    flowerMeshes.push(f);
    bouquet.add(f);

    const from = new THREE.Vector3(rand(-0.12, 0.12), -0.15, rand(-0.12, 0.12));
    const d = pos.clone().sub(from);
    const len = d.length();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, len, 6), stemMat);
    stem.position.copy(from).addScaledVector(d, 0.5);
    stem.quaternion.setFromUnitVectors(up, d.clone().normalize());
    bouquet.add(stem);
  }
  const leafGeo = new THREE.SphereGeometry(1, 10, 6);
  for (let i = 0; i < D.leaf; i++) {
    const leaf = new THREE.Mesh(leafGeo, stemMat);
    const a = (i / D.leaf) * Math.PI * 2;
    leaf.scale.set(0.07, 0.34, 0.02);
    leaf.position.set(Math.cos(a) * 0.28, 2.2 + (i % 3) * 0.12, Math.sin(a) * 0.28);
    leaf.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
    bouquet.add(leaf);
  }
  // baby's breath: diminutas flores blancas entre el ramo
  {
    const pts = [];
    for (let i = 0; i < D.baby; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0.25, 0.95);
      pts.push(Math.cos(a) * r * D.dome[0], rand(1.95, 3.5), Math.sin(a) * r * D.dome[2]);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const baby = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xfff6e6, size: 0.075, transparent: true, opacity: 0.92, depthWrite: false }));
    bouquet.add(baby);
  }
  // envoltorio translúcido + listón del diseño
  const wrapGeo = new THREE.CylinderGeometry(D.wrap[2], D.wrap[3], D.wrap[4], 18, 1, true);
  const wrap = new THREE.Mesh(wrapGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(D.wrap[0]), transparent: true, opacity: D.wrap[1], side: THREE.DoubleSide, depthWrite: false }));
  wrap.position.y = D.wrap[5];
  bouquet.add(wrap);
  const wrap2 = new THREE.Mesh(wrapGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  wrap2.scale.set(1.08, 1.02, 1.08); wrap2.position.y = D.wrap[5] - 0.04;
  bouquet.add(wrap2);
  {
    const ribbonMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(D.ribbon), roughness: 0.35, metalness: 0.32, emissive: new THREE.Color(D.ribbon), emissiveIntensity: 0.12 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 28), ribbonMat);
    band.rotation.x = Math.PI / 2; band.position.y = D.wrap[5] - 0.02;
    bouquet.add(band);
    [-1, 1].forEach((sgn) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.018), ribbonMat);
      tail.position.set(sgn * 0.13, D.wrap[5] - 0.19, 0.12);
      tail.rotation.set(0.2, 0, sgn * 0.34);
      bouquet.add(tail);
    });
  }

  const BOUQUET_Y = 0.85;
  const pinAnchor = new THREE.Vector3(0.42, 2.1, 0.36);

  /* ---- Corazones 3D ---- */
  const heart3D = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 12 });
  heart3D.translate(-0.25, -0.47, -0.08);
  const heartMats = [
    new THREE.MeshStandardMaterial({ color: 0xff2a4d, roughness: 0.35, emissive: 0x7a0016, emissiveIntensity: 0.6 }),
    new THREE.MeshStandardMaterial({ color: 0xffb6c9, roughness: 0.35, emissive: 0x7a3a50, emissiveIntensity: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xfff1f6, roughness: 0.4, emissive: 0x806a72, emissiveIntensity: 0.5 })
  ];
  const hearts = [];
  const heartGroup = new THREE.Group();
  scene.add(heartGroup);
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(heart3D, heartMats[i % 3 === 0 ? 0 : (i % 3 === 1 ? 1 : 2)]);
    m.visible = false;
    m.userData = { vel: new THREE.Vector3(), spin: new THREE.Vector3(), s: rand(0.2, 0.46), life: 0, ambient: false };
    heartGroup.add(m);
    hearts.push(m);
  }
  let heartsActive = false;

  function spawnHeartBurst(h) {
    const u = h.userData;
    h.position.set(rand(-0.5, 0.5), 1.7, rand(-0.5, 0.5));
    const a = rand(0, Math.PI * 2);
    const sp = rand(0.6, 2.4);
    u.vel.set(Math.cos(a) * sp, rand(2.8, 6.2), Math.sin(a) * sp);
    u.spin.set(rand(-2, 2), rand(-3, 3), rand(-1.5, 1.5));
    u.ambient = false;
    u.s = rand(0.2, 0.46);
    h.scale.setScalar(0.001);
    gsap.to(h.scale, { x: u.s, y: u.s, z: u.s, duration: 0.5, ease: 'back.out(2)' });
    h.visible = true;
  }

  function respawnHeartAmbient(h) {
    const u = h.userData;
    h.position.set(rand(-4.2, 4.2), rand(6.5, 9), rand(-3, 3));
    u.vel.set(rand(-0.15, 0.15), rand(-0.9, -0.45), rand(-0.1, 0.1));
    u.spin.set(rand(-1, 1), rand(-1.6, 1.6), rand(-0.8, 0.8));
    u.ambient = true;
    h.scale.setScalar(0.001);
    gsap.to(h.scale, { x: u.s, y: u.s, z: u.s, duration: 0.8 });
  }

  /* ---- Pétalos cayendo ---- */
  const PETALS = reduceMotion ? 40 : 110;
  const petalGeo = new THREE.PlaneGeometry(0.15, 0.26, 1, 3);
  {
    const p = petalGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, x * x * 5 + y * y * 1.5);
      p.setX(i, x * (1 - Math.abs(y) * 0.9));
    }
    petalGeo.computeVertexNormals();
  }
  const petals = new THREE.InstancedMesh(
    petalGeo,
    new THREE.MeshStandardMaterial({ color: COLORS.petal, side: THREE.DoubleSide, roughness: 0.55, emissive: 0x50000a, emissiveIntensity: 0.7 }),
    PETALS
  );
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  scene.add(petals);
  const pd = [];
  for (let i = 0; i < PETALS; i++) {
    pd.push({
      x: rand(-7, 7), y: rand(-1.5, 10), z: rand(-5, 5),
      vy: rand(0.35, 0.9), ph: rand(0, 6.28), sw: rand(0.3, 0.9),
      rx: rand(0, 6.28), ry: rand(0, 6.28), rz: rand(0, 6.28),
      sx: rand(-1.5, 1.5), sy: rand(-1.5, 1.5), sz: rand(-1.5, 1.5),
      sc: rand(0.65, 1.3)
    });
  }
  const dummy = new THREE.Object3D();

  /* ---- Polvo brillante ---- */
  const DUST = reduceMotion ? 120 : 320;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST * 3);
  const dustSpd = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = rand(-8, 8);
    dustPos[i * 3 + 1] = rand(-1.5, 10);
    dustPos[i * 3 + 2] = rand(-6, 5);
    dustSpd[i] = rand(0.05, 0.22);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, map: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)'), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  /* ---- Destellos que salen de la caja ---- */
  const SPK = 170;
  const spkGeo = new THREE.BufferGeometry();
  const spkPos = new Float32Array(SPK * 3);
  const spkVel = new Float32Array(SPK * 3);
  const spkLife = new Float32Array(SPK);
  for (let i = 0; i < SPK; i++) { spkPos[i * 3 + 1] = -50; spkLife[i] = rand(0, 3); }
  spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const spkMat = new THREE.PointsMaterial({ color: 0xffd0e8, size: 0.1, map: glowTexture('rgba(255,255,255,1)', 'rgba(255,170,215,0.5)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparkles = new THREE.Points(spkGeo, spkMat);
  sparkles.frustumCulled = false;
  scene.add(sparkles);
  let sparklesOn = false;

  function resetSpark(i) {
    spkPos[i * 3] = rand(-0.85, 0.85);
    spkPos[i * 3 + 1] = rand(1.2, 1.7);
    spkPos[i * 3 + 2] = rand(-0.85, 0.85);
    spkVel[i * 3] = rand(-0.18, 0.18);
    spkVel[i * 3 + 1] = rand(0.5, 1.6);
    spkVel[i * 3 + 2] = rand(-0.18, 0.18);
    spkLife[i] = rand(1.5, 3.2);
  }

  /* ---- Resplandor de la boca de la caja ---- */
  const mouthGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,190,225,0.5)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  mouthGlow.position.set(0, 1.6, 0);
  mouthGlow.scale.set(4.5, 4.5, 1);
  scene.add(mouthGlow);

  /* ---- Efectos de apertura: ondas, rayos de luz y temblor ---- */
  const shockRings = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 72), new THREE.MeshBasicMaterial({ color: 0xffc4e2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.04;
    scene.add(m);
    return m;
  });

  const beamTex = (() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(255,225,240,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  })();
  const beams = new THREE.Group();
  beams.position.y = 1.55;
  scene.add(beams);
  for (let i = 0; i < 3; i++) {
    const bm = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3 + i * 0.5, 0.45, 6.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffd6ea, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    bm.position.y = 3.25;
    bm.userData.sp = 0.25 + i * 0.12;
    beams.add(bm);
  }
  const shake = { x: 0, y: 0 };

  /* ---- Mariposas ---- */
  function wingTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 200;
    const g = c.getContext('2d');
    // ala izquierda dibujada hacia la derecha (el pivote queda en x=0)
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#f9d7e8');
    grad.addColorStop(1, '#e58ab8');
    g.fillStyle = grad;
    g.strokeStyle = '#2a1520';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(4, 96);
    g.bezierCurveTo(30, 8, 170, -10, 250, 30);   // ala delantera
    g.bezierCurveTo(262, 70, 200, 100, 140, 108);
    g.bezierCurveTo(210, 120, 238, 160, 200, 188); // ala trasera
    g.bezierCurveTo(140, 206, 50, 170, 4, 104);
    g.closePath();
    g.fill();
    g.stroke();
    // venas
    g.lineWidth = 2.2;
    g.strokeStyle = 'rgba(60,20,40,0.75)';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(8, 100);
      const a = -0.95 + i * 0.26;
      g.quadraticCurveTo(110, 100 + Math.sin(a) * 40, 150 + Math.cos(a) * 95, 100 + Math.sin(a) * 105);
      g.stroke();
    }
    // manchas
    g.fillStyle = 'rgba(255,255,255,0.6)';
    [[200, 45], [226, 58], [190, 160]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
    const t = new THREE.CanvasTexture(c);
    return t;
  }
  const wingTex = wingTexture();
  const wingGeo = new THREE.PlaneGeometry(1.0, 0.78);
  wingGeo.translate(0.5, 0, 0);
  const wingMat = new THREE.MeshBasicMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.05, color: 0xffe6f0 });

  const butterflies = [];
  function makeButterfly(i) {
    const grp = new THREE.Group();
    const flap = new THREE.Group();
    grp.add(flap);
    const wl = new THREE.Group(), wr = new THREE.Group();
    const ml = new THREE.Mesh(wingGeo, wingMat);
    ml.rotation.x = -Math.PI / 2;
    ml.scale.x = -1;
    wl.add(ml);
    const mr = new THREE.Mesh(wingGeo, wingMat);
    mr.rotation.x = -Math.PI / 2;
    wr.add(mr);
    flap.add(wl, wr);
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.38, 8), new THREE.MeshBasicMaterial({ color: 0x1a0d14 }));
    bodyM.rotation.x = Math.PI / 2;
    flap.add(bodyM);
    grp.scale.setScalar(0);
    scene.add(grp);
    const b = {
      grp, wl, wr,
      ph: i * 2.1, spd: rand(0.16, 0.26),
      rx: rand(3.2, 5.2), ry: rand(1.0, 1.9), rz: rand(2.4, 3.8), cy: 3.0 + i * 0.4,
      fs: rand(14, 19), target: 0.55 + i * 0.06
    };
    butterflies.push(b);
    return b;
  }
  makeButterfly(0); makeButterfly(1); makeButterfly(2);
  gsap.to(butterflies[0].grp.scale, { x: butterflies[0].target, y: butterflies[0].target, z: butterflies[0].target, duration: 1.4, delay: 0.6, ease: 'back.out(1.5)' });

  function butterflyPos(b, t, out) {
    const a = t * b.spd + b.ph;
    out.set(Math.sin(a) * b.rx, b.cy + Math.sin(a * 1.7) * b.ry, Math.cos(a * 0.8) * b.rz);
    return out;
  }

  /* ---- Letras del diseño del día (por ej. "TE AMO MI BEBÉ") ---- */
  const letterSprites = [];
  const letterGroup = new THREE.Group();
  scene.add(letterGroup);

  function letterTexture(ch) {
    const c = document.createElement('canvas');
    c.width = c.height = 192;
    const g = c.getContext('2d');
    g.font = D.weight + ' 108px "' + D.font + '", Cinzel, "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = D.glow;
    g.shadowBlur = 22;
    const grd = g.createLinearGradient(0, 30, 0, 160);
    grd.addColorStop(0, D.colors[0]);
    grd.addColorStop(0.52, D.colors[1]);
    grd.addColorStop(1, D.colors[2]);
    g.fillStyle = grd;
    g.fillText(ch, 96, 102);
    g.shadowBlur = 0;
    g.lineWidth = 1.8;
    g.strokeStyle = D.stroke;
    g.strokeText(ch, 96, 102);
    return new THREE.CanvasTexture(c);
  }

  function buildLetters() {
    const step = D.step, gap = D.gap, lh = 0.62 * D.size;
    const lines = D.text;
    D.text.forEach((text, li) => {
      let total = 0;
      for (const ch of text) total += ch === ' ' ? gap : step;
      let x = -total / 2;
      const lineY = 6.55 + ((lines.length - 1) / 2 - li) * lh;
      for (const ch of text) {
        if (ch === ' ') { x += gap; continue; }
        const mat = new THREE.SpriteMaterial({ map: letterTexture(ch), transparent: true, opacity: 0, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(0.001, 0.001, 1);
        const px = x + step / 2;
        sp.position.set(px, lineY - Math.pow(px * 0.16, 2) * 0.5, 0);
        sp.userData = { baseY: sp.position.y, idx: letterSprites.length, s: D.size };
        letterGroup.add(sp);
        letterSprites.push(sp);
        x += step;
      }
    });
  }
  const fontReady = Promise.race([
    (document.fonts && document.fonts.load ? document.fonts.load(D.weight + ' 100px "' + D.font + '"') : Promise.resolve()),
    new Promise(r => setTimeout(r, 1800))
  ]).catch(() => {}).then(buildLetters);

  /* ======================================================================
     Estados y secuencia de apertura
  ====================================================================== */
  let state = 'locked'; // locked → opening → open → letter
  const hint = $('hint');
  const pin = $('pin-card');
  const btnLetter = $('btn-letter');
  const btnReplay = $('btn-replay');

  const baseDist = () => state === 'open' || state === 'letter' ? 13.8 : 11.5;
  cam.dist = baseDist();

  function showHint(text) {
    hint.textContent = text;
    hint.classList.add('shown');
  }
  function hideHint() { hint.classList.remove('shown'); }

  setTimeout(() => showHint('Toca el regalo'), 900);

  /* ---- Orientación de la cámara: azimut 0 = justo ENFRENTE del regalo (el lado del candado y del texto) ---- */
  const POLAR_FRONT = Math.acos(2.3 / Math.hypot(2.3, 10));   // misma altura con la que empieza la escena
  function cameraAngles() {
    const o = camera.position.clone().sub(controls.target), r = o.length() || 1;
    return { az: Math.atan2(o.x, o.z), pol: Math.acos(Math.max(-1, Math.min(1, o.y / r))) };
  }
  function setCameraAngles(az, pol) {
    const o = camera.position.clone().sub(controls.target), r = o.length() || 1;
    o.set(r * Math.sin(pol) * Math.sin(az), r * Math.cos(pol), r * Math.sin(pol) * Math.cos(az));
    camera.position.copy(controls.target).add(o);
  }

  function openGift() {
    if (state !== 'locked') return;
    if (window.Romance12 && window.Romance12.blocksGift()) return; // 12/12 bloqueado
    state = 'opening';
    hideHint();
    AudioFX.start();
    AudioFX.unlock();

    const tl = gsap.timeline();
    const speed = reduceMotion ? 0.01 : 1;
    tl.timeScale(1 / speed);

    // acercar cámara
    tl.to(cam, { dist: 7.6, ty: 1.5, duration: 1.4, ease: 'power2.inOut' }, 0);
    // el giro automático se detiene y la cámara se coloca justo ENFRENTE del regalo, centrada
    tl.to(controls, { autoRotateSpeed: 0, duration: 0.5 }, 0);
    {
      const from = cameraAngles();
      const pr = { a: from.az, p: from.pol };
      tl.to(pr, { a: 0, p: POLAR_FRONT, duration: 1.8, ease: 'power2.inOut', onUpdate: () => setCameraAngles(pr.a, pr.p) }, 0);
    }

    // sacudir candado
    tl.to(lock.rotation, { z: 0.28, duration: 0.07, repeat: 7, yoyo: true, ease: 'sine.inOut' }, 0.6);
    tl.to(shackle.position, { y: 0.2, duration: 0.18, ease: 'power2.out' }, 1.25);
    tl.to(shackle.rotation, { y: 0.9, duration: 0.2 }, 1.28);
    tl.add(() => AudioFX.unlock(), 1.25);
    tl.to(lock.position, { y: 0.1, z: BODY_W / 2 + 0.9, duration: 0.7, ease: 'power2.in' }, 1.55);
    tl.to(lock.rotation, { x: 1.4, z: 0.6, duration: 0.7, ease: 'power1.in' }, 1.55);
    tl.to(lock.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.25 }, 2.1);

    // abrir tapa
    tl.add(() => {
      AudioFX.chime();
      bouquet.visible = true;
      bouquet.scale.setScalar(0.35);
      bouquet.position.y = 0.2;
      heartsActive = true;
      sparklesOn = true;
      hearts.forEach((h, i) => setTimeout(() => spawnHeartBurst(h), i * 18));
    }, 2.0);
    tl.to(lidPivot.rotation, { x: -1.95, duration: 1.1, ease: 'back.out(1.5)' }, 2.0);
    tl.to(innerLight, { intensity: 3.2, duration: 0.6 }, 2.0);
    tl.to(mouthGlow.material, { opacity: 1, duration: 0.35 }, 2.0);
    tl.to(mouthGlow.material, { opacity: 0.35, duration: 1.6 }, 2.4);
    tl.to(spkMat, { opacity: 0.95, duration: 0.6 }, 2.0);

    // anticipación: la caja se aprieta y salta
    tl.to(gift.scale, { x: 1.07, y: 0.88, z: 1.07, duration: 0.2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.55);
    tl.to(gift.scale, { x: 0.93, y: 1.14, z: 0.93, duration: 0.14, ease: 'power2.out' }, 2.0);
    tl.to(gift.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'elastic.out(1,0.35)' }, 2.14);

    // temblor de cámara + ondas de luz + rayos
    tl.to(shake, { x: 0.14, y: 0.08, duration: 0.045, repeat: 11, yoyo: true, ease: 'none' }, 2.0);
    tl.set(shake, { x: 0, y: 0 }, 2.6);
    shockRings.forEach((r, i) => {
      tl.fromTo(r.scale, { x: 1, y: 1, z: 1 }, { x: 7.5, y: 7.5, z: 7.5, duration: 1.5, ease: 'power2.out' }, 2.0 + i * 0.28);
      tl.fromTo(r.material, { opacity: 0.95 }, { opacity: 0, duration: 1.5, ease: 'power1.in' }, 2.0 + i * 0.28);
    });
    beams.children.forEach((bm, i) => {
      tl.to(bm.material, { opacity: 0.38 - i * 0.08, duration: 0.5 }, 2.05);
      tl.to(bm.material, { opacity: 0.14 - i * 0.025, duration: 2.2 }, 2.7);
    });
    tl.fromTo(beams.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power3.out' }, 2.05);

    // flores que florecen una por una y el ramo gira al subir
    flowerMeshes.forEach((f, i) => {
      tl.to(f.scale, { x: f.userData.s, y: f.userData.s, z: f.userData.s, duration: 0.8, ease: 'back.out(2.4)' }, 2.5 + i * 0.07);
    });
    tl.fromTo(bouquet.rotation, { y: -2.4 }, { y: 0, duration: 2.1, ease: 'power3.out' }, 2.25);

    // ramo
    tl.to(bouquet.scale, { x: 1, y: 1, z: 1, duration: 1.9, ease: 'back.out(1.25)' }, 2.25);
    tl.to(bouquet.position, { y: BOUQUET_Y, duration: 1.9, ease: 'power3.out' }, 2.25);

    // tapa sale flotando
    tl.to(lidPivot.position, { x: 1.7, y: 3.0, z: -1.2, duration: 1.8, ease: 'power2.out' }, 2.9);
    tl.to(lidPivot.rotation, { x: -1.15, y: 0.55, z: -0.55, duration: 1.8, ease: 'power2.out' }, 2.9);

    // mariposas
    [1, 2].forEach((k, j) => {
      const b = butterflies[k];
      tl.to(b.grp.scale, { x: b.target, y: b.target, z: b.target, duration: 1.2, ease: 'back.out(1.5)' }, 3.2 + j * 0.5);
    });

    // cámara final
    tl.to(cam, { dist: 13.8, ty: 3.4, duration: 2.2, ease: 'power2.inOut' }, 3.4);
    // (el giro lento se reanuda más abajo, cuando el texto ya se leyó de frente)

    // texto 3D
    tl.add(() => {
      fontReady.then(() => {
        letterSprites.forEach((sp, i) => {
          gsap.to(sp.material, { opacity: 1, duration: 0.7, delay: i * 0.12 });
          gsap.to(sp.scale, { x: sp.userData.s, y: sp.userData.s, duration: 0.9, delay: i * 0.12, ease: 'back.out(2)' });
        });
      });
    }, 3.8);

    // cuando el texto "TE AMO MI BEBÉ" ya se vio de frente, el regalo gira despacio hacia un lado al azar (izquierda o derecha)
    if (!reduceMotion) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      tl.add(() => { controls.autoRotate = true; }, 7.0);
      tl.to(controls, { autoRotateSpeed: dir * 0.5, duration: 3, ease: 'power1.inOut' }, 7.0);
    }

    // listo
    tl.add(() => {
      state = 'open';
      pin.classList.add('shown');
      btnLetter.hidden = false;
      btnLetter.classList.add('blink');
      btnReplay.hidden = false;
      showHint('Toca la tarjeta para leer');
    }, 5.6);
  }

  /* ---- Carta ---- */
  const stage = $('letter-stage');
  const bodyEl = $('letter-body-content');
  const quoteEl = $('final-romantic-quote');
  let LINES = [];
  let typingTimer = null, typed = false;

  /* ======================================================================
     Calendario de mensajes (hora de El Salvador, UTC-6)
     - 11/11: la carta original.  - 12/11 al 12/12: un mensaje distinto cada día.
     - Antes del 11/11 se muestra la carta del 11/11; después del 12/12, la del 12/12.
  ====================================================================== */
  const START = { y: 2026, m: 11, d: 11 };
  const N = 'Para mi novia, con todo mi cariño';
  const MESSAGES = [
    { title: 'Para mi futura novia, con todo mi cariño', lines: [
        'Se que este dia no hay flores, es una lastima no poder verte pero entiendo el porque.',
        'Sé que hoy no nos veremos y no hay flores nuevas, pero te dejo estas virtuales.',
        'Quiero regalarte flores cada mes que sigamos juntos, como una forma de agradecer que estés a mi lado.',
        'Tú eres la razón de mi felicidad, ahora tengo una razón por la cual superarme también.',
        'Por ti soy cariñoso.',
        'Nunca olvides lo maravilloso que es para mí tenerte en este mundo. Gracias por estar siempre a mi lado, por compartir este día. Te quiero, mi vida. ❤️',
        'Sé que serás tú, serás la última mujer que amaré; estoy muy seguro, no quiero a nadie más.',
        'Te deseo un lindo día. SIEMPRE SERAS MI DESEO I I/I I 🩵'
      ], quote: 'Te amo mi nalgona. ❤️', photo: true },
    { title: N, lines: ['Hoy amanecí pensando en ti, y eso ya hizo bonito mi día.', 'Gracias por ser parte de mi vida, todavía me cuesta creer lo afortunado que soy.', 'Prometo cuidarte y quererte un poquito más cada día. ❤️'], quote: 'Contigo todo es más bonito. ❤️' },
    { title: N, lines: ['Hay sonrisas que iluminan cualquier lugar, y la tuya es mi favorita.', 'Cuando te veo reír, siento que el mundo se detiene un momento.', 'Gracias por regalarme tantas de ellas. ❤️'], quote: 'Tu sonrisa es mi lugar favorito. ❤️' },
    { title: N, lines: ['A veces me quedo pensando en cómo fue que la vida nos juntó.', 'Y siempre llego a la misma conclusión: valió la pena esperar por ti.', 'Hoy y siempre, te elijo a ti. ❤️'], quote: 'Te elijo hoy, mañana y siempre. ❤️' },
    { title: N, lines: ['Contigo aprendí que la felicidad también está en las cosas simples.', 'Un mensaje tuyo, tu risa, tu voz… todo me alegra el día.', 'Gracias por hacerme tan feliz sin esfuerzo. ❤️'], quote: 'Eres mi alegría de cada día. ❤️' },
    { title: N, lines: ['Si pudiera pedir un deseo, te pediría a ti una y otra vez.', 'Porque contigo hasta los días difíciles se sienten más ligeros.', 'Eres mi lugar seguro. ❤️'], quote: 'Eres mi lugar seguro. ❤️' },
    { title: N, lines: ['Quiero que sepas que estoy muy orgulloso de la mujer que eres.', 'Tu forma de ser, tu corazón y tus ganas me inspiran.', 'Cuenta conmigo para todo, mi amor. ❤️'], quote: 'Siempre estaré de tu lado. ❤️' },
    { title: N, lines: ['Mi parte favorita del día es cuando hablo contigo.', 'No importa cuán cansado esté, tu voz siempre me da calma.', 'Gracias por ser mi paz. ❤️'], quote: 'Tu voz es mi calma. ❤️' },
    { title: N, lines: ['Hoy quiero recordarte lo hermosa que eres, por fuera y por dentro.', 'Eres de esas personas que hacen mejor a quien las quiere.', 'Y yo soy muy afortunado de quererte. ❤️'], quote: 'Eres hermosa en todos los sentidos. ❤️' },
    { title: N, lines: ['Sueño con todas las cosas que vamos a vivir juntos.', 'Viajes, risas, abrazos largos y muchas flores para ti.', 'Lo mejor de mi futuro tiene tu nombre. ❤️'], quote: 'Mi mejor futuro tiene tu nombre. ❤️' },
    { title: N, lines: ['Gracias por tenerme paciencia y quererme tal como soy.', 'Contigo no tengo que fingir nada, y eso vale muchísimo para mí.', 'Te quiero con todo mi corazón. ❤️'], quote: 'Contigo puedo ser yo. ❤️' },
    { title: N, lines: ['Si el amor tuviera una forma, sería tu abrazo.', 'Ese donde el tiempo se detiene y todo está bien.', 'Ya quiero abrazarte otra vez. ❤️'], quote: 'Tu abrazo es mi hogar. ❤️' },
    { title: N, lines: ['Hoy solo vine a decirte algo sencillo: gracias.', 'Gracias por existir, por quedarte y por quererme.', 'Eso es más de lo que alguna vez soñé. ❤️'], quote: 'Gracias por quedarte. ❤️' },
    { title: N, lines: ['Me encanta lo bien que nos entendemos, incluso en silencio.', 'Contigo hasta los momentos callados se sienten completos.', 'Eres mi mejor compañía. ❤️'], quote: 'Eres mi mejor compañía. ❤️' },
    { title: N, lines: ['Quiero ser la razón de tus sonrisas, como tú eres la razón de las mías.', 'Cada día me esfuerzo por ser mejor para ti.', 'Gracias por inspirarme. ❤️'], quote: 'Contigo quiero ser mejor. ❤️' },
    { title: N, lines: ['Si un día dudas de cuánto vales, recuerda este mensaje.', 'Vales oro, mi vida, y yo te lo voy a recordar siempre.', 'Eres amada, eres suficiente, eres increíble. ❤️'], quote: 'Eres amada, eres suficiente. ❤️' },
    { title: N, lines: ['Desde que estás en mi vida, todo se ve con más color.', 'Hasta lo cotidiano se siente especial cuando lo comparto contigo.', 'Gracias por pintar mis días. ❤️'], quote: 'Pintas mis días de colores. ❤️' },
    { title: N, lines: ['Hoy te escribo solo porque me nacen las ganas de quererte.', 'Eres mi pensamiento favorito a cualquier hora.', 'Te quiero, mi vida. ❤️'], quote: 'Eres mi pensamiento favorito. ❤️' },
    { title: N, lines: ['Ya casi termina el mes, y quiero agradecerte por cada momento.', 'Por las risas, las conversaciones y los abrazos.', 'Cada recuerdo contigo es un tesoro. ❤️'], quote: 'Cada momento contigo es un tesoro. ❤️' },
    { title: N, lines: ['Prometí regalarte flores cada mes, y hoy te recuerdo esa promesa.', 'Porque mereces cosas lindas, y quiero dártelas todas.', 'Tú eres mi flor favorita. ❤️'], quote: 'Eres mi flor favorita. ❤️' },
    { title: N, lines: ['Empieza diciembre y lo primero que quiero es dedicártelo a ti.', 'Que este mes esté lleno de luces, abrazos y momentos que no se olviden.', 'Contigo, la Navidad ya se siente más cálida. ❤️'], quote: 'Contigo todo brilla más. ❤️' },
    { title: N, lines: ['Te pienso más de lo que imaginas.', 'En lo que haces, en cómo estás y en lo mucho que quiero verte feliz.', 'Tu felicidad es la mía. ❤️'], quote: 'Tu felicidad es la mía. ❤️' },
    { title: N, lines: ['Gracias por ser tan tú.', 'Con tus detalles, tus ocurrencias y tu manera tan linda de querer.', 'No cambies nunca, mi amor. ❤️'], quote: 'Me encanta cómo eres. ❤️' },
    { title: N, lines: ['Si algún día el mundo se siente pesado, ven conmigo.', 'Te prometo un abrazo, una escucha atenta y todo mi cariño.', 'No estás sola, nunca. ❤️'], quote: 'Nunca estás sola. ❤️' },
    { title: N, lines: ['Eres la persona con la que quiero compartir mis mejores noticias.', 'Y también con la que quiero atravesar los días complicados.', 'Contigo, todo es posible. ❤️'], quote: 'Contigo todo es posible. ❤️' },
    { title: N, lines: ['Hoy quiero hacerte una promesa sencilla: seguir enamorándote.', 'Con detalles, con palabras y con acciones, cada día.', 'Porque tú lo mereces todo. ❤️'], quote: 'Seguiré enamorándote. ❤️' },
    { title: N, lines: ['Mi corazón tiene un lugar especial y está ocupado por ti.', 'Ese lugar es tuyo, y siempre lo será.', 'Te quiero muchísimo. ❤️'], quote: 'Mi corazón tiene tu nombre. ❤️' },
    { title: N, lines: ['Hay cosas que no se pueden explicar, como lo que siento cuando te veo.', 'Es calma, es alegría y son ganas de abrazarte fuerte.', 'Eso eres tú para mí. ❤️'], quote: 'Eres calma y alegría. ❤️' },
    { title: N, lines: ['Contigo aprendí que el amor es cuidar, escuchar y estar presente.', 'Y quiero hacerlo bien, siempre para ti.', 'Gracias por enseñarme a querer así. ❤️'], quote: 'Contigo aprendí a querer. ❤️' },
    { title: N, lines: ['Cada día que pasa me emociona más lo que viene.', 'Hay algo muy bonito esperándote al final de este camino de mensajes.', 'Pronto lo sabrás, mi amor. ❤️'], quote: 'Lo mejor está por llegar. ❤️' },
    { title: N, lines: ['Mañana es un día muy especial, y no puedo esperar.', 'Quiero que sepas que cada mensaje que te dejé nació del corazón.', 'Gracias por leerlos todos, mi vida. ❤️'], quote: 'Mañana es nuestro día. ❤️' },
    // 12/12: este texto anterior se conserva, pero ya no se muestra; la carta nueva llega desde Apps Script (módulo Romance12).
    { title: 'Para ti, hoy y siempre', lines: [
        'Estos últimos días hemos pasado mucho tiempo juntos, y quiero hacerte una promesa.',
        'Prometo amarte sobre todas las cosas, buscar siempre las salidas que nos beneficien e intentar ser cada día mejor.',
        'Este regalo es mi promesa de que mi amor jamás será menos con el tiempo que convivamos; nace de lo más profundo de mí para demostrarte cuánto te amo.',
        'Gracias por quedarte y por dejarte amar. Eres lo más bonito que me ha pasado, mi vida. ❤️'
      ], quote: 'Te amo, hoy y siempre. ❤️', photo: true }
  ];

  // Del 12/11 al 11/12 el título y la frase final cambian cada día (se intercalan).
  // El 11/11 y el 12/12 conservan los suyos.
  const TITLES = ['Para alguien especial', 'Para ti, preciosa', 'Para mi persona favorita', 'Para ti, mi cielo',
                  'Para quien me hace feliz', 'Para ti, mi vida', 'Para mi razón de sonreír', 'Para ti, con todo mi cariño'];
  const QUOTES = ['Te quiero mucho. ❤️', 'Te amo. ❤️', 'Te adoro. ❤️', 'Te quiero con el alma. ❤️',
                  'Te amo muchísimo. ❤️', 'Te adoro, mi vida. ❤️', 'Te quiero siempre. ❤️', 'Te amo con todo mi corazón. ❤️'];
  MESSAGES.forEach((m, i) => {
    if (i === 0 || i === MESSAGES.length - 1) return;
    m.title = TITLES[(i - 1) % TITLES.length];
    m.quote = QUOTES[(i - 1) % QUOTES.length];
  });

  /* Diseños de papel: cambian cada día (se repiten en ciclo). El 11/11 y el 12/12 usan el pergamino original. */
  const PAPERS = [
    { name: 'pergamino', p0: '#efd9ab', p1: '#e0bd88', p2: '#c79a63', t1: '120, 70, 28', t2: '110, 62, 22', edge: '80, 42, 14', line: '122, 74, 30', ink: '#24140a', title: '#8a0c2b' },
    { name: 'rosa',      p0: '#f6d9d9', p1: '#e7b3b8', p2: '#cf8f98', t1: '150, 60, 80', t2: '140, 50, 75', edge: '100, 30, 50', line: '140, 60, 80', ink: '#3a1220', title: '#8a0c2b' },
    { name: 'marfil',    p0: '#fbf1d9', p1: '#f0dfb5', p2: '#dcc48f', t1: '150, 120, 60', t2: '140, 110, 50', edge: '110, 85, 40', line: '140, 110, 50', ink: '#2e2010', title: '#7a1230' },
    { name: 'azul',      p0: '#dfe6ee', p1: '#bccbdc', p2: '#94a8c0', t1: '60, 90, 130', t2: '50, 80, 120', edge: '30, 50, 80', line: '60, 85, 120', ink: '#14202e', title: '#7a1030' },
    { name: 'salvia',    p0: '#e3ead0', p1: '#c6d3a6', p2: '#a2b57e', t1: '80, 110, 50', t2: '70, 100, 45', edge: '45, 65, 25', line: '80, 105, 50', ink: '#1c2a14', title: '#7a1030' },
    { name: 'lavanda',   p0: '#ece0f2', p1: '#d3bfe3', p2: '#b49ccc', t1: '110, 70, 140', t2: '100, 60, 130', edge: '65, 35, 90', line: '100, 70, 130', ink: '#271636', title: '#7a0c4b' }
  ];
  const paperFor = (i) => (i === 0 || i === MESSAGES.length - 1) ? PAPERS[0] : PAPERS[i % PAPERS.length];
  function applyPaper(i) {
    const T = paperFor(i), st = stage.style;
    st.setProperty('--pp0', T.p0); st.setProperty('--pp1', T.p1); st.setProperty('--pp2', T.p2);
    st.setProperty('--pt1', T.t1); st.setProperty('--pt2', T.t2); st.setProperty('--pedge', T.edge);
    st.setProperty('--pline-rgb', T.line); st.setProperty('--ink', T.ink); st.setProperty('--title-ink', T.title);
  }

  const DAY_MS = 86400000;
  const START_UTC = Date.UTC(START.y, START.m - 1, START.d);

  // "hoy" en El Salvador (UTC-6, sin horario de verano), como UTC de medianoche
  function todayES() {
    try {
      const q = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(location.search).get('dia') || '');
      if (q) return Date.UTC(+q[1], +q[2] - 1, +q[3]);
    } catch (e) {}
    try {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date()).split('-').map(Number);
      return Date.UTC(p[0], p[1] - 1, p[2]);
    } catch (e) {
      const d = new Date(Date.now() - 6 * 3600 * 1000);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
  }
  const idxFor = (utc) => Math.max(0, Math.min(MESSAGES.length - 1, Math.round((utc - START_UTC) / DAY_MS)));
  const fmtDate = (utc) => { const d = new Date(utc); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); };

  const PHOTO1_DATA = 'data:image/jpeg;base64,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';
  const PHOTO2_DATA = ''; // se rellena al incrustar imagen2
  const PHOTO_SETS = [
    [PHOTO1_DATA, 'imagen.jpg', 'imagen.png'],
    [PHOTO2_DATA /* , 'imagen2.jpg', 'imagen2.png' → descomenta cuando subas esa imagen (evita 404) */].filter(Boolean)
  ];
  const photoLoaded = {};
  const photoKey = (i) => (i === MESSAGES.length - 1 ? 1 : 0);
  function setPhoto(i) {
    const frame = $('photo-frame'), fig = $('letter-photo');
    frame.innerHTML = '';
    const img = MESSAGES[i].photo ? photoLoaded[photoKey(i)] : null;
    if (img) { frame.appendChild(img); fig.classList.add('has-photo'); } else fig.classList.remove('has-photo');
  }
  let activeIdx = -1;
  let previewing = false;
  const titleEl = $('letter-title');

  function applyMessage(i) {
    activeIdx = i;
    applyPaper(i);
    setPhoto(i);
    AudioFX.setDay(i, MESSAGES.length);
    const m = MESSAGES[i];
    titleEl.textContent = m.title;
    LINES = m.lines;
    quoteEl.textContent = '«' + m.quote + '»';
    clearTimeout(typingTimer);
    typed = false;
    bodyEl.innerHTML = '';
    quoteEl.classList.remove('shown');
    $('letter-photo').classList.remove('shown');
    $('btn-gen').classList.remove('shown');
    { const bc = $('btn-cartas'); bc.classList.remove('shown'); bc.href = 'cartas.html?f=' + new Date(START_UTC + i * DAY_MS).toISOString().slice(0, 10); }
    $('photo-toggle').classList.remove('shown');
  }
  applyMessage(idxFor(todayES()));

  function typeLetter() {
    if (typed) return;
    typed = true;
    bodyEl.innerHTML = '';
    const cursor = document.createElement('span');
    cursor.className = 'type-cursor';
    let li = 0, ci = 0;
    let lineEl = document.createElement('span');
    lineEl.className = 'line';
    bodyEl.appendChild(lineEl);
    lineEl.appendChild(document.createTextNode(''));
    lineEl.appendChild(cursor);

    const step = () => {
      const chars = Array.from(LINES[li]);
      if (ci < chars.length) {
        lineEl.firstChild.nodeValue += chars[ci++];
        const ch = chars[ci - 1];
        typingTimer = setTimeout(step, reduceMotion ? 1 : (/[.,]/.test(ch) ? 190 : rand(26, 52)));
      } else if (li < LINES.length - 1) {
        li++; ci = 0;
        typingTimer = setTimeout(() => {
          lineEl = document.createElement('span');
          lineEl.className = 'line';
          lineEl.appendChild(document.createTextNode(''));
          lineEl.appendChild(cursor);
          bodyEl.appendChild(lineEl);
          step();
        }, reduceMotion ? 1 : 420);
      } else {
        typingTimer = setTimeout(() => {
          cursor.remove();
          quoteEl.classList.add('shown');
          if (MESSAGES[activeIdx].photo) setTimeout(() => $('letter-photo').classList.add('shown'), reduceMotion ? 1 : 700);
          setTimeout(() => {
            if (activeIdx === MESSAGES.length - 1 && $('letter-photo').classList.contains('has-photo')) $('photo-toggle').classList.add('shown');
            $('btn-gen').classList.add('shown'); $('btn-cartas').classList.add('shown');
          }, reduceMotion ? 1 : 1100);
        }, reduceMotion ? 1 : 500);
      }
    };
    typingTimer = setTimeout(step, reduceMotion ? 1 : 900);
  }

  function openLetter() {
    if (state !== 'open') return;
    if (!previewing) { const i = idxFor(todayES()); if (i !== activeIdx) applyMessage(i); }
    if (activeIdx === MESSAGES.length - 1 && window.Romance12 && window.Romance12.openSpecial()) return; // carta 12/12: la gestiona el módulo nuevo
    state = 'letter';
    hideHint();
    pin.classList.remove('shown');
    btnLetter.classList.remove('blink');
    stage.classList.add('visible');
    stage.setAttribute('aria-hidden', 'false');
    typeLetter();
  }

  function closeLetter() {
    if (!stage.classList.contains('visible')) return;
    stage.classList.remove('visible');
    stage.setAttribute('aria-hidden', 'true');
    if (state === 'letter') { state = 'open'; pin.classList.add('shown'); }
  }

  pin.addEventListener('click', openLetter);
  btnLetter.addEventListener('click', () => { if (state === 'letter') closeLetter(); else openLetter(); });
  $('letter-close').addEventListener('click', closeLetter);
  stage.addEventListener('click', (e) => { if (e.target === stage) closeLetter(); });
  btnReplay.addEventListener('click', () => location.reload());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('img-preview').hidden) $('img-preview').hidden = true; else if (!adminEl.hidden) closeAdmin(); else closeLetter(); } });

  /* ---- Foto de la carta ----
     Busca "imagen.jpg" y, si no existe, "imagen.png" en la misma carpeta que este index.html.
     Si no encuentra ninguna, el marco de la foto no se muestra. */
  (function loadPhoto() {
    // Foto 0 = carta del 11/11 (imagen.jpg/png) · Foto 1 = carta del 12/12 (imagen2.jpg/png)
    PHOTO_SETS.forEach((cands, k) => {
      const tryNext = (i) => {
        if (i >= cands.length) return;
        const img = new Image();
        img.alt = 'Nuestra foto';
        img.onload = () => { photoLoaded[k] = img; if (photoKey(activeIdx) === k) setPhoto(activeIdx); };
        img.onerror = () => tryNext(i + 1);
        img.src = cands[i];
      };
      tryNext(0);
    });
  })();

  /* ---- Panel secreto (Ctrl + clic) ---- */
  const adminEl = $('admin-panel');
  const calGrid = $('cal-grid');
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  let calYear = START.y, calMonth = START.m - 1, selIdx = 0;
  const LAST_UTC = START_UTC + (MESSAGES.length - 1) * DAY_MS;

  function renderAdminPreview() {
    const m = (selIdx === MESSAGES.length - 1) ? { title: 'Sorpresa del 12/12', lines: ['La carta de este día se guarda en Apps Script y solo se muestra cuando el 12 está habilitado.'], quote: 'Quizá...' } : MESSAGES[selIdx];
    $('admin-date').textContent = fmtDate(START_UTC + selIdx * DAY_MS) + (selIdx === idxFor(todayES()) && todayES() >= START_UTC && todayES() <= LAST_UTC ? ' · hoy' : '');
    $('admin-msg-title').textContent = m.title;
    $('admin-msg').innerHTML = m.lines.map(l => '<p></p>').join('') + '<em></em>';
    const ps = $('admin-msg').querySelectorAll('p');
    m.lines.forEach((l, k) => { ps[k].textContent = l; });
    $('admin-msg').querySelector('em').textContent = '«' + m.quote + '»';
  }

  function renderCalendar() {
    $('cal-title').textContent = MONTHS[calMonth] + ' ' + calYear;
    calGrid.innerHTML = '';
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach(d => {
      const e = document.createElement('div'); e.className = 'cal-dow'; e.textContent = d; calGrid.appendChild(e);
    });
    const first = new Date(Date.UTC(calYear, calMonth, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    for (let k = 0; k < offset; k++) calGrid.appendChild(document.createElement('div'));
    const todayU = todayES();
    for (let d = 1; d <= days; d++) {
      const u = Date.UTC(calYear, calMonth, d);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cal-day';
      b.textContent = d;
      const inRange = u >= START_UTC && u <= LAST_UTC;
      const idx = Math.round((u - START_UTC) / DAY_MS);
      if (inRange) {
        b.classList.add('in');
        if (idx === selIdx) b.classList.add('sel');
        b.addEventListener('click', () => { selIdx = idx; renderCalendar(); renderAdminPreview(); });
        b.addEventListener('dblclick', () => $('admin-open').click());
      } else { b.disabled = true; }
      if (u === todayU) b.classList.add('today');
      calGrid.appendChild(b);
    }
    $('cal-prev').disabled = calMonth <= START.m - 1 && calYear <= START.y;
    $('cal-next').disabled = calMonth >= 11 && calYear >= START.y;
    $('cal-prev').style.opacity = $('cal-prev').disabled ? 0.3 : 1;
    $('cal-next').style.opacity = $('cal-next').disabled ? 0.3 : 1;
  }

  let panelMode = 'admin';
  function openAdmin(mode) {
    panelMode = mode === 'history' ? 'history' : 'admin';
    const isHist = panelMode === 'history';
    $('admin-title').textContent = isHist ? 'Historial de cartas' : 'Calendario secreto';
    $('admin-today-label').hidden = isHist;
    $('admin-go-today').hidden = isHist;
    const t = todayES();
    $('admin-today-label').textContent = 'Hoy en El Salvador: ' + fmtDate(t) + ' · Mensaje activo: ' + fmtDate(START_UTC + (previewing ? activeIdx : idxFor(t)) * DAY_MS);
    selIdx = isHist ? idxFor(t) : (previewing ? activeIdx : idxFor(t));
    const sd = new Date(START_UTC + selIdx * DAY_MS);
    calYear = sd.getUTCFullYear(); calMonth = sd.getUTCMonth();
    renderCalendar(); renderAdminPreview();
    resetChoose();
    adminEl.hidden = false;
    if (window.Romance12) window.Romance12.onAdminOpen(isHist);
  }
  function resetChoose() { $('admin-actions').hidden = false; $('admin-choose').hidden = true; }
  function closeAdmin() { adminEl.hidden = true; resetChoose(); if (window.Romance12) window.Romance12.onAdminClose(); }

  $('cal-prev').addEventListener('click', () => { if (calMonth > START.m - 1) { calMonth--; renderCalendar(); } });
  $('cal-next').addEventListener('click', () => { if (calMonth < 11) { calMonth++; renderCalendar(); } });
  $('admin-close').addEventListener('click', closeAdmin);
  adminEl.addEventListener('click', (e) => { if (e.target === adminEl) closeAdmin(); });
  $('admin-go-today').addEventListener('click', () => {
    selIdx = idxFor(todayES());
    const sd = new Date(START_UTC + selIdx * DAY_MS);
    calYear = sd.getUTCFullYear(); calMonth = sd.getUTCMonth();
    renderCalendar(); renderAdminPreview();
  });
  // Muestra la carta del día elegido (lo que antes hacía directamente el botón "Ver carta")
  function showCarta(idx) {
    closeAdmin();
    previewing = idx !== idxFor(todayES());
    if (activeIdx !== idx) applyMessage(idx);
    if (idx === MESSAGES.length - 1 && window.Romance12 && window.Romance12.openSpecial()) return; // 12/12
    stage.classList.add('visible');
    stage.setAttribute('aria-hidden', 'false');
    typeLetter();
  }
  $('admin-open').addEventListener('click', () => {
    if (panelMode === 'admin') {            // modo administrador: se pregunta cómo verla (2 opciones)
      $('admin-choose-text').textContent = 'Carta del ' + fmtDate(START_UTC + selIdx * DAY_MS) + ': ¿cómo quieres verla?';
      $('admin-actions').hidden = true;
      $('admin-choose').hidden = false;
      try { $('admin-choose').scrollIntoView({ block: 'end', behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) {}   // en el celular, que se vean las 3 opciones
      return;
    }
    showCarta(selIdx);                      // historial (después del 12/12): directo, como siempre
  });
  $('admin-opt-letter').addEventListener('click', () => showCarta(selIdx));
  $('admin-opt-sim').addEventListener('click', async () => {
    const idx = selIdx;
    closeAdmin();
    if (window.Romance12 && window.Romance12.simulateIntro) { try { await window.Romance12.simulateIntro(START_UTC + idx * DAY_MS); } catch (e) {} }
    showCarta(idx);
  });
  $('admin-opt-cancel').addEventListener('click', resetChoose);

  // Ctrl + clic (o Cmd + clic) en cualquier parte abre el calendario secreto
  window.addEventListener('click', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (!adminEl.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    openAdmin('admin');
  }, true);

  /* ---- Historial: aparece después del 12/12 · recuerdo permanente ---- */
  const btnHistory = $('btn-history');
  const btnRecuerdo = $('btn-recuerdo');
  function updateHistoryBtn() {
    const despues = todayES() > LAST_UTC;
    btnHistory.hidden = !despues;
    if (btnRecuerdo) btnRecuerdo.hidden = !despues;
  }
  updateHistoryBtn();
  setInterval(updateHistoryBtn, 60000);
  document.addEventListener('visibilitychange', updateHistoryBtn);
  btnHistory.addEventListener('click', () => openAdmin('history'));
  if (btnRecuerdo) btnRecuerdo.addEventListener('click', () => {
    if (window.Romance12 && window.Romance12.openSpecial()) return;
    showCarta(MESSAGES.length - 1);
  });

  /* ---- Generar imagen de la carta ---- */
  const wrapLines = (c, text, maxW) => {
    const out = []; let line = '';
    text.split(' ').forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out;
  };
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const canvasToBlob = (cv) => new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error('vacío')), 'image/png'); } catch (e) { rej(e); } });
  const PAPER_POLY = [[0.6,1.2],[9,0.2],[21,1],[34,0],[49,0.9],[63,0.1],[78,1.1],[91,0.2],[99.6,1.4],[99,12],[100,27],[99.2,43],[100,58],[99,73],[100,87],[99.4,99],[90,99.8],[76,98.9],[61,100],[47,99],[33,100],[19,99.1],[8,100],[0.4,98.8],[1,86],[0,71],[1,56],[0,41],[1.1,26],[0,12]];

  async function renderLetterCanvas(withPhoto) {
    const m = MESSAGES[activeIdx];
    const W = 1080, PX = 40, PW = W - 80, TW = 790, CX = W / 2;
    const FT = '"Great Vibes", cursive', FB = '"Cormorant Garamond", Georgia, serif';
    const TH = paperFor(activeIdx);
    const INK = TH.ink, WINE = TH.title, LN = TH.line;
    try {
      await Promise.race([Promise.all([
        document.fonts.load('88px "Great Vibes"'), document.fonts.load('700 46px "Cormorant Garamond"'), document.fonts.load('italic 700 48px "Cormorant Garamond"')
      ]), new Promise(r => setTimeout(r, 2500))]);
    } catch (e) {}

    const mc = document.createElement('canvas').getContext('2d');
    mc.font = '88px ' + FT; const tLines = wrapLines(mc, m.title, TW);
    mc.font = '700 46px ' + FB; const bLines = m.lines.map(l => wrapLines(mc, l, TW));
    mc.font = 'italic 700 48px ' + FB; const qLines = wrapLines(mc, '«' + m.quote + '»', TW);
    const photoImg = withPhoto && m.photo ? document.querySelector('#photo-frame img') : null;

    const PY = 70;
    let cur = PY + 190;
    const titleY = cur; cur += tLines.length * 100;
    const divY = cur; cur += 80;
    const bodyY = cur; cur += bLines.reduce((a, ls) => a + ls.length * 64 + 26, 0);
    cur += 10; const qDivY = cur; cur += 70;
    const quoteY = cur; cur += qLines.length * 64;
    let photoTop = 0;
    const PW_IN = 420, PH_IN = 560, POL_W = PW_IN + 48, POL_H = PH_IN + 24 + 70;
    if (photoImg) { cur += 50; photoTop = cur; cur += POL_H + 24; }
    cur += 50; const dateY = cur; cur += 50;
    const paperBottom = cur + 20;
    const PH = paperBottom - PY;
    const H = paperBottom + 70;

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // fondo oscuro
    const bg = ctx.createRadialGradient(CX, H * 0.4, 100, CX, H * 0.4, H * 0.9);
    bg.addColorStop(0, '#5a0a24'); bg.addColorStop(0.6, '#2a0614'); bg.addColorStop(1, '#09050A');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // papel arrugado (SVG con filtros -> imagen)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW + '" height="' + PH + '">' +
      '<defs><radialGradient id="g" cx="0.5" cy="0.48" r="0.75"><stop offset="0" stop-color="' + TH.p0 + '"/><stop offset="0.55" stop-color="' + TH.p1 + '"/><stop offset="1" stop-color="' + TH.p2 + '"/></radialGradient>' +
      '<filter id="a" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.005 0.007" numOctaves="5" seed="11"/><feDiffuseLighting lighting-color="#fff" surfaceScale="7" diffuseConstant="1.15"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting></filter>' +
      '<filter id="b" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency="0.0125 0.018" numOctaves="3" seed="4"/><feDiffuseLighting lighting-color="#fff" surfaceScale="4" diffuseConstant="1.05"><feDistantLight azimuth="40" elevation="60"/></feDiffuseLighting></filter>' +
      '<filter id="c" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.2  0 0 0 0 0.08  0 0 0 1.3 -0.45"/></filter></defs>' +
      '<rect width="100%" height="100%" fill="url(#g)"/>' +
      '<rect width="100%" height="100%" filter="url(#a)" opacity="0.6" style="mix-blend-mode:multiply"/>' +
      '<rect width="100%" height="100%" filter="url(#b)" opacity="0.3" style="mix-blend-mode:multiply"/>' +
      '<rect width="100%" height="100%" filter="url(#c)" opacity="0.3" style="mix-blend-mode:multiply"/></svg>';
    let paperImg = null;
    try { paperImg = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); } catch (e) {}

    const poly = () => { ctx.beginPath(); PAPER_POLY.forEach(([px, py], i) => { const x = PX + PW * px / 100, y = PY + PH * py / 100; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
    poly(); ctx.fillStyle = TH.p2; ctx.fill();
    ctx.restore();
    ctx.save();
    poly(); ctx.clip();
    if (paperImg) ctx.drawImage(paperImg, PX, PY, PW, PH); else { ctx.fillStyle = TH.p1; ctx.fillRect(PX, PY, PW, PH); }
    const vg = ctx.createRadialGradient(CX, PY + PH / 2, PH * 0.25, CX, PY + PH / 2, PH * 0.72);
    vg.addColorStop(0, 'rgba(' + TH.edge + ',0)'); vg.addColorStop(1, 'rgba(' + TH.edge + ',0.6)');
    ctx.fillStyle = vg; ctx.fillRect(PX, PY, PW, PH);
    ctx.restore();

    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

    // sello de cera
    const sg = ctx.createRadialGradient(CX - 14, PY - 14, 6, CX, PY, 70);
    sg.addColorStop(0, '#E62A4F'); sg.addColorStop(0.55, '#B00029'); sg.addColorStop(1, '#7a0016');
    ctx.save(); ctx.shadowColor = 'rgba(60,0,12,0.6)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
    ctx.beginPath(); ctx.arc(CX, PY, 66, 0, 7); ctx.fillStyle = sg; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(CX, PY, 54, 0, 7); ctx.setLineDash([5, 6]); ctx.strokeStyle = 'rgba(255,220,225,0.4)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#F7E29C'; ctx.font = '52px ' + FB; ctx.textBaseline = 'middle'; ctx.fillText('♥', CX, PY + 3); ctx.textBaseline = 'alphabetic';

    // título
    ctx.save();
    ctx.fillStyle = WINE; ctx.font = '88px ' + FT;
    ctx.shadowColor = 'rgba(255,240,210,0.9)'; ctx.shadowOffsetY = 2; ctx.shadowBlur = 0;
    tLines.forEach((l, i) => ctx.fillText(l, CX, titleY + i * 100));
    ctx.restore();

    // divisor con corazón
    ctx.strokeStyle = 'rgba(' + LN + ',0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX - 170, divY - 18); ctx.lineTo(CX - 24, divY - 18); ctx.moveTo(CX + 24, divY - 18); ctx.lineTo(CX + 170, divY - 18); ctx.stroke();
    ctx.fillStyle = '#9a1a2a'; ctx.font = '26px ' + FB; ctx.fillText('♥', CX, divY - 8);

    // cuerpo
    ctx.fillStyle = INK; ctx.font = '700 46px ' + FB;
    ctx.save(); ctx.shadowColor = 'rgba(255,240,210,0.6)'; ctx.shadowOffsetY = 1;
    let by = bodyY;
    bLines.forEach(ls => { ls.forEach(l => { ctx.fillText(l, CX, by); by += 64; }); by += 26; });
    ctx.restore();

    // frase final
    ctx.strokeStyle = 'rgba(' + LN + ',0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PX + 110, qDivY); ctx.lineTo(PX + PW - 110, qDivY); ctx.stroke();
    ctx.fillStyle = WINE; ctx.font = 'italic 700 48px ' + FB;
    qLines.forEach((l, i) => ctx.fillText(l, CX, quoteY + i * 64));

    // foto polaroid
    if (photoImg) {
      ctx.save();
      ctx.translate(CX, photoTop + POL_H / 2); ctx.rotate(2.2 * Math.PI / 180);
      ctx.shadowColor = 'rgba(60,30,8,0.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#f7ecd6'; ctx.fillRect(-POL_W / 2, -POL_H / 2, POL_W, POL_H);
      ctx.shadowColor = 'transparent';
      const fx = -POL_W / 2 + 24, fy = -POL_H / 2 + 24;
      ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, PW_IN, PH_IN); ctx.clip();
      const iw = photoImg.naturalWidth, ih = photoImg.naturalHeight, k = Math.max(PW_IN / iw, PH_IN / ih);
      ctx.drawImage(photoImg, fx + (PW_IN - iw * k) / 2, fy + (PH_IN - ih * k) / 2, iw * k, ih * k);
      ctx.restore();
      ctx.fillStyle = WINE; ctx.font = '48px ' + FT; ctx.fillText('♥', 0, POL_H / 2 - 22);
      ctx.fillStyle = 'rgba(226,204,150,0.85)'; ctx.fillRect(-58, -POL_H / 2 - 18, 116, 36);
      ctx.restore();
    }

    // fecha
    ctx.fillStyle = 'rgba(' + LN + ',0.95)'; ctx.font = 'italic 600 32px ' + FB;
    ctx.fillText(fmtDate(START_UTC + activeIdx * DAY_MS), CX, dateY);
    return cv;
  }

  const imgPrev = $('img-preview');
  let imgUrl = null;
  function showImagePreview(blob) {
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = URL.createObjectURL(blob);
    $('img-out').src = imgUrl;
    const dl = $('img-download');
    dl.href = imgUrl;
    const d = new Date(START_UTC + activeIdx * DAY_MS);
    dl.download = 'carta-' + String(d.getUTCDate()).padStart(2, '0') + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.png';
    imgPrev.hidden = false;
  }
  $('img-close').addEventListener('click', () => { imgPrev.hidden = true; });
  imgPrev.addEventListener('click', (e) => { if (e.target === imgPrev) imgPrev.hidden = true; });

  const includePhoto = () => !$('photo-toggle').classList.contains('shown') || $('chk-photo').checked;
  $('btn-gen').addEventListener('click', async () => {
    const btn = $('btn-gen');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Generando…';
    try {
      let blob;
      try { blob = await canvasToBlob(await renderLetterCanvas(includePhoto())); }
      catch (e) { blob = await canvasToBlob(await renderLetterCanvas(false)); } // si el navegador bloquea la foto (archivo local)
      showImagePreview(blob);
    } catch (e) {
      console.error(e);
      alert('No se pudo generar la imagen. Intenta de nuevo.');
    }
    btn.disabled = false; btn.textContent = label;
  });

  /* ---- Música ---- */
  const bars = $('sound-bars');
  const soundLabel = $('sound-label');
  $('btn-sound').addEventListener('click', () => {
    AudioFX.start();
    const on = AudioFX.toggle();
    bars.classList.toggle('playing', on);
    soundLabel.textContent = on ? 'Música' : 'Silencio';
  });

  /* ---- Interacción con el regalo ---- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let down = null;

  function hitGift(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObjects([gift, podium], true).length > 0;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 8) return;
    if (e.ctrlKey || e.metaKey) return;
    if (state === 'locked' && hitGift(e)) openGift();
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (state === 'locked') container.classList.toggle('pointer', hitGift(e));
    else container.classList.remove('pointer');
  });

  /* ======================================================================
     Bucle de animación
  ====================================================================== */
  const clock = new THREE.Clock();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpAnchor = new THREE.Vector3();
  let lidFloat = 0;

  // zoom del usuario (pellizco / rueda)
  const ZMIN = 0.28, ZMAX = 1.25;
  let zoom = 1, zoomTarget = 1;
  const clampZoom = (z) => Math.max(ZMIN, Math.min(ZMAX, z));
  const pointers = new Map();
  let pinchStart = null;

  function applyCamera() {
    zoom += (zoomTarget - zoom) * 0.18;
    const closeAmt = Math.max(0, Math.min(1, (1 - zoom) / (1 - ZMIN)));
    const flowerY = 2.9;
    const ty = cam.ty + (flowerY - cam.ty) * closeAmt * ((state === 'open' || state === 'letter') ? 1 : 0.4);
    const off = camera.position.clone().sub(controls.target);
    off.setLength(cam.dist * fitFactor() * zoom);
    controls.target.set(0, ty, 0);
    camera.position.copy(controls.target).add(off);
  }

  const zEl = renderer.domElement;
  zEl.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoomTarget };
      controls.enableRotate = false;
      down = null; // un pellizco no cuenta como toque
    }
  });
  zEl.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchStart) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 4) zoomTarget = clampZoom(pinchStart.z * (pinchStart.d / d));
    }
  });
  const endPtr = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) { pinchStart = null; controls.enableRotate = true; }
  };
  zEl.addEventListener('pointerup', endPtr);
  zEl.addEventListener('pointercancel', endPtr);
  zEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTarget = clampZoom(zoomTarget * Math.exp(e.deltaY * 0.0012));
  }, { passive: false });
  zEl.addEventListener('dblclick', () => { zoomTarget = zoomTarget < 0.9 ? 1 : 0.4; });

  applyCamera();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    applyCamera();
    controls.update();

    // pedestal
    podRing.material.emissiveIntensity = 0.55 + Math.sin(t * 2) * 0.12;

    // pétalos
    for (let i = 0; i < PETALS; i++) {
      const p = pd[i];
      p.y -= p.vy * dt;
      p.x += Math.sin(t * p.sw + p.ph) * 0.35 * dt;
      p.z += Math.cos(t * p.sw * 0.8 + p.ph) * 0.25 * dt;
      p.rx += p.sx * dt; p.ry += p.sy * dt; p.rz += p.sz * dt;
      if (p.y < -1.8) { p.y = rand(8.5, 10.5); p.x = rand(-7, 7); p.z = rand(-5, 5); }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.setScalar(p.sc);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;

    // polvo
    dustMat.size = 0.065 + Math.sin(t * 2.4) * 0.015;
    for (let i = 0; i < DUST; i++) {
      dustPos[i * 3 + 1] += dustSpd[i] * dt;
      dustPos[i * 3] += Math.sin(t * 0.4 + i) * 0.04 * dt;
      if (dustPos[i * 3 + 1] > 10) dustPos[i * 3 + 1] = -1.5;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // destellos de la caja
    if (sparklesOn) {
      for (let i = 0; i < SPK; i++) {
        spkLife[i] -= dt;
        if (spkLife[i] <= 0) resetSpark(i);
        spkPos[i * 3] += spkVel[i * 3] * dt;
        spkPos[i * 3 + 1] += spkVel[i * 3 + 1] * dt;
        spkPos[i * 3 + 2] += spkVel[i * 3 + 2] * dt;
      }
      spkGeo.attributes.position.needsUpdate = true;
    }

    // corazones
    if (heartsActive) {
      for (const h of hearts) {
        if (!h.visible) continue;
        const u = h.userData;
        if (!u.ambient) {
          u.vel.y -= 3.2 * dt;
          u.vel.multiplyScalar(1 - 0.55 * dt);
          if (u.vel.y < -0.9) { u.vel.y = -0.9; }
        } else {
          u.vel.x = Math.sin(t * 0.8 + h.id) * 0.18;
        }
        h.position.addScaledVector(u.vel, dt);
        h.rotation.x += u.spin.x * dt * 0.5;
        h.rotation.y += u.spin.y * dt * 0.6;
        h.rotation.z += u.spin.z * dt * 0.4;
        if (h.position.y < -0.8) respawnHeartAmbient(h);
      }
    }

    // mariposas
    for (const b of butterflies) {
      butterflyPos(b, t, tmpV);
      butterflyPos(b, t + 0.15, tmpV2);
      b.grp.position.copy(tmpV);
      b.grp.lookAt(tmpV2);
      const f = Math.sin(t * b.fs + b.ph);
      const ang = 0.15 + (f * 0.5 + 0.5) * 1.0;
      b.wl.rotation.z = -ang;
      b.wr.rotation.z = ang;
    }

    // letras: el rótulo se mantiene de frente al espectador aunque la cámara gire
    letterGroup.rotation.y = Math.atan2(camera.position.x, camera.position.z);
    for (const sp of letterSprites) {
      sp.position.y = sp.userData.baseY + Math.sin(t * 1.6 + sp.userData.idx * 0.6) * 0.07;
    }

    // tapa flotando
    if (state === 'open' || state === 'letter') {
      lidFloat += dt;
      lidPivot.position.y = 3.0 + Math.sin(lidFloat * 1.2) * 0.08;
    }

    // luz interior
    if (state === 'open' || state === 'letter') innerLight.intensity = 2.4 + Math.sin(t * 2.2) * 0.4;

    // tarjeta pin sobre el ramo
    if (bouquet.visible) {
      tmpAnchor.copy(pinAnchor);
      bouquet.localToWorld(tmpAnchor);
      tmpAnchor.project(camera);
      const px = (tmpAnchor.x * 0.5 + 0.5) * innerWidth;
      const py = (-tmpAnchor.y * 0.5 + 0.5) * innerHeight;
      pin.style.display = 'flex';
      pin.style.transform = `translate(${px - 32}px, ${py - 17}px) scale(${(1.1 + Math.sin(t * 7.4) * 0.1).toFixed(3)})`;
    }

    beams.rotation.y += dt * 0.3;
    camera.position.x += shake.x; camera.position.y += shake.y;
    renderer.render(scene, camera);
    camera.position.x -= shake.x; camera.position.y -= shake.y;
  }
  animate();

  /* ---- Resize ---- */
  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  /* Al terminar la animación del calendario: arranca la música y, 1 s después, el regalo se abre solo si nadie lo tocó */
  function afterIntro() {
    if (state !== 'locked') return;
    AudioFX.arm();
    if (AudioFX.isOn()) bars.classList.add('playing');
    setTimeout(() => { if (state === 'locked') openGift(); }, 1000);   // si el 12/12 sigue bloqueado, openGift no hace nada
  }

  /* Puente de solo lectura para el módulo 12/12 */
  window.__EXP = Object.freeze({ afterIntro, todayES, idxFor, START_UTC, LAST_UTC, LAST_IDX: MESSAGES.length - 1, openAdmin, closeAdmin,
    carta12: () => { const m = MESSAGES[MESSAGES.length - 1]; return { titulo: m.title, parrafos: m.lines.slice(), cierre: m.quote }; },
    chime: () => AudioFX.chime() });
})();

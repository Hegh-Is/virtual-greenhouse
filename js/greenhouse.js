/**
 * greenhouse.js — 3D ՋԵՐՄՈՑ (Three.js)
 * -------------------------------------------------------------
 * Այս մոդուլը ՄԻԱՅՆ ՑՈՒՑԱԴՐՈՒՄ Է վիճակը։ Աճի տրամաբանությունը
 * այստեղ չկա (կանոն 77). Growth Engine → Plant State → UI + Three.js։
 *
 * Ջերմոցը՝ մեծ կամարակապ (Quonset) կառույց՝
 *   թափանցիկ պատեր, կիսաշրջանաձև տանիք, մետաղական կամարներ,
 *   հողային plot-եր, ստվերներ, արև/լուսին, աստղեր։
 * Բույսերը տնկված են ՀՈՂԻ ՄԵՋ (ոչ ծաղկամաններում, ոչ օդում)։
 *
 * Եթե WebGL-ը կամ Three.js-ը հասանելի չէ, ավտոմատ միանում է
 * նույն API-ով DOM fallback-ը։
 *
 * Հանրային API.
 *   const gh = await createGreenhouse({ container, onPlotClick });
 *   gh.sync(state);              // plot-երի և բույսերի թարմացում
 *   gh.setDayNight('day'|'night');
 *   gh.setSelectedPlot(plotId);
 *   gh.getPlotScreenPosition(plotId) -> {x, y} | null
 *   gh.resize(); gh.dispose();
 */

import { getPlantDef, getStageDef, PLOT_COUNT } from './plants.js';

const THREE = window.THREE;

/* ------------------------------------------------------------------ */
/*  ԿԱԶՄԱՎՈՐՈՒՄ                                                        */
/* ------------------------------------------------------------------ */

/** Plot-երի դասավորությունը ջերմոցի հողում՝ 3 սյուն × 2 շարք */
const PLOT_LAYOUT = [
  { id: 1, x: -4.2, z: -2.6 },
  { id: 2, x: 0, z: -2.6 },
  { id: 3, x: 4.2, z: -2.6 },
  { id: 4, x: -4.2, z: 2.6 },
  { id: 5, x: 0, z: 2.6 },
  { id: 6, x: 4.2, z: 2.6 }
];

const HOUSE = {
  radius: 7.2,   // կամարի շառավիղը (ջերմոցի կես լայնությունը)
  length: 13,    // երկարությունը Z առանցքով
  archCount: 7   // մետաղական կամարների քանակը
};

const SOIL_TOP = 0.32; // հողային մահճակալի վերին մակարդակը

/**
 * Ստեղծել ջերմոցի տեսարանը։ Փորձում է Three.js, ձախողման դեպքում՝ DOM fallback։
 */
export async function createGreenhouse({ container, onPlotClick }) {
  try {
    if (!THREE || !THREE.OrbitControls) {
      throw new Error('Three.js globals not loaded');
    }
    if (!isWebGLAvailable()) throw new Error('WebGL unavailable');
    return createThreeGreenhouse(THREE, container, onPlotClick);
  } catch (err) {
    console.warn('3D ռեժիմը հասանելի չէ, միանում է պարզ ցուցադրումը:', err);
    return createDomGreenhouse(container, onPlotClick);
  }
}

function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch (e) {
    return false;
  }
}

/* ================================================================== */
/*  THREE.JS ՏԱՐԲԵՐԱԿ                                                  */
/* ================================================================== */

function createThreeGreenhouse(THREE, container, onPlotClick) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe6f2, 22, 60);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  // Set a safe initial camera position so the scene isn't zoomed in on first load
  camera.position.set(0, 6.5, 18);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  /* --- ԼՈՒՍԱՎՈՐՈՒԹՅՈՒՆ --- */
  // Softer hemisphere light so the greenhouse is less harshly lit on load
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x4a3a28, 0.8);
  scene.add(hemi);

  // Slightly reduced sun intensity for a less blown-out look
  const sunLight = new THREE.DirectionalLight(0xfff0c9, 1.0);
  sunLight.position.set(12, 18, 8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16;
  sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.camera.far = 60;
  scene.add(sunLight);

  // Lower ambient for a subtler base illumination
  const ambient = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambient);

  // ներսի լամպեր (գիշերը միանում են)
  const lamps = [];
  for (const x of [-4.2, 4.2]) {
    // Lamps are bright at night; reduce peak intensity to avoid overpowering
    const lamp = new THREE.PointLight(0xffd9a0, 0, 16, 2);
    lamp.position.set(x, 5.2, 0);
    scene.add(lamp);
    lamps.push(lamp);
  }

  /* --- ԱՐԵՎ / ԼՈՒՍԻՆ --- */
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd257 })
  );
  sun.position.set(16, 16, -6);
  scene.add(sun);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xdde6ff })
  );
  moon.position.set(-14, 15, -8);
  moon.visible = false;
  scene.add(moon);

  /* --- ԱՍՏՂԵՐ (գիշերը) --- */
  const starGeo = new THREE.BufferGeometry();
  const starCount = 380;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 46 + Math.random() * 14;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 8 + r * Math.cos(phi) * 0.7;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.42, transparent: true, opacity: 0 })
  );
  scene.add(stars);

  /* --- ԳԵՏԻՆ --- */
  // Ground plane: warm green-yellow olive to match device UI base
  // Outside ground (darker green to match device UI)
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0x2a5a2c, roughness: 1 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  scene.add(grass);

  // ջերմոցի ներսի հատակ
  // Interior floor uses the same soil tone as the planting beds
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HOUSE.radius * 2 - 0.4, HOUSE.length - 0.4),
    new THREE.MeshStandardMaterial({ color: 0x4b2f1a, roughness: 0.95 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  /* --- ԿԱՄԱՐԱԿԱՊ ԹԱՓԱՆՑԻԿ ԿԱՌՈՒՅՑ --- */
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0,
    transmission: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Թափանցիկ կամարակապ պատյան՝ կես գլան, առանցքը Z-ով։
  // thetaStart=π/2 և rotation.x=π/2 միասին տալիս են կամար՝ +X → վերև → −X։
  const shellGeo = new THREE.CylinderGeometry(
    HOUSE.radius, HOUSE.radius, HOUSE.length, 48, 1, true, Math.PI / 2, Math.PI
  );
  const shell = new THREE.Mesh(shellGeo, glassMaterial);
  shell.rotation.x = Math.PI / 2;
  scene.add(shell);

  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d3d9, metalness: 0.85, roughness: 0.35 });

  // մետաղական կամարակապ հենակներ
  for (let i = 0; i < HOUSE.archCount; i++) {
    const t = HOUSE.archCount === 1 ? 0.5 : i / (HOUSE.archCount - 1);
    const z = -HOUSE.length / 2 + t * HOUSE.length;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(HOUSE.radius, 0.09, 8, 60, Math.PI),
      metal
    );
    arch.position.z = z;
    arch.castShadow = true;
    scene.add(arch);
  }

  // երկայնական ձողեր (purlins)
  for (const angle of [Math.PI * 0.18, Math.PI * 0.5, Math.PI * 0.82]) {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, HOUSE.length, 8),
      metal
    );
    bar.rotation.x = Math.PI / 2;
    bar.position.set(Math.cos(angle) * HOUSE.radius, Math.sin(angle) * HOUSE.radius, 0);
    scene.add(bar);
  }

  // ծայրային պատեր (կամարի ձևով, թափանցիկ)
  const endShape = new THREE.Shape();
  endShape.moveTo(-HOUSE.radius, 0);
  endShape.lineTo(HOUSE.radius, 0);
  endShape.absarc(0, 0, HOUSE.radius, 0, Math.PI, false);
  const endGeo = new THREE.ShapeGeometry(endShape, 48);
  for (const z of [-HOUSE.length / 2, HOUSE.length / 2]) {
    const wall = new THREE.Mesh(endGeo, glassMaterial);
    wall.position.z = z;
    scene.add(wall);
  }

  // հիմքի շրջանակ
  for (const x of [-HOUSE.radius, HOUSE.radius]) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.32, HOUSE.length),
      new THREE.MeshStandardMaterial({ color: 0x8a8f93, roughness: 0.8 })
    );
    base.position.set(x, 0.16, 0);
    base.castShadow = true;
    scene.add(base);
  }

  /* --- ՀՈՂԱՅԻՆ PLOT-ԵՐ --- */
  // Soil colors: darker, richer brown for a more natural/device look
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1a, roughness: 1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 });
  const plotMeshes = new Map();     // plotId -> soil mesh
  const highlights = new Map();     // plotId -> ring mesh
  const markers = new Map();        // plotId -> sprite ("+" ազատ հատվածի համար)

  for (const layout of PLOT_LAYOUT) {
    const group = new THREE.Group();
    group.position.set(layout.x, 0, layout.z);

    // հողային մահճակալ
    const soil = new THREE.Mesh(new THREE.BoxGeometry(3.2, SOIL_TOP, 3.2), soilMat);
    soil.position.y = SOIL_TOP / 2;
    soil.receiveShadow = true;
    soil.castShadow = true;
    soil.userData.plotId = layout.id;
    group.add(soil);

    // եզրագիծ
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.06, 6, 4),
      rimMat
    );
    rim.rotation.x = -Math.PI / 2;
    rim.rotation.z = Math.PI / 4;
    rim.position.y = SOIL_TOP + 0.01;
    group.add(rim);

    // ընտրված վիճակի ընդգծում
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.0, 40),
      new THREE.MeshBasicMaterial({ color: 0x2f9c4f, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = SOIL_TOP + 0.03;
    ring.visible = false;
    group.add(ring);

    // ազատ հատվածի նշան
    const marker = makeEmojiSprite(THREE, '➕', 96);
    marker.scale.set(0.7, 0.7, 1);
    marker.position.y = SOIL_TOP + 0.6;
    group.add(marker);

    scene.add(group);
    plotMeshes.set(layout.id, soil);
    highlights.set(layout.id, ring);
    markers.set(layout.id, marker);
  }

  /* --- ԲՈՒՅՍԵՐ --- */
  const plantSprites = new Map(); // plotId -> { sprite, key }

  function plantVisual(plant) {
    const def = getPlantDef(plant.plantType);
    const stageDef = getStageDef(plant.plantType, plant.stage);
    let emoji = plant.damaged ? '🥀' : (stageDef ? stageDef.emoji : def.emoji);
    if (plant.readyToHarvest && !plant.damaged) emoji = def.emoji;
    const size = [0.9, 1.4, 2.0, 2.7][Math.min(plant.stage, 4) - 1];
    return { emoji, size, key: `${emoji}|${plant.stage}|${plant.damaged}|${plant.readyToHarvest}` };
  }

  function syncPlants(state) {
    const occupied = new Set();

    for (const plant of state.plants) {
      if (!plant.active) continue;
      occupied.add(plant.plotId);

      const visual = plantVisual(plant);
      const existing = plantSprites.get(plant.plotId);

      if (existing && existing.key === visual.key) continue;
      if (existing) {
        scene.remove(existing.sprite);
        disposeSprite(existing.sprite);
      }

      const sprite = makeEmojiSprite(THREE, visual.emoji, 160);
      const layout = PLOT_LAYOUT.find((p) => p.id === plant.plotId);
      sprite.scale.set(visual.size, visual.size, 1);
      // բույսը ՀՈՂԻ ՄԵՋ է. sprite-ի ներքևի եզրը հենվում է հողի մակերեսին
      sprite.position.set(layout.x, SOIL_TOP + visual.size / 2 - 0.12, layout.z);
      scene.add(sprite);
      plantSprites.set(plant.plotId, { sprite, key: visual.key });
    }

    // հեռացնել հավաքված/անհետացած բույսերը
    for (const [plotId, entry] of plantSprites) {
      if (!occupied.has(plotId)) {
        scene.remove(entry.sprite);
        disposeSprite(entry.sprite);
        plantSprites.delete(plotId);
      }
    }

    // ազատ հատվածների նշանները
    for (const [plotId, marker] of markers) {
      marker.visible = !occupied.has(plotId);
    }
  }

  /* --- ՑԵՐԵԿ / ԳԻՇԵՐ --- */
  let phase = 'day';
  let targetSky = new THREE.Color(0xcfe6f2);
  const currentSky = new THREE.Color(0xcfe6f2);
  scene.background = currentSky;

  function setDayNight(mode) {
    phase = mode;
    if (mode === 'night') {
      targetSky = new THREE.Color(0x101a2c);
      sun.visible = false;
      moon.visible = true;
    } else {
      targetSky = new THREE.Color(0xcfe6f2);
      sun.visible = true;
      moon.visible = false;
    }
  }

  /* --- ԿԱՄԵՐԱ (OrbitControls) --- */
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.target.set(0, 2.2, 0);
  controls.minDistance = 10;
  controls.maxDistance = 34;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minPolarAngle = Math.PI / 7;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.6;
  controls.update();

  let autoRotate = true;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;

  const el = renderer.domElement;
  el.style.touchAction = 'none';
  el.style.cursor = 'grab';

  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    autoRotate = false;
    controls.autoRotate = false;
    el.setPointerCapture(e.pointerId);
    el.style.cursor = 'grabbing';
  });

  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  el.addEventListener('pointerup', (e) => {
    dragging = false;
    el.style.cursor = 'grab';
    if (!dragMoved) handleClick(e);
  });
  el.addEventListener('pointercancel', () => { dragging = false; el.style.cursor = 'grab'; });

  /* --- ԸՆՏՐՈՒԹՅՈՒՆ (raycast) --- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function handleClick(e) {
    const rect = el.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const targets = [...plotMeshes.values(), ...[...plantSprites.values()].map((p) => p.sprite)];
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return;

    let plotId = hits[0].object.userData.plotId;
    if (plotId === undefined) {
      // բույսի sprite-ի վրա սեղմում — գտնել համապատասխան plot-ը
      for (const [id, entry] of plantSprites) {
        if (entry.sprite === hits[0].object) plotId = id;
      }
    }
    if (plotId !== undefined && typeof onPlotClick === 'function') onPlotClick(plotId);
  }

  function setSelectedPlot(plotId) {
    for (const [id, ring] of highlights) ring.visible = id === plotId;
  }

  /* --- ՉԱՓՍԵՐ --- */
  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  controls.target.set(0, 2.2, 0);
  controls.update();

  /* --- ԱՆԻՄԱՑԻԱ --- */
  let raf = 0;
  let disposed = false;
  const clock = new THREE.Clock();

  function animate() {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = clock.getDelta();

    if (autoRotate) {
      controls.autoRotate = true;
    } else {
      controls.autoRotate = false;
    }
    controls.update();

    // smooth transition ցերեկ ↔ գիշեր (կանոն 21)
    currentSky.lerp(targetSky, Math.min(1, dt * 1.6));
    if (scene.fog) scene.fog.color.copy(currentSky);

    const night = phase === 'night';
    sunLight.intensity = lerp(sunLight.intensity, night ? 0.18 : 1.5, dt * 2);
    sunLight.color.lerp(new THREE.Color(night ? 0x93a8d8 : 0xfff0c9), dt * 2);
    hemi.intensity = lerp(hemi.intensity, night ? 0.25 : 1.0, dt * 2);
    ambient.intensity = lerp(ambient.intensity, night ? 0.12 : 0.25, dt * 2);
    // Use a lower night intensity to keep lighting balanced
    for (const lamp of lamps) lamp.intensity = lerp(lamp.intensity, night ? 12 : 0, dt * 2);
    stars.material.opacity = lerp(stars.material.opacity, night ? 0.95 : 0, dt * 1.5);

    if (night) {
      sunLight.position.set(-12, 16, -8);
    } else {
      sunLight.position.set(12, 18, 8);
    }

    // բույսերի թեթև շարժում
    const t = clock.elapsedTime;
    let i = 0;
    for (const entry of plantSprites.values()) {
      entry.sprite.material.rotation = Math.sin(t * 0.9 + i) * 0.035;
      i++;
    }

    renderer.render(scene, camera);
  }
  animate();

  /* --- Էկրանային կոորդինատ (բերքահավաքի անիմացիայի համար) --- */
  function getPlotScreenPosition(plotId) {
    const layout = PLOT_LAYOUT.find((p) => p.id === plotId);
    if (!layout) return null;
    const v = new THREE.Vector3(layout.x, SOIL_TOP + 1.2, layout.z);
    v.project(camera);
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + ((v.x + 1) / 2) * rect.width,
      y: rect.top + ((-v.y + 1) / 2) * rect.height
    };
  }

  return {
    mode: '3d',
    sync(state) { syncPlants(state); },
    setDayNight,
    setSelectedPlot,
    getPlotScreenPosition,
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      el.remove();
    }
  };
}

/** Emoji-ից sprite (ապագայում կարող է փոխարինվել .glb մոդելով — կանոն 76) */
function makeEmojiSprite(THREE, emoji, px = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, px, px);
  ctx.font = `${Math.floor(px * 0.78)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, px / 2, px / 2 + px * 0.04);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace ?? texture.colorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  return new THREE.Sprite(material);
}

function disposeSprite(sprite) {
  if (sprite.material.map) sprite.material.map.dispose();
  sprite.material.dispose();
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function lerp(a, b, t) { return a + (b - a) * Math.min(1, Math.max(0, t)); }

/* ================================================================== */
/*  DOM FALLBACK (նույն API-ով)                                        */
/* ================================================================== */

function createDomGreenhouse(container, onPlotClick) {
  const wrap = document.createElement('div');
  wrap.className = 'plots-fallback';
  container.appendChild(wrap);

  const cells = new Map();
  for (let id = 1; id <= PLOT_COUNT; id++) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'plot-cell';
    cell.innerHTML =
      `<span class="plot-cell__emoji" aria-hidden="true">➕</span>` +
      `<span class="plot-cell__label">Հատված ${id}</span>`;
    cell.addEventListener('click', () => onPlotClick && onPlotClick(id));
    wrap.appendChild(cell);
    cells.set(id, cell);
  }

  return {
    mode: 'dom',
    sync(state) {
      const byPlot = new Map();
      for (const plant of state.plants) {
        if (plant.active) byPlot.set(plant.plotId, plant);
      }
      for (const [id, cell] of cells) {
        const plant = byPlot.get(id);
        const emojiEl = cell.querySelector('.plot-cell__emoji');
        const labelEl = cell.querySelector('.plot-cell__label');
        if (plant) {
          const def = getPlantDef(plant.plantType);
          const stageDef = getStageDef(plant.plantType, plant.stage);
          emojiEl.textContent = plant.damaged ? '🥀' : (plant.readyToHarvest ? def.emoji : stageDef.emoji);
          labelEl.textContent = `${def.nameHy} · Փուլ ${plant.stage}/4`;
        } else {
          emojiEl.textContent = '➕';
          labelEl.textContent = `Հատված ${id}`;
        }
      }
    },
    setDayNight() { /* ֆոնը կառավարվում է body.is-night դասով */ },
    setSelectedPlot(plotId) {
      for (const [id, cell] of cells) cell.classList.toggle('plot-cell--selected', id === plotId);
    },
    getPlotScreenPosition(plotId) {
      const cell = cells.get(plotId);
      if (!cell) return null;
      const r = cell.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    resize() {},
    dispose() { wrap.remove(); }
  };
}

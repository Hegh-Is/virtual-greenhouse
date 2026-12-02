// Archived copy of old script.js
(function () {
  const container = document.getElementById('canvas-container');
  if (!container) {
    const fallback = document.createElement('div');
    fallback.id = 'canvas-container';
    fallback.style.width = '100%';
    fallback.style.height = '100vh';
    fallback.style.display = 'block';
    document.body.appendChild(fallback);
  }

  const host = document.getElementById('canvas-container');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe8ff);

  const camera = new THREE.PerspectiveCamera(45, host.clientWidth / host.clientHeight, 0.1, 2000);
  camera.position.set(14, 12, 18);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  host.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.target.set(0, 2.5, 0);
  controls.update();

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfff3d6, 1.2);
  dirLight.position.set(12, 18, 8);
  scene.add(dirLight);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(20, 1, 20),
    new THREE.MeshStandardMaterial({ color: 0x7b5a3b, roughness: 1 })
  );
  ground.position.y = -0.6;
  ground.receiveShadow = true;
  scene.add(ground);

  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x5a3d26, roughness: 1 })
  );
  soil.position.y = 0.1;
  scene.add(soil);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcfefff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const greenhouseShell = new THREE.Mesh(
    new THREE.BoxGeometry(16, 7, 12),
    glassMaterial
  );
  greenhouseShell.position.y = 3.5;
  scene.add(greenhouseShell);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(16.6, 0.5, 12.6),
    new THREE.MeshStandardMaterial({ color: 0xdfeefb, transparent: true, opacity: 0.4 })
  );
  roof.position.y = 7.3;
  scene.add(roof);

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0xc7cfd7,
    metalness: 0.8,
    roughness: 0.4
  });

  const framePositions = [
    [-7.4, 3.5, -5.2], [7.4, 3.5, -5.2],
    [-7.4, 3.5, 5.2], [7.4, 3.5, 5.2],
    [-7.4, 0.5, 0], [7.4, 0.5, 0],
    [0, 3.5, -5.2], [0, 3.5, 5.2]
  ];

  framePositions.forEach(([x, y, z]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 7.8, 0.25), frameMaterial);
    post.position.set(x, y, z);
    scene.add(post);
  });

  const greenhouseFloor = new THREE.Mesh(
    new THREE.BoxGeometry(16.4, 0.2, 12.4),
    new THREE.MeshStandardMaterial({ color: 0x8d6b42, roughness: 0.9 })
  );
  greenhouseFloor.position.y = 0.45;
  scene.add(greenhouseFloor);

  const plantMaterial = new THREE.MeshStandardMaterial({ color: 0x2e9a54, roughness: 0.9 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x3cb371, roughness: 0.8 });

  const plants = [];

  function createPlant(x, z) {
    const group = new THREE.Group();

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 1.8, 8),
      plantMaterial
    );
    stem.position.y = 1;
    group.add(stem);

    const leafGeometry = new THREE.SphereGeometry(0.35, 10, 10);
    const leaf1 = new THREE.Mesh(leafGeometry, leafMaterial);
    leaf1.scale.set(1.4, 0.5, 1.0);
    leaf1.position.set(-0.35, 1.6, 0.15);
    leaf1.rotation.z = -0.8;
    group.add(leaf1);

    const leaf2 = new THREE.Mesh(leafGeometry, leafMaterial);
    leaf2.scale.set(1.4, 0.5, 1.0);
    leaf2.position.set(0.42, 1.45, -0.2);
    leaf2.rotation.z = 0.8;
    group.add(leaf2);

    const leaf3 = new THREE.Mesh(leafGeometry, leafMaterial);
    leaf3.scale.set(1.2, 0.5, 1.0);
    leaf3.position.set(0.1, 1.9, 0.35);
    leaf3.rotation.z = 0.3;
    group.add(leaf3);

    group.position.set(x, 0.5, z);
    scene.add(group);
    plants.push(group);
    return group;
  }

  const gridSize = 4;
  const xPositions = [-5, -1.5, 1.5, 5];
  const zPositions = [-3.5, 0, 3.5];

  xPositions.forEach((x) => {
    zPositions.forEach((z) => {
      if (Math.abs(x) + Math.abs(z) < 3) {
        return;
      }
      createPlant(x, z);
    });
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const intersectionPoint = new THREE.Vector3();

  function placePlantAtPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, hit);

    if (!hit) return;

    const x = Math.max(-7, Math.min(7, hit.x));
    const z = Math.max(-5, Math.min(5, hit.z));

    const existing = plants.find((plant) => {
      const dx = plant.position.x - x;
      const dz = plant.position.z - z;
      return Math.abs(dx) < 1.2 && Math.abs(dz) < 1.2;
    });

    if (existing) {
      existing.rotation.y += Math.PI / 2;
      existing.scale.setScalar(1.2);
      return;
    }

    createPlant(x, z);
  }

  renderer.domElement.addEventListener('click', placePlantAtPointer);

  function onResize() {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  window.addEventListener('resize', onResize);
  onResize();

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }

  animate();
})();

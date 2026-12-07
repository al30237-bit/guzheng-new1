/**
 * 弦上山水 — 升級版 Three.js 3D 古箏模型（按需載入，不阻塞 2D 雙手觸控效能）
 */
export async function init3DScene(container, statusEl, onPluck) {
  try {
    const T = await import('three');
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');

    const scene = new T.Scene();
    scene.background = new T.Color(0xece7da);

    const cam = new T.PerspectiveCamera(38, 1, 0.1, 100);
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.append(renderer.domElement);

    const controls = new OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 5;
    controls.maxDistance = 20;

    const reset = () => {
      cam.position.set(6.5, 8.2, 9.5);
      controls.target.set(0, 0.2, 0);
      controls.update();
    };
    reset();

    // 柔和水墨暖光
    scene.add(new T.HemisphereLight(0xfff8e8, 0x4c5c52, 1.8));
    const dirLight = new T.DirectionalLight(0xffe4bc, 2.6);
    dirLight.position.set(4, 10, 5);
    scene.add(dirLight);
    const rimLight = new T.DirectionalLight(0x9ed4be, 0.8);
    rimLight.position.set(-6, 5, -4);
    scene.add(rimLight);

    const box = (x, y, z, w, h, d, color, roughness = 0.45, metalness = 0.05) => {
      const m = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({ color, roughness, metalness })
      );
      m.position.set(x, y, z);
      scene.add(m);
      return m;
    };

    // 琴身底框（紫檀紅木）
    box(0, -0.26, 0, 12.2, 0.65, 3.45, 0x5c2e1c, 0.42);
    // 桐木面板
    box(0, 0.12, 0, 11.8, 0.18, 3.22, 0xc99355, 0.55);
    // 頭尾岳山與鑲金飾條
    box(-5.68, 0.34, 0, 0.52, 0.34, 3.32, 0x3b1e12, 0.35);
    box(5.68, 0.34, 0, 0.52, 0.34, 3.32, 0x3b1e12, 0.35);
    box(-5.38, 0.36, 0, 0.06, 0.36, 3.24, 0xd4af6a, 0.3, 0.5);
    box(5.38, 0.36, 0, 0.06, 0.36, 3.24, 0xd4af6a, 0.3, 0.5);

    const wires = [];
    const hits = [];
    for (let i = 0; i < 21; i++) {
      const z = -1.46 + i * 0.146;
      const x = -3.3 + i * 0.3 + Math.sin((i / 20) * Math.PI) * 0.25;
      // 雁柱
      box(x, 0.37, z, 0.17, 0.48, 0.11, 0x7c4521, 0.4);
      const isGreen = i % 5 === 2;
      const col = isGreen ? 0x2fa36e : 0xf2e8cf;
      const radius = 0.013 + (i / 20) * 0.012;
      const wire = new T.Mesh(
        new T.CylinderGeometry(radius, radius, 10.8, 8),
        new T.MeshStandardMaterial({ color: col, emissive: 0x000000, metalness: 0.25, roughness: 0.35 })
      );
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, 0.63, z);
      scene.add(wire);
      wires.push(wire);

      const hit = box(0, 0.63, z, 10.8, 0.14, 0.14, 0xffffff);
      hit.material.transparent = true;
      hit.material.opacity = 0;
      hit.material.depthWrite = false;
      hit.userData.i = i;
      hits.push(hit);
    }

    const times = Array(21).fill(0);
    const flash = i => {
      if (i < 0 || i > 20) return;
      times[i] = performance.now();
      wires[i].material.emissive.setHex(i % 5 === 2 ? 0x3fd896 : 0xe4a84b);
    };

    const ray = new T.Raycaster();
    const pt = new T.Vector2();
    let down = null;
    renderer.domElement.addEventListener('pointerdown', e => {
      down = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    renderer.domElement.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
      const b = renderer.domElement.getBoundingClientRect();
      pt.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(pt, cam);
      const hit = ray.intersectObjects(hits)[0];
      if (hit) onPluck(hit.object.userData.i);
      down = null;
    });

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(container);
    resize();

    statusEl.textContent = '21 弦 · 3D 鑑賞模型（拖曳旋轉，點擊撥弦）';

    renderer.setAnimationLoop(() => {
      const now = performance.now();
      wires.forEach((m, i) => {
        const dt = now - times[i];
        m.position.y = 0.63 + (dt < 400 ? 0.04 * Math.sin(dt * 0.14) * Math.exp(-dt / 110) : 0);
        if (dt > 400) m.material.emissive.setHex(0x000000);
      });
      controls.update();
      renderer.render(scene, cam);
    });

    return { flash, reset, resize };
  } catch (err) {
    statusEl.textContent = '3D 模型載入失敗，請切換回「雙手觸控演奏盤」繼續彈奏。';
    console.error(err);
    return { flash: () => {}, reset: () => {}, resize: () => {} };
  }
}

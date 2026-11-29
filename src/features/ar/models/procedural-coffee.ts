import * as THREE from "three";

export type CoffeeModelId = "cappuccino" | "iced-latte" | "butter-croissant";

export interface CoffeeModelSpec {
  id: CoffeeModelId;
  name: string;
  dimensionsM: { width: number; depth: number; height: number };
}

export const COFFEE_MODEL_SPECS: Record<CoffeeModelId, CoffeeModelSpec> = {
  cappuccino: {
    id: "cappuccino",
    name: "Cappuccino",
    dimensionsM: { width: 0.142, depth: 0.142, height: 0.088 }
  },
  "iced-latte": {
    id: "iced-latte",
    name: "Iced Latte",
    dimensionsM: { width: 0.088, depth: 0.088, height: 0.148 }
  },
  "butter-croissant": {
    id: "butter-croissant",
    name: "Butter Croissant",
    dimensionsM: { width: 0.156, depth: 0.156, height: 0.062 }
  }
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createLatteArtTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const r = Math.hypot(dx, dy);

      // Rich roasted crema base (#8D4E26 -> #6E3919)
      const grain = (hash2d(x * 0.6, y * 0.6) - 0.5) * 14;
      let red = 142 - r * 28 + grain;
      let green = 79 - r * 20 + grain * 0.7;
      let blue = 39 - r * 12 + grain * 0.4;

      // Tulip / heart microfoam petals in the center
      const heartY = dy + 0.08;
      const heart =
        Math.pow(dx * 1.45, 2) +
        Math.pow(heartY * 1.35 - Math.sqrt(Math.abs(dx * 1.2)) * 0.55, 2);
      const outerTulip =
        Math.pow(dx * 1.15, 2) +
        Math.pow((dy - 0.05) * 1.15 - Math.sqrt(Math.abs(dx)) * 0.35, 2);

      let foamWeight = 0;
      if (heart < 0.13) {
        foamWeight = Math.min(1, (0.13 - heart) * 14);
      } else if (outerTulip > 0.22 && outerTulip < 0.29 && dy < 0.35) {
        foamWeight = 0.72 * (1 - Math.abs(outerTulip - 0.255) / 0.035);
      }

      // Thin crema rim ring
      if (r > 0.84 && r < 0.96) {
        red -= 18;
        green -= 14;
        blue -= 9;
      }

      // Blend steamed milk foam (#FBF4EA)
      red = red * (1 - foamWeight) + 251 * foamWeight;
      green = green * (1 - foamWeight) + 244 * foamWeight;
      blue = blue * (1 - foamWeight) + 234 * foamWeight;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(red);
      data[idx + 1] = clampByte(green);
      data[idx + 2] = clampByte(blue);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createIcedLatteSwirlTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = y / (size - 1); // 0 = bottom milk, 1 = top espresso
    for (let x = 0; x < size; x += 1) {
      const u = x / (size - 1);
      const wave =
        Math.sin(u * Math.PI * 6 + v * 5.5) * 0.08 +
        Math.cos(u * Math.PI * 10 - v * 3.0) * 0.04;
      const t = Math.max(0, Math.min(1, v + wave));

      // Milk (#F6ECE0) -> Caramel Latte (#C1834F) -> Espresso (#4C2916)
      let r: number;
      let g: number;
      let b: number;
      if (t < 0.55) {
        const k = t / 0.55;
        r = 246 * (1 - k) + 193 * k;
        g = 236 * (1 - k) + 131 * k;
        b = 224 * (1 - k) + 79 * k;
      } else {
        const k = (t - 0.55) / 0.45;
        r = 193 * (1 - k) + 76 * k;
        g = 131 * (1 - k) + 41 * k;
        b = 79 * (1 - k) + 22 * k;
      }

      const noise = (hash2d(x * 0.8, y * 0.8) - 0.5) * 8;
      const idx = (y * size + x) * 4;
      data[idx] = clampByte(r + noise);
      data[idx + 1] = clampByte(g + noise * 0.8);
      data[idx + 2] = clampByte(b + noise * 0.6);
      data[idx + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createPastryCrustTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x += 1) {
      const u = x / (size - 1);
      // Flaky parallel pastry layers + golden Maillard top gradient
      const layers = Math.sin(u * Math.PI * 26) * 0.5 + 0.5;
      const flake = (hash2d(x * 1.1, y * 0.4) - 0.5) * 18;
      const topBake = Math.sin(v * Math.PI); // warmer brown on crest

      const r = 188 + layers * 36 - topBake * 24 + flake;
      const g = 118 + layers * 40 - topBake * 28 + flake * 0.7;
      const b = 46 + layers * 24 - topBake * 14 + flake * 0.4;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function alignBaseToZero(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.0001) {
    for (const child of root.children) {
      child.position.y -= box.min.y;
    }
    root.updateMatrixWorld(true);
  }
}

export function buildCappuccinoModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = "CoffeeModel:cappuccino";

  const porcelainMat = new THREE.MeshStandardMaterial({
    name: "PorcelainGlaze",
    color: 0xf7f2ea,
    roughness: 0.19,
    metalness: 0.04
  });

  // 1. Ceramic saucer (diameter 14.2 cm, height 1.6 cm)
  const saucerPoints = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.035, 0.003),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.071, 0.017),
    new THREE.Vector2(0.069, 0.018),
    new THREE.Vector2(0.035, 0.007),
    new THREE.Vector2(0.025, 0.006),
    new THREE.Vector2(0.001, 0.006)
  ];
  const saucer = new THREE.Mesh(
    new THREE.LatheGeometry(saucerPoints, 40),
    porcelainMat
  );
  saucer.name = "Saucer";
  group.add(saucer);

  // 2. Cappuccino cup (base 5.2 cm, rim 9.2 cm, height 7.8 cm sitting in saucer well)
  const cupPoints = [
    new THREE.Vector2(0.001, 0.007),
    new THREE.Vector2(0.025, 0.007),
    new THREE.Vector2(0.031, 0.02),
    new THREE.Vector2(0.041, 0.048),
    new THREE.Vector2(0.0465, 0.084),
    new THREE.Vector2(0.045, 0.0865),
    new THREE.Vector2(0.042, 0.0845),
    new THREE.Vector2(0.0365, 0.048),
    new THREE.Vector2(0.024, 0.016),
    new THREE.Vector2(0.001, 0.014)
  ];
  const cup = new THREE.Mesh(
    new THREE.LatheGeometry(cupPoints, 44),
    porcelainMat
  );
  cup.name = "CeramicCup";
  group.add(cup);

  // 3. Ergonomic cup ear handle
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.043, 0.074, 0),
    new THREE.Vector3(0.063, 0.072, 0),
    new THREE.Vector3(0.066, 0.052, 0),
    new THREE.Vector3(0.054, 0.034, 0),
    new THREE.Vector3(0.033, 0.027, 0)
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 24, 0.0052, 12, false),
    porcelainMat
  );
  handle.name = "CupHandle";
  group.add(handle);

  // 4. Coffee crema & steamed milk foam dome with tulip latte art
  const foamTexture = createLatteArtTexture(256);
  const foamMat = new THREE.MeshStandardMaterial({
    name: "CremaLatteArt",
    map: foamTexture,
    roughness: 0.42,
    metalness: 0.02
  });
  const foamGeo = new THREE.CircleGeometry(0.0415, 40);
  foamGeo.rotateX(-Math.PI / 2);
  // Subtle microfoam dome curvature
  const pos = foamGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rNorm = Math.min(1, Math.hypot(x, z) / 0.0415);
    pos.setY(i, 0.079 + (1 - rNorm * rNorm) * 0.0045);
  }
  foamGeo.computeVertexNormals();
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.name = "LatteArtFoam";
  group.add(foam);

  alignBaseToZero(group);
  return group;
}

export function buildIcedLatteModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = "CoffeeModel:iced-latte";

  // 1. Tall clear glass tumbler (diameter 8.6 cm, height 13.6 cm)
  const glassMat = new THREE.MeshStandardMaterial({
    name: "ClearTumblerGlass",
    color: 0xeef5f7,
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.08,
    depthWrite: false
  });

  const glassPoints = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.033, 0.0),
    new THREE.Vector2(0.036, 0.005),
    new THREE.Vector2(0.043, 0.132),
    new THREE.Vector2(0.0415, 0.134),
    new THREE.Vector2(0.0398, 0.132),
    new THREE.Vector2(0.0328, 0.011),
    new THREE.Vector2(0.001, 0.011)
  ];
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(glassPoints, 40),
    glassMat
  );
  glass.name = "TallGlass";
  glass.renderOrder = 4;
  group.add(glass);

  // 2. Layered milk & espresso liquid body inside glass
  const swirlTex = createIcedLatteSwirlTexture(256);
  const liquidMat = new THREE.MeshStandardMaterial({
    name: "LayeredIcedCoffee",
    map: swirlTex,
    roughness: 0.28,
    metalness: 0.02
  });
  const liquidGeo = new THREE.CylinderGeometry(0.039, 0.0315, 0.106, 36);
  const liquid = new THREE.Mesh(liquidGeo, liquidMat);
  liquid.name = "CoffeeMilkLayers";
  liquid.position.y = 0.065;
  group.add(liquid);

  // 3. Top espresso crema surface disc
  const topCrema = new THREE.Mesh(
    new THREE.CircleGeometry(0.0385, 32),
    new THREE.MeshStandardMaterial({
      name: "IcedEspressoTop",
      color: 0x5c331b,
      roughness: 0.25,
      metalness: 0.03
    })
  );
  topCrema.rotation.x = -Math.PI / 2;
  topCrema.position.y = 0.1185;
  topCrema.name = "EspressoMeniscus";
  group.add(topCrema);

  // 4. Crystal ice cubes floating near top
  const iceMat = new THREE.MeshStandardMaterial({
    name: "CrystalIce",
    color: 0xf4fbff,
    transparent: true,
    opacity: 0.62,
    roughness: 0.1,
    metalness: 0.05
  });
  const icePositions: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: number }> = [
    { pos: [-0.013, 0.114, 0.008], rot: [0.25, 0.5, 0.15], scale: 0.019 },
    { pos: [0.014, 0.116, -0.009], rot: [-0.3, 0.8, 0.2], scale: 0.018 },
    { pos: [0.006, 0.111, 0.016], rot: [0.15, -0.4, 0.35], scale: 0.016 },
    { pos: [-0.012, 0.109, -0.014], rot: [0.4, 0.2, -0.2], scale: 0.017 },
    { pos: [0.0, 0.121, -0.002], rot: [0.2, 1.1, -0.18], scale: 0.015 }
  ];
  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  icePositions.forEach((cfg, idx) => {
    const ice = new THREE.Mesh(cubeGeo, iceMat);
    ice.name = `IceCube_${idx}`;
    ice.position.set(...cfg.pos);
    ice.rotation.set(...cfg.rot);
    ice.scale.setScalar(cfg.scale);
    ice.renderOrder = 2;
    group.add(ice);
  });

  // 5. Matte espresso-dark straw
  const strawMat = new THREE.MeshStandardMaterial({
    name: "CafeStraw",
    color: 0x241b16,
    roughness: 0.38,
    metalness: 0.08
  });
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0032, 0.0032, 0.145, 14),
    strawMat
  );
  straw.name = "Straw";
  straw.position.set(0.012, 0.082, 0.004);
  straw.rotation.z = -0.16;
  straw.rotation.x = 0.07;
  group.add(straw);

  alignBaseToZero(group);
  return group;
}

export function buildButterCroissantModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = "CoffeeModel:butter-croissant";

  // 1. Stoneware ceramic serving plate (15.6 cm diameter)
  const plateMat = new THREE.MeshStandardMaterial({
    name: "StonewarePlate",
    color: 0xefe9df,
    roughness: 0.28,
    metalness: 0.03
  });
  const platePoints = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.048, 0.0),
    new THREE.Vector2(0.053, 0.0035),
    new THREE.Vector2(0.076, 0.012),
    new THREE.Vector2(0.078, 0.0145),
    new THREE.Vector2(0.075, 0.0155),
    new THREE.Vector2(0.051, 0.0075),
    new THREE.Vector2(0.001, 0.007)
  ];
  const plate = new THREE.Mesh(
    new THREE.LatheGeometry(platePoints, 44),
    plateMat
  );
  plate.name = "ServingPlate";
  group.add(plate);

  // 2. Sculpted crescent croissant with overlapping flaky laminated segments
  const pastryTex = createPastryCrustTexture(256);
  const pastryMat = new THREE.MeshStandardMaterial({
    name: "BakedButterPastry",
    map: pastryTex,
    roughness: 0.46,
    metalness: 0.02
  });

  const croissantGroup = new THREE.Group();
  croissantGroup.name = "CroissantBody";

  const segmentCount = 9;
  const arcSpan = Math.PI * 0.78;
  const arcRadius = 0.044;

  for (let i = 0; i < segmentCount; i += 1) {
    const t = i / (segmentCount - 1); // 0 -> 1 along crescent
    const angle = (t - 0.5) * arcSpan;
    const taper = Math.sin(t * Math.PI); // thickest at center, tapered horns
    const radius = 0.011 + taper * 0.017;
    const segWidth = 0.018 + taper * 0.012;

    const segGeo = new THREE.SphereGeometry(1, 20, 14);
    segGeo.scale(segWidth * 0.75, radius * 0.92, radius * 1.05);

    const seg = new THREE.Mesh(segGeo, pastryMat);
    seg.name = `PastryLayer_${i}`;
    seg.position.set(
      Math.sin(angle) * arcRadius,
      0.0072 + radius * 0.85,
      Math.cos(angle) * arcRadius - 0.028
    );
    seg.rotation.y = angle;
    // Slight ridge overlap angle
    seg.rotation.z = (t - 0.5) * 0.16;
    croissantGroup.add(seg);
  }

  group.add(croissantGroup);
  alignBaseToZero(group);
  return group;
}

export function buildCoffeeModel(id: string): THREE.Group {
  switch (id) {
    case "cappuccino":
    case "americano":
    case "hot-chocolate":
      return buildCappuccinoModel();
    case "iced-latte":
    case "lemon-iced-tea":
    case "iced-matcha-latte":
      return buildIcedLatteModel();
    case "butter-croissant":
    case "cheesecake":
      return buildButterCroissantModel();
    default:
      return buildCappuccinoModel();
  }
}

export function disposeThreeObject(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) {
        geometries.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        if ("map" in mat && mat.map instanceof THREE.Texture) {
          textures.add(mat.map);
        }
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

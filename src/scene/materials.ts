import * as THREE from 'three';

export interface MaterialPalette {
  creamWall: THREE.MeshStandardMaterial;
  warmWall: THREE.MeshStandardMaterial;
  brickAccent: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  brightOrangeRoof: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  redAccent: THREE.MeshStandardMaterial;
  blueAccent: THREE.MeshStandardMaterial;
  pinkAccent: THREE.MeshStandardMaterial;
  greenAccent: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  steelSilver: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  sandMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshStandardMaterial;
  domeGlassMat: THREE.MeshPhysicalMaterial;
  windowDayNightMat: THREE.MeshStandardMaterial;
  warmInteriorMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;
  roadStripeMat: THREE.MeshStandardMaterial;
  thaiFlagTex: THREE.CanvasTexture;
  schoolSignTex: THREE.CanvasTexture;
  roadTex: THREE.CanvasTexture;
  courtTex: THREE.CanvasTexture;
  restroomBoyGirlTex: THREE.CanvasTexture;
  restroomKindergartenTex: THREE.CanvasTexture;
  coopSignTex: THREE.CanvasTexture;
  healthCrossTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createMaterialPalette(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): MaterialPalette {
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  // 1. Thai National Flag Texture
  const thaiFlagTex = trackTex(
    makeCanvasTexture(
      512,
      340,
      (ctx, w, h) => {
        const bands = [
          { y: 0, h: h / 6, color: '#dc2626' },
          { y: h / 6, h: h / 6, color: '#ffffff' },
          { y: (h * 2) / 6, h: (h * 2) / 6, color: '#1e3a8a' },
          { y: (h * 4) / 6, h: h / 6, color: '#ffffff' },
          { y: (h * 5) / 6, h: h / 6, color: '#dc2626' },
        ];
        bands.forEach((b) => {
          ctx.fillStyle = b.color;
          ctx.fillRect(0, b.y, w, b.h + 1);
        });
      },
      maxAnisotropy
    )
  );

  // 2. School Signboard Texture
  const schoolSignTex = trackTex(
    makeCanvasTexture(
      1024,
      256,
      (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#1e3a8a');
        grad.addColorStop(1, '#1d4ed8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 14;
        ctx.strokeRect(12, 12, w - 24, h - 24);

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 46px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('โรงเรียนหวัดบ่อ(นันทวิทยา)นครปากเกร็ด ๑', w / 2, h / 2 - 14);

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('WATBO NANTHAWITTHAYA NAKHON PAK KRET 1 SCHOOL', w / 2, h / 2 + 44);
      },
      maxAnisotropy
    )
  );

  // 3. Asphalt Road Texture with dashed white center lines
  const roadTex = trackTex(
    makeCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 0, w, h);
        // Subtle noise speckles
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        for (let i = 0; i < 600; i++) {
          ctx.fillRect((i * 73) % w, (i * 137) % h, 3, 3);
        }
        // Edge lines
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, 12, w, 6);
        ctx.fillRect(0, h - 18, w, 6);
        // Center dashed line
        ctx.fillStyle = '#f8fafc';
        for (let x = 20; x < w; x += 96) {
          ctx.fillRect(x, h / 2 - 5, 52, 10);
        }
      },
      maxAnisotropy,
      8,
      1
    )
  );

  // 4. Multipurpose Sports Court Texture
  const courtTex = trackTex(
    makeCanvasTexture(
      1024,
      680,
      (ctx, w, h) => {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, 0, w, h);

        // Inner play area subtle blue-slate tint
        ctx.fillStyle = '#64748b';
        ctx.fillRect(46, 46, w - 92, h - 92);

        // Outer border line
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 8;
        ctx.strokeRect(46, 46, w - 92, h - 92);

        // Center line & circle
        ctx.beginPath();
        ctx.moveTo(w / 2, 46);
        ctx.lineTo(w / 2, h - 46);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 84, 0, Math.PI * 2);
        ctx.stroke();

        // Left key & 3-pt arc
        ctx.strokeRect(46, h / 2 - 90, 150, 180);
        ctx.beginPath();
        ctx.arc(110, h / 2, 185, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();

        // Right key & 3-pt arc
        ctx.strokeRect(w - 196, h / 2 - 90, 150, 180);
        ctx.beginPath();
        ctx.arc(w - 110, h / 2, 185, Math.PI / 2, (Math.PI * 3) / 2);
        ctx.stroke();
      },
      maxAnisotropy
    )
  );

  // 5. Restroom Sign Texture
  const restroomBoyGirlTex = trackTex(
    makeCanvasTexture(
      256,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#0284c7';
        ctx.font = 'bold 40px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ห้องน้ำ', w / 2, h / 2 - 14);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('WC  ♂ / ♀', w / 2, h / 2 + 34);
      },
      maxAnisotropy
    )
  );

  const restroomKindergartenTex = trackTex(
    makeCanvasTexture(
      256,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#db2777';
        ctx.font = 'bold 34px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ห้องน้ำอนุบาล', w / 2, h / 2 - 14);
        ctx.fillStyle = '#0284c7';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText('KIDS WC', w / 2, h / 2 + 32);
      },
      maxAnisotropy
    )
  );

  // 6. Co-op Sign Texture
  const coopSignTex = trackTex(
    makeCanvasTexture(
      384,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#7c3aed';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 42px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('สหกรณ์โรงเรียน', w / 2, h / 2);
      },
      maxAnisotropy
    )
  );

  // 7. Health Cross Sign Texture
  const healthCrossTex = trackTex(
    makeCanvasTexture(
      160,
      160,
      (ctx, w, h) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(w / 2 - 16, 28, 32, h - 56);
        ctx.fillRect(28, h / 2 - 16, w - 56, 32);
      },
      maxAnisotropy
    )
  );

  // Low-Poly Cute PBR Materials (distinct roughness/metalness per material)
  const creamWall = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf5e8,
      roughness: 0.85,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const warmWall = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7e3c5,
      roughness: 0.85,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const brickAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc26d4a,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const terracottaRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe36426,
      roughness: 0.62,
      metalness: 0.08,
      flatShading: true,
    })
  );

  const brightOrangeRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.58,
      metalness: 0.08,
      flatShading: true,
    })
  );

  const goldAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.25,
      metalness: 0.78,
      flatShading: true,
    })
  );

  const redAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.55,
      metalness: 0.06,
      flatShading: true,
    })
  );

  const blueAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.52,
      metalness: 0.08,
      flatShading: true,
    })
  );

  const pinkAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      roughness: 0.55,
      metalness: 0.05,
      flatShading: true,
    })
  );

  const greenAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.68,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb47744,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c4a26,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const steelSilver = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.28,
      metalness: 0.68,
      flatShading: true,
    })
  );

  const darkMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.65,
      flatShading: true,
    })
  );

  const whiteTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.65,
      metalness: 0.05,
      flatShading: true,
    })
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x65b741,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true,
    })
  );

  const sandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6c79c,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    })
  );

  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.15,
      flatShading: true,
    })
  );

  const domeGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.12,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.48 : 0.82,
      ior: 1.48,
      thickness: 0.4,
      clearcoat: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Night-responsive emissive materials
  const windowDayNightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.22,
      metalness: 0.25,
      emissive: new THREE.Color(0xffd166),
      emissiveIntensity: 0.05,
      flatShading: true,
    })
  );

  const warmInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.45,
      metalness: 0.05,
      emissive: new THREE.Color(0xffb703),
      emissiveIntensity: 0.0,
      flatShading: true,
    })
  );

  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.2,
      metalness: 0.1,
      emissive: new THREE.Color(0xffd166),
      emissiveIntensity: 0.05,
    })
  );

  const roadStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.7,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  return {
    creamWall,
    warmWall,
    brickAccent,
    terracottaRoof,
    brightOrangeRoof,
    goldAccent,
    redAccent,
    blueAccent,
    pinkAccent,
    greenAccent,
    woodMat,
    darkWoodMat,
    steelSilver,
    darkMetal,
    whiteTrim,
    concreteMat,
    asphaltMat,
    grassMat,
    sandMat,
    waterMat,
    domeGlassMat,
    windowDayNightMat,
    warmInteriorMat,
    lampBulbMat,
    roadStripeMat,
    thaiFlagTex,
    schoolSignTex,
    roadTex,
    courtTex,
    restroomBoyGirlTex,
    restroomKindergartenTex,
    coopSignTex,
    healthCrossTex,
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}

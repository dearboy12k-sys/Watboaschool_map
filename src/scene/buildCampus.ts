import * as THREE from 'three';
import { MaterialPalette } from './materials';

export interface CampusBuildResult {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  flagMesh: THREE.Mesh;
  flagBasePositions: Float32Array;
  clouds: THREE.Group[];
  starsInstanced: THREE.InstancedMesh;
  starsMat: THREE.MeshBasicMaterial;
  sunMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  nightPointLights: THREE.PointLight[];
  movingCars: { group: THREE.Group; baseX: number; z: number; speed: number; dir: 1 | -1 }[];
  dispose: () => void;
}

/**
 * Creates a clean low-poly hipped (ทรงปั้นหยา) roof geometry centered at X/Z, base at y=0, peak at y=height.
 */
function createHippedRoofGeometry(
  width: number,
  depth: number,
  height: number,
  overhang = 0.7
): THREE.BufferGeometry {
  const hw = width / 2 + overhang;
  const hd = depth / 2 + overhang;

  // Ridge length along longer axis
  let rx = 0;
  let rz = 0;
  if (width >= depth) {
    rx = Math.max(0.2, hw - hd * 0.75);
    rz = 0;
  } else {
    rx = 0;
    rz = Math.max(0.2, hd - hw * 0.75);
  }

  // Corners at y=0: BL(-hw, hd), BR(hw, hd), TR(hw, -hd), TL(-hw, -hd)
  // Ridge at y=height: R1(-rx, -rz), R2(rx, rz)
  const bl = [-hw, 0, hd];
  const br = [hw, 0, hd];
  const tr = [hw, 0, -hd];
  const tl = [-hw, 0, -hd];

  let rA: number[];
  let rB: number[];
  const positions: number[] = [];

  const pushTri = (a: number[], b: number[], c: number[]) => {
    positions.push(...a, ...b, ...c);
  };

  if (width >= depth) {
    rA = [-rx, height, 0];
    rB = [rx, height, 0];
    // Front slope (bl, br, rB, rA)
    pushTri(bl, br, rB);
    pushTri(bl, rB, rA);
    // Back slope (tr, tl, rA, rB)
    pushTri(tr, tl, rA);
    pushTri(tr, rA, rB);
    // Left hip (tl, bl, rA)
    pushTri(tl, bl, rA);
    // Right hip (br, tr, rB)
    pushTri(br, tr, rB);
  } else {
    rA = [0, height, -rz];
    rB = [0, height, rz];
    // Left slope (tl, bl, rB, rA)
    pushTri(tl, bl, rB);
    pushTri(tl, rB, rA);
    // Right slope (br, tr, rA, rB)
    pushTri(br, tr, rA);
    pushTri(br, rA, rB);
    // Back hip (tr, tl, rA)
    pushTri(tr, tl, rA);
    // Front hip (bl, br, rB)
    pushTri(bl, br, rB);
  }

  // Bottom cap
  pushTri(bl, tl, tr);
  pushTri(bl, tr, br);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a curved barrel-vault roof shell geometry (arch along X, extruded along Z).
 */
function createBarrelRoofGeometry(
  spanWidth: number,
  lengthZ: number,
  archHeight: number,
  segments = 16,
  thickness = 0.25
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfSpan = spanWidth / 2;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -halfSpan + t * spanWidth;
    const y = Math.sin(t * Math.PI) * archHeight;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -halfSpan + t * spanWidth;
    const y = Math.sin(t * Math.PI) * archHeight - thickness;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: false,
    curveSegments: segments,
  });
  geo.translate(0, 0, -lengthZ / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildCampus(palette: MaterialPalette): CampusBuildResult {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const nightPointLights: THREE.PointLight[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const registerLocation = (group: THREE.Group, id: string) => {
    group.userData.locationId = id;
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.locationId = id;
      }
    });
    interactables.push(group);
    root.add(group);
  };

  const setShadows = (obj: THREE.Object3D, cast = true, receive = true) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
  };

  // ===========================================================================
  // 1. TERRAIN, COURTYARD, ROADS & PERIMETER FENCES
  // ===========================================================================
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(420, 420));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGround = new THREE.Mesh(
    outerGroundGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7bc950,
        roughness: 0.94,
        metalness: 0.0,
      })
    )
  );
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Campus green base lawn (114 x 82)
  const campusLawnGeo = trackGeo(new THREE.BoxGeometry(114, 0.12, 82));
  const campusLawn = new THREE.Mesh(campusLawnGeo, palette.grassMat);
  campusLawn.position.set(0, 0.0, 0);
  campusLawn.receiveShadow = true;
  root.add(campusLawn);

  // Inner courtyard asphalt pavement (with crisp offset Y >= 0.04 above grass)
  const innerYardGeo = trackGeo(new THREE.BoxGeometry(92, 0.08, 66));
  const innerYard = new THREE.Mesh(innerYardGeo, palette.asphaltMat);
  innerYard.position.set(1, 0.04, 1);
  innerYard.receiveShadow = true;
  root.add(innerYard);

  // Front entrance driveway apron connecting to Main Road
  const frontDriveGeo = trackGeo(new THREE.BoxGeometry(12, 0.08, 13));
  const frontDrive = new THREE.Mesh(frontDriveGeo, palette.asphaltMat);
  frontDrive.position.set(3, 0.045, 38.5);
  frontDrive.receiveShadow = true;
  root.add(frontDrive);

  // Back driveway aprons connecting to Back Road
  const backLargeDrive = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11, 0.08, 13)),
    palette.asphaltMat
  );
  backLargeDrive.position.set(-47, 0.045, -38.5);
  backLargeDrive.receiveShadow = true;
  root.add(backLargeDrive);

  const backSmallDrive = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6, 0.08, 13)),
    palette.asphaltMat
  );
  backSmallDrive.position.set(-35, 0.045, -38.5);
  backSmallDrive.receiveShadow = true;
  root.add(backSmallDrive);

  // Main Road (South / Front)
  const mainRoadGroup = new THREE.Group();
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: palette.roadTex,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const frontRoadMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(320, 0.1, 11)),
    roadMat
  );
  frontRoadMesh.position.set(0, 0.02, 48.5);
  frontRoadMesh.receiveShadow = true;
  mainRoadGroup.add(frontRoadMesh);

  // Zebra crosswalk in front of main gate
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.9, 0.03, 5.2)),
      palette.roadStripeMat
    );
    stripe.position.set(3 + i * 1.6, 0.085, 48.5);
    stripe.receiveShadow = true;
    mainRoadGroup.add(stripe);
  }

  // Sidewalk curb along front fence
  const sidewalk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(130, 0.14, 2.2)),
    palette.concreteMat
  );
  sidewalk.position.set(0, 0.05, 42.1);
  sidewalk.receiveShadow = true;
  mainRoadGroup.add(sidewalk);
  registerLocation(mainRoadGroup, 'main-road');

  // Back Road (North / Top)
  const backRoadMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(320, 0.1, 9.5)),
    roadMat
  );
  backRoadMesh.position.set(0, 0.02, -48);
  backRoadMesh.receiveShadow = true;
  root.add(backRoadMesh);

  // Perimeter Fence (Instanced pillars + horizontal rails)
  const pillarPositions: [number, number][] = [];
  const railSegments: { x: number; z: number; len: number; rotY: number }[] = [];

  // South fence (Z = 40.2), gap around X = -1..7 (front gate) & X = -11.5..-1.5 (signboard)
  for (let x = -56; x <= 56; x += 3.5) {
    if (x >= -11 && x <= 7) continue;
    pillarPositions.push([x, 40.2]);
  }
  railSegments.push({ x: -33.5, z: 40.2, len: 45, rotY: 0 });
  railSegments.push({ x: 31.5, z: 40.2, len: 49, rotY: 0 });

  // North fence (Z = -40.2), gaps at Back Large Gate (-52..-42) and Back Small Gate (-37.5..-32.5)
  for (let x = -56; x <= 56; x += 4) {
    if ((x >= -52 && x <= -42) || (x >= -38 && x <= -32)) continue;
    pillarPositions.push([x, -40.2]);
  }
  railSegments.push({ x: -54, z: -40.2, len: 4, rotY: 0 });
  railSegments.push({ x: -40, z: -40.2, len: 4, rotY: 0 });
  railSegments.push({ x: 12, z: -40.2, len: 88, rotY: 0 });

  // West & East fences
  for (let z = -36; z <= 36; z += 4) {
    pillarPositions.push([-56, z]);
    pillarPositions.push([56, z]);
  }
  railSegments.push({ x: -56, z: 0, len: 80.4, rotY: Math.PI / 2 });
  railSegments.push({ x: 56, z: 0, len: 80.4, rotY: Math.PI / 2 });

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 1.5, 0.45));
  const pillarCapGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.16, 0.6));
  const pillarsInst = new THREE.InstancedMesh(pillarGeo, palette.whiteTrim, pillarPositions.length);
  const pillarCapsInst = new THREE.InstancedMesh(
    pillarCapGeo,
    palette.terracottaRoof,
    pillarPositions.length
  );
  const dummy = new THREE.Object3D();
  pillarPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.75, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillarsInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, 1.58, pz);
    dummy.updateMatrix();
    pillarCapsInst.setMatrixAt(idx, dummy.matrix);
  });
  pillarsInst.castShadow = true;
  pillarsInst.receiveShadow = true;
  pillarsInst.computeBoundingSphere();
  pillarCapsInst.computeBoundingSphere();
  root.add(pillarsInst, pillarCapsInst);

  railSegments.forEach((seg) => {
    const wallBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(seg.len, 0.65, 0.22)),
      palette.creamWall
    );
    wallBase.position.set(seg.x, 0.35, seg.z);
    wallBase.rotation.y = seg.rotY;
    wallBase.castShadow = true;
    wallBase.receiveShadow = true;
    root.add(wallBase);

    const railTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(seg.len, 0.14, 0.12)),
      palette.darkMetal
    );
    railTop.position.set(seg.x, 1.28, seg.z);
    railTop.rotation.y = seg.rotY;
    root.add(railTop);
  });

  // ===========================================================================
  // HELPER: MULTI-STORY ACADEMIC BUILDING BUILDER (THAI SCHOOL STYLE)
  // ===========================================================================
  interface AcademicBuildingOpts {
    id: string;
    x: number;
    z: number;
    length: number;
    depth: number;
    floors: number;
    rotY: number;
    bays: number;
    flowerColor?: number;
  }

  const createAcademicBuilding = (opts: AcademicBuildingOpts) => {
    const group = new THREE.Group();
    const floorH = 2.6;
    const totalH = opts.floors * floorH;

    // Concrete plinth
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.length + 0.8, 0.35, opts.depth + 0.8)),
      palette.concreteMat
    );
    plinth.position.y = 0.175;
    group.add(plinth);

    // Main wall body
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.length, totalH, opts.depth - 1.4)),
      palette.creamWall
    );
    body.position.set(0, 0.35 + totalH / 2, -0.5);
    group.add(body);

    // Brick corner pilasters
    const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.55, totalH + 0.1, 0.55));
    const px = opts.length / 2 - 0.15;
    const pzFront = (opts.depth - 1.4) / 2 - 0.5;
    const pzBack = -(opts.depth - 1.4) / 2 - 0.5;
    [
      [-px, pzFront],
      [px, pzFront],
      [-px, pzBack],
      [px, pzBack],
    ].forEach(([cx, cz]) => {
      const pil = new THREE.Mesh(pilasterGeo, palette.brickAccent);
      pil.position.set(cx, 0.35 + totalH / 2, cz);
      group.add(pil);
    });

    // Corridor slab, railings, columns, glowing windows, & doors per floor
    const bayW = (opts.length - 2.4) / opts.bays;
    const corridorZ = (opts.depth - 1.4) / 2 + 0.4;
    const winGeo = trackGeo(new THREE.BoxGeometry(bayW * 0.62, 1.15, 0.14));
    const backWinGeo = trackGeo(new THREE.BoxGeometry(bayW * 0.55, 1.1, 0.14));
    const doorGeo = trackGeo(new THREE.BoxGeometry(0.9, 1.8, 0.16));
    const colGeo = trackGeo(new THREE.BoxGeometry(0.28, floorH, 0.28));
    const slabGeo = trackGeo(new THREE.BoxGeometry(opts.length + 0.3, 0.2, 1.8));
    const railGeo = trackGeo(new THREE.BoxGeometry(opts.length + 0.2, 0.68, 0.1));
    const lampStripGeo = trackGeo(new THREE.BoxGeometry(opts.length - 1.8, 0.12, 0.35));

    for (let f = 0; f < opts.floors; f++) {
      const fy = 0.35 + f * floorH;

      // Upper corridor slabs & railings
      if (f > 0) {
        const slab = new THREE.Mesh(slabGeo, palette.warmWall);
        slab.position.set(0, fy, corridorZ);
        group.add(slab);

        const rail = new THREE.Mesh(railGeo, palette.whiteTrim);
        rail.position.set(0, fy + 0.44, corridorZ + 0.8);
        group.add(rail);

        const railTop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(opts.length + 0.24, 0.1, 0.14)),
          palette.brickAccent
        );
        railTop.position.set(0, fy + 0.8, corridorZ + 0.8);
        group.add(railTop);
      }

      // Corridor ceiling warm light strip (glows at night)
      const corridorLamp = new THREE.Mesh(lampStripGeo, palette.warmInteriorMat);
      corridorLamp.position.set(0, fy + floorH - 0.12, corridorZ + 0.2);
      group.add(corridorLamp);

      // Columns along corridor
      for (let i = 0; i <= opts.bays; i++) {
        const cx = -opts.length / 2 + 1.2 + i * bayW;
        const col = new THREE.Mesh(colGeo, palette.creamWall);
        col.position.set(cx, fy + floorH / 2, corridorZ + 0.78);
        group.add(col);
      }

      // Classroom windows & doors
      for (let b = 0; b < opts.bays; b++) {
        const bx = -opts.length / 2 + 1.2 + (b + 0.5) * bayW;
        const winFront = new THREE.Mesh(winGeo, palette.windowDayNightMat);
        winFront.position.set(bx - 0.3, fy + 1.45, pzFront + 0.04);
        group.add(winFront);

        const winBack = new THREE.Mesh(backWinGeo, palette.windowDayNightMat);
        winBack.position.set(bx, fy + 1.45, pzBack - 0.04);
        group.add(winBack);

        if (b % 2 === 0) {
          const door = new THREE.Mesh(doorGeo, palette.woodMat);
          door.position.set(bx + bayW * 0.34, fy + 0.9, pzFront + 0.05);
          group.add(door);
        }
      }
    }

    // Terracotta hipped roof
    const roofH = 2.6;
    const roofGeo = trackGeo(
      createHippedRoofGeometry(opts.length + 0.4, opts.depth + 0.5, roofH, 0.75)
    );
    const roof = new THREE.Mesh(roofGeo, palette.terracottaRoof);
    roof.position.set(0, 0.35 + totalH, 0.1);
    group.add(roof);

    // Optional cute flower planter boxes along front
    if (opts.flowerColor) {
      const flowerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: opts.flowerColor,
          roughness: 0.65,
          flatShading: true,
        })
      );
      const bushGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
      for (let i = 0; i < 4; i++) {
        const fx = -opts.length / 2 + 3 + i * ((opts.length - 6) / 3);
        const planter = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.4, 0.38, 0.85)),
          palette.brickAccent
        );
        planter.position.set(fx, 0.19, corridorZ + 1.55);
        group.add(planter);

        for (let k = -1; k <= 1; k++) {
          const bloom = new THREE.Mesh(bushGeo, flowerMat);
          bloom.position.set(fx + k * 0.65, 0.55, corridorZ + 1.55);
          group.add(bloom);
        }
      }
    }

    group.position.set(opts.x, 0, opts.z);
    group.rotation.y = opts.rotY;
    setShadows(group, true, true);
    registerLocation(group, opts.id);
  };

  // ===========================================================================
  // 2. ACADEMIC BUILDINGS (4 MAIN BUILDINGS)
  // ===========================================================================
  // อาคารพุทธรักษา (North / Top Zone) - faces South (+Z)
  createAcademicBuilding({
    id: 'phuttharaksa-building',
    x: 12.5,
    z: -33,
    length: 34,
    depth: 7.4,
    floors: 3,
    rotY: 0,
    bays: 8,
    flowerColor: 0xf97316,
  });

  // อาคารเฟื้องฟ้า (West / Left Zone, inner) - faces East (+X)
  createAcademicBuilding({
    id: 'fueangfa-building',
    x: -34,
    z: 1,
    length: 42,
    depth: 7.0,
    floors: 3,
    rotY: Math.PI / 2,
    bays: 10,
    flowerColor: 0xec4899,
  });

  // อาคารจันทร์กระพ้อ (West / Left Zone, outer) - faces East (+X)
  createAcademicBuilding({
    id: 'chankrapho-building',
    x: -43.5,
    z: 2,
    length: 38,
    depth: 6.4,
    floors: 2,
    rotY: Math.PI / 2,
    bays: 9,
    flowerColor: 0xfef08a,
  });

  // อาคารราชพฤกษ์ (East / Right Zone) - faces West (-X)
  createAcademicBuilding({
    id: 'ratchaphruek-building',
    x: 39,
    z: 6,
    length: 40,
    depth: 7.4,
    floors: 3,
    rotY: -Math.PI / 2,
    bays: 9,
    flowerColor: 0xfacc15,
  });

  // ===========================================================================
  // 3. CENTER ZONE: MULTIPURPOSE DOME, PLAYGROUND, FLAGPOLE, BUDDHA SHRINE
  // ===========================================================================

  // 3A. สนามอเนกประสงค์ (Multipurpose Sports Dome)
  const domeGroup = new THREE.Group();
  const courtMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(34, 0.16, 22)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: palette.courtTex,
        roughness: 0.85,
        metalness: 0.04,
      })
    )
  );
  courtMesh.position.y = 0.12;
  courtMesh.receiveShadow = true;
  domeGroup.add(courtMesh);

  // Support columns (6 per long side)
  const domeColGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8));
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.2, 0.18));
  [-10.8, 10.8].forEach((cz) => {
    for (let i = 0; i < 6; i++) {
      const cx = -15.5 + i * 6.2;
      const col = new THREE.Mesh(domeColGeo, palette.creamWall);
      col.position.set(cx, 3.8, cz);
      col.castShadow = true;
      domeGroup.add(col);

      const brace = new THREE.Mesh(braceGeo, palette.steelSilver);
      brace.position.set(cx, 6.6, cz + (cz > 0 ? -0.6 : 0.6));
      brace.rotation.x = cz > 0 ? 0.55 : -0.55;
      domeGroup.add(brace);
    }
  });

  // Barrel vault roof: rotated so arch spans Z (depth 22.8) and runs along X (length 35)
  const silverArchGeo = trackGeo(createBarrelRoofGeometry(23.2, 9.2, 5.2, 16, 0.25));
  const leftSilverBay = new THREE.Mesh(silverArchGeo, palette.steelSilver);
  leftSilverBay.rotation.y = Math.PI / 2;
  leftSilverBay.position.set(-12.9, 7.4, 0);
  leftSilverBay.castShadow = true;
  domeGroup.add(leftSilverBay);

  const rightSilverBay = new THREE.Mesh(silverArchGeo, palette.steelSilver);
  rightSilverBay.rotation.y = Math.PI / 2;
  rightSilverBay.position.set(12.9, 7.4, 0);
  rightSilverBay.castShadow = true;
  domeGroup.add(rightSilverBay);

  // Center skylight glass bay
  const glassArchGeo = trackGeo(createBarrelRoofGeometry(23.2, 16.6, 5.22, 16, 0.16));
  const centerGlassBay = new THREE.Mesh(glassArchGeo, palette.domeGlassMat);
  centerGlassBay.rotation.y = Math.PI / 2;
  centerGlassBay.position.set(0, 7.4, 0);
  centerGlassBay.renderOrder = 2;
  domeGroup.add(centerGlassBay);

  // Structural arch ribs over skylight
  const ribGeo = trackGeo(createBarrelRoofGeometry(23.35, 0.35, 5.32, 16, 0.28));
  [-8.3, -2.8, 2.8, 8.3].forEach((rx) => {
    const rib = new THREE.Mesh(ribGeo, palette.whiteTrim);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(rx, 7.42, 0);
    domeGroup.add(rib);
  });

  // Interior dome lights (glow at night!)
  [-9, 0, 9].forEach((lx) => {
    const bulb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.4, 0.22, 0.6)),
      palette.lampBulbMat
    );
    bulb.position.set(lx, 11.4, 0);
    domeGroup.add(bulb);
  });

  // Basketball hoops at both ends
  [-15.2, 15.2].forEach((hx) => {
    const dir = hx < 0 ? 1 : -1;
    const post = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8)),
      palette.darkMetal
    );
    post.position.set(hx, 1.6, 0);
    domeGroup.add(post);

    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, 1.1, 1.6)),
      palette.whiteTrim
    );
    board.position.set(hx + dir * 0.45, 3.1, 0);
    domeGroup.add(board);

    const rim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.32, 0.05, 6, 12)),
      palette.redAccent
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hx + dir * 0.85, 2.75, 0);
    domeGroup.add(rim);
  });

  domeGroup.position.set(0, 0, -2);
  registerLocation(domeGroup, 'multipurpose-field');

  // 3B. สนามเครื่องเล่นเด็ก (Children's Playground)
  const playgroundGroup = new THREE.Group();
  const playBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 0.14, 15.6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.85,
        flatShading: true,
      })
    )
  );
  playBase.position.y = 0.09;
  playBase.receiveShadow = true;
  playgroundGroup.add(playBase);

  // Colorful low-poly border curb
  const curbColors = [0xfef08a, 0xef4444, 0x22c55e, 0x3b82f6];
  for (let i = 0; i < 16; i++) {
    const cMat = trackMat(
      new THREE.MeshStandardMaterial({ color: curbColors[i % 4], roughness: 0.7 })
    );
    const postL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.45, 0.85)), cMat);
    postL.position.set(-4.85, 0.25, -7.2 + i * 0.96);
    playgroundGroup.add(postL);
    const postR = postL.clone();
    postR.position.x = 4.85;
    playgroundGroup.add(postR);
  }

  // Play Tower 1 (Slide & Canopy)
  const tower = new THREE.Group();
  const deck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.2, 0.2, 2.2)),
    palette.woodMat
  );
  deck.position.y = 1.6;
  tower.add(deck);
  [
    [-0.95, -0.95],
    [0.95, -0.95],
    [-0.95, 0.95],
    [0.95, 0.95],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6)),
      palette.redAccent
    );
    p.position.set(px, 1.6, pz);
    tower.add(p);
  });
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.9, 1.1, 4)),
    palette.goldAccent
  );
  canopy.rotation.y = Math.PI / 4;
  canopy.position.y = 3.65;
  tower.add(canopy);
  const slide = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.15, 2.8)),
    palette.redAccent
  );
  slide.position.set(0, 0.9, 2.1);
  slide.rotation.x = 0.55;
  tower.add(slide);
  tower.position.set(-1.4, 0.12, -3.5);
  playgroundGroup.add(tower);

  // Swing set
  const swingGroup = new THREE.Group();
  const bar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6)),
    palette.blueAccent
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 2.6;
  swingGroup.add(bar);
  [-1.7, 1.7].forEach((sx) => {
    [-0.7, 0.7].forEach((sz) => {
      const leg = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 2.8, 6)),
        palette.goldAccent
      );
      leg.position.set(sx, 1.35, sz);
      leg.rotation.x = sz > 0 ? 0.25 : -0.25;
      swingGroup.add(leg);
    });
  });
  [-0.75, 0.75].forEach((seatX) => {
    const seat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.6, 0.1, 0.35)),
      palette.pinkAccent
    );
    seat.position.set(seatX, 0.7, 0);
    swingGroup.add(seat);
  });
  swingGroup.position.set(1.2, 0.12, 3.2);
  playgroundGroup.add(swingGroup);

  // Seesaw
  const seesawBase = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.35, 0.6, 4)),
    palette.greenAccent
  );
  seesawBase.position.set(-1.6, 0.42, 4.2);
  playgroundGroup.add(seesawBase);
  const seesawBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 0.14, 0.45)),
    palette.goldAccent
  );
  seesawBoard.position.set(-1.6, 0.72, 4.2);
  seesawBoard.rotation.z = 0.18;
  playgroundGroup.add(seesawBoard);

  playgroundGroup.position.set(-24.5, 0, -4);
  setShadows(playgroundGroup, true, true);
  registerLocation(playgroundGroup, 'playground');

  // 3C. เสาธงชาติ (National Flagpole)
  const flagpoleGroup = new THREE.Group();
  const base1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.3, 2.5, 0.32, 16)),
    palette.concreteMat
  );
  base1.position.y = 0.16;
  flagpoleGroup.add(base1);

  const base2 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.6, 1.75, 0.36, 16)),
    palette.creamWall
  );
  base2.position.y = 0.5;
  flagpoleGroup.add(base2);

  const base3 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.42, 16)),
    palette.brickAccent
  );
  base3.position.y = 0.88;
  flagpoleGroup.add(base3);

  const pole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 11.8, 10)),
    palette.whiteTrim
  );
  pole.position.y = 6.9;
  flagpoleGroup.add(pole);

  const finial = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.24, 10, 10)),
    palette.goldAccent
  );
  finial.position.y = 12.95;
  flagpoleGroup.add(finial);

  const flagGeo = trackGeo(new THREE.PlaneGeometry(3.2, 2.0, 12, 6));
  const flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        map: palette.thaiFlagTex,
        side: THREE.DoubleSide,
        roughness: 0.72,
      })
    )
  );
  flagMesh.position.set(1.68, 11.4, 0);
  flagpoleGroup.add(flagMesh);

  flagpoleGroup.position.set(24, 0, -6);
  setShadows(flagpoleGroup, true, true);
  registerLocation(flagpoleGroup, 'flagpole');

  // 3D. พระพุทธรูป (Buddha Statue Shrine)
  const buddhaGroup = new THREE.Group();
  const terrace1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 0.28, 5.6)),
    palette.whiteTrim
  );
  terrace1.position.y = 0.14;
  buddhaGroup.add(terrace1);

  const terrace2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.2, 0.32, 4.2)),
    palette.creamWall
  );
  terrace2.position.y = 0.44;
  buddhaGroup.add(terrace2);

  // 4 Shrine pillars
  [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8)),
      palette.goldAccent
    );
    col.position.set(px, 2.15, pz);
    buddhaGroup.add(col);
  });

  // Two-tier Thai Mondop roof
  const mRoof1 = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(3.1, 1.35, 4)),
    palette.terracottaRoof
  );
  mRoof1.rotation.y = Math.PI / 4;
  mRoof1.position.y = 4.35;
  buddhaGroup.add(mRoof1);

  const mRoof2 = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(2.1, 1.4, 4)),
    palette.goldAccent
  );
  mRoof2.rotation.y = Math.PI / 4;
  mRoof2.position.y = 5.15;
  buddhaGroup.add(mRoof2);

  const spire = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.18, 1.1, 6)),
    palette.goldAccent
  );
  spire.position.y = 6.2;
  buddhaGroup.add(spire);

  // Golden Seated Buddha Sculpture (multi-part low poly)
  const lotus = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.75, 0.88, 0.45, 10)),
    palette.goldAccent
  );
  lotus.position.y = 0.82;
  buddhaGroup.add(lotus);

  const legs = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.15, 0.38, 0.72)),
    palette.goldAccent
  );
  legs.position.y = 1.2;
  buddhaGroup.add(legs);

  const torso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.9, 8)),
    palette.goldAccent
  );
  torso.position.y = 1.82;
  buddhaGroup.add(torso);

  const head = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.28, 0)),
    palette.goldAccent
  );
  head.position.y = 2.48;
  buddhaGroup.add(head);

  const ushnisha = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.1, 0.34, 6)),
    palette.goldAccent
  );
  ushnisha.position.y = 2.86;
  buddhaGroup.add(ushnisha);

  buddhaGroup.position.set(24.5, 0, 8.5);
  setShadows(buddhaGroup, true, true);
  registerLocation(buddhaGroup, 'buddha-shrine');

  // ===========================================================================
  // 4. SOUTH / FRONT ZONE BUILDINGS
  // ===========================================================================

  // 4A. ป้ายชื่อโรงเรียน (School Signboard)
  const signGroup = new THREE.Group();
  const signBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.8, 0.55, 1.2)),
    palette.brickAccent
  );
  signBase.position.y = 0.28;
  signGroup.add(signBase);

  const signWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 2.3, 0.55)),
    palette.creamWall
  );
  signWall.position.y = 1.65;
  signGroup.add(signWall);

  const signPlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.6, 1.85)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: palette.schoolSignTex,
        roughness: 0.42,
        emissive: new THREE.Color(0x60a5fa),
        emissiveIntensity: 0.08,
      })
    )
  );
  signPlate.position.set(0, 1.65, 0.29);
  signGroup.add(signPlate);

  const signCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.6, 0.25, 0.85)),
    palette.goldAccent
  );
  signCap.position.y = 2.92;
  signGroup.add(signCap);

  signGroup.position.set(-6.5, 0, 40.8);
  setShadows(signGroup, true, true);
  registerLocation(signGroup, 'school-sign');

  // 4B. ประตูทางเข้า (Front Entrance Gate)
  const frontGateGroup = new THREE.Group();
  [-3.8, 3.8].forEach((gx) => {
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.9, 1.4)),
      palette.redAccent
    );
    plinth.position.set(gx, 0.45, 0);
    frontGateGroup.add(plinth);

    const pillar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.0, 4.0, 1.0)),
      palette.creamWall
    );
    pillar.position.set(gx, 2.9, 0);
    frontGateGroup.add(pillar);

    const cap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.85, 0.9, 4)),
      palette.goldAccent
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 5.35, 0);
    frontGateGroup.add(cap);
  });

  // Ornate Thai arch spanning across the twin pillars
  const archBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.8, 0.85, 0.75)),
    palette.goldAccent
  );
  archBeam.position.set(0, 4.6, 0);
  frontGateGroup.add(archBeam);

  const archPeak = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(2.6, 1.8, 4)),
    palette.terracottaRoof
  );
  archPeak.scale.set(1.6, 1, 0.45);
  archPeak.rotation.y = Math.PI / 4;
  archPeak.position.set(0, 5.75, 0);
  frontGateGroup.add(archPeak);

  // Open wrought-iron gate leaves
  [-2.6, 2.6].forEach((lx) => {
    const gateLeaf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 1.7, 0.14)),
      palette.darkMetal
    );
    gateLeaf.position.set(lx, 0.9, -0.7);
    gateLeaf.rotation.y = lx < 0 ? 1.15 : -1.15;
    frontGateGroup.add(gateLeaf);
  });

  frontGateGroup.position.set(3, 0, 40);
  setShadows(frontGateGroup, true, true);
  registerLocation(frontGateGroup, 'front-gate');

  // 4C. ป้อมยาม (Guardhouse)
  const guardGroup = new THREE.Group();
  const gBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 0.25, 3.4)),
    palette.concreteMat
  );
  gBase.position.y = 0.125;
  guardGroup.add(gBase);

  const gWalls = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 1.2, 2.8)),
    palette.creamWall
  );
  gWalls.position.y = 0.85;
  guardGroup.add(gWalls);

  const gWindows = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.7, 1.1, 2.7)),
    palette.windowDayNightMat
  );
  gWindows.position.y = 1.95;
  guardGroup.add(gWindows);

  const gRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(3.2, 3.2, 1.4, 0.45)),
    palette.terracottaRoof
  );
  gRoof.position.y = 2.5;
  guardGroup.add(gRoof);

  guardGroup.position.set(10.5, 0, 35.8);
  setShadows(guardGroup, true, true);
  registerLocation(guardGroup, 'guardhouse');

  // 4D. ศาลา 8 เหลี่ยม (Octagonal Pavilion)
  const octGroup = new THREE.Group();
  const octBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.1, 4.3, 0.45, 8)),
    palette.concreteMat
  );
  octBase.position.y = 0.225;
  octGroup.add(octBase);

  // 8 columns around perimeter
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 2.9, 6)),
      palette.creamWall
    );
    col.position.set(Math.cos(ang) * 3.4, 1.85, Math.sin(ang) * 3.4);
    octGroup.add(col);
  }

  // Interior octagonal bench & warm lantern
  const octBench = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 0.36, 8)),
    palette.woodMat
  );
  octBench.position.y = 0.63;
  octGroup.add(octBench);

  const octLantern = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.32, 8, 8)),
    palette.lampBulbMat
  );
  octLantern.position.y = 3.1;
  octGroup.add(octLantern);

  // 2-tier octagonal roof
  const octRoof1 = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(4.7, 1.8, 8)),
    palette.terracottaRoof
  );
  octRoof1.position.y = 4.2;
  octGroup.add(octRoof1);

  const octRoof2 = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(3.0, 1.65, 8)),
    palette.brightOrangeRoof
  );
  octRoof2.position.y = 5.3;
  octGroup.add(octRoof2);

  const octSpire = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.22, 0.9, 8)),
    palette.goldAccent
  );
  octSpire.position.y = 6.45;
  octGroup.add(octSpire);

  octGroup.position.set(-10, 0, 32.5);
  setShadows(octGroup, true, true);
  registerLocation(octGroup, 'octagonal-pavilion');

  // 4E. ศาลาส่งเสริมสุขภาพ (Health Promotion Pavilion)
  const healthGroup = new THREE.Group();
  const hBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.6, 0.35, 5.6)),
    palette.concreteMat
  );
  hBase.position.y = 0.175;
  healthGroup.add(hBase);

  const hBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10.8, 2.8, 4.8)),
    palette.creamWall
  );
  hBody.position.y = 1.75;
  healthGroup.add(hBody);

  // Windows & medical cross plaque
  for (let i = -2; i <= 2; i++) {
    const w = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 1.15, 0.16)),
      palette.windowDayNightMat
    );
    w.position.set(i * 2.1, 1.9, 2.42);
    healthGroup.add(w);
  }
  const hSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.1, 1.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: palette.healthCrossTex,
        roughness: 0.4,
      })
    )
  );
  hSign.position.set(-4.1, 2.0, 2.46);
  healthGroup.add(hSign);

  const hRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(11.4, 5.4, 2.1, 0.65)),
    palette.terracottaRoof
  );
  hRoof.position.y = 3.15;
  healthGroup.add(hRoof);

  healthGroup.position.set(-24, 0, 33);
  setShadows(healthGroup, true, true);
  registerLocation(healthGroup, 'health-pavilion');

  // 4F. ศาลาส่งเสริมการเรียนรู้ (Learning Promotion Pavilion)
  const learnGroup = new THREE.Group();
  const lBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.5, 0.35, 5.8)),
    palette.concreteMat
  );
  lBase.position.y = 0.175;
  learnGroup.add(lBase);

  const lBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.6, 2.85, 5.0)),
    palette.warmWall
  );
  lBody.position.y = 1.78;
  learnGroup.add(lBody);

  for (let i = -3; i <= 3; i++) {
    const w = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.35, 1.25, 0.16)),
      palette.windowDayNightMat
    );
    w.position.set(i * 1.85, 1.95, 2.52);
    learnGroup.add(w);
  }

  const lRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(14.2, 5.6, 2.2, 0.65)),
    palette.terracottaRoof
  );
  lRoof.position.y = 3.2;
  learnGroup.add(lRoof);

  learnGroup.position.set(23.5, 0, 33);
  setShadows(learnGroup, true, true);
  registerLocation(learnGroup, 'learning-pavilion');

  // 4G. ห้องน้ำประถม (ด้านหน้า)
  const buildRestroom = (id: string, x: number, z: number, rotY: number, isKindergarten = false) => {
    const rGroup = new THREE.Group();
    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.2, 0.3, 4.6)),
      palette.concreteMat
    );
    base.position.y = 0.15;
    rGroup.add(base);

    const wall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.6, 2.35, 4.0)),
      isKindergarten ? palette.warmWall : palette.creamWall
    );
    wall.position.y = 1.48;
    rGroup.add(wall);

    // Doors
    [-1.8, -0.6, 0.6, 1.8].forEach((dx, idx) => {
      const door = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.72, 1.65, 0.14)),
        isKindergarten && idx >= 2 ? palette.pinkAccent : palette.blueAccent
      );
      door.position.set(dx, 1.15, 2.02);
      rGroup.add(door);
    });

    // Window vent & night glow strip
    const vent = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.6, 0.32, 0.16)),
      palette.windowDayNightMat
    );
    vent.position.set(0, 2.35, 2.02);
    rGroup.add(vent);

    // Sign plaque
    const sign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.5, 0.95)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: isKindergarten ? palette.restroomKindergartenTex : palette.restroomBoyGirlTex,
          roughness: 0.45,
        })
      )
    );
    sign.position.set(0, 2.05, 2.08);
    rGroup.add(sign);

    const roof = new THREE.Mesh(
      trackGeo(createHippedRoofGeometry(7.0, 4.5, 1.65, 0.55)),
      palette.terracottaRoof
    );
    roof.position.y = 2.65;
    rGroup.add(roof);

    rGroup.position.set(x, 0, z);
    rGroup.rotation.y = rotY;
    setShadows(rGroup, true, true);
    registerLocation(rGroup, id);
  };

  buildRestroom('front-restroom', 45, 35, 0, false);

  // ===========================================================================
  // 5. WEST / LEFT ZONE: PETANQUE, HERB GARDEN, WET WASTE PIT
  // ===========================================================================

  // 5A. สนามเปตอง (Petanque Court)
  const petanqueGroup = new THREE.Group();
  const timberFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.6, 0.28, 10.6)),
    palette.darkWoodMat
  );
  timberFrame.position.y = 0.14;
  petanqueGroup.add(timberFrame);

  const sandCourt = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10.8, 0.24, 9.8)),
    palette.sandMat
  );
  sandCourt.position.y = 0.2;
  petanqueGroup.add(sandCourt);

  // Cute petanque boules & cochonnet
  const bouleGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
  [
    [-1.4, -0.8],
    [-0.9, 0.4],
    [1.2, 0.2],
    [1.8, -0.5],
  ].forEach(([bx, bz]) => {
    const boule = new THREE.Mesh(bouleGeo, palette.steelSilver);
    boule.position.set(bx, 0.42, bz);
    petanqueGroup.add(boule);
  });
  const jack = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.1, 8, 8)),
    palette.redAccent
  );
  jack.position.set(0.2, 0.38, -0.1);
  petanqueGroup.add(jack);

  petanqueGroup.position.set(-47, 0, -28);
  setShadows(petanqueGroup, true, true);
  registerLocation(petanqueGroup, 'petanque-court');

  // 5B. แหล่งการเรียนรู้ไม้ดอกไม้ประดับพืชและสมุนไพร (Flowers & Herbs Garden)
  const gardenGroup = new THREE.Group();
  const flowerColors = [0xf43f5e, 0xfacc15, 0xa855f7, 0xfb923c, 0xec4899];
  const bedGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.34, 3.2));
  const soilGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.38, 2.8));
  const herbBushGeo = trackGeo(new THREE.DodecahedronGeometry(0.42, 0));

  for (let row = 0; row < 8; row++) {
    const rz = -15.5 + row * 4.9;
    const bed = new THREE.Mesh(bedGeo, palette.woodMat);
    bed.position.set(0, 0.17, rz);
    gardenGroup.add(bed);

    const soil = new THREE.Mesh(soilGeo, palette.darkWoodMat);
    soil.position.set(0, 0.2, rz);
    gardenGroup.add(soil);

    const fMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: flowerColors[row % flowerColors.length],
        roughness: 0.65,
        flatShading: true,
      })
    );

    for (let c = -1; c <= 1; c++) {
      for (let r = -1; r <= 1; r += 2) {
        const leaf = new THREE.Mesh(herbBushGeo, palette.greenAccent);
        leaf.position.set(c * 1.15, 0.52, rz + r * 0.55);
        leaf.scale.set(1, 0.75, 1);
        gardenGroup.add(leaf);

        const bloom = new THREE.Mesh(
          trackGeo(new THREE.DodecahedronGeometry(0.24, 0)),
          fMat
        );
        bloom.position.set(c * 1.15, 0.8, rz + r * 0.55);
        gardenGroup.add(bloom);
      }
    }
  }

  gardenGroup.position.set(-51.5, 0, 3);
  setShadows(gardenGroup, true, true);
  registerLocation(gardenGroup, 'herb-garden');

  // 5C. บ่อขยะเปียก (Wet Waste / Compost Pit)
  const wasteGroup = new THREE.Group();
  const pitCurb = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.55, 6.8)),
    palette.concreteMat
  );
  pitCurb.position.y = 0.275;
  wasteGroup.add(pitCurb);

  const pitBasin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.4, 0.42, 5.4)),
    palette.waterMat
  );
  pitBasin.position.y = 0.42;
  wasteGroup.add(pitBasin);

  // Cute compost / sorting bins beside pit
  const binColors = [0x22c55e, 0xfacc15, 0x3b82f6];
  binColors.forEach((col, i) => {
    const bin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.38, 1.0, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }))
    );
    bin.position.set(-1.6 + i * 1.6, 0.6, 4.1);
    wasteGroup.add(bin);
  });

  wasteGroup.position.set(-50.5, 0, 32.5);
  setShadows(wasteGroup, true, true);
  registerLocation(wasteGroup, 'wet-waste-pit');

  // ===========================================================================
  // 6. EAST / RIGHT ZONE: CANTEEN & KINDERGARTEN RESTROOMS
  // ===========================================================================

  // 6A. โรงอาหาร (Canteen)
  const canteenGroup = new THREE.Group();
  const cFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.2, 0.35, 17.5)),
    palette.concreteMat
  );
  cFloor.position.y = 0.175;
  canteenGroup.add(cFloor);

  // End walls & side columns
  const cBackWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.2, 4.2, 0.4)),
    palette.creamWall
  );
  cBackWall.position.set(0, 2.4, -8.2);
  canteenGroup.add(cBackWall);

  // Open side columns
  [-7.0, 7.0].forEach((cx) => {
    [-7.5, -2.5, 2.5, 7.5].forEach((cz) => {
      const col = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 4.6, 0.38)),
        palette.creamWall
      );
      col.position.set(cx, 2.5, cz);
      canteenGroup.add(col);
    });
  });

  // Low half-walls with windows
  [-7.0, 7.0].forEach((cx) => {
    const halfWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 1.35, 16)),
      palette.creamWall
    );
    halfWall.position.set(cx, 0.95, 0);
    canteenGroup.add(halfWall);
  });

  // Curved silver-blue barrel roof (matching the 3D photo!)
  const canteenRoofGeo = trackGeo(createBarrelRoofGeometry(16.2, 18.4, 3.2, 16, 0.28));
  const canteenRoof = new THREE.Mesh(canteenRoofGeo, palette.steelSilver);
  canteenRoof.position.set(0, 4.8, 0);
  canteenGroup.add(canteenRoof);

  // Canteen interior warm ceiling lamps & tables
  [-4, 0, 4].forEach((tz) => {
    const lamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.5, 0.16, 0.45)),
      palette.lampBulbMat
    );
    lamp.position.set(0, 6.2, tz);
    canteenGroup.add(lamp);

    [-3.4, 3.4].forEach((tx) => {
      const table = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 0.18, 1.2)),
        palette.blueAccent
      );
      table.position.set(tx, 0.85, tz);
      canteenGroup.add(table);
    });
  });

  canteenGroup.position.set(43, 0, -26);
  setShadows(canteenGroup, true, true);
  registerLocation(canteenGroup, 'canteen');

  // 6B. ห้องน้ำอนุบาล (Kindergarten Restrooms)
  buildRestroom('kindergarten-restroom', 50.5, 12, -Math.PI / 2, true);

  // ===========================================================================
  // 7. NORTH / TOP ZONE: RESTROOM, CO-OP, BACK GATES
  // ===========================================================================

  // 7A. ห้องน้ำประถม (โซนบน)
  buildRestroom('north-restroom', -24, -33.5, 0, false);

  // 7B. สหกรณ์โรงเรียน (School Cooperative)
  const coopGroup = new THREE.Group();
  const coopBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, 0.32, 5.4)),
    palette.concreteMat
  );
  coopBase.position.y = 0.16;
  coopGroup.add(coopBase);

  const coopWalls = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.6, 2.7, 4.6)),
    palette.warmWall
  );
  coopWalls.position.y = 1.67;
  coopGroup.add(coopWalls);

  // Shopfront window & counter
  const shopWindow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.6, 1.4, 0.18)),
    palette.windowDayNightMat
  );
  shopWindow.position.set(0, 1.75, 2.32);
  coopGroup.add(shopWindow);

  const awning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.4, 0.16, 1.4)),
    palette.redAccent
  );
  awning.position.set(0, 2.45, 2.85);
  awning.rotation.x = 0.35;
  coopGroup.add(awning);

  const coopSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: palette.coopSignTex,
        roughness: 0.4,
      })
    )
  );
  coopSign.position.set(0, 3.25, 2.45);
  coopGroup.add(coopSign);

  const coopRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(7.0, 5.2, 1.9, 0.55)),
    palette.terracottaRoof
  );
  coopRoof.position.y = 3.02;
  coopGroup.add(coopRoof);

  coopGroup.position.set(-11.5, 0, -33.5);
  setShadows(coopGroup, true, true);
  registerLocation(coopGroup, 'school-coop');

  // 7C. ประตูเล็กหลังโรงเรียน (Back Small Gate)
  const smallBackGate = new THREE.Group();
  [-1.8, 1.8].forEach((gx) => {
    const p = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.6, 2.6, 0.6)),
      palette.creamWall
    );
    p.position.set(gx, 1.3, 0);
    smallBackGate.add(p);
  });
  const sRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(4.4, 1.8, 1.2, 0.35)),
    palette.terracottaRoof
  );
  sRoof.position.y = 2.6;
  smallBackGate.add(sRoof);
  smallBackGate.position.set(-35, 0, -40);
  setShadows(smallBackGate, true, true);
  registerLocation(smallBackGate, 'back-small-gate');

  // 7D. ประตูใหญ่หลังโรงเรียน (Back Large Gate)
  const largeBackGate = new THREE.Group();
  [-4.2, 4.2].forEach((gx) => {
    const p = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 3.0, 0.85)),
      palette.creamWall
    );
    p.position.set(gx, 1.5, 0);
    largeBackGate.add(p);
  });
  const largeGateRoof = new THREE.Mesh(
    trackGeo(createHippedRoofGeometry(9.6, 2.2, 1.6, 0.45)),
    palette.terracottaRoof
  );
  largeGateRoof.position.y = 3.0;
  largeBackGate.add(largeGateRoof);
  [-2.1, 2.1].forEach((lx) => {
    const leaf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.4, 1.8, 0.14)),
      palette.darkMetal
    );
    leaf.position.set(lx, 1.0, 0);
    largeBackGate.add(leaf);
  });
  largeBackGate.position.set(-47, 0, -40);
  setShadows(largeBackGate, true, true);
  registerLocation(largeBackGate, 'back-large-gate');

  // ===========================================================================
  // 8. LOW-POLY TREES (INSTANCED MESH WITH VARIATION)
  // ===========================================================================
  const treeCoords: [number, number, number][] = [
    // Campus trees
    [-53, -19, 1.1],
    [-53, -37, 0.95],
    [-39, -37, 0.9],
    [-30, -37, 0.9],
    [-17.5, -36, 1.0],
    [-4.5, -36, 1.0],
    [34, -36, 1.15],
    [52, -37, 1.05],
    [52, -13, 1.0],
    [48, -1, 1.05],
    [47, 25, 1.0],
    [35, 36, 0.9],
    [16, 36, 0.9],
    [-17, 36, 0.9],
    [-32, 36, 1.0],
    [-41, 36, 1.1],
    [-46, 26, 0.95],
    [-38.5, -18, 0.85],
    [-38.5, 22, 0.9],
    [-29, 25, 0.95],
    [32, -14, 0.95],
    [32, 23, 0.95],
    // Surrounding neighborhood greenery
    [-75, -25, 1.4],
    [-78, 12, 1.6],
    [-72, 32, 1.3],
    [72, -28, 1.5],
    [76, 8, 1.7],
    [70, 30, 1.4],
    [-64, -62, 1.5],
    [-22, -64, 1.4],
    [25, -62, 1.6],
    [66, -60, 1.5],
    [-68, 62, 1.4],
    [68, 64, 1.5],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 1.9, 6));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(1.45, 0));
  const crownTopGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, palette.darkWoodMat, treeCoords.length);
  const crownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      flatShading: true,
    })
  );
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const crownTopInst = new THREE.InstancedMesh(crownTopGeo, crownMat, treeCoords.length);

  const treeTints = [
    new THREE.Color(0x4ade80),
    new THREE.Color(0x22c55e),
    new THREE.Color(0x84cc16),
    new THREE.Color(0x16a34a),
  ];

  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 0.95 * sc, tz);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 2.6 * sc, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setColorAt(idx, treeTints[idx % treeTints.length]);

    dummy.position.set(tx + 0.15 * sc, 3.6 * sc, tz - 0.1 * sc);
    dummy.updateMatrix();
    crownTopInst.setMatrixAt(idx, dummy.matrix);
    crownTopInst.setColorAt(idx, treeTints[(idx + 1) % treeTints.length]);
  });
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  crownTopInst.castShadow = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  crownTopInst.computeBoundingSphere();
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  if (crownTopInst.instanceColor) crownTopInst.instanceColor.needsUpdate = true;
  root.add(trunkInst, crownInst, crownTopInst);

  // ===========================================================================
  // 9. STREETLAMPS & NIGHT POINT LIGHTS (LIGHT UP AT NIGHT!)
  // ===========================================================================
  const lampCoords: [number, number][] = [
    [-46, 42.3],
    [-28, 42.3],
    [-12, 42.3],
    [14, 42.3],
    [32, 42.3],
    [48, 42.3],
    [-38, -42],
    [-18, -42],
    [6, -42],
    [30, -42],
    [48, -42],
    [-28, 22],
    [-28, -18],
    [29, 22],
    [29, -18],
  ];

  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6));
  const lampHeadGeo = trackGeo(new THREE.SphereGeometry(0.32, 8, 8));
  const lampPostInst = new THREE.InstancedMesh(lampPostGeo, palette.darkMetal, lampCoords.length);
  const lampHeadInst = new THREE.InstancedMesh(lampHeadGeo, palette.lampBulbMat, lampCoords.length);

  lampCoords.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, 2.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPostInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, 4.35, lz);
    dummy.updateMatrix();
    lampHeadInst.setMatrixAt(idx, dummy.matrix);
  });
  lampPostInst.computeBoundingSphere();
  lampHeadInst.computeBoundingSphere();
  root.add(lampPostInst, lampHeadInst);

  // Pooled warm night PointLights for realistic illumination across campus & roads
  const lightPositions: [number, number, number, number][] = [
    [0, 10.5, -2, 34], // Multipurpose Dome interior
    [3, 5.5, 42, 26], // Main Entrance & Front Road
    [-26, 6.0, 42, 24], // Front West Road
    [32, 6.0, 42, 24], // Front East Road
    [-34, 6.5, 1, 26], // West Buildings
    [39, 6.5, 6, 26], // East Building
    [12.5, 6.5, -32, 28], // North Building
    [43, 6.0, -26, 22], // Canteen
    [24.5, 4.5, 8.5, 16], // Buddha Shrine
  ];

  lightPositions.forEach(([lx, ly, lz, dist]) => {
    const pt = new THREE.PointLight(0xffca6b, 0, dist, 1.4);
    pt.position.set(lx, ly, lz);
    root.add(pt);
    nightPointLights.push(pt);
  });

  // ===========================================================================
  // 10. CUTE LOW-POLY CARS (PARKED & MOVING ON MAIN ROAD)
  // ===========================================================================
  const createLowPolyCar = (colorHex: number) => {
    const car = new THREE.Group();
    const carMat = trackMat(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2, flatShading: true })
    );
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.72, 1.6)), carMat);
    chassis.position.y = 0.52;
    car.add(chassis);

    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.65, 1.38)), palette.whiteTrim);
    cabin.position.set(-0.1, 1.15, 0);
    car.add(cabin);

    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 8));
    wheelGeo.rotateX(Math.PI / 2);
    [
      [-0.95, 0.82],
      [0.95, 0.82],
      [-0.95, -0.82],
      [0.95, -0.82],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, palette.darkMetal);
      wheel.position.set(wx, 0.32, wz);
      car.add(wheel);
    });
    setShadows(car, true, false);
    return car;
  };

  // Parked cars inside school (matching the 3D photo)
  const parked1 = createLowPolyCar(0xdc2626);
  parked1.position.set(30, 0.08, 16);
  parked1.rotation.y = Math.PI / 2;
  root.add(parked1);

  const parked2 = createLowPolyCar(0x1e293b);
  parked2.position.set(-16, 0.08, 25);
  root.add(parked2);

  const parked3 = createLowPolyCar(0x991b1b);
  parked3.position.set(22, 0.08, -26);
  root.add(parked3);

  // Gently moving cars on Main Road
  const movingCars: CampusBuildResult['movingCars'] = [];
  const roadCar1 = createLowPolyCar(0xf59e0b);
  roadCar1.position.set(-40, 0.08, 51.2);
  root.add(roadCar1);
  movingCars.push({ group: roadCar1, baseX: -40, z: 51.2, speed: 6.5, dir: 1 });

  const roadCar2 = createLowPolyCar(0x0284c7);
  roadCar2.position.set(45, 0.08, 45.8);
  roadCar2.rotation.y = Math.PI;
  root.add(roadCar2);
  movingCars.push({ group: roadCar2, baseX: 45, z: 45.8, speed: 5.2, dir: -1 });

  // ===========================================================================
  // 11. SKY: CLOUDS, SUN, MOON & STARFIELD
  // ===========================================================================
  const clouds: THREE.Group[] = [];
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
    })
  );
  const cloudCenters: [number, number, number][] = [
    [-60, 44, -45],
    [15, 48, -58],
    [65, 42, -30],
    [-40, 46, 40],
    [45, 45, 45],
  ];
  cloudCenters.forEach(([cx, cy, cz]) => {
    const cg = new THREE.Group();
    [
      [0, 0, 0, 3.2],
      [-2.6, -0.5, 0.3, 2.3],
      [2.8, -0.4, -0.2, 2.5],
      [0.6, 1.2, 0, 2.2],
    ].forEach(([px, py, pz, r]) => {
      const puff = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(r, 0)), cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(1.3, 0.78, 1.0);
      cg.add(puff);
    });
    cg.position.set(cx, cy, cz);
    root.add(cg);
    clouds.push(cg);
  });

  // Sun & Moon orbs
  const sunMesh = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(4.5, 1)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
  );
  root.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(3.4, 1)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }))
  );
  root.add(moonMesh);

  // Starfield (InstancedMesh)
  const starCount = 160;
  const starGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
  const starsMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0,
    })
  );
  const starsInstanced = new THREE.InstancedMesh(starGeo, starsMat, starCount);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 137.5 * Math.PI) / 180;
    const phi = 0.2 + ((i * 29) % 100) / 160;
    const r = 165;
    dummy.position.set(
      r * Math.cos(phi) * Math.cos(theta),
      Math.max(18, r * Math.sin(phi)),
      r * Math.cos(phi) * Math.sin(theta)
    );
    const sc = 0.6 + ((i * 17) % 10) * 0.1;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    starsInstanced.setMatrixAt(i, dummy.matrix);
  }
  starsInstanced.frustumCulled = false;
  starsInstanced.computeBoundingSphere();
  root.add(starsInstanced);

  return {
    root,
    interactables,
    flagMesh,
    flagBasePositions,
    clouds,
    starsInstanced,
    starsMat,
    sunMesh,
    moonMesh,
    nightPointLights,
    movingCars,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

// Hand-built places stamped into the real map: the homestead, the shop interior, the workplace interior.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const { B } = G.blocks;
  const W = G.world;
  const D = W.D;

  const doors = []; // { x, y, z, along:'x'|'z', swing:±1, id, locked }

  const stampOf = (cmds) => {
    const arr = Int32Array.from(cmds);
    return (set) => { for (let i = 0; i < arr.length; i += 4) set(arr[i], arr[i + 1], arr[i + 2], arr[i + 3]); };
  };

  // ---------- Homestead at Akmulla St 76 ----------
  // Lot coordinates: u runs along the street (0..LW-1), v runs back from the street (0..LD-1). Gate on v = 0.
  const H = D.home, LW = H.w, LD = H.d;
  const toWorld = {
    n: (u, v) => [H.x + u, H.z + v],
    s: (u, v) => [H.x + LW - 1 - u, H.z + LD - 1 - v],
    w: (u, v) => [H.x + v, H.z + LW - 1 - u],
    e: (u, v) => [H.x + LD - 1 - v, H.z + u],
  }[H.gate];
  const homeY = W.TOP;
  const TI = G.blocks.tileIndex;
  const alongStreetIsX = H.gate === 'n' || H.gate === 's';
  // A pitched roof mesh over local cells u0..u1, v0..v1. ridge: 'u' or 'v' (the local axis the ridge follows).
  // extra: { gableWindows: 'v0' | 'v1' (two attic windows on that gable end), pipe: [u, v, height] (a stove pipe) }
  const homeRoof = (u0, u1, v0, v1, y, rise, roofT, wallT, ridge, extra) => {
    const a = toWorld(u0, v0), b = toWorld(u1, v1);
    const ridgeWorld = (ridge === 'u') === alongStreetIsX ? 'x' : 'z';
    const o = { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) + 1, z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) + 1, y: homeY + y, rise, roofT, wallT, ridge: ridgeWorld };
    if (extra && extra.gableWindows) {
      // Which world end of the ridge is the requested gable?
      const end = homePos((u0 + u1 + 1) / 2, 0, extra.gableWindows === 'v0' ? v0 : v1 + 1);
      o.gableWindows = ridgeWorld === 'x' ? (end.x < (o.x0 + o.x1) / 2 ? 'min' : 'max') : (end.z < (o.z0 + o.z1) / 2 ? 'min' : 'max');
    }
    if (extra && extra.pipe) { const p = homePos(extra.pipe[0], 0, extra.pipe[1]); o.pipe = { x: p.x, z: p.z, h: extra.pipe[2] }; }
    W.addRoof(o);
  };
  const cmds = [];
  const put = (u, y, v, id) => { const [x, z] = toWorld(u, v); cmds.push(x, homeY + y, z, id); };
  const box = (u0, u1, y0, y1, v0, v1, id) => { for (let y = y0; y <= y1; y++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) put(u, y, v, id); };
  // Continuous lot position -> world.
  const homePos = (u, y, v) => {
    const fu = Math.floor(u), fv = Math.floor(v);
    const [x0, z0] = toWorld(fu, fv);
    const du = u - fu, dv = v - fv;
    const r = { n: [du, dv], s: [1 - du, 1 - dv], w: [dv, 1 - du], e: [1 - dv, du] }[H.gate];
    return new THREE.Vector3(x0 + r[0], homeY + y, z0 + r[1]);
  };
  // Lot layout (u = 0 is on your RIGHT when you stand in the street looking at the lot):
  //   car gate and driveway on the right, wicket and side path, house on the left;
  //   behind: sarai (shed) with firewood and coop on the right, banya in the middle, garden on the left.

  // ---- Metal fence round the lot: car gate (right) and a wicket on the street side ----
  const fenceLine = (u0, v0, u1, v1, gaps) => {
    const a = homePos(u0, 0, v0), b = homePos(u1, 0, v1);
    W.addFence({ ax: a.x, az: a.z, bx: b.x, bz: b.z, force: true, gaps: gaps || [] });
  };
  const GATE0 = 2, GATE1 = 7, WICKET = 10;
  fenceLine(0.5, 0.5, LW - 0.5, 0.5, [[GATE0 - 0.5, GATE1 + 0.5], [WICKET - 0.5, WICKET + 0.5]]);
  fenceLine(0.5, 0.5, 0.5, LD - 0.5);
  fenceLine(LW - 0.5, 0.5, LW - 0.5, LD - 0.5);
  fenceLine(0.5, LD - 0.5, LW - 0.5, LD - 0.5);
  for (let i = 0; i < LW; i++) {
    const gap = i === WICKET || (i >= GATE0 && i <= GATE1);
    if (!gap) { put(i, 0, 0, B.INVIS); put(i, 1, 0, B.INVIS); }
    put(i, 0, LD - 1, B.INVIS); put(i, 1, LD - 1, B.INVIS);
  }
  for (let i = 0; i < LD; i++) { put(0, 0, i, B.INVIS); put(0, 1, i, B.INVIS); put(LW - 1, 0, i, B.INVIS); put(LW - 1, 1, i, B.INVIS); }

  // ---- The house: the owner's floor plan, dressed like the photo ----
  // Plan grid: c = 0..12 across (left to right on the drawing), r = 0..20 from the back wall to the entrance wall.
  // Turned 180 degrees so the entrance faces the back yard; the street sees the gable end.
  const HC = (c) => 24 - c, HR = (r) => 3 + r;
  const hp = (c, y, r, id) => put(HC(c), y, HR(r), id);
  const hbox = (c0, c1, y0, y1, r0, r1, id) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) for (let y = y0; y <= y1; y++) hp(c, y, r, id); };
  hbox(1, 11, -1, -1, 1, 19, B.PLANKS);
  for (let r = 0; r <= 20; r++) for (let c = 0; c <= 12; c++) {
    const edge = c === 0 || c === 12 || r === 0 || r === 20;
    const corner = (c === 0 || c === 12) && (r === 0 || r === 20);
    for (let y = 0; y <= 3; y++) hp(c, y, r, edge ? (corner && y <= 2 ? B.WALL_GREENPANEL : B.WALL_CREAM) : y === 3 ? B.PLANKS : 0);
  }
  // Partitions (white plaster)
  const wallRun = (c0, c1, r0, r1) => hbox(c0, c1, 0, 2, r0, r1, B.WALL_WHITE);
  const opening = (c, r, wide) => { for (let y = 0; y <= 1; y++) { hp(c, y, r, 0); if (wide) hp(c, y, r + 1, 0); } };
  wallRun(5, 5, 1, 19); wallRun(8, 8, 1, 19);
  wallRun(1, 4, 4, 4); wallRun(1, 4, 9, 9); wallRun(1, 4, 13, 13); wallRun(1, 4, 17, 17);
  wallRun(9, 11, 5, 5); wallRun(9, 11, 10, 10); wallRun(9, 11, 16, 16);
  opening(5, 2); opening(5, 8); opening(5, 12); opening(5, 15); opening(4, 17);
  opening(8, 2); opening(8, 9); opening(8, 12); opening(8, 17, true);
  // Entrance door (mesh added below) and windows: white carved surrounds with a green panel underneath.
  hp(6, 0, 20, 0); hp(6, 1, 20, 0);
  const win = (c, r) => { hp(c, 1, r, B.WIN_CREAM); hp(c, 0, r, B.WALL_GREENPANEL); };
  for (const r of [2, 8, 10, 18]) win(0, r);
  for (const r of [7, 13, 18]) win(12, r);
  // The street gable: two windows, as in the photo. The real house stands high, so these sit a block up and show above the 2 m fence.
  for (const c of [3, 9]) { hp(c, 2, 0, B.WIN_CREAM); hp(c, 1, 0, B.WALL_GREENPANEL); }
  for (const c of [2, 10]) win(c, 20);
  // Living / dining corner: L-shaped sofa and a table
  hbox(1, 1, 0, 0, 1, 3, B.SOFA); hbox(2, 3, 0, 0, 1, 1, B.SOFA);
  hbox(3, 3, 0, 0, 2, 3, B.TABLE);
  hbox(2, 4, -1, -1, 2, 3, B.RUG);
  // Kitchen: sink, cupboard, fridge, oven and counter, table
  hbox(1, 4, -1, -1, 5, 8, B.FLOOR_TILE);
  hp(1, 0, 5, B.SINK); hbox(2, 2, 0, 1, 5, 5, B.CUPBOARD); hbox(4, 4, 0, 1, 5, 5, B.FRIDGE);
  hp(3, 0, 6, B.STOVE_FRONT); hp(4, 0, 6, B.COUNTER); hp(2, 0, 6, B.COUNTER);
  hbox(2, 3, 0, 0, 7, 7, B.TABLE);
  // Bedroom 1 (where you wake up)
  hbox(2, 4, 0, 0, 10, 11, B.BED);
  hbox(1, 4, -1, -1, 12, 12, B.RUG);
  // Wardrobe room
  hbox(1, 1, 0, 1, 14, 16, B.CUPBOARD);
  // Bedroom 2
  hbox(1, 3, 0, 0, 18, 19, B.BED);
  hbox(4, 4, -1, -1, 18, 19, B.RUG);
  // Corridor: shoe cupboard by the entrance
  hbox(6, 6, 0, 0, 15, 16, B.CUPBOARD);
  // Stairs to the attic
  hbox(9, 9, 0, 0, 2, 3, B.PLANKS); hbox(10, 10, 0, 1, 2, 3, B.PLANKS); hbox(11, 11, 0, 2, 2, 3, B.PLANKS);
  // Bedroom 3: bed and wardrobe
  hbox(10, 11, 0, 0, 6, 7, B.BED); hbox(11, 11, 0, 1, 8, 9, B.CUPBOARD);
  // Bedroom 4: bed and couch
  hbox(10, 11, 0, 0, 11, 12, B.BED); hbox(10, 11, 0, 0, 14, 14, B.SOFA);
  hbox(9, 11, -1, -1, 13, 13, B.RUG);
  // Front room: TV in the corner, armchair, rug
  hp(11, 0, 19, B.TV); hp(9, 0, 19, B.SOFA);
  hbox(9, 11, -1, -1, 17, 18, B.RUG);
  // Green roof, ridge along the house; the street gable has two narrow attic windows.
  homeRoof(HC(13), HC(-1), HR(-1), HR(21), 4, 3.6, TI.roof_green, TI.wall_cream, 'v', { gableWindows: 'v0', pipe: [HC(3) + 0.5, HR(6) + 0.5, 2.2] });
  // Back porch, and a path from the street wicket along the side of the house to it.
  box(HC(7), HC(5), -1, -1, 24, 25, B.PLANKS);
  box(WICKET - 1, WICKET, -1, -1, 0, 25, B.DIRT_ROAD);
  box(WICKET - 1, HC(5), -1, -1, 24, 25, B.DIRT_ROAD);
  for (const v of [5, 7, 9, 11, 13]) put(11, 0, v, v % 4 === 1 ? B.FLOWER_BLUE : B.FLOWER_YELLOW);

  // ---- Yard ----
  box(GATE0, GATE1, -1, -1, 0, 16, B.GRAVEL);   // driveway, on the right
  box(13, 24, -1, -1, 36, 52, B.SOIL);           // vegetable garden, behind the house
  for (let v = 37; v <= 51; v += 2) for (let u = 14; u <= 23; u++) put(u, 0, v, B.CROP);
  for (let i = 0; i < 90; i++) {
    const u = 1 + W.hashI(i, 5, LW - 2), v = 1 + W.hashI(i, 9, LD - 2);
    const busy = (u >= 8 && v <= 26) || (u <= GATE1 + 1 && v <= 16) || (u >= 12 && v >= 27 && v <= 53) || (u <= 10 && v >= 23 && v <= 46);
    if (!busy) put(u, 0, v, W.hash(i, 3) < 0.8 ? B.GRASS_PLANT : B.FLOWER_WHITE);
  }
  // Sarai (shed): weathered boards, firewood stacked by the door. u 1..8, v 26..33.
  for (let y = 0; y <= 3; y++) for (let v = 26; v <= 33; v++) for (let u = 1; u <= 8; u++) {
    const edge = u === 1 || u === 8 || v === 26 || v === 33;
    put(u, y, v, edge ? B.WALL_BOARDS : y === 3 ? B.PLANKS : 0);
  }
  box(2, 7, -1, -1, 27, 32, B.PLANKS);
  put(5, 0, 26, 0); put(5, 1, 26, 0);
  homeRoof(0, 9, 25, 34, 4, 2.4, TI.roof_gray, TI.wall_boards, 'u');
  box(1, 3, 0, 1, 25, 25, B.FIREWOOD); box(7, 8, 0, 1, 25, 25, B.FIREWOOD); put(1, 2, 25, B.FIREWOOD); put(2, 2, 25, B.FIREWOOD);
  put(2, 0, 27, B.SACK); put(3, 0, 27, B.SACK); put(2, 1, 27, B.SACK);
  box(5, 7, 0, 1, 31, 32, B.HAY); put(7, 2, 32, B.HAY);
  put(4, 0, 32, B.CHEST);
  put(2, 0, 32, B.CRATE); put(2, 1, 32, B.CRATE); put(3, 0, 32, B.CRATE);
  // Banya: log cabin, partly sided in cream, green roof and a stove pipe. u 12..18, v 28..33.
  for (let y = 0; y <= 3; y++) for (let v = 28; v <= 33; v++) for (let u = 12; u <= 18; u++) {
    const edge = u === 12 || u === 18 || v === 28 || v === 33;
    put(u, y, v, edge ? (v === 28 && u >= 15 && y <= 2 ? B.WALL_CREAM : B.WALL_LOG) : y === 3 ? B.PLANKS : 0);
  }
  box(13, 17, -1, -1, 29, 32, B.PLANKS);
  put(14, 0, 28, 0); put(14, 1, 28, 0);
  box(13, 17, 0, 0, 32, 32, B.PLANKS);          // bench along the back wall
  put(17, 0, 29, B.STOVE_FRONT); put(17, 1, 29, B.STONE);
  homeRoof(11, 19, 27, 34, 4, 2.6, TI.roof_green, TI.wall_log, 'u', { pipe: [17.5, 29.5, 3.2] });
  // Chicken coop: u 2..8, v 40..45, opening towards the yard
  for (let y = 0; y <= 1; y++) for (let v = 40; v <= 45; v++) for (let u = 2; u <= 8; u++) {
    const edge = u === 2 || u === 8 || v === 40 || v === 45;
    put(u, y, v, edge ? B.WALL_BOARDS : 0);
  }
  box(3, 7, -1, -1, 41, 44, B.STRAW);
  put(8, 0, 42, 0); put(8, 1, 42, 0);
  homeRoof(1, 9, 39, 46, 2, 1.5, TI.roof_red, TI.wall_boards, 'u');
  box(6, 7, 0, 0, 37, 37, B.TROUGH);
  put(2, 0, 37, B.HAY); put(3, 0, 37, B.HAY); put(2, 1, 37, B.HAY);
  // Trees: apple trees by the garden, birches along the fence
  const yardTree = (u, v, type, h) => { const p = homePos(u + 0.5, 0, v + 0.5); W.addTree(p.x, p.z, type, h); };
  yardTree(11, 53, 'broad', 6.5);
  yardTree(21, 26, 'broad', 6);
  yardTree(1, 2, 'birch', 9.5);
  yardTree(23, 54, 'birch', 9);

  const worldCmds = Int32Array.from(cmds);
  const stamp = (set) => {
    for (let i = 0; i < worldCmds.length; i += 4) set(worldCmds[i], worldCmds[i + 1], worldCmds[i + 2], worldCmds[i + 3]);
  };
  const c0 = toWorld(0, 0), c1 = toWorld(LW - 1, LD - 1);
  const rect = { x0: Math.min(c0[0], c1[0]), z0: Math.min(c0[1], c1[1]), x1: Math.max(c0[0], c1[0]) + 1, z1: Math.max(c0[1], c1[1]) + 1 };
  W.addSite(Object.assign({ id: 'home', y: homeY, stamp, top: homeY + 10 }, rect));

  const dirV = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[H.gate]; // world direction of +v
  const alongU = alongStreetIsX ? 'x' : 'z';
  const homeDoor = (u, v, id) => { const [x, z] = toWorld(u, v); const d = { x, y: homeY, z, along: alongU, id, swing: 1 }; doors.push(d); return d; };
  homeDoor(HC(6), HR(20), 'home');
  homeDoor(5, 26, 'shed');
  homeDoor(14, 28, 'banya');
  const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
  const spawn = homePos(HC(1) + 0.5, 0, HR(12) + 0.5);

  const home = {
    y: homeY, pos: homePos, dirV, x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: rect.z1, lot: { w: LW, d: LD },
    plan: { HC, HR },
    spawn,
    spawnYaw: yawTo(spawn, homePos(HC(5) + 0.5, 0, HR(12) + 0.5)), // wakes up facing the bedroom door
    car: homePos(4.5, 0, 9),
    carHeading: Math.atan2(dirV[0], dirV[1]), // nose towards the gate (forward = -sin h, -cos h)
    sack: homePos(2.5, 0.6, 27.5),
    chest: homePos(4.5, 0.6, 32.5),
    cupboard: homePos(HC(2) + 0.5, 1, HR(5) + 0.5),
    keyHook: homePos(HC(2) + 0.9, 1.02, HR(7) + 0.5),
    bed: homePos(HC(3) + 0.5, 0.6, HR(10) + 1),
    fridge: homePos(HC(4) + 0.5, 1, HR(5) + 0.5),
    trough: homePos(6.5, 0.7, 37.5),
    frontDoorOutside: homePos(HC(6) + 0.5, 0, HR(20) + 2.5),
    frontDoorInside: homePos(HC(6) + 0.5, 0, HR(19) + 0.5),
    frontDoorMid: homePos(HC(6) + 0.5, 1.6, HR(20) + 0.5),
    shedOutside: homePos(5.5, 0, 24.2),
    shedDoorMid: homePos(5.5, 1.6, 26.5),
    shedInside: homePos(4.5, 0, 29.5),
    banyaOutside: homePos(14.5, 0, 26.5),
    banyaDoorMid: homePos(14.5, 1.6, 28.5),
    banyaInside: homePos(14.5, 0, 30.5),
    banyaBench: homePos(15, 0.6, 32.5),
    gate: homePos(4.5, 0, -2),
    gateSide: 'right',
    houseSign: homePos(HC(10) + 0.5, 2.7, 2.94),
    houseSignYaw: Math.atan2(-dirV[0], -dirV[1]), // faces the street
    chickenArea: { u0: 1, u1: 10, v0: 36, v1: 54 },
    catArea: { u0: 9, u1: 20, v0: 24, v1: 27 },
    bowl: homePos(16.5, 0, 25.5),
    center: homePos(13, 0, 28),
  };

  // ---------- OSM buildings with real interiors ----------
  function analyse(b) {
    const cells = new Map();
    const inB = (x, z) => W.inB(b, x, z);
    const key = (x, z) => x * 100000 + z;
    let list = [];
    for (let z = Math.floor(b.z0) - 1; z <= Math.ceil(b.z1); z++) for (let x = Math.floor(b.x0) - 1; x <= Math.ceil(b.x1); x++) {
      if (inB(x, z)) { const c = { x, z, interior: inB(x + 1, z) && inB(x - 1, z) && inB(x, z + 1) && inB(x, z - 1) }; cells.set(key(x, z), c); list.push(c); }
    }
    const roadD = (x, z) => {
      let d = 200;
      for (let oz = -64; oz <= 64; oz += 32) for (let ox = -64; ox <= 64; ox += 32) {
        for (const s of W.lookup(x + ox, z + oz).roads) { if (s.r.type === 'footway' || s.r.type === 'path') continue; d = Math.min(d, W.segDist(x, z, s).d); }
      }
      return d;
    };
    let door = null, best = 1e9;
    for (const c of list) {
      if (c.interior) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i1 = cells.get(key(c.x + dx, c.z + dz)), i2 = cells.get(key(c.x + dx * 4, c.z + dz * 4));
        if (!i1 || !i1.interior || !i2 || !i2.interior || cells.get(key(c.x - dx, c.z - dz))) continue;
        const lat1 = cells.get(key(c.x + dz, c.z + dx)), lat2 = cells.get(key(c.x - dz, c.z - dx));
        const penalty = lat1 && !lat1.interior && lat2 && !lat2.interior ? 0 : 6;
        const score = roadD(c.x, c.z) + penalty;
        if (score < best) { best = score; door = { x: c.x, z: c.z, dx, dz }; }
      }
    }
    return { cells, list, door, key };
  }

  function makeInterior(b, A, fixtures, floorId) {
    const base = b.base, top = base + b.h;
    const wall = B[b.wall], win = B[b.win];
    const d = A.door;
    b.interior = (x, z, set) => {
      const c = A.cells.get(A.key(x, z));
      if (!c) return false;
      set(x, base - 1, z, floorId);
      if (c.interior) {
        const f = fixtures.get(A.key(x, z));
        if (f) f.forEach((id, i) => { if (id) set(x, base + i, z, id); });
        set(x, top - 1, z, B.CONCRETE);
        set(x, top, z, B[b.roof]);
      } else {
        const isDoor = d.x === x && d.z === z;
        for (let y = base; y < top; y++) {
          const fy = y - base;
          if (isDoor && fy < 2) continue;
          set(x, y, z, win !== wall && fy === 2 && (x + z) % 3 === 0 ? win : wall);
        }
        set(x, top, z, wall);
      }
      if (A.wallOverride && A.wallOverride.has(A.key(x, z))) A.wallOverride.get(A.key(x, z)).forEach(([y, id]) => set(x, base + y, z, id));
      return true;
    };
    // Door mesh runs along the wall, perpendicular to the way in.
    doors.push({ x: d.x, y: base, z: d.z, along: d.dx ? 'z' : 'x', swing: 1, id: b.k });
    b.roofRise = 0; b.pitch = 0; b.top = top + 1;
  }

  const workB = W.buildings.find((b) => b.k === 'work');

  // Grocery stores: a counter by the door, aisles of shelves, a stock room corner at the back.
  function makeGrocery(b, meta) {
    b.h = 5;
    const A = analyse(b), d = A.door, lat = [d.dz, d.dx];
    const fixtures = new Map();
    const at = (i, l) => [d.x + d.dx * i + lat[0] * l, d.z + d.dz * i + lat[1] * l];
    const isInt = (i, l) => { const q = at(i, l); const c = A.cells.get(A.key(q[0], q[1])); return c && c.interior; };
    let side = 2;
    if (!isInt(3, side) || !isInt(3, side + 1)) side = -2;
    [2, 3, 4].map((i) => at(i, side)).forEach((q) => fixtures.set(A.key(q[0], q[1]), [B.COUNTER]));
    // Stock pile: the deepest spot with open floor around it.
    let depth = 2;
    while (isInt(depth + 1, 0)) depth++;
    let pile = null;
    for (let i = depth - 1; i > 6 && !pile; i--) for (const l of [-3, 3, -4, 4, -2, 2, -5, 5]) {
      let ok = true;
      for (let a = -1; a <= 1 && ok; a++) for (let e = -1; e <= 1; e++) if (!isInt(i + a, l + e)) { ok = false; break; }
      if (ok) { pile = [i, l]; break; }
    }
    if (!pile) pile = [Math.max(3, depth - 1), 0];
    const pileCell = at(pile[0], pile[1]);
    fixtures.set(A.key(pileCell[0], pileCell[1]), [B.CRATE, B.CRATE]);
    const nearPile = (i, l) => Math.abs(i - pile[0]) <= 2 && Math.abs(l - pile[1]) <= 2;
    const shelves = [];
    for (const c of A.list) {
      if (!c.interior) continue;
      const rx = c.x - d.x, rz = c.z - d.z;
      const i = rx * d.dx + rz * d.dz, l = rx * lat[0] + rz * lat[1];
      if (i < 7 || nearPile(i, l)) continue;
      const allInt = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, e]) => { const n = A.cells.get(A.key(c.x + a, c.z + e)); return n && n.interior; });
      if (!allInt) continue;
      if (((l % 4) + 4) % 4 === 2 && ((i % 12) + 12) % 12 !== 6) { fixtures.set(A.key(c.x, c.z), [B.SHELF, B.SHELF]); shelves.push({ x: c.x, z: c.z, i, l }); }
    }
    makeInterior(b, A, fixtures, B.FLOOR_TILE);
    // Six shelves to restock, spread through the store, nearest first.
    shelves.sort((p, q) => p.i - q.i || p.l - q.l);
    const pick = [];
    for (let k = 0; k < 6 && shelves.length; k++) pick.push(shelves[Math.floor(((k + 0.5) / 6) * shelves.length)]);
    const q = at(3, side), sgn = Math.sign(side), r = at(3, side + sgn);
    return {
      b, k: b.k, name: meta.name, addr: meta.addr, door: d, y: b.base,
      counter: new THREE.Vector3(q[0] + 0.5, b.base + 1, q[1] + 0.5),
      cashier: new THREE.Vector3(r[0] + 0.5, b.base, r[1] + 0.5),
      cashierYaw: Math.atan2(lat[0] * sgn, lat[1] * sgn), // faces the counter
      entrance: new THREE.Vector3(d.x + 0.5 - d.dx * 3, b.base, d.z + 0.5 - d.dz * 3),
      pile: new THREE.Vector3(pileCell[0] + 0.5, b.base + 1, pileCell[1] + 0.5),
      shelfSpots: pick.map((s) => new THREE.Vector3(s.x + 0.5, b.base + 1, s.z + 0.5)),
    };
  }
  const groceries = (D.shops || []).map((meta) => { const b = W.buildings.find((x) => x.k === meta.k); return b ? makeGrocery(b, meta) : null; }).filter(Boolean);
  const shop = groceries[0];

  // Workplace: a town-centre parcel depot with a crate pile, a pallet to stack on, a time clock.
  const work = (() => {
    const b = workB;
    b.h = 6;
    const A = analyse(b), d = A.door, lat = [d.dz, d.dx];
    const fixtures = new Map();
    const at = (i, l) => [d.x + d.dx * i + lat[0] * l, d.z + d.dz * i + lat[1] * l];
    const isInt = (i, l) => { const q = at(i, l); const c = A.cells.get(A.key(q[0], q[1])); return c && c.interior; };
    let depth = 2;
    while (depth < 18 && isInt(depth + 1, 0)) depth++;
    const dropI = Math.max(3, depth - 1);
    // Crate pile: the nearest spot to the door with open floor all around it, off the walking line.
    const openAround = (i, l) => { for (let a = -2; a <= 2; a++) for (let e = -2; e <= 2; e++) if (!isInt(i + a, l + e)) return false; return true; };
    let pileI = 2, pileL = 2, pileBest = 1e9;
    for (let i = 2; i <= 12; i++) for (const l of [-2, 2, -3, 3, -4, 4, -5, 5]) {
      if (openAround(i, l) && i + Math.abs(l) < pileBest) { pileBest = i + Math.abs(l); pileI = i; pileL = l; }
    }
    const pile = at(pileI, pileL);
    fixtures.set(A.key(pile[0], pile[1]), [B.CRATE, B.CRATE]);
    const keepClear = (c) => Math.abs(c.x - pile[0]) <= 2 && Math.abs(c.z - pile[1]) <= 2;
    const drop = at(dropI, 0);
    // Stacks of crates along the walls, away from the door and the walking line.
    for (const c of A.list) {
      if (!c.interior) continue;
      const nearWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, e]) => { const n = A.cells.get(A.key(c.x + a, c.z + e)); return n && !n.interior; });
      const rx = c.x - d.x, rz = c.z - d.z, i = rx * d.dx + rz * d.dz, l = rx * lat[0] + rz * lat[1];
      if (nearWall && i > 3 && Math.abs(l) > 2 && !keepClear(c) && W.hash(c.x, c.z) < 0.55) fixtures.set(A.key(c.x, c.z), W.hash(c.z, c.x) < 0.4 ? [B.CRATE, B.CRATE] : [B.CRATE]);
    }
    A.wallOverride = new Map();
    // Time clock on the door wall, next to the door.
    let clock = null;
    for (const l of [1, -1, 2, -2]) {
      const q = at(0, l), c = A.cells.get(A.key(q[0], q[1]));
      if (c && !c.interior && isInt(1, l)) { clock = q; A.wallOverride.set(A.key(q[0], q[1]), [[1, B.TIMECLOCK]]); break; }
    }
    if (!clock) clock = at(0, 1);
    makeInterior(b, A, fixtures, B.CONCRETE);
    return {
      b, door: d, y: b.base,
      pile: new THREE.Vector3(pile[0] + 0.5, b.base + 1, pile[1] + 0.5),
      drop: new THREE.Vector3(drop[0] + 0.5, b.base, drop[1] + 0.5),
      clock: new THREE.Vector3(clock[0] + 0.5 + d.dx * 0.5, b.base + 1.5, clock[1] + 0.5 + d.dz * 0.5),
      entrance: new THREE.Vector3(d.x + 0.5 - d.dx * 3, b.base, d.z + 0.5 - d.dz * 3),
    };
  })();

  // Quest keys, placed just outside real, named landmarks.
  function freeSpotNear(x, z) {
    for (let r = 2; r < 60; r++) for (let a = 0; a < 16; a++) {
      const px = Math.floor(x + Math.cos((a / 16) * 6.283) * r), pz = Math.floor(z + Math.sin((a / 16) * 6.283) * r);
      const c = W.column(px, pz);
      if (!c.b && !c.site && c.water < 0) return [px, pz];
    }
    return [Math.floor(x), Math.floor(z)];
  }
  const namedPlace = (n) => D.named.find((p) => p.n === n);
  const landmarks = [];
  const addLm = (id, label, where, p) => { if (p) { const [x, z] = freeSpotNear(p.x, p.z); landmarks.push({ id, label, where, x: x + 0.5, z: z + 0.5 }); } };
  addLm('key_admin', 'Administration key', 'by the Administration building', namedPlace('Администрация'));
  addLm('key_rdk', 'Culture House key', 'by the House of Culture', namedPlace('РДК'));
  const bridge = D.bridges.find((b) => b.n === 'Восточная улица') || D.bridges[0];
  if (bridge) { landmarks.push({ id: 'key_bridge', label: 'River key', where: 'on the Tanalyk river bridge', x: bridge.x, z: bridge.z }); }
  if (landmarks.length < 3) addLm('key_college', 'College key', 'by the Mining College', namedPlace('Акъярский горный колледж'));

  // ---------- Airports: one layout, used in Akyar and in every other country ----------
  const AIR_L = 380, AIR_W = 96;
  function makeFrame(side, x0, z0, x1, z1, y) {
    const toW = { n: (u, v) => [x0 + u, z0 + v], s: (u, v) => [x1 - 1 - u, z1 - 1 - v], w: (u, v) => [x0 + v, z1 - 1 - u], e: (u, v) => [x1 - 1 - v, z0 + u] }[side];
    const pos = (u, yy, v) => {
      const [wx, wz] = toW(Math.floor(u), Math.floor(v));
      const fu = u - Math.floor(u), fv = v - Math.floor(v);
      const r = { n: [fu, fv], s: [1 - fu, 1 - fv], w: [fv, 1 - fu], e: [1 - fv, fu] }[side];
      return new THREE.Vector3(wx + r[0], y + yy, wz + r[1]);
    };
    const dirU = { n: [1, 0], s: [-1, 0], w: [0, -1], e: [0, 1] }[side];
    const along = side === 'n' || side === 's' ? 'x' : 'z';
    return { toW, pos, dirU, along };
  }
  function buildAirport(id, rect, side, title) {
    const F = makeFrame(side, rect.x0, rect.z0, rect.x1, rect.z1, W.TOP);
    const c = [];
    const put2 = (u, y, v, b) => { const [x, z] = F.toW(u, v); c.push(x, W.TOP + y, z, b); };
    const U0T = 176, U1T = 204, V0T = 6, V1T = 20, DOORU = 190;
    for (let v = V0T; v <= V1T; v++) for (let u = U0T; u <= U1T; u++) {
      const edge = u === U0T || u === U1T || v === V0T || v === V1T;
      put2(u, -1, v, B.TERMINAL_FLOOR);
      for (let y = 0; y <= 4; y++) {
        if (edge) put2(u, y, v, y === 2 && (u + v) % 2 === 0 ? B.WIN_PLASTER : B.PLASTER);
      }
      put2(u, 5, v, edge ? B.PLASTER : B.CONCRETE);
      put2(u, 6, v, edge ? B.PLASTER : B.FLAT_ROOF);
    }
    put2(DOORU, 0, V0T, 0); put2(DOORU, 1, V0T, 0);
    for (let u = DOORU - 4; u <= DOORU + 4; u++) put2(u, 0, 14, B.DESK);
    W.addSite({ id, x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: rect.z1, y: W.TOP, stamp: stampOf(c), top: W.TOP + 8 });
    const [dx, dz] = F.toW(DOORU, V0T);
    doors.push({ x: dx, y: W.TOP, z: dz, along: F.along, swing: 1, id });
    const a = (u, v) => F.pos(u, 0, v);
    const flat = (ua, va, ub, vb, w, layer, tier) => { const p = a(ua, va), q = a(ub, vb); W.addFlat({ ax: p.x, az: p.z, bx: q.x, bz: q.z, w, layer, tier }); };
    flat(150, 3, 230, 3, 6, 'road_asphalt', 'asphalt');
    flat(60, 36, 320, 36, 28, 'pad_concrete', 'pad');
    flat(190, 50, 190, 62, 14, 'pad_concrete', 'pad');
    flat(6, 73, 374, 73, 24, 'road_asphalt', 'runway');
    for (let u = 30; u < 350; u += 22) flat(u, 73, u + 11, 73, 0.7, 'paint', 'paint');
    flat(6, 62, 374, 62, 0.45, 'paint', 'paint');
    flat(6, 84, 374, 84, 0.45, 'paint', 'paint');
    for (let k = 0; k < 6; k++) {
      flat(10, 64 + k * 3.6, 24, 64 + k * 3.6, 1.6, 'paint', 'paint');
      flat(356, 64 + k * 3.6, 370, 64 + k * 3.6, 1.6, 'paint', 'paint');
    }
    const t0 = F.toW(U0T, V0T), t1 = F.toW(U1T + 1, V1T + 1);
    W.addFarBox({ x0: Math.min(t0[0], t1[0]), x1: Math.max(t0[0], t1[0]), z0: Math.min(t0[1], t1[1]), z1: Math.max(t0[1], t1[1]), h: 7, color: 0xd5d1c5 });
    const out = F.pos(DOORU + 0.5, 0, V0T - 0.06);
    return {
      id, title, frame: F, rect,
      desk: F.pos(DOORU + 0.5, 1, 14.5),
      clerk: F.pos(DOORU + 0.5, 0, 16),
      clerkYaw: Math.atan2(-F.dirU[1], F.dirU[0]), // faces the door
      entrance: F.pos(DOORU + 0.5, 0, 3),
      signPos: out.setY(W.TOP + 3.6),
      parked: F.pos(190, 0, 36),
      runwayStart: F.pos(14, 0, 73),
      heading: Math.atan2(-F.dirU[0], -F.dirU[1]), // nose along the runway (forward = -sin h, -cos h)
    };
  }
  const airHome = buildAirport('terminal', D.airport, D.airport.side, 'AKYAR AIRPORT');
  const AB = W.ABROAD;
  const airAbroad = buildAirport('terminal_abroad', { x0: AB.x0, z0: AB.z0, x1: AB.x0 + AIR_L, z1: AB.z0 + AIR_W }, 'n', 'INTERNATIONAL AIRPORT');
  // Short link from the airport's forecourt to the street that leads to the hotel.
  W.addFlat({ ax: AB.x0 + 190, az: AB.z0 + 3, bx: AB.x0 + 190, bz: AB.z0 + AB.roadZ, w: 8, layer: 'road_asphalt', tier: 'asphalt' });

  // ---------- Hotel: the same in every country ----------
  const hotel = (() => {
    const X = AB.hotelX, Z0 = AB.z0 - 3, Z1 = AB.z0 + 13, X0 = X - 13, X1 = X + 13;
    const c = [];
    const p3 = (x, y, z, b) => c.push(x, W.TOP + y, z, b);
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const edge = x === X0 || x === X1 || z === Z0 || z === Z1;
      p3(x, -1, z, B.TERMINAL_FLOOR);
      for (let y = 0; y <= 13; y++) {
        const window = (x + z) % 3 === 0 && (y === 2 || (y > 4 && (y - 5) % 3 === 1));
        if (edge) p3(x, y, z, window ? B.WIN_PLASTER : B.PLASTER);
        else if (y >= 5) p3(x, y, z, B.INVIS);
      }
      if (!edge) p3(x, 4, z, B.PLASTER);
      p3(x, 14, z, edge ? B.PLASTER : B.FLAT_ROOF);
    }
    p3(X, 0, Z0, 0); p3(X, 1, Z0, 0);
    // Reception, then a guest room behind a partition.
    for (let x = X - 5; x <= X + 2; x++) p3(x, 0, Z0 + 9, B.DESK);
    for (let z = Z0 + 1; z < Z1; z++) for (let y = 0; y <= 3; y++) if (!(z >= Z0 + 6 && z <= Z0 + 7 && y <= 1)) p3(X + 5, y, z, B.WALL_WHITE);
    for (const [bx, bz] of [[X + 9, Z0 + 5], [X + 10, Z0 + 5], [X + 9, Z0 + 6], [X + 10, Z0 + 6]]) p3(bx, 0, bz, B.HOTEL_BED);
    for (let x = X + 7; x <= X + 11; x++) for (let z = Z0 + 9; z <= Z0 + 12; z++) p3(x, -1, z, B.RUG);
    for (let x = X - 9; x <= X - 7; x++) for (let z = Z0 + 3; z <= Z0 + 5; z++) p3(x, -1, z, B.RUG);
    W.addSite({ id: 'hotel', x0: X0, z0: Z0, x1: X1 + 1, z1: Z1 + 1, y: W.TOP, stamp: stampOf(c), top: W.TOP + 16 });
    doors.push({ x: X, y: W.TOP, z: Z0, along: 'x', swing: 1, id: 'hotel' });
    W.addFlat({ ax: X + 0.5, az: AB.z0 + AB.roadZ + 4, bx: X + 0.5, bz: Z0, w: 4, layer: 'pad_concrete', tier: 'pad' });
    W.addFarBox({ x0: X0, x1: X1 + 1, z0: Z0, z1: Z1 + 1, h: 15, color: 0xd5d1c5 });
    return {
      x: X + 0.5,
      reception: new THREE.Vector3(X - 1.5, W.TOP + 1, Z0 + 9.5),
      clerk: new THREE.Vector3(X - 1.5, W.TOP, Z0 + 11),
      bed: new THREE.Vector3(X + 10, W.TOP + 0.6, Z0 + 6),
      entrance: new THREE.Vector3(X + 0.5, W.TOP, Z0 - 3),
      signPos: new THREE.Vector3(X + 0.5, W.TOP + 3.6, Z0 - 0.06),
    };
  })();

  // ---------- Mosque you can visit: prayer hall with carpet, mihrab and minbar ----------
  const mosque = (() => {
    const b = W.buildings.find((q) => q.visit && q.k === 'mosque');
    if (!b) return null;
    b.h = 7;
    const A = analyse(b), d = A.door, lat = [d.dz, d.dx];
    const fixtures = new Map();
    A.wallOverride = new Map();
    const at = (i, l) => [d.x + d.dx * i + lat[0] * l, d.z + d.dz * i + lat[1] * l];
    const isInt = (i, l) => { const q = at(i, l); const c = A.cells.get(A.key(q[0], q[1])); return c && c.interior; };
    let depth = 1;
    while (isInt(depth + 1, 0)) depth++;
    // Centre the mihrab on the far wall (the door is wherever the street is, often off-centre).
    let lmin = 0, lmax = 0;
    while (isInt(depth, lmin - 1)) lmin--;
    while (isInt(depth, lmax + 1)) lmax++;
    const lc = Math.round((lmin + lmax) / 2);
    const far = at(depth + 1, lc);
    A.wallOverride.set(A.key(far[0], far[1]), [[0, B.MIHRAB], [1, B.MIHRAB], [2, B.MIHRAB]]);
    // Minbar: three steps beside the mihrab
    const side = isInt(depth, lc + 2) ? lc + 2 : lc - 2, sg = Math.sign(side - lc);
    fixtures.set(A.key(...at(depth, side)), [B.PLANKS, B.PLANKS, B.PLANKS]);
    if (isInt(depth - 1, side)) fixtures.set(A.key(...at(depth - 1, side)), [B.PLANKS, B.PLANKS]);
    if (isInt(depth - 2, side)) fixtures.set(A.key(...at(depth - 2, side)), [B.PLANKS]);
    // Shoe racks just inside the door
    for (const l of [2, -2]) if (isInt(1, l)) fixtures.set(A.key(...at(1, l)), [B.CUPBOARD]);
    // Minaret: a solid tower in the corner by the door, drawn tall by the mesher
    const cornerL = isInt(2, -3) ? -3 : 3;
    const mc = at(2, cornerL);
    fixtures.set(A.key(mc[0], mc[1]), Array(b.h - 1).fill(B.PLASTER));
    b.tx = mc[0] + 0.5; b.tz = mc[1] + 0.5;
    makeInterior(b, A, fixtures, B.PRAYER_RUG);
    const P3 = (i, l, y) => { const q = at(i, l); return new THREE.Vector3(q[0] + 0.5, b.base + (y || 0), q[1] + 0.5); };
    const faceIn = Math.atan2(-d.dx, -d.dz); // looking from the door towards the mihrab
    // Two rows of worshippers facing the mihrab, with a gap in the front row's middle and room behind for you.
    const rows = [];
    for (const i of [depth - 2, depth - 4]) for (let l = lc - 4; l <= lc + 4; l += 2) if (i > 2 && isInt(i, l) && l !== side) rows.push(P3(i, l));
    const spotI = Math.max(2, depth - 6);
    return {
      b, door: d, y: b.base,
      spot: P3(spotI, lc, 0.5),
      imam: P3(depth, lc), imamYaw: faceIn,
      rows, faceIn, side: sg,
      entrance: new THREE.Vector3(d.x + 0.5 - d.dx * 3, b.base, d.z + 0.5 - d.dz * 3),
      inside: P3(2, 0),
    };
  })();

  // ---------- Park in the middle of the village ----------
  // Paths, a fountain, a war memorial obelisk (as on many village squares), benches, lamps, flower beds and trees.
  const park = (() => {
    const R = D.park;
    if (!R) return null;
    const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, hw = (R.x1 - R.x0) / 2, hd = (R.z1 - R.z0) / 2;
    const cmds2 = [];
    const P = (x, y, z, id) => cmds2.push(Math.floor(x), W.TOP + y, Math.floor(z), id);
    const path = (ax, az, bx, bz, w) => W.addFlat({ ax, az, bx, bz, w, layer: 'road_gravel', tier: 'gravel' });
    // Main cross paths, a ring round the fountain, and a path all round the edge.
    path(R.x0, cz, R.x1, cz, 4); path(cx, R.z0, cx, R.z1, 4);
    const ring = 14;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 6.2832, b2 = ((k + 1) / 16) * 6.2832;
      path(cx + Math.cos(a) * ring, cz + Math.sin(a) * ring, cx + Math.cos(b2) * ring, cz + Math.sin(b2) * ring, 3.4);
    }
    W.addFlat({ ax: cx - 9, az: cz, bx: cx + 9, bz: cz, w: 18, layer: 'pad_concrete', tier: 'pad' });
    const inset = 3;
    path(R.x0 + inset, R.z0 + inset, R.x1 - inset, R.z0 + inset, 3); path(R.x0 + inset, R.z1 - inset, R.x1 - inset, R.z1 - inset, 3);
    path(R.x0 + inset, R.z0 + inset, R.x0 + inset, R.z1 - inset, 3); path(R.x1 - inset, R.z0 + inset, R.x1 - inset, R.z1 - inset, 3);
    // Fountain: solid rim and basin (the water and stone are meshes made in game.js).
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if (Math.hypot(x + 0.5, z + 0.5) < 4.2) P(cx + x, 0, cz + z, B.INVIS);
    // Memorial obelisk on the north path, in its own little square.
    const mz = R.z0 + Math.min(22, hd * 0.45);
    W.addFlat({ ax: cx - 5, az: mz, bx: cx + 5, bz: mz, w: 10, layer: 'pad_concrete', tier: 'pad' });
    for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) for (let y = 0; y < 3; y++) P(cx + x + 0.5, y, mz + z + 0.5, B.INVIS);
    // Flower beds in the four quarters, round the memorial and along the paths.
    const bed = (x0, z0, w, d, kind) => {
      for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
        P(x0 + x, -1, z0 + z, B.SOIL);
        const r = W.hash(Math.floor(x0 + x) * 7, Math.floor(z0 + z) * 3);
        P(x0 + x, 0, z0 + z, kind === 'mix' ? (r < 0.33 ? B.FLOWER_YELLOW : r < 0.66 ? B.FLOWER_WHITE : B.FLOWER_BLUE) : kind);
      }
    };
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bed(cx + sx * (ring + 6) - 2, cz + sz * (ring + 6) - 2, 4, 4, 'mix');
    bed(cx - 4, mz + 3, 8, 1, B.FLOWER_YELLOW); bed(cx - 4, mz - 4, 8, 1, B.FLOWER_WHITE);
    // Benches facing the fountain and along the main paths; lamps along the paths.
    const benches = [], lamps = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.2832 + 0.39, r = ring + 3.2;
      benches.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, yaw: Math.atan2(Math.cos(a), Math.sin(a)) }); // seat faces the fountain
    }
    for (let t = -1; t <= 1; t += 2) for (const f of [0.55, 0.85]) {
      benches.push({ x: cx + t * hw * f, z: cz + 3.4, yaw: 0 }); // faces north, onto the east-west path
      benches.push({ x: cx - 3.4, z: cz + t * hd * f, yaw: -Math.PI / 2 }); // faces east, onto the north-south path
    }
    for (const b of benches) for (let dx = -1; dx <= 0; dx++) P(b.x + dx * Math.cos(b.yaw) + 0.5 * Math.cos(b.yaw), 0, b.z - dx * Math.sin(b.yaw) - 0.5 * Math.sin(b.yaw), B.INVIS);
    for (let t = -1; t <= 1; t += 2) for (const f of [0.3, 0.65, 0.95]) {
      lamps.push({ x: cx + t * hw * f, z: cz - 2.6 }); lamps.push({ x: cx + 2.6, z: cz + t * hd * f });
    }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; lamps.push({ x: cx + Math.cos(a) * (ring + 1.6), z: cz + Math.sin(a) * (ring + 1.6) }); }
    for (const l of lamps) P(l.x, 0, l.z, B.INVIS);
    // Trees: birches along the edge path, broad trees and poplars in the quarters.
    for (let x = R.x0 + 7; x <= R.x1 - 7; x += 9) { W.addTree(x, R.z0 + 7, 'birch', 9 + W.hash(x, 1) * 2); W.addTree(x + 4, R.z1 - 7, 'birch', 9 + W.hash(x, 2) * 2); }
    for (let z = R.z0 + 16; z <= R.z1 - 16; z += 10) { W.addTree(R.x0 + 7, z, 'poplar', 12 + W.hash(z, 3) * 3); W.addTree(R.x1 - 7, z + 5, 'poplar', 12 + W.hash(z, 4) * 3); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 3; k++) {
      const x = cx + sx * (hw * 0.45 + W.hash(k, sx) * hw * 0.3), z = cz + sz * (hd * 0.45 + W.hash(sz, k) * hd * 0.3);
      W.addTree(x, z, k === 1 ? 'birch' : 'broad', 6.5 + W.hash(k, sz + 5) * 2);
    }
    W.addSite({ id: 'park', x0: R.x0, z0: R.z0, x1: R.x1, z1: R.z1, y: W.TOP, stamp: stampOf(cmds2), top: W.TOP + 5 });
    return { rect: R, cx, cz, mz, ring, benches, lamps, centre: new THREE.Vector3(cx, W.TOP, cz), entrance: new THREE.Vector3(cx, W.TOP, R.z1 + 2) };
  })();

  W.buildHouseFences();
  G.sites = { home, shop, groceries, park, work, doors, landmarks, airHome, airAbroad, hotel, mosque };
})();

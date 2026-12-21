// Shared enamel badges, wheel castings, brakes and tyres for the 987.2.
// Use the same shield for the enamel artwork and the raised bonnet badge.
function boxsterCrestOutline(c) {
  c.moveTo(8, 31);
  c.quadraticCurveTo(192, -12, 376, 31);
  c.bezierCurveTo(368, 248, 393, 395, 192, 501);
  c.bezierCurveTo(-9, 395, 16, 248, 8, 31);
}

function boxsterCrest(silver = false) {
  const tile = document.createElement('canvas');
  tile.width = 384;
  tile.height = 512;
  const c = tile.getContext('2d');
  const metalFinish = c.createLinearGradient(15, 0, 360, 490);
  for (const [x, enamel, chrome] of [
    [0, '#f8e399', '#fafafa'],
    [0.42, '#bb782d', '#a2a4a8'],
    [0.66, '#ffd681', '#fafafa'],
    [1, '#b47c2d', '#a2a4a8'],
  ])
    metalFinish.addColorStop(x, silver ? chrome : enamel);
  const black = '#19130b';
  function shield() {
    c.beginPath();
    boxsterCrestOutline(c);
    c.closePath();
  }
  shield();
  c.fillStyle = metalFinish;
  c.fill();
  c.lineWidth = 9;
  c.strokeStyle = black;
  c.stroke();
  c.clip();
  c.fillStyle = black;
  c.font = '900 53px Arial';
  c.textAlign = 'center';
  c.fillText('PORSCHE', 192, 78, 316);
  c.save();
  c.translate(192, 255);
  c.scale(0.914, 0.926);
  c.translate(-192, -255);
  shield();
  c.clip();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? '#170f0b' : silver ? '#696b6d' : '#ab1714';
    c.fillRect(196, 94 + i * 40, 188, 34);
    c.fillRect(0, 258 + i * 54, 188, 48);
  }
  c.strokeStyle = black;
  c.lineWidth = 8;
  c.lineCap = 'round';
  for (const [x, y] of [
    [42, 99],
    [207, 266],
  ]) {
    for (let i = 0; i < 3; i++) {
      const xx = x + 9 * i,
        yy = y + i * 46;
      c.beginPath();
      c.moveTo(xx, yy + 5);
      c.quadraticCurveTo(xx + 50, yy + 45, xx + 115 - 16 * i, yy);
      for (let k = 0; k < 3; k++) {
        c.moveTo(xx + 20 + 23 * k, yy + 16);
        c.lineTo(xx + 29 + 23 * k, yy);
      }
      c.stroke();
    }
  }
  c.restore();
  c.beginPath();
  c.moveTo(125, 158);
  c.lineTo(259, 158);
  c.lineTo(259, 279);
  c.quadraticCurveTo(256, 324, 192, 364);
  c.quadraticCurveTo(128, 324, 125, 279);
  c.closePath();
  c.fillStyle = metalFinish;
  c.fill();
  c.lineWidth = 6;
  c.stroke();
  c.fillStyle = black;
  c.font = 'bold 17px Arial';
  c.fillText('STUTTGART', 192, 182, 120);
  c.fill(
    new Path2D(
      'M148 222 L172 201 L169 192 Q205 191 198 229 L208 253 Q235 268 229 296 L215 304 L236 328 L222 331 L197 303 L206 285 L183 254 L157 247 L145 269 L140 261 L152 232 L178 237 L180 215 L157 229 Z',
    ),
  );
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(221, 268);
  c.bezierCurveTo(256, 254, 222, 235, 247, 217);
  c.moveTo(181, 256);
  c.lineTo(155, 260);
  c.lineTo(149, 283);
  c.moveTo(211, 295);
  c.lineTo(186, 304);
  c.lineTo(179, 332);
  c.stroke();
  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map,
    metalness: 0.28,
    roughness: 0.32,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
  });
}

function createWheels({ car, axles, axleInfo, tyreRadius, rimRadius, mesh, material, black, chrome }) {
  const T = THREE,
    { sin, cos, PI } = Math;
  const tau = PI * 2;
  const silver = material(0xf8f8fa, 0.44, 0.22);
  silver.envMapIntensity = 1.94;
  const inside = material(0x66686c, 0.58, 0.32);
  const barrel = material(0x111214, 0.2, 0.73);
  barrel.envMapIntensity = 0.18;
  const edge = material(0xe7eaec, 0.66, 0.16);
  const fastener = material(0xb8b5ac, 0.56, 0.32);
  const cavity = new T.MeshBasicMaterial({ color: 0x09090a, side: T.DoubleSide });
  // A single machined face. Each group has two narrow radial slots and shares
  // the larger curved opening and a 130 mm bolt circle with the next group.
  function casting() {
    const disc = new T.Shape();
    disc.moveTo(0.249, 0);
    for (let j = 1; j < 180; j++) disc.lineTo(0.249 * cos((tau * j) / 180), 0.249 * sin((tau * j) / 180));
    disc.closePath();
    const hub = new T.Path();
    hub.absarc(0, 0, 0.035, 0, tau, true);
    disc.holes.push(hub);
    const points = [];
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      function hole(angle, draw) {
        const path = new T.Path();
        const xy = (x, y) => [x * cos(angle) - y * sin(angle), y * cos(angle) + x * sin(angle)];
        draw({
          start: (x, y) => path.moveTo(...xy(x, y)),
          line: (x, y) => path.lineTo(...xy(x, y)),
          curve: (x1, y1, x2, y2, x, y) => path.bezierCurveTo(...xy(x1, y1), ...xy(x2, y2), ...xy(x, y)),
        });
        path.closePath();
        disc.holes.push(path);
      }
      const mid = a + PI / 5;
      hole(mid, ({ start, curve }) => {
        start(-0.078, 0.216);
        curve(-0.09, 0.211, -0.089, 0.201, -0.082, 0.191);
        curve(-0.056, 0.151, -0.042, 0.124, -0.022, 0.1);
        curve(-0.011, 0.088, 0.011, 0.088, 0.022, 0.1);
        curve(0.043, 0.126, 0.056, 0.151, 0.082, 0.191);
        curve(0.089, 0.201, 0.09, 0.211, 0.078, 0.216);
        curve(0.036, 0.233, -0.036, 0.233, -0.078, 0.216);
      });
      for (const s of [-1, 1]) {
        hole(a, ({ start, curve }) => {
          start(s * 0.008, 0.076);
          curve(s * 0.007, 0.051, s * 0.022, 0.049, s * 0.025, 0.074);
          curve(s * 0.031, 0.111, s * 0.036, 0.19, s * 0.038, 0.216);
          curve(s * 0.039, 0.232, s * 0.01, 0.233, s * 0.01, 0.217);
          curve(s * 0.011, 0.154, s * 0.009, 0.106, s * 0.008, 0.076);
        });
      }
      const x = -sin(mid) * 0.065,
        y = cos(mid) * 0.065;
      const bore = new T.Path();
      bore.absarc(x, y, 0.0152, 0, tau, true);
      disc.holes.push(bore);
      points.push([x, y]);
    }
    const geo = new T.ExtrudeGeometry(disc, {
      depth: 0.026,
      bevelSize: 0.0023,
      bevelThickness: 0.0026,
      bevelSegments: 3,
      curveSegments: 12,
    });
    // Raise the spoke shoulders and roll them back into the outer rim.
    // Transform the normals with the same radial profile as the vertices.
    const p = geo.attributes.position,
      n = geo.attributes.normal;
    const depth = (r) =>
      0.06 +
      0.023 * T.MathUtils.smoothstep(r, 0.039, 0.125) -
      0.013 * T.MathUtils.smoothstep(r, 0.146, 0.237) +
      0.006 * T.MathUtils.smoothstep(r, 0.231, 0.249);
    const normal = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        r = Math.hypot(x, y);
      const slope = (depth(r + 0.0001) - depth(r - 0.0001)) / 0.0002;
      normal.fromBufferAttribute(n, i);
      normal.x -= (normal.z * slope * x) / r;
      normal.y -= (normal.z * slope * y) / r;
      normal.normalize();
      n.setXYZ(i, normal.x, normal.y, normal.z);
      p.setZ(i, p.getZ(i) + depth(r));
    }
    const result = new T.Group();
    mesh(geo, [silver, inside], result);
    function cap(r0, r1, z, length, mat, segments = 64) {
      const obj = mesh(new T.CylinderGeometry(r0, r1, length, segments), mat, result);
      obj.rotation.x = PI / 2;
      obj.position.z = z;
      return obj;
    }
    cap(0.037, 0.0375, 0.086, 0.006, inside);
    cap(0.035, 0.035, 0.09, 0.005, silver);
    const badge = mesh(new T.PlaneGeometry(0.039, 0.051), boxsterCrest(true), result);
    badge.position.z = 0.093;
    for (const [x, y] of points) {
      const socket = cap(0.0146, 0.0146, 0.053, 0.024, cavity, 26);
      socket.position.set(x, y, 0.053);
      const bolt = cap(0.0093, 0.01, 0.076, 0.015, fastener, 6);
      bolt.position.set(x, y, 0.076);
      const head = cap(0.007, 0.0093, 0.084, 0.002, silver, 6);
      head.position.set(x, y, 0.084);
    }
    const valve = cap(0.0043, 0.005, 0, 0.022, black, 16);
    valve.rotation.x = 0.29;
    valve.position.set(0.101, -0.2, 0.083);
    return result;
  }
  const face = casting();

  // Geometry provides the four main grooves. The UVs follow the actual arc
  // length around the shoulders so the small lateral channels stay in scale.
  function tyreMaterial(size, total, outer) {
    const tile = document.createElement('canvas');
    tile.width = 2048;
    tile.height = 512;
    const c = tile.getContext('2d');
    const shoulder = (512 * outer) / total;
    // Moulded sidewall, bead shadow and the rougher shoulder blocks.
    const rubber = c.createLinearGradient(0, 0, 0, 512);
    for (const [d, tone] of [
      [0, '#111'],
      [0.13, '#222'],
      [0.18, '#535353'],
      [0.36, '#727272'],
      [0.62, '#8b8b8b'],
      [0.9, '#9f9f9f'],
      [1, '#6b6b6b'],
    ]) {
      const pos = (d * shoulder) / 512;
      rubber.addColorStop(pos, tone);
      rubber.addColorStop(1 - pos, tone);
    }
    c.fillStyle = rubber;
    c.fillRect(0, 0, 2048, 512);
    let seed = 19;
    for (let i = 0; i < 37000; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      c.fillStyle = i % 2 ? '#ffffff10' : '#0000001a';
      c.fillRect(seed % 2048, seed >>> 23, 1.7, 1.2);
    }
    for (const side of [1, -1]) {
      c.save();
      if (side < 0) {
        c.translate(0, 512);
        c.scale(1, -1);
      }
      c.strokeStyle = '#a3a3a3';
      c.lineWidth = 2;
      for (const y of [19, 24, shoulder - 19, shoulder - 16, shoulder - 13, shoulder - 10]) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(2048, y);
        c.stroke();
      }
      // Raised sidewall markings sit between the bead and the tread ribs.
      for (let x = 0; x < 2048; x += 4) {
        if (Math.abs((x % 512) - 256) < 161) continue;
        c.fillStyle = '#909090';
        c.fillRect(x, 30, 1.7, shoulder - 62);
      }
      c.fillStyle = '#bcbcbc';
      c.font = 'bold 24px Arial';
      c.textAlign = 'center';
      for (let i = 0; i < 4; i++) {
        c.fillText(i % 2 ? 'RADIAL   •   TUBELESS' : size, 256 + 512 * i, shoulder * 0.58);
      }
      for (let i = -1; i <= 64; i++) {
        const x = i * 32;
        c.strokeStyle = '#191919';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x, shoulder - 25);
        c.quadraticCurveTo(x - 10, shoulder + 36, x + 2, shoulder + 53);
        c.moveTo(x + 5, shoulder + 71);
        c.lineTo(x + 16, shoulder + 97);
        c.moveTo(x + 17, shoulder + 113);
        c.lineTo(x + 8, 253);
        c.stroke();
        c.strokeStyle = '#373737';
        c.lineWidth = 2.8;
        c.beginPath();
        c.moveTo(x + 14, shoulder - 14);
        c.lineTo(x + 10, shoulder + 37);
        c.stroke();
      }
      c.restore();
    }
    const mat = material(0x49494a, 0.02, 0.73);
    mat.envMapIntensity = 0.68;
    const map = new T.CanvasTexture(tile);
    map.wrapS = T.RepeatWrapping;
    mat.map = map;
    mat.bumpMap = map;
    map.anisotropy = 4;
    mat.bumpScale = 0.0035;
    return mat;
  }

  function brakeRotor() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 768;
    const c = tile.getContext('2d');
    c.translate(384, 384);
    c.fillStyle = '#454647';
    c.fillRect(-384, -384, 768, 768);
    for (let r = 212; r < 384; r++) {
      const g = 171 + Math.round(9 * sin(r * 2.2) + 6 * cos(r * 0.33));
      c.strokeStyle = 'rgb(' + g + ',' + g + ',' + (g + 1) + ')';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24);
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.arc(243 + k * 36, -k * 11 + (i % 2) * 13, 6, 0, tau);
        c.strokeStyle = '#c2c2bf';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#141517';
        c.fill();
      }
    }
    const mat = material(0xd9d6cd, 0.6, 0.38);
    mat.map = new T.CanvasTexture(tile);
    mat.map.colorSpace = T.SRGBColorSpace;
    return mat;
  }
  const rotor = brakeRotor();
  const enamel = material(0xf8191b, 0.19, 0.21);
  enamel.emissive.setHex(0x540203);
  const calliper = new T.Shape();
  calliper.moveTo(-0.033, -0.049);
  calliper.bezierCurveTo(-0.029, -0.082, 0.019, -0.105, 0.033, -0.078);
  calliper.bezierCurveTo(0.04, -0.024, 0.04, 0.024, 0.033, 0.078);
  calliper.bezierCurveTo(0.019, 0.105, -0.029, 0.082, -0.033, 0.049);
  calliper.lineTo(-0.023, 0);
  calliper.closePath();
  const caliperShape = new T.ExtrudeGeometry(calliper, {
    depth: 0.018,
    bevelSegments: 4,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 88;
  const ctx = label.getContext('2d');
  ctx.fillStyle = '#eeeeea';
  ctx.font = 'bold 73px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('P O R S C H E', 256, 70, 489);
  const caliperInk = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(label),
    alphaTest: 0.37,
    side: T.DoubleSide,
  });

  function wheel(x, leftAngle, rightAngle) {
    const group = new T.Group();
    const axle = axleInfo(x),
      radius = tyreRadius(axle);
    const section = (r) => rimRadius + ((r - rimRadius) * (radius - rimRadius)) / (0.341 - rimRadius);
    const profile = [
      [0.239, -0.099],
      [0.255, -0.115],
      [0.282, -0.119],
      [0.307, -0.116],
      [0.321, -0.112],
      [0.333, -0.105],
      [0.338, -0.096],
      ...[-0.067, -0.021, 0.021, 0.067].flatMap((z) => [
        [0.341, z - 0.006],
        [0.339, z - 0.004],
        [0.333, z - 0.003],
        [0.333, z + 0.003],
        [0.339, z + 0.004],
        [0.341, z + 0.006],
      ]),
      [0.338, 0.096],
      [0.333, 0.105],
      [0.321, 0.112],
      [0.307, 0.116],
      [0.282, 0.119],
      [0.255, 0.115],
      [0.239, 0.099],
    ].map(([r, z]) => new T.Vector2(section(r), z));
    const dist = [0];
    for (let i = 1; i < profile.length; i++) dist.push(dist[i - 1] + profile[i].distanceTo(profile[i - 1]));
    const total = dist[dist.length - 1];
    const tyre = new T.LatheGeometry(profile, 224);
    const { position, uv } = tyre.attributes;
    const occlusion = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const t = dist[i % profile.length] / total;
      uv.setY(i, t);
      const shade =
        1 -
        0.65 * T.MathUtils.smoothstep(-position.getZ(i), 0.12, radius) -
        0.59 * T.MathUtils.smoothstep(position.getZ(i), 0.24, radius);
      occlusion.setXYZ(i, shade, shade, shade);
      // Blend the contact patch into the circular profile with matching
      // slopes. Spread the loaded sidewalls slightly above the ground.
      const h = radius - position.getZ(i);
      const contact = 0.023;
      if (h < contact) {
        const u = h / contact;
        position.setZ(i, radius - h * u * (2 - u));
      }
      const load = 1 - T.MathUtils.smoothstep(h, 0.018, 0.103);
      const lateral = position.getY(i);
      const shoulder = T.MathUtils.smoothstep(Math.abs(lateral), 0.083, 0.118);
      position.setY(i, lateral + Math.sign(lateral) * load * shoulder * 0.004);
    }
    tyre.computeVertexNormals();
    // The lathe duplicates its first meridian at the UV seam. Smooth it
    // after reshaping the bottom of the tyre.
    const { normal } = tyre.attributes;
    const seam = new T.Vector3(),
      other = new T.Vector3(),
      last = position.count - profile.length;
    for (let i = 0; i < profile.length; i++) {
      seam
        .fromBufferAttribute(normal, i)
        .add(other.fromBufferAttribute(normal, last + i))
        .normalize();
      normal.setXYZ(i, seam.x, seam.y, seam.z);
      normal.setXYZ(last + i, seam.x, seam.y, seam.z);
    }
    const size = Math.round(axle.tyreWidth * 1000) + ' / 35  ZR 19';
    tyre.setAttribute('color', occlusion);
    const rubber = tyreMaterial(size, total, dist[6]);
    rubber.vertexColors = true;
    mesh(tyre, rubber, group).rotation.x = PI / 2;
    function barrelSection(points, mat) {
      const geo = new T.LatheGeometry(
        points.map(([r, z]) => new T.Vector2(r, z)),
        160,
      );
      mesh(geo, mat, group).rotation.x = PI / 2;
    }
    barrelSection(
      [
        [0.247, -0.108],
        [0.223, -0.108],
        [0.222, 0.036],
        [0.233, 0.068],
        [0.233, 0.091],
        [0.246, 0.099],
      ],
      barrel,
    );
    barrelSection(
      [
        [0.239, 0.092],
        [0.25, 0.098],
        [0.254, 0.104],
        [0.254, 0.111],
        [0.252, 0.115],
        [0.249, 0.116],
        [0.244, 0.114],
        [0.242, 0.099],
      ],
      edge,
    );
    // Polished bead seat just inside the rim. A darker step separates the
    // outer lip from the through-openings when viewed obliquely.
    barrelSection(
      [
        [0.224, 0.052],
        [0.224, 0.073],
        [0.226, 0.08],
        [0.234, 0.081],
      ],
      inside,
    );
    barrelSection(
      [
        [0.223, 0.048],
        [0.222, 0.058],
        [0.223, 0.062],
        [0.226, 0.063],
      ],
      chrome,
    );
    function plate(r, z, mat) {
      const obj = mesh(new T.CircleGeometry(r, 144), mat, group);
      obj.position.z = z;
      return obj;
    }
    plate(0.226, -0.085, cavity);
    plate(axle.discRadius, 0.024, rotor);
    plate(0.082, 0.026, barrel);
    const side = x < 0 ? 1 : -1;
    const caliper = mesh(caliperShape, enamel, group);
    caliper.position.set(side * (axle.discRadius - 0.023), 0.016, 0.026);
    caliper.rotation.z = side > 0 ? 0.12 : PI - 0.12;
    // Raised piston housings, a centre bridge and exposed retaining hardware.
    for (const dir of [-1, 1]) {
      const piston = mesh(new T.CylinderGeometry(0.021, 0.025, 0.016, 32), enamel, caliper);
      piston.rotation.x = PI / 2;
      piston.position.set(0.009, dir * 0.051, 0.019);
      const pin = mesh(new T.CylinderGeometry(0.004, 0.005, 0.005, 12), chrome, caliper);
      pin.rotation.x = PI / 2;
      pin.position.set(0.009, dir * 0.063, 0.028);
    }
    const bridge = mesh(new T.BoxGeometry(0.03, 0.115, 0.014), enamel, caliper);
    bridge.position.z = 0.021;
    const lettering = mesh(new T.PlaneGeometry(0.105, 0.018), caliperInk, group);
    lettering.position.copy(caliper.position);
    lettering.position.z = caliper.position.z + 0.0286;
    lettering.rotation.z = caliper.rotation.z + PI / 2;
    const rim = face.clone();
    // The casting rotates independently of the fixed calliper and lettering.
    rim.rotation.z = leftAngle;

    group.position.set(x, radius, axle.track / 2);
    group.scale.z = axle.tyreWidth / 0.238;
    car.add(group);
    const opposite = group.clone();
    group.add(rim);
    const oppositeRim = rim.clone();
    oppositeRim.rotation.z = rightAngle;
    opposite.add(oppositeRim);
    // Reflect the assembly across the car, keeping the writing on the
    // centre cap, tyre and calliper readable from the opposite side.
    opposite.traverse((part) => {
      if (!part.isMesh || !part.material.map) return;
      if (part.material === rubber) {
        const mirrored = rubber.clone();
        const map = rubber.map.clone();
        map.repeat.x = -1;
        mirrored.map = mirrored.bumpMap = map;
        part.material = mirrored;
      } else if (part.geometry.type === 'PlaneGeometry') {
        part.scale.x *= -1;
      }
    });
    opposite.scale.z *= -1;
    opposite.position.z *= -1;
    car.add(opposite);
  }
  // Individual spoke positions in radians, measured in the walk-around video.
  wheel(axles[0], 0.47, 0.68);
  wheel(axles[1], 0.27, 0.58);
}

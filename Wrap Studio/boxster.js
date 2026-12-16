// UK MY2009 Boxster (987.2), Porsche's "The new Boxster", pp. 126–127.
// The optional 19-inch fitment is estimated from the owner's photographs.
const boxsterDimensions = {
  length: 4.342,
  width: 1.801,
  mirrorSpan: 1.952,
  height: 1.292,
  wheelbase: 2.415,
  front: { track: 1.486, tyreWidth: 0.235, discRadius: 0.159 },
  rear: { track: 1.522, tyreWidth: 0.265, discRadius: 0.1495 },
};
// Dimensions in metres. The nose faces -X. A section runs from the bonnet
// centreline over the wing to the sill. Trim uses the same surface as the paint.
function createBoxster(paint) {
  const T = THREE,
    car = new T.Group();
  const pi = Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const material = (color, metalness = 0, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
  const black = material(0x08090c, 0.1, 0.54),
    rubber = material(0x121316, 0, 0.8);
  const cloth = material(0x10131b, 0, 0.94),
    trim = material(0x232730, 0.28, 0.31);
  const chrome = material(0xb9c0c8, 0.84, 0.19),
    alloy = material(0xb1b7c0, 0.65, 0.26);
  const glass = material(0x101d29, 0.53, 0.115),
    lens = material(0x455869, 0.52, 0.14);
  const red = material(0xb50613, 0.28, 0.2),
    white = material(0xe1ebf0, 0.35, 0.18);
  const gold = material(0xc08a3e, 0.5, 0.23);
  const light = new T.MeshBasicMaterial({ color: 0xf5faff, side: T.DoubleSide });
  function mesh(geometry, mat, parent = car) {
    const obj = new T.Mesh(geometry, mat);
    parent.add(obj);
    return obj;
  }
  const ellipsoid = new T.SphereGeometry(1, 64, 40);
  const smallEllipsoid = new T.SphereGeometry(1, 48, 28);
  function oval(pos, size, mat, parent) {
    const obj = mesh(Math.max(...size) > 0.055 ? ellipsoid : smallEllipsoid, mat, parent);
    obj.position.copy(pos);
    obj.scale.set(...size);
    return obj;
  }
  function line(points, r, mat, closed = false, parent) {
    const path = new T.CatmullRomCurve3(points, closed);
    const steps = Math.max(48, points.length * 3, Math.ceil(path.getLength() / 0.005));
    path.arcLengthDivisions = Math.max(200, steps * 2);
    return mesh(new T.TubeGeometry(path, steps, r, r >= 0.012 ? 28 : 14, closed), mat, parent);
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const curve = (fn, r, mat) => line(samples(30, fn), r, mat);
  function patch(nx, ny, point, mat, uv, omitCell) {
    const count = (nx + 1) * (ny + 1);
    const xyz = new Float32Array(count * 3),
      indices = count > 65535 ? new Uint32Array(6 * nx * ny) : new Uint16Array(6 * nx * ny),
      uvs = new Float32Array(count * 2);
    let cursor = 0;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny,
          p = point(u, v);
        const k = j * (nx + 1) + i;
        p.toArray(xyz, 3 * k);
        uvs.set(uv ? uv(p, u, v) : [u, v], 2 * k);
        if (i && j && !omitCell?.(i, j)) {
          indices[cursor++] = k - nx - 2;
          indices[cursor++] = k - nx - 1;
          indices[cursor++] = k;
          indices[cursor++] = k - nx - 2;
          indices[cursor++] = k;
          indices[cursor++] = k - 1;
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(xyz, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    geo.setIndex(new T.BufferAttribute(indices.subarray(0, cursor), 1));
    geo.computeVertexNormals();
    geo.userData.body = !!uv;
    return mesh(geo, mat);
  }
  // Smooth interpolation between measured profile stations.
  function profile(rows, x) {
    let i = 0;
    while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
    const a = rows[i],
      b = rows[i + 1],
      prev = rows[i - 1] || a,
      next = rows[i + 2] || b;
    const d = b[0] - a[0],
      t = clamp((x - a[0]) / d);
    return a.map(
      (val, k) =>
        mix(val, b[k], t * t * (3 - 2 * t)) +
        d *
          t *
          (1 - t) *
          (((1 - t) * (b[k] - prev[k])) / (b[0] - prev[0]) - (t * (next[k] - val)) / (next[0] - a[0])),
    );
  }
  const spec = boxsterDimensions;
  // Allow for the fascia bulge below each end of the upper body.
  const rear = spec.length / 2 - 0.01654,
    front = -spec.length / 2 + 0.0095,
    axles = [-1.245, -1.245 + spec.wheelbase];
  const rimRadius = (19 * 0.0254) / 2;
  const tyreRadius = (axle) => rimRadius + 0.35 * axle.tyreWidth;
  const axleInfo = (x) => (x < 0 ? spec.front : spec.rear);
  car.userData.axles = axles.map((x) => ({ x, ...axleInfo(x) }));
  // X, half width, centre height, wing peak, shoulder
  const stations = [
    [front, 0.799, 0.475, 0.488, 0.423],
    [-2.09, 0.835, 0.535, 0.567, 0.475],
    [-1.91, 0.859, 0.616, 0.702, 0.57],
    [-1.6, 0.878, 0.686, 0.773, 0.668],
    [-1.28, 0.882, 0.743, 0.81, 0.718],
    [-0.93, 0.871, 0.803, 0.841, 0.706],
    [-0.64, 0.851, 0.83, 0.843, 0.702],
    [-0.1, 0.842, 0.85, 0.853, 0.713],
    [0.44, 0.866, 0.873, 0.877, 0.725],
    [0.93, 0.89, 0.876, 0.892, 0.731],
    [1.28, spec.width / 2 - 0.004, 0.871, 0.877, 0.758],
    [1.72, 0.884, 0.833, 0.836, 0.675],
    [1.99, 0.862, 0.775, 0.757, 0.587],
    [rear, 0.827, 0.659, 0.65, 0.508],
  ];
  // Natural cubic splines keep the slope and curvature continuous between
  // sections. A clamped end tangent removes the crease at the bonnet centre.
  function spline(rows, column, startSlope, endSlope) {
    const n = rows.length;
    const x = rows.map((row) => row[0]),
      y = rows.map((row) => row[column]);
    const upper = new Float64Array(n),
      second = new Float64Array(n);
    const slope = (i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
    if (startSlope !== undefined) {
      upper[0] = 0.5;
      second[0] = (3 * (slope(0) - startSlope)) / (x[1] - x[0]);
    }
    for (let i = 1; i < n - 1; i++) {
      const a = x[i] - x[i - 1],
        b = x[i + 1] - x[i];
      const divisor = 2 * (a + b) - a * upper[i - 1];
      upper[i] = b / divisor;
      second[i] = (6 * (slope(i) - slope(i - 1)) - a * second[i - 1]) / divisor;
    }
    if (endSlope !== undefined)
      second[n - 1] =
        ((6 * (endSlope - slope(n - 2))) / (x[n - 1] - x[n - 2]) - second[n - 2]) / (2 - upper[n - 2]);
    for (let i = n - 2; i >= 0; i--) second[i] -= upper[i] * second[i + 1];
    return (value) => {
      let i = 0;
      while (i < n - 2 && value > x[i + 1]) i++;
      const d = x[i + 1] - x[i],
        t = clamp((value - x[i]) / d),
        s = 1 - t;
      return (
        s * y[i] +
        t * y[i + 1] +
        (((s * s * s - s) * second[i] + (t * t * t - t) * second[i + 1]) * d * d) / 6
      );
    };
  }
  const width = spline(stations, 1, 0.072, -0.084),
    centre = spline(stations, 2),
    wing = spline(stations, 3),
    shoulder = spline(stations, 4);
  // Normalised section coefficients for centre height, crown and shoulder.
  const sections = [
    [0, 0, 0, 0, 0],
    [0.45, 0.45, 0.23, 0, -0.006],
    [0.68, 0.68, 0.68, 0, 0],
    [0.825, 0.825, 1, 0, 0],
    [0.92, 0.92, 1, 0.21, 0],
    [0.979, 0.985, 1, 0.58, 0],
    [1, 1, 1, 1, 0],
  ];
  const breadth = spline(sections, 1, 1, 0.12),
    rise = spline(sections, 2, 0, 0),
    fall = spline(sections, 3, 0),
    dip = spline(sections, 4, 0, 0);
  function sill(x) {
    const d = Math.abs(x - axles[x < 0 ? 0 : 1]);
    const r = tyreRadius(axleInfo(x)),
      arch = r + 0.032;
    const lower = 0.128 + 0.038 * Math.max(0, Math.abs(x) - 1.55);
    if (d >= arch + 0.014) return lower;
    return (
      mix(lower, r, T.MathUtils.smoothstep(arch + 0.014 - d, 0, 0.014)) +
      Math.sqrt(Math.max(0, arch * arch - d * d))
    );
  }
  function endShape(x, q) {
    return (
      x +
      (0.265 * clamp((-x - 1.53) / (-front - 1.53)) ** 2 -
        0.28 * clamp((x - 1.55) / (rear - 1.55)) ** 2) *
        (0.63 * q * q + 0.37 * q ** 6)
    );
  }
  function surface(x, u, offset = 0) {
    const side = Math.sign(u),
      q = Math.abs(u);
    const w = width(x),
      b = shoulder(x);
    let y,
      z,
      px = endShape(x, Math.min(1, q));
    if (q <= 1) {
      const f = wing(x);
      y = mix(centre(x), f, rise(q)) + (b - f) * fall(q) + dip(q);
      z = w * breadth(q);
      y += offset * clamp((1 - q) * 16);
      z += offset * clamp((q - 0.86) * 8);
    } else {
      const t = q - 1;
      y = mix(b, sill(x), t);
      // Evaluate the outer skin independently of where the wheel arch cuts it.
      const depth = (b - y) / (b - 0.128);
      z = w + offset + 0.01 * sin(depth * pi) - 0.059 * depth ** 3 * clamp((0.55 - y) * 4);
      // Scoop out the body behind the intake slats ahead of each rear wheel.
      if (x > 0.32 && x < 0.92) {
        const v = (depth - 0.23) / 0.459;
        const u = (x - 0.603 + 0.158 * v) / (0.19 - 0.07 * clamp(v));
        const recess =
          (1 - T.MathUtils.smoothstep(Math.abs(u - 0.5), 0.36, 0.83)) *
          (1 - T.MathUtils.smoothstep(Math.abs(v - 0.5), 0.38, 0.74));
        z -= 0.019 * recess;
      }
      px += endInset(x, t);
    }
    return V(px, y, side * z);
  }
  function endInset(x, t) {
    return (
      (0.072 * t ** 3 - 0.022 * sin(pi * t)) *
      (T.MathUtils.smoothstep(-x, 1.7, -front) - T.MathUtils.smoothstep(x, 1.67, rear))
    );
  }
  // Unfold the flanks and bumpers down from the upper body. Repeat distance
  // stays in world units, independent of the uploaded image resolution.
  const bodyUV = (p, u, v) => [
    p.x,
    -p.z -
      Math.sign(p.z) *
        Math.max(0, Math.abs(v * 4 - 2) - 1) *
        (shoulder(mix(front, rear, u)) - sill(mix(front, rear, u))),
  ];
  // Align the cockpit opening with the side window seals and rear bulkhead.
  const subdivisions = 2;
  const nx = 560 * subdivisions,
    ny = 160 * subdivisions;
  const cowl = 190 * subdivisions,
    bulkhead = 352 * subdivisions,
    edge = 32 * subdivisions;
  // Share one outline between the cut-outs in the wings and the lamp seals.
  const headlight = new T.CatmullRomCurve3(
    [
      V(-2.063, 0.664, 0),
      V(-2.011, 0.615, 0),
      V(-1.913, 0.635, 0),
      V(-1.765, 0.702, 0),
      V(-1.692, 0.778, 0),
      V(-1.704, 0.863, 0),
      V(-1.801, 0.931, 0),
      V(-1.932, 0.938, 0),
      V(-2.019, 0.873, 0),
      V(-2.065, 0.754, 0),
    ],
    true,
  );
  const lampCentre = V(-1.9, 0.78, 0);
  const opening = headlight.getPoints(96).map((p) => p.lerp(lampCentre, 0.063));
  function insideLamp(x, q) {
    if (x < -2.08 || x > -1.68 || q < 0.6 || q > 0.95) return false;
    let inside = false;
    for (let i = 1; i < opening.length; i++) {
      const a = opening[i - 1],
        b = opening[i];
      if (a.y > q !== b.y > q && x < a.x + ((q - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
    }
    return inside;
  }
  const body = patch(
    nx,
    ny,
    (u, v) => surface(mix(front, rear, u), v * 4 - 2),
    paint,
    bodyUV,
    (i, j) =>
      (i > cowl && i <= bulkhead && j > ny / 2 - edge && j <= ny / 2 + edge) ||
      insideLamp(mix(front, rear, (i - 0.5) / nx), Math.abs((4 * (j - 0.5)) / ny - 2)),
  );
  function end(x, q, t, offset = 0) {
    const p = surface(x, q);
    p.x += endInset(x, t) + Math.sign(x) * offset;
    p.y = mix(p.y, sill(x), t);
    const b = shoulder(x);
    const sideDepth = (t * (b - sill(x))) / (b - 0.128);
    p.z += q * (0.01 * sin(sideDepth * pi) - 0.059 * sideDepth ** 3 * clamp((0.55 - p.y) * 4));
    // Recess the plate into the curved fascia, deeper at the rear.
    const pocket =
      (1 - T.MathUtils.smoothstep(Math.abs(p.z), 0.228, 0.325)) *
      (1 - T.MathUtils.smoothstep(Math.abs(p.y - 0.329), 0.059, 0.101));
    p.x -= Math.sign(x) * pocket * (x === front ? 0.014 : 0.061);
    return p;
  }
  for (const x of [front, rear]) {
    const bumper = patch(
      ny / 2,
      ny / 4,
      (u, v) => end(x, u * 2 - 1, v),
      paint,
      (p, u, v) => [
        endShape(x, u * 2 - 1) + Math.sign(x) * v * (surface(x, u * 2 - 1).y - sill(x)),
        -p.z,
      ],
    );
    // Roll the panel edge across the UV seam. Each pair of coincident vertices
    // shares a tangent, with a short transition into each adjacent panel.
    const skin = body.geometry.attributes.normal,
      cap = bumper.geometry.attributes.normal;
    const blend = (row, k, capStep) => {
      const index = row * (nx + 1) + (x === rear ? nx : 0);
      const a = V().fromBufferAttribute(skin, index),
        b = V().fromBufferAttribute(cap, k);
      const sign = x === rear ? -1 : 1;
      a.addScaledVector(b, sign).normalize();
      function smoothEdge(normals, start, step, count, dir) {
        const target = a.clone().multiplyScalar(dir);
        const inner = V().fromBufferAttribute(normals, start + step * count);
        for (let n = 0; n < count; n++) {
          const t = n / count;
          const normal = target.clone().lerp(inner, t).normalize();
          normals.setXYZ(start + n * step, normal.x, normal.y, normal.z);
        }
      }
      smoothEdge(skin, index, sign, 14, 1);
      // The side seam meets the upper seam at a right angle in UV space.
      // Taper the blend here so neither pass overwrites the other's edge.
      const sideRow = Math.floor(k / (ny / 2 + 1));
      smoothEdge(cap, k, capStep, sideRow ? Math.min(6, sideRow) : 6, sign);
    };
    for (let i = 0; i <= ny / 2; i++) blend(ny / 4 + i, i, ny / 2 + 1);
    for (let i = 1; i <= ny / 4; i++) {
      blend(ny / 4 - i, i * (ny / 2 + 1), 1);
      blend((3 * ny) / 4 + i, i * (ny / 2 + 1) + ny / 2, -1);
    }
    curve((t) => end(x, 2 * t - 1, 0.965, 0.007), 0.017, black);
  }
  oval(V(0, 0.155, 0), [2.066, 0.05, 0.815], black);
  for (const s of [-1, 1]) {
    for (const axle of axles) {
      // Wheel wells and rolled arch lips
      const radius = tyreRadius(axleInfo(axle));
      const arch = (t) => axle + (radius + 0.047) * (2 * t - 1);
      line(
        samples(120, (t) => surface(arch(t), 2 * s, -0.004)),
        0.004,
        black,
      );
      patch(160, 2, (u, v) => surface(arch(u), 2 * s).add(V(0, -0.004, -s * v * 0.32)), black);
      oval(V(axle, radius + 0.022, s * 0.604), [radius + 0.043, radius + 0.012, 0.018], black);
    }
    const sillPoint = (t) =>
      mix(axles[0] + tyreRadius(spec.front) + 0.048, axles[1] - tyreRadius(spec.rear) - 0.048, t);
    curve((t) => surface(sillPoint(t), s * 1.972, 0.009), 0.013, paint);
    curve((t) => surface(sillPoint(t), s * 1.997), 0.009, black);
    // Interpolate in panel coordinates first so the seam follows the metal
    // all the way around a wing, including the tight bend above each door.
    function seam(coords) {
      const path = new T.CatmullRomCurve3(coords.map(([x, u]) => V(x, u, 0)));
      line(
        samples(136, (t) => {
          const p = path.getPoint(t);
          return surface(p.x, s * p.y, 0.002);
        }),
        0.003,
        black,
      );
    }
    seam([
      [-0.65, 0.79],
      [-0.755, 0.92],
      [-0.787, 1.02],
      [-0.795, 1.36],
      [-0.738, 1.84],
      [-0.68, 1.91],
      [0.04, 1.91],
      [0.287, 1.87],
      [0.384, 1.64],
      [0.52, 1.27],
      [0.574, 1.02],
      [0.53, 0.81],
    ]);
    seam([
      [-0.766, 0.743],
      [-1.1, 0.656],
      [-1.62, 0.575],
      [-1.91, 0.553],
      [-1.997, 0.517],
      [-2.021, 0.395],
      [-2.03, 0],
    ]);
    seam([
      [1.135, 0.707],
      [1.41, 0.672],
      [1.66, 0.624],
      [1.85, 0.614],
      [1.99, 0.608],
      [2.072, 0.602],
      [2.102, 0.581],
      [2.126, 0.484],
      [2.134, 0.28],
      [2.134, 0],
    ]);
    const handle = surface(0.363, 1.125 * s, 0.004);
    oval(handle, [0.114, 0.037, 0.012], black);
    oval(handle.clone().add(V(0, 0.012, s * 0.009)), [0.105, 0.017, 0.019], paint);
    // Silver horizontal blades in the side intakes
    function vent(u, v) {
      return surface(mix(0.603 - 0.158 * v, 0.793 - 0.228 * v, u), s * (1.23 + 0.459 * v), 0.004);
    }
    inset(
      [
        [0.01, 0.12],
        [0.11, 0.01],
        [0.36, 0],
        [0.84, 0],
        [0.979, 0.063],
        [1, 0.158],
        [0.924, 0.67],
        [0.809, 0.906],
        [0.641, 0.988],
        [0.21, 1],
        [0.04, 0.926],
        [0, 0.72],
      ],
      vent,
      black,
      alloy,
      0.005,
    );
    for (let k = 1; k <= 4; k++) {
      const span = 1 - 0.13 * (k / 4) ** 3;
      patch(
        36,
        16,
        (u, v) => {
          const a = 2 * pi * v;
          const p = vent(0.008 + span * u, k * 0.19 + 0.026 * cos(a));
          p.z += s * (0.003 + 0.005 * sin(a));
          return p;
        },
        alloy,
      );
    }
    curve((t) => surface(-1.87 + 0.139 * t, s * 1.1, 0.001), 0.009, white);
  }

  // Glasshouse, window seals and fabric hood
  function wind(u, v) {
    const q = u * 2 - 1;
    return V(
      mix(-0.861 + 0.155 * q * q, -0.217 + 0.069 * q * q, v) - 0.035 * sin(v * pi),
      mix(0.821 + 0.016 * q * q, 1.247 - 0.036 * q * q, v) + 0.034 * sin(pi * v),
      q * mix(0.681, 0.597, v),
    );
  }
  const softTop = new T.Group();
  car.add(softTop);
  const screen = patch(160, 64, wind, glass);
  const clearGlass = material(0x87acbb, 0.35, 0.09);
  clearGlass.transparent = true;
  clearGlass.opacity = 0.24;
  clearGlass.depthWrite = false;
  clearGlass.forceSinglePass = true;
  const tintedGlass = clearGlass.clone();
  tintedGlass.color.set(0x233443);
  tintedGlass.opacity = 0.59;
  tintedGlass.metalness = 0.44;
  curve((t) => wind(t, 0), 0.018, black);
  curve((t) => wind(t, 1), 0.026, black);
  curve((t) => wind(t, 1).add(V(-0.016, 0.014, 0)), 0.014, paint);
  const roofRows = [
    [0, -0.219, 1.252, 0.608, 0.6, 1.216],
    [0.14, -0.07, 1.281, 0.623, 0.612, 1.25],
    [0.35, 0.197, spec.height, 0.647, 0.636, 1.24],
    [0.465, 0.345, 1.281, 0.669, 0.658, 1.216],
    [0.56, 0.465, 1.266, 0.687, 0.678, 1.157],
    [0.74, 0.708, 1.16, 0.705, 0.696, 0.885],
    [1, 1.112, 0.865, 0.718, 0.71, 0.861],
  ];
  function roof(u, v) {
    const q = 2 * u - 1,
      a = Math.abs(q);
    const [, x, y, w, edge, h] = profile(roofRows, v);
    return V(
      x + (0.069 * (1 - v) - 0.19 * v) * q * q,
      mix(y, h, 0.52 * a * a + 0.48 * a ** 8),
      q * mix(w, edge, a ** 6),
    );
  }
  const fabric = patch(164, 112, roof, cloth);
  softTop.add(fabric);
  const stripedFabric = racingMaterial(cloth, true);
  const pillars = [];
  const stripePillars = racingMaterial(paint, true);
  stripePillars.color.set(0x101115);
  const sunstrip = document.createElement('canvas');
  sunstrip.width = 2048;
  sunstrip.height = 160;
  const lettering = sunstrip.getContext('2d');
  lettering.fillStyle = '#101115';
  lettering.fillRect(0, 0, 2048, 160);
  lettering.fillStyle = '#fafafa';
  lettering.font = '600 98px Arial';
  lettering.textAlign = 'center';
  lettering.scale(2.74, 1);
  lettering.fillText('P O R S C H E', 1024 / 2.74, 117);
  const bannerMap = new T.CanvasTexture(sunstrip);
  bannerMap.colorSpace = T.SRGBColorSpace;
  const banner = patch(
    112,
    12,
    (u, v) => wind(u, 0.838 + 0.155 * v).add(V(-0.003, 0.003, 0)),
    new T.MeshBasicMaterial({ map: bannerMap, side: T.DoubleSide }),
  );
  banner.visible = false;
  const decals = new T.Group();
  car.add(decals);
  decals.visible = false;
  // Follow the bumper curvature so the lettering sits flush with the vinyl.
  function sponsor(text, position) {
    const sheet = document.createElement('canvas');
    sheet.width = 768;
    sheet.height = 112;
    const c = sheet.getContext('2d');
    c.fillStyle = '#11131a';
    c.fillRect(0, 0, 768, 112);
    c.strokeStyle = '#fff';
    c.lineWidth = 5;
    c.strokeRect(3, 3, 762, 106);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = 'italic 900 81px Arial';
    c.scale(1.47, 1);
    c.fillText(text, 384 / 1.47, 86, 470);
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    decals.add(patch(64, 10, position, new T.MeshBasicMaterial({ map, side: T.DoubleSide })));
  }
  sponsor('M I C H E L I N', (u, v) => end(front, (u - 0.5) * 0.56, 0.226 - 0.18 * v, 0.005));
  for (const s of [-1, 1]) {
    sponsor('M I C H E L I N', (u, v) =>
      end(rear, s * 0.509 + (0.5 - u) * 0.216, 0.654 - 0.056 * v, 0.006),
    );
  }
  car.userData.setRaceTrim = (enabled) => {
    decals.visible = enabled;
    fabric.material = enabled ? stripedFabric : cloth;
    banner.visible = enabled;
    for (const pillar of pillars) {
      pillar.userData.baseMaterial ??= pillar.material;
      pillar.material = enabled ? stripePillars : pillar.userData.baseMaterial;
    }
  };
  function rearWindow(u, v) {
    const q = u * 2 - 1;
    return roof(
      0.5 + q * (0.36 - 0.031 * (2 * v - 1) ** 6),
      mix(0.664 + q ** 8 * 0.026, 0.93 - q ** 8 * 0.02, v),
    ).add(V(0.006, 0.007, 0));
  }
  softTop.add(patch(112, 48, rearWindow, glass));
  for (const edge of [0, 1]) {
    softTop.add(curve((t) => rearWindow(t, edge), 0.008, trim));
    softTop.add(curve((t) => rearWindow(edge, t), 0.008, trim));
    pillars.push(curve((t) => wind(edge, t), 0.027, paint));
    const s = edge * 2 - 1;
    function windowEdge(t) {
      return roof(edge, t * 0.718);
    }
    function windowPane(t, v) {
      const a = wind(edge, 1 - v);
      const b = windowEdge(t).lerp(V(0.546, 0.865, s * 0.706), v);
      const base = V(
        mix(-0.706, 0.546, t),
        0.837 + 0.028 * t,
        s * (0.681 + 0.025 * t + 0.031 * sin(pi * t)),
      );
      return b
        .add(a.sub(windowEdge(0).lerp(V(0.546, 0.865, s * 0.706), v)).multiplyScalar(1 - t))
        .add(
          base
            .sub(V(mix(-0.706, 0.546, t), mix(0.837, 0.865, t), s * mix(0.681, 0.706, t)))
            .multiplyScalar(v),
        );
    }
    softTop.add(patch(112, 48, windowPane, tintedGlass));
    softTop.add(curve((t) => windowEdge(t), 0.015, cloth));
    curve((t) => windowPane(t, 1), 0.016, black);
    function quarter(u, v) {
      return roof(edge, 0.718 + 0.282 * u).lerp(V(mix(0.546, 0.922, u), 0.862, s * 0.71), v);
    }
    softTop.add(patch(32, 12, quarter, cloth));
    curve((t) => quarter(t, 1), 0.009, trim);
    softTop.add(curve((t) => windowPane(0.145, t), 0.008, black));
    // Mirror stalk, housing and inset glass
    line(
      [V(-0.596, 0.856, s * 0.71), V(-0.572, 0.864, s * 0.782), V(-0.564, 0.915, s * 0.826)],
      0.025,
      black,
    );
    const mirrorCentre = spec.mirrorSpan / 2 - 0.113;
    oval(V(-0.573, 0.931, s * mirrorCentre), [0.087, 0.064, 0.113], paint);
    oval(V(-0.52, 0.93, s * (mirrorCentre + 0.002)), [0.043, 0.057, 0.103], black);
    oval(V(-0.495, 0.932, s * (mirrorCentre + 0.002)), [0.022, 0.05, 0.093], lens);
  }
  const cabin = new T.Group();
  const start = car.children.length;
  createCabin({
    mesh,
    oval,
    line,
    curve,
    patch,
    profile,
    material,
    V,
    black,
    trim,
    chrome,
    alloy,
    gold,
    lens,
  });
  cabin.add(...car.children.slice(start));
  car.add(cabin);
  car.userData.setRoofOpen = (open) => {
    softTop.visible = !open;
    screen.material = open ? clearGlass : tintedGlass;
  };
  car.userData.setRoofOpen(false);
  for (const u of [0.067, 0.486]) {
    curve((t) => wind(u + 0.421 * t, 0.033 + 0.018 * t).add(V(-0.007, 0.005, 0)), 0.006, black);
    curve((t) => wind(u + 0.308 * t, 0.008 + 0.036 * t).add(V(-0.009, 0.006, 0)), 0.004, trim);
  }
  // A closed outline with concentric inset rings follows the curvature of each panel.
  function inset(coords, point, mat, edge, thickness = 0.006) {
    const shape = new T.CatmullRomCurve3(
      coords.map(([u, v]) => V(u, v, 0)),
      true,
    );
    const centre = shape
      .getPoints(48)
      .reduce((a, b) => a.add(b), V(0, 0, 0))
      .divideScalar(49);
    const outline = (t, r = 1) => {
      const p = shape.getPoint(t).lerp(centre, 1 - r);
      return point(p.x, p.y);
    };
    patch(160, 30, outline, mat);
    if (edge)
      line(
        samples(95, (t) => outline((t * 95) / 96)),
        thickness,
        edge,
        true,
      );
  }
  const cover = material(0xbad2e6, 0.27, 0.09);
  Object.assign(cover, { transparent: true, opacity: 0.16, depthWrite: false, forceSinglePass: true });
  const reflector = material(0xe5e9ef, 0.76, 0.21);
  // Fine reflector cells sit under the continuous red lens on both sides.
  const cells = document.createElement('canvas');
  cells.width = 512;
  cells.height = 192;
  const ctx = cells.getContext('2d');
  ctx.fillStyle = '#cb0b1b';
  ctx.fillRect(0, 0, 512, 192);
  for (let y = 8; y < 144; y += 16)
    for (let x = 8; x < 512; x += 16) {
      const cell = ctx.createRadialGradient(x, y, 0, x, y, 8);
      cell.addColorStop(0, '#ff5760');
      cell.addColorStop(0.67, '#df1c2b');
      cell.addColorStop(1, '#b3071c');
      ctx.fillStyle = cell;
      ctx.fillRect(x - 8, y - 8, 16, 16);
    }
  const ruby = material(0xffffff, 0.16, 0.19);
  ruby.map = new T.CanvasTexture(cells);
  ruby.map.colorSpace = T.SRGBColorSpace;
  ruby.emissive.set(0x450310);
  const prism = material(0xe4e9f0, 0.22, 0.24);
  prism.emissive.set(0x54555a);
  for (const s of [-1, 1]) {
    function lensPoint(t, r = 1, h = 0) {
      const p = headlight.getPoint(t).lerp(lampCentre, 1 - r);
      return surface(p.x, s * p.y).add(V(-0.42 * h, h, 0));
    }
    patch(
      160,
      36,
      (u, v) => lensPoint(u, v, 0.004 - 0.119 * (1 - T.MathUtils.smoothstep(v, 0.75, 0.969))),
      trim,
    );
    patch(160, 44, (u, v) => lensPoint(u, v, 0.008 + 0.017 * (1 - v * v)), cover);
    for (const [size, h, r, mat] of [
      [1, 0.004, 0.006, black],
      [0.955, 0.009, 0.004, chrome],
      [0.904, 0.006, 0.003, reflector],
    ]) {
      line(
        samples(143, (t) => lensPoint((t * 143) / 144, size, h)),
        r,
        mat,
        true,
      );
    }
    // Taper the reflector bowls from the slanted wing to circular, forward-facing lenses.
    function projector(x, z, dx, dz, radius, primary) {
      const centre = surface(x, s * z).add(V(0.015, -0.027, 0));
      function rim(t) {
        const a = pi * 2 * t;
        return surface(x + dx * cos(a), s * (z + dz * sin(a)), 0.004);
      }
      function optic(t, r, depth) {
        const a = pi * 2 * t,
          h = cos(a) * r * radius;
        return centre
          .clone()
          .add(V(0.36 * h - depth, 0.933 * h + 0.36 * depth, s * sin(a) * r * radius));
      }
      patch(
        112,
        20,
        (u, v) =>
          rim(u)
            .lerp(optic(u, 1, -0.004), v)
            .add(V(0.012 * sin(pi * v), -0.01 * sin(pi * v), 0)),
        reflector,
      );
      curve(rim, 0.004, chrome);
      curve((t) => optic(t, 1, 0), 0.005, alloy);
      curve((t) => optic(t, 0.87, 0.001), 0.003, black);
      patch(112, 32, (u, v) => optic(u, v, 0.015 * (1 - v * v)), primary ? glass : chrome);
      curve((t) => optic(t, 0.76, 0.008), 0.0017, reflector);
      if (!primary) oval(optic(0, 0, 0.017), [0.01, 0.012, 0.012], white);
    }
    projector(-1.823, 0.807, 0.112, 0.098, 0.043, true);
    projector(-1.963, 0.706, 0.071, 0.064, 0.03, false);
    curve((t) => surface(-1.997 + 0.062 * t, s * (0.777 + 0.103 * t), 0.004), 0.008, reflector);
    const bumper = (u, v, h = 0.012) => end(front, s * u, v, h);
    inset(
      [
        [0.43, 0.49],
        [0.589, 0.383],
        [0.89, 0.243],
        [0.938, 0.29],
        [0.909, 0.684],
        [0.81, 0.828],
        [0.48, 0.815],
        [0.408, 0.694],
      ],
      bumper,
      black,
      trim,
    );
    for (let i = 0; i < 3; i++)
      curve((t) => bumper(0.452 + 0.439 * t, 0.72 - i * 0.12 - 0.093 * t, 0.02), 0.009, trim);
    inset(
      [
        [0.472, 0.48],
        [0.559, 0.393],
        [0.894, 0.272],
        [0.904, 0.371],
        [0.73, 0.449],
      ],
      (u, v) => bumper(u, v, 0.026),
      white,
      chrome,
      0.003,
    );
    curve((t) => bumper(0.558 + 0.303 * t, 0.439 - 0.103 * t, 0.032), 0.006, light);
    // Sweep a single lens around each corner, independent of the bumper UV seam.
    // Station, upper X/Y/Z and lower X/Y/Z in metres.
    const lampRows = [
      [0, 2.05, 0.665, 0.585, 2.077, 0.49, 0.584],
      [0.2, 2.012, 0.681, 0.661, 2.038, 0.488, 0.664],
      [0.4, 1.954, 0.696, 0.743, 1.986, 0.486, 0.75],
      [0.59, 1.896, 0.708, 0.806, 1.924, 0.487, 0.818],
      [0.72, 1.84, 0.712, 0.854, 1.87, 0.496, 0.862],
      [0.82, 1.786, 0.703, 0.88, 1.805, 0.523, 0.887],
      [0.92, 1.715, 0.675, 0.892, 1.725, 0.576, 0.895],
      [1, 1.652, 0.63, 0.898, 1.652, 0.63, 0.898],
    ];
    const edges = lampRows[0].slice(1).map((_, k) => spline(lampRows, k + 1));
    function tail(u, v, offset = 0) {
      const corner =
        0.046 * Math.max(0, (v - 0.845) / 0.155) ** 3 + 0.014 * Math.max(0, 1 - v / 0.052) ** 3;
      const t = mix(corner, 1, u);
      const [tx, ty, tz, bx, by, bz] = edges.map((fn) => fn(t));
      const round = sin(pi * v) * (1 - t ** 5);
      const rise = 0.012 * round + offset;
      return V(
        mix(tx, bx, v) + rise * (1 - t ** 3),
        mix(ty, by, v),
        s * (mix(tz, bz, v) + (0.005 * round + offset) * t),
      );
    }
    patch(144, 56, tail, ruby);
    // The return behind the rubber gasket closes the joint from every angle.
    for (const border of [(t) => tail(t, 0), (t) => tail(t, 1), (t) => tail(0, t)]) {
      patch(
        144,
        2,
        (u, v) => {
          const p = border(u);
          const turn = T.MathUtils.smoothstep(Math.abs(p.z), 0.76, 0.89);
          return p.add(V(-0.032 * v * (1 - turn), -0.008 * v * (1 - turn), -s * 0.021 * v));
        },
        black,
      );
      line(samples(100, border), 0.0035, black);
    }
    // The clear strip curls upwards and tapers into the outside tip.
    patch(
      120,
      16,
      (u, v) => {
        const t = 0.018 + 0.845 * u + 0.012 * (2 * v - 1) ** 6;
        const bottom = 0.932 - 0.09 * u ** 5;
        const bandWidth = (0.203 + 0.096 * u ** 3) * (1 - u ** 12);
        return tail(t, bottom - (1 - v) * bandWidth, 0.002);
      },
      prism,
    );
  }
  inset(
    [
      [-0.389, 0.703],
      [0.389, 0.703],
      [0.32, 0.888],
      [-0.32, 0.888],
    ],
    (u, v) => end(front, u, v, 0.01),
    black,
  );
  // A small enamel shield follows the bonnet, including the curved gold lip.
  const shield = (u, v, h) => {
    const halfWidth = 0.034 * Math.sqrt(Math.max(0, 1 - (1 - v) ** 3));
    return surface(
      -1.953 + 0.081 * v - 0.003 * (2 * u - 1) ** 2 * v,
      ((2 * u - 1) * halfWidth) / 0.86,
      h,
    );
  };
  patch(36, 48, (u, v) => shield(u, v, 0.004), gold);
  for (const s of [0, 1]) {
    curve((t) => shield(s, t, 0.004), 0.0015, gold);
    for (let i = 0; i < 4; i++) {
      const v = 0.09 + i * 0.178;
      patch(
        16,
        8,
        (a, b) => shield(0.054 + 0.46 * s + 0.43 * a, v + b * 0.15, 0.005),
        (s + i) % 2 ? black : red,
      );
    }
  }
  curve((t) => shield(t, 1, 0.004), 0.0015, gold);
  curve((t) => shield(0.09 + 0.82 * t, 0.886, 0.005), 0.002, black);
  patch(28, 24, (u, v) => shield(0.35 + 0.3 * u, 0.25 + v * 0.4, 0.006), gold);
  for (const x of [front, rear]) {
    const dir = Math.sign(x);
    const plate = mesh(new T.BoxGeometry(0.006, 0.11, 0.48), x === front ? white : material(0xffb527));
    plate.position.set(x + dir * (x === front ? 0.0059 : -0.032), 0.329, 0);
    const frame = mesh(new T.BoxGeometry(0.015, 0.123, 0.493), black);
    frame.position.copy(plate.position).x -= dir * 0.01;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 110;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 88px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('BOX  987', 256, 88);
    const label = mesh(
      new T.PlaneGeometry(0.428, 0.096),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(canvas),
        transparent: true,
      }),
    );
    label.position.copy(plate.position).x += dir * 0.0035;
    label.rotation.y = (dir * pi) / 2;
  }
  // Script badge on the boot lid
  const badge = document.createElement('canvas');
  badge.width = 512;
  badge.height = 120;
  const pen = badge.getContext('2d');
  pen.font = 'italic bold 104px "Segoe Script", Georgia, serif';
  pen.textAlign = 'center';
  pen.shadowColor = '#000';
  pen.shadowBlur = 6;
  pen.shadowOffsetY = 4;
  pen.fillStyle = '#d5d8dd';
  pen.fillText('Boxster', 256, 91, 480);
  patch(
    30,
    6,
    (u, v) => surface(2.106 - v * 0.088, 0.258 - u * 0.516, 0.009),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(badge), transparent: true, side: T.DoubleSide }),
  );
  curve((t) => surface(1.867 - 0.045 * (2 * t - 1) ** 2, 0.605 - t * 1.21, 0.004), 0.003, trim);
  // Recessed third brake light above the boot lid.
  curve((t) => surface(1.24 - 0.024 * (2 * t - 1) ** 2, 0.305 - 0.61 * t, 0.004), 0.018, black);
  curve((t) => surface(1.25 - 0.024 * (2 * t - 1) ** 2, 0.277 - 0.554 * t, 0.018), 0.007, red);
  // Rolled stainless lip with a recessed inner wall.
  function tailpipe(t, depth, r) {
    const a = t * 2 * pi;
    const component = (n) => Math.sign(n) * Math.abs(n) ** 0.72;
    return V(
      spec.length / 2 - depth,
      0.14 + 0.043 * r * component(sin(a)),
      0.105 * r * component(cos(a)),
    );
  }
  patch(144, 28, (u, v) => tailpipe(u, 0.007 * (1 - sin(v * pi)), 0.914 + 0.086 * cos(v * pi)), chrome);
  patch(144, 10, (u, v) => tailpipe(u, 0.007 + 0.122 * v, 1), chrome);
  patch(144, 12, (u, v) => tailpipe(u, 0.007 + 0.087 * v, 0.828), black);
  patch(144, 4, (u, v) => tailpipe(u, 0.067, v * 0.83), black);

  // Five split spokes, drilled discs and red brake callipers
  function wheel(x, s) {
    const group = new T.Group();
    const axle = axleInfo(x),
      radius = tyreRadius(axle);
    const tyreProfile = (r) =>
      rimRadius + ((r - rimRadius) * (radius - rimRadius)) / (0.341 - rimRadius);
    group.position.set(x, radius, axle.track * 0.5 * s);
    group.scale.z = axle.tyreWidth / 0.238;
    if (s < 0) group.rotation.y = pi;
    car.add(group);
    function ring(radius, tube, z, mat) {
      const obj = mesh(new T.TorusGeometry(radius, tube, tube > 0.005 ? 24 : 14, 192), mat, group);
      obj.position.z = z;
    }
    function disc(radius, z, mat) {
      const obj = mesh(new T.CylinderGeometry(radius, radius, 0.016, 192), mat, group);
      obj.rotation.x = pi / 2;
      obj.position.z = z;
    }
    const tyre = [
      [0.239, -0.099],
      [0.28, -0.119],
      [0.314, -0.114],
      [0.329, -0.108],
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
      [0.329, 0.108],
      [0.318, 0.113],
      [0.285, 0.119],
      [0.247, 0.111],
      [0.239, 0.095],
      [0.239, -0.099],
    ];
    const tyreMesh = mesh(
      new T.LatheGeometry(
        tyre.map(([r, z]) => new T.Vector2(tyreProfile(r), z)),
        256,
      ),
      rubber,
      group,
    );
    tyreMesh.rotation.x = pi / 2;
    for (const z of [-0.067, -0.021, 0.021, 0.067]) ring(tyreProfile(0.334), 0.002, z, black);
    ring(tyreProfile(0.312), 0.0016, 0.114, trim);
    ring(tyreProfile(0.264), 0.002, 0.116, black);
    disc(0.246, -0.032, black);
    disc(axle.discRadius, 0.049, material(0x77787c, 0.54, 0.33));
    for (const ratio of [0.61, 0.72, 0.97]) ring(ratio * axle.discRadius, 0.0012, 0.058, trim);
    ring(0.237, 0.009, 0.109, alloy);
    ring(0.248, 0.003, 0.109, chrome);
    ring(0.222, 0.008, 0.086, trim);
    oval(
      V((x < 0 ? 1 : -1) * s * (axle.discRadius - 0.012), 0.041, 0.072),
      [0.036, 0.084, 0.019],
      red,
      group,
    );
    const holes = new T.InstancedMesh(new T.CircleGeometry(0.0035, 16), black, 60);
    group.add(holes);
    for (let i = 0; i < 60; i++) {
      const angle = (i * pi) / 15 + (i % 2) * 0.047,
        r = (i % 2 ? 0.81 : 0.91) * axle.discRadius;
      holes.setMatrixAt(i, new T.Matrix4().makeTranslation(r * cos(angle), r * sin(angle), 0.058));
    }
    disc(0.078, 0.095, alloy);
    disc(0.039, 0.102, chrome);
    disc(0.026, 0.106, trim);
    ring(0.029, 0.002, 0.114, chrome);
    oval(V(0, 0, 0.115), [0.012, 0.016, 0.002], gold, group);
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * pi) / 5;
      const bolt = V(sin(a) * 0.055, cos(a) * 0.055, 0.104);
      oval(bolt, [0.013, 0.013, 0.006], black, group);
      oval(bolt.add(V(0, 0, 0.005)), [0.008, 0.008, 0.004], chrome, group);
      // Five groups of three milled spokes, with the middle rib set back.
      for (const sign of [-1, 0, 1]) {
        const shape = new T.Shape();
        if (sign) {
          shape.moveTo(0.006 * sign, 0.053);
          shape.lineTo(0.031 * sign, 0.059);
          shape.bezierCurveTo(0.029 * sign, 0.095, 0.048 * sign, 0.187, 0.061 * sign, 0.226);
          shape.lineTo(0.042 * sign, 0.23);
          shape.lineTo(0.014 * sign, 0.099);
        } else {
          shape.moveTo(-0.012, 0.055);
          shape.lineTo(0.012, 0.055);
          shape.lineTo(0.007, 0.235);
          shape.lineTo(-0.007, 0.235);
        }
        shape.closePath();
        const spoke = mesh(
          new T.ExtrudeGeometry(shape, {
            depth: 0.014,
            bevelThickness: 0.003,
            bevelSize: 0.002,
            bevelSegments: 8,
            curveSegments: 32,
          }),
          alloy,
          group,
        );
        spoke.rotation.z = a + pi / 5;
        spoke.position.z = sign ? 0.097 : 0.094;
        if (!sign) continue;
        const ridge = line(
          [V(0.021 * sign, 0.075, 0.114), V(0.032 * sign, 0.138, 0.114), V(0.049 * sign, 0.225, 0.114)],
          0.0025,
          chrome,
          false,
          group,
        );
        ridge.rotation.z = spoke.rotation.z;
      }
    }
  }
  for (const x of axles) for (const s of [-1, 1]) wheel(x, s);
  return car;
}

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
// Share the panel profiles with Photo mode without tessellating a car.
const boxsterSurface = (() => {
  const T = THREE,
    pi = Math.PI,
    sin = Math.sin;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const mix = T.MathUtils.lerp;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const spec = boxsterDimensions;
  // The end stations are where the upper panels roll into the bumpers.
  // The plate holder and the exhaust lip mark the limits of the overall length.
  const rear = 2.119,
    front = -2.134,
    axles = [-1.245, -1.245 + spec.wheelbase];
  const rimRadius = (19 * 0.0254) / 2;
  const tyreRadius = (axle) => rimRadius + 0.35 * axle.tyreWidth;
  const axleInfo = (x) => (x < 0 ? spec.front : spec.rear);
  // X, half width, centre height, wing peak, shoulder
  const stations = [
    [front, 0.842, 0.495, 0.504, 0.49],
    [-2.05, 0.849, 0.551, 0.593, 0.533],
    [-1.87, 0.863, 0.617, 0.673, 0.61],
    [-1.58, 0.875, 0.69, 0.777, 0.697],
    [-1.28, 0.878, 0.741, 0.829, 0.735],
    [-0.96, 0.866, 0.791, 0.849, 0.733],
    [-0.68, 0.849, 0.831, 0.853, 0.718],
    [-0.1, 0.842, 0.854, 0.861, 0.722],
    [0.44, 0.865, 0.873, 0.88, 0.746],
    [0.93, 0.887, 0.902, 0.911, 0.763],
    [1.28, 0.89, 0.894, 0.913, 0.775],
    [1.65, 0.884, 0.847, 0.869, 0.741],
    [1.92, 0.874, 0.775, 0.787, 0.671],
    [rear, 0.855, 0.67, 0.68, 0.601],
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
  const width = spline(stations, 1, 0.056, -0.068),
    centre = spline(stations, 2, 0.95, -0.75),
    wing = spline(stations, 3, 1.22, -0.58),
    shoulder = spline(stations, 4, 0.49, -0.248);
  const smooth = T.MathUtils.smoothstep;
  // The bonnet is dished between the raised, rounded wings. The top of the
  // door rolls out into a nearly vertical skin below the shoulder.
  const sections = [
    [0, 0, 0, 0, 0],
    [0.35, 0.35, 0.04, 0, -0.002],
    [0.56, 0.56, 0.23, 0, -0.004],
    [0.7, 0.7, 0.773, 0, 0],
    [0.79, 0.79, 1, 0, 0],
    [0.865, 0.865, 1, 0.065, 0],
    [0.937, 0.94, 1, 0.294, 0],
    [0.98, 0.99, 1, 0.648, 0],
    [1, 1, 1, 1, 0],
  ];
  const breadth = spline(sections, 1, 1, 0.091),
    rise = spline(sections, 2, 0, 0),
    fall = spline(sections, 3, 0, 17),
    dip = spline(sections, 4, 0, 0);
  const frontBlend = (x) => smooth(-x, 1.61, -front);
  const rearBlend = (x) => smooth(x, 1.548, rear);
  const archGap = 0.034;
  function sill(x) {
    const d = Math.abs(x - axles[x < 0 ? 0 : 1]);
    const r = tyreRadius(axleInfo(x)),
      arch = r + archGap;
    const lower = 0.158 + 0.033 * rearBlend(x) + 0.003 * frontBlend(x);
    const step = smooth(arch + 0.026 - d, 0, 0.026);
    return mix(lower, r, step) + Math.sqrt(Math.max(0, arch * arch - d * d));
  }
  function endShape(x, q) {
    const rake = x < 0 ? 0.69 : 0.53;
    const bow = rake * q * q + (1 - rake) * q ** 6;
    const fraction = x < 0 ? clamp((-x - 1.64) / (-front - 1.64)) : clamp((x - 1.58) / (rear - 1.58));
    // Match the tangent of the front and rear corners in plan view.
    return x + (x < 0 ? 0.407 : -0.395) * fraction ** 1.166 * bow;
  }
  // A section through each bumper, from the undertray up to the painted crown.
  // These offsets describe the chin, rub strip and the swell below the boot.
  const noseSection = spline(
    [
      [0.15, -0.078],
      [0.177, -0.033],
      [0.2, 0.02],
      [0.212, 0.028],
      [0.22, 0.024],
      [0.246, -0.005],
      [0.279, 0.001],
      [0.354, 0.025],
      [0.409, 0.026],
      [0.46, 0.018],
      [0.505, 0],
    ],
    1,
  );
  const tailSection = spline(
    [
      [0.16, -0.068],
      [0.2, -0.021],
      [0.245, 0.011],
      [0.27, 0.016],
      [0.279, 0.01],
      [0.292, 0.014],
      [0.365, 0.042],
      [0.439, 0.051],
      [0.508, 0.044],
      [0.58, 0.02],
      [0.646, 0],
    ],
    1,
  );
  function endInset(x, y, top, q = 1) {
    if (x < -1.61) return frontBlend(x) * (noseSection(top) - noseSection(y)) * (1 - 0.87 * q ** 6);
    if (x > 1.548) return rearBlend(x) * (tailSection(y) - tailSection(top)) * (1 - 0.72 * q ** 6);
    return 0;
  }
  function flank(x, y, b) {
    const depth = clamp((b - y) / (b - 0.14));
    const ends = frontBlend(x) + rearBlend(x);
    const rocker = smooth(x, -0.94, -0.833) * (1 - smooth(x, 0.76, 0.865));
    const step = smooth(y, 0.146, 0.186) * (1 - smooth(y, 0.245, 0.29));
    const scallop = Math.exp(-(((y - 0.273) / 0.014) ** 2));
    return (
      0.007 * sin(depth * pi) -
      (0.05 + 0.02 * ends) * depth ** 2.3 +
      rocker * (0.018 * step - 0.002 * scallop) +
      rearBlend(x) * (0.014 * smooth(y, 0.196, 0.253) * (1 - smooth(y, 0.269, 0.297)))
    );
  }
  function pocket(x, y) {
    const u = (x - 0.353) / 0.116;
    const v = (y - 0.696 - 0.004 * u) / 0.045;
    return 0.021 * (1 - smooth(Math.abs(u) ** 2.38 + Math.abs(v) ** 2.38, 0.24, 1.1));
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
      z = w + offset + flank(x, y, b);
      px += endInset(x, y, b);
    }
    // Keep a constant-width stamped lip around each wheel, including the
    // ends of the arch where the cut-out runs almost straight down.
    if (q > 0.89) {
      const radius = tyreRadius(axleInfo(x));
      const d = Math.hypot(x - axles[x < 0 ? 0 : 1], Math.max(0, y - radius)) - radius - archGap;
      const lip = 1 - smooth(d, 0.014, 0.053);
      z += lip * smooth(q, 0.89, 0.97) * (0.00797 + 0.017 * (1 - smooth(y, 0.18, 0.48)));
    }
    if (q > 0.96 && x > 0.22 && x < 0.485) z -= pocket(x, y);
    return V(px, y, side * z);
  }
  // Unfold the flanks and bumpers down from the upper body. Repeat distance
  // stays in world units, independent of the uploaded image resolution.
  function flankUV(p, station) {
    return [p.x, -p.z - Math.sign(p.z) * Math.max(0, shoulder(station) - p.y)];
  }
  const bodyUV = (p, u, v) => (Math.abs(v * 4 - 2) > 1 ? flankUV(p, mix(front, rear, u)) : [p.x, -p.z]);
  const endUV = (x, p, q) => [endShape(x, q) + Math.sign(x) * (surface(x, q).y - p.y), -p.z];
  // Photo landmarks use the same wrap distance as the corresponding body
  // panels. Unroll the film once it turns from the lid down the bumper.
  const photoRepeat = (p, view) => {
    if (view === 'side') return flankUV(p, p.x);
    const station = view === 'front' ? front : rear;
    const q = Math.min(1, Math.abs(p.z) / width(station));
    const t = smooth(surface(station, q).y - p.y, -0.032, 0.048);
    return [mix(p.x, endUV(station, p, q)[0], t), -p.z];
  };
  return {
    spec,
    rear,
    front,
    axles,
    rimRadius,
    tyreRadius,
    axleInfo,
    spline,
    shoulder,
    smooth,
    sill,
    endInset,
    flank,
    pocket,
    surface,
    bodyUV,
    endUV,
    photoRepeat,
  };
})();

// Dimensions in metres. The nose faces -X. A section runs from the bonnet
// centreline over the wing to the sill. Trim uses the same surface as the paint.
function createBoxster(paint) {
  const T = THREE,
    car = new T.Group();
  const {
    spec,
    rear,
    front,
    axles,
    rimRadius,
    tyreRadius,
    axleInfo,
    spline,
    shoulder,
    smooth,
    sill,
    endInset,
    flank,
    pocket,
    surface,
    bodyUV,
    endUV,
  } = boxsterSurface;
  car.userData.axles = axles.map((x) => ({ x, ...axleInfo(x) }));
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
  const cloth = new T.MeshPhysicalMaterial({
      side: T.DoubleSide,
      color: 0x101010,
      roughness: 0.94,
      sheen: 0.28,
      sheenColor: 0x9696a2,
      sheenRoughness: 0.86,
    }),
    trim = material(0x232730, 0.28, 0.31);
  const chrome = material(0xb9c0c8, 0.84, 0.19),
    alloy = material(0xb1b7c0, 0.65, 0.26);
  const glass = material(0x233544, 0.59, 0.079),
    lens = material(0x455869, 0.52, 0.14);
  const red = material(0xf00a15, 0.16, 0.24),
    white = material(0xe1ebf0, 0.35, 0.18);
  red.emissive.setHex(0x790306);
  const reflector = material(0xe5e9ef, 0.76, 0.21);
  const light = new T.MeshBasicMaterial({ color: 0xf5faff, side: T.DoubleSide });
  function mesh(geometry, mat, parent = car) {
    const obj = new T.Mesh(geometry, mat);
    parent.add(obj);
    return obj;
  }
  const ellipsoid = new T.SphereGeometry(1, 64, 40);
  const smallEllipsoid = new T.SphereGeometry(1, 32, 20);
  function oval(pos, size, mat, parent) {
    const obj = mesh(Math.max(...size) > 0.055 ? ellipsoid : smallEllipsoid, mat, parent);
    obj.position.copy(pos);
    obj.scale.set(...size);
    return obj;
  }
  function line(points, r, mat, closed = false, parent) {
    const path = new T.CatmullRomCurve3(points, closed);
    const steps = Math.max(20, points.length * 2, Math.ceil(path.getLength() / 0.006));
    const sides = r < 0.003 ? 8 : r < 0.009 ? 12 : r < 0.018 ? 18 : 24;
    path.arcLengthDivisions = Math.max(200, steps * 2);
    return mesh(new T.TubeGeometry(path, steps, r, sides, closed), mat, parent);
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
      V(-2.117, 0.687, 0),
      V(-2.044, 0.63, 0),
      V(-1.929, 0.641, 0),
      V(-1.746, 0.701, 0),
      V(-1.614, 0.769, 0),
      V(-1.626, 0.852, 0),
      V(-1.754, 0.92, 0),
      V(-1.929, 0.933, 0),
      V(-2.045, 0.883, 0),
      V(-2.109, 0.782, 0),
    ],
    true,
  );
  const lampCentre = V(-1.867, 0.78, 0);
  const opening = headlight.getPoints(96).map((p) => p.lerp(lampCentre, 0.063));
  function insideLamp(x, q) {
    if (x < -2.13 || x > -1.59 || q < 0.6 || q > 0.95) return false;
    let inside = false;
    for (let i = 1; i < opening.length; i++) {
      const a = opening[i - 1],
        b = opening[i];
      if (a.y > q !== b.y > q && x < a.x + ((q - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
    }
    return inside;
  }
  // The engine air intakes are open through the flank. Their lip, slats and
  // cut-out all use the same physical coordinates, independent of arch height.
  const sideDuct = duct(
    [
      [0.405, 0.423],
      [0.455, 0.505],
      [0.511, 0.613],
      [0.536, 0.66],
      [0.58, 0.668],
      [0.7, 0.667],
      [0.74, 0.65],
      [0.739, 0.619],
      [0.677, 0.548],
      [0.575, 0.45],
      [0.496, 0.4],
      [0.421, 0.4],
    ],
    0.568,
    0.542,
  );
  function sideHole(i, j) {
    const x = mix(front, rear, (i - 0.5) / nx);
    if (x < 0.39 || x > 0.76) return false;
    const q = Math.abs((4 * (j - 0.5)) / ny - 2);
    return q >= 1 && sideDuct.inside(x, mix(shoulder(x), sill(x), q - 1));
  }
  function sidePoint(x, y, s, offset = 0) {
    const h = shoulder(x);
    if (y <= h) return surface(x, s * (1 + (h - y) / (h - sill(x))), offset);
    // The handle and the front shut line roll just above the shoulder.
    let lo = 0.8,
      hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = 0.5 * (lo + hi);
      if (surface(x, mid).y > y) lo = mid;
      else hi = mid;
    }
    return surface(x, s * hi, offset);
  }
  const body = patch(
    nx,
    ny,
    (u, v) => surface(mix(front, rear, u), v * 4 - 2),
    paint,
    bodyUV,
    (i, j) =>
      (i > cowl && i <= bulkhead && j > ny / 2 - edge && j <= ny / 2 + edge) ||
      sideHole(i, j) ||
      insideLamp(mix(front, rear, (i - 0.5) / nx), Math.abs((4 * (j - 0.5)) / ny - 2)),
  );
  // Locate trim on the actual panel at a given height, including the corners
  // where a line of constant height crosses several rows of the bumper mesh.
  function endPoint(x, q, y, offset = 0, p = surface(x, q)) {
    p.x += endInset(x, y, p.y, q) + Math.sign(x) * offset;
    p.y = y;
    p.z += q * flank(x, y, shoulder(x));
    if (x === rear) {
      const width = 0.318 + (y - 0.372) * 0.247;
      const dx = Math.abs(p.z) - width + 0.032,
        dy = Math.abs(y - 0.377) - 0.061;
      const distance = Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
      p.x -= 0.073 * (1 - smooth(distance, -0.011, 0.034));
    }
    return p;
  }
  function valanceHeight(q) {
    const z = Math.abs(q);
    return 0.141 + 0.05 * smooth(z, 0.63, 1) + 0.083 * (1 - smooth(z, 0.104, 0.186));
  }
  function end(x, q, t, offset = 0) {
    const p = surface(x, q);
    const bottom = x === rear ? valanceHeight(q) : sill(x);
    return endPoint(x, q, mix(p.y, bottom, t), offset, p);
  }
  // Each opening has a shared spline for the hole in the skin, reveal and
  // grille. Coordinates are transverse station and height in metres.
  function duct(coords, centreQ, centreY) {
    const path = new T.CatmullRomCurve3(
      coords.map(([q, y]) => V(q, y, 0)),
      true,
    );
    const centre = V(centreQ, centreY, 0);
    const ring = (t, r = 1) => path.getPoint(t).lerp(centre, 1 - r);
    const outline = samples(112, (t) => ring(t, 1.026));
    const box = new T.Box3().setFromPoints(outline);
    function inside(q, y) {
      if (q < box.min.x || q > box.max.x || y < box.min.y || y > box.max.y) return false;
      let hit = false;
      for (let i = 1; i < outline.length; i++) {
        const a = outline[i - 1],
          b = outline[i];
        if (a.y > y !== b.y > y && q < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)) hit = !hit;
      }
      return hit;
    }
    return { ring, inside };
  }
  const radiator = duct(
    [
      [0.417, 0.264],
      [0.452, 0.324],
      [0.53, 0.377],
      [0.682, 0.408],
      [0.851, 0.437],
      [0.905, 0.428],
      [0.935, 0.39],
      [0.92, 0.292],
      [0.87, 0.241],
      [0.803, 0.221],
      [0.66, 0.211],
      [0.5, 0.211],
      [0.445, 0.23],
    ],
    0.669,
    0.312,
  );
  const centreIntake = duct(
    [
      [-0.356, 0.234],
      [-0.32, 0.265],
      [-0.234, 0.277],
      [0, 0.275],
      [0.234, 0.277],
      [0.32, 0.265],
      [0.356, 0.234],
      [0.328, 0.224],
      [0, 0.222],
      [-0.328, 0.224],
    ],
    0,
    0.246,
  );
  function frontHole(i, j) {
    const q = Math.abs(((i - 0.5) * 4) / ny - 1);
    const y = mix(surface(front, q).y, sill(front), ((j - 0.5) * 4) / ny);
    return radiator.inside(q, y) || centreIntake.inside(q, y);
  }
  for (const x of [front, rear]) {
    const bumper = patch(
      ny / 2,
      ny / 4,
      (u, v) => end(x, u * 2 - 1, v),
      paint,
      (p, u) => endUV(x, p, u * 2 - 1),
      x === front ? frontHole : undefined,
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
    patch(
      144,
      8,
      (u, v) => end(x, 2 * u - 1, 1).add(V(-Math.sign(x) * 0.31 * v, -0.014 * sin(pi * v), 0)),
      black,
    );
  }
  // A dark, continuous undertray also closes the floor behind the wheel wells.
  const ventBlack = new T.MeshBasicMaterial({ color: 0x0c0d0e, side: T.DoubleSide });
  const tray = mesh(new T.BoxGeometry(3.53, 0.037, 1.284), ventBlack);
  tray.position.set(0, 0.165, 0);
  const louvre = new T.MeshPhysicalMaterial({
    color: 0x111216,
    roughness: 0.31,
    specularIntensity: 0.17,
    side: T.DoubleSide,
  });
  const shadowBlack = new T.MeshBasicMaterial({ color: 0x030406, side: T.DoubleSide });
  function reveal(shape, s, deep) {
    const point = (u, r, inset) => {
      const p = shape.ring(u, r);
      return endPoint(front, s * p.x, p.y, inset);
    };
    const lip = (u, v) => point(u, 1.103 - 0.191 * v, 0.0006 - 0.0101 * v ** 4);
    patch(176, 16, lip, paint, (p, u, v) => endUV(front, p, s * shape.ring(u, 1.103 - 0.191 * v).x));
    patch(176, 8, (u, v) => point(u, 0.913 - 0.102 * v, -0.0095 - deep * v), ventBlack);
    patch(176, 10, (u, v) => point(u, 0.813 * v, -0.0095 - deep), shadowBlack);
  }
  reveal(centreIntake, 1, 0.068);
  for (const y of [0.235, 0.246, 0.257]) {
    curve((t) => endPoint(front, 0.31 * (2 * t - 1), y, -0.023), 0.002, black);
  }
  for (const s of [-1, 1]) {
    for (const axle of axles) {
      // Wheel wells and rolled arch lips
      const radius = tyreRadius(axleInfo(axle));
      const arch = (t) => axle + (radius + 0.061) * (2 * t - 1);
      line(
        samples(120, (t) => surface(arch(t), 2 * s, -0.004)),
        0.004,
        black,
      );
      patch(160, 2, (u, v) => surface(arch(u), 2 * s).add(V(0, -0.004, -s * v * 0.32)), ventBlack);
      // Moulded liner and the trailing edge of the undertray behind the tyre.
      patch(
        116,
        4,
        (u, v) => {
          const p = surface(arch(u), s * 2);
          return V(p.x, mix(0.106, p.y, v), s * 0.617);
        },
        ventBlack,
      );
      for (const d of [-1, 1]) {
        const p = surface(arch(d < 0 ? 0 : 1), s * 2);
        // A short rubber spat returns under the sill at each edge of the arch.
        patch(
          24,
          12,
          (u, v) =>
            V(
              p.x + d * (0.006 + u * 0.028) - d * 0.011 * v,
              mix(p.y + 0.046, 0.14 + 0.01 * u, v),
              p.z + s * (0.004 - 0.016 * u - 0.007 * v + 0.002 * sin(pi * v)),
            ),
          rubber,
        );
        patch(
          8,
          12,
          (u, v) =>
            V(p.x - 0.008 * d, mix(0.11, radius + 0.044, v), s * mix(0.584, Math.abs(p.z) - 0.009, u)),
          ventBlack,
        );
      }
    }
    const sillPoint = (t) =>
      mix(axles[0] + tyreRadius(spec.front) + 0.061, axles[1] - tyreRadius(spec.rear) - 0.061, t);
    curve((t) => surface(sillPoint(t), s * 1.997, -0.007), 0.006, black);
    patch(82, 6, (u, v) => surface(sillPoint(u), 2 * s).add(V(0, -0.003, -s * v * 0.178)), black);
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
      [-0.685, 0.793],
      [-0.753, 0.926],
      [-0.782, 1.02],
      [-0.79, 1.333],
      [-0.77, 1.703],
      [-0.754, 1.792],
      [-0.66, 1.801],
      [0.131, 1.815],
      [0.241, 1.757],
      [0.367, 1.516],
      [0.492, 1.167],
      [0.513, 1.013],
      [0.495, 0.907],
      [0.451, 0.823],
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
      [2.099, 0.576],
      [2.11, 0.521],
      [2.113, 0.298],
      [2.113, 0],
    ]);
    // A shallow swage in the skin catches light around the finger pocket.
    // Keep the pull above the concavity, with a larger boss at the lock end.
    const handle = (u, v, h) => {
      const x = 0.353 + u * 0.116;
      const y = 0.696 + 0.045 * v + 0.004 * u;
      const p = sidePoint(x, y, s);
      if (h !== undefined) p.z += s * (pocket(x, y) + h);
      return p;
    };
    function grip(t, r = 1) {
      const a = 2 * pi * t;
      const u = Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.84;
      const v = Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.84;
      return handle(r * u, r * v * (1 + 0.06 * u));
    }
    patch(88, 16, (u, v) => grip(u, 0.84 * v).add(V(0, 0, 0.0018 * s)), black);
    curve((t) => grip(t, 0.958), 0.0025, black);
    curve((t) => grip(t, 1.04), 0.0015, trim);
    patch(
      68,
      22,
      (u, v) => {
        const a = v * 2 * pi,
          w = 2 * u - 1;
        const k = Math.sqrt(Math.max(0, 1 - w ** 6));
        const boss = smooth(u, 0.66, 0.92);
        return handle(w * 0.966, 0.157 + k * (0.36 + 0.18 * boss) * cos(a), 0.001 + k * 0.021 * sin(a));
      },
      paint,
    );
    curve((t) => handle(-0.81 + 1.25 * t, -0.135, 0.012), 0.0014, chrome);
    if (s < 0) oval(handle(0.676, 0.18, 0.021), [0.008, 0.008, 0.002], trim);
    // A flared painted surround leads into a silver frame and four blades.
    const port = (u, r, offset) => {
      const p = sideDuct.ring(u, r);
      return sidePoint(p.x, p.y, s, offset);
    };
    patch(
      136,
      14,
      (u, v) => port(u, 1.119 - 0.175 * v, 0.0006 - 0.013 * v ** 3),
      paint,
      (p) => [p.x, -p.z - s * (shoulder(p.x) - p.y)],
    );
    patch(136, 8, (u, v) => port(u, 0.951 - v * 0.062, -0.011 - v * 0.057), ventBlack);
    patch(136, 3, (u, v) => port(u, 0.89 * v, -0.068), shadowBlack);
    // A rolled satin lip blends into a dark, deeply recessed throat.
    patch(136, 18, (u, v) => port(u, 0.99 - 0.115 * v, -0.002 - 0.028 * v * v), alloy);
    curve((t) => port(t, 0.99, -0.001), 0.0045, chrome);
    const blades = [
      [0.515, 0.731, 0.614],
      [0.493, 0.689, 0.565],
      [0.466, 0.644, 0.518],
      [0.443, 0.59, 0.471],
    ];
    for (const [start, end, height] of blades) {
      patch(
        32,
        20,
        (u, v) => {
          const a = 2 * pi * v;
          const thickness = 0.0074 + 0.002 * sin(pi * u);
          return sidePoint(
            mix(start, end, u),
            height + thickness * sin(a) - 0.004 * u - 0.005 * cos(a),
            s,
            -0.03 + 0.025 * cos(a) + 0.002 * sin(pi * u),
          );
        },
        alloy,
      );
    }
    // The front wing repeater sits in the seam running out from the headlamp.
    const repeater = [
      [-1.754, 0.561],
      [-1.72, 0.579],
      [-1.537, 0.576],
      [-1.529, 0.57],
      [-1.553, 0.539],
      [-1.73, 0.54],
    ];
    inset(repeater, (x, y) => sidePoint(x, y, s, 0.004), white, trim, 0.003);
    for (let i = 0; i < 13; i++) {
      const x = -1.715 + i * 0.013;
      curve(
        (t) => sidePoint(x + 0.003 * t, 0.543 + 0.03 * t, s, 0.0055),
        0.0017,
        i % 4 ? reflector : chrome,
      );
    }
    oval(sidePoint(-1.566, 0.557, s, 0.006), [0.005, 0.011, 0.002], material(0xc27939, 0.45, 0.25));
    line(
      [
        surface(-2.036, 0.885 * s, 0.003),
        surface(-1.982, 0.96 * s, 0.003),
        sidePoint(-1.916, 0.592, s, 0.003),
        sidePoint(-1.732, 0.579, s, 0.002),
        sidePoint(-1.529, 0.578, s, 0.002),
      ],
      0.0018,
      black,
    );
    if (s < 0) {
      // Right-hand front wing fuel filler.
      const fuel = (t) =>
        surface(-1.022 + 0.102 * cos(t * 2 * pi), s * (0.932 + 0.055 * sin(2 * pi * t)), 0.0015);
      curve(fuel, 0.0021, black);
    }
  }
  // Glasshouse. Keep the header and painted A-pillars with the car when
  // the fabric top is lowered. The panes sit inside their weather seals.
  function wind(u, v) {
    const q = 2 * u - 1;
    return V(
      mix(-0.917 + 0.179 * q * q, -0.278 + 0.069 * q * q, v) - 0.017 * sin(v * pi),
      mix(0.814 + 0.029 * q * q, 1.245 - 0.061 * q * q, v) + 0.016 * sin(pi * v),
      q * mix(0.69, 0.619, v),
    );
  }
  const softTop = new T.Group();
  car.add(softTop);
  function pane(tint, opacity) {
    const mat = material(tint, 0.74, 0.066);
    Object.assign(mat, { transparent: true, opacity, depthWrite: false, forceSinglePass: true });
    // Increase reflections at grazing angles but leave the red seats visible.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float viewCos=abs(dot(normal,normalize(vViewPosition)));
        diffuseColor.a=mix(diffuseColor.a,0.96,pow(1.0-viewCos,2.0));
        #include <opaque_fragment>
      `,
      );
      reflectSky(shader, true);
    };
    return mat;
  }
  const clearGlass = pane(0x82949a, 0.276);
  const tintedGlass = pane(0x606970, 0.83);
  const windscreen = pane(0x62717e, 0.561);
  const backGlass = pane(0x707b80, 0.77);
  const screen = patch(120, 52, wind, windscreen);
  patch(96, 4, (u, v) => wind(u, 0.049 * v), black);
  patch(96, 6, (u, v) => wind(u, 1 - 0.065 * v), black);
  curve((t) => wind(t, 0), 0.014, black);
  curve((t) => wind(0.006 + 0.988 * t, 1), 0.024, black);
  curve((t) => wind(0.009 + 0.982 * t, 1).add(V(0.014, -0.011, 0)), 0.018, black);
  curve((t) => wind(0.005 + 0.99 * t, 1).add(V(-0.013, 0.011, 0)), 0.014, paint);
  // Stations through the tensioned soft top. The window opening has its own
  // edge coordinates, allowing the rear side of the window to be upright.
  const roofRows = [
    // station, centre x/y, half-width, side rail x/y
    [0, -0.278, 1.247, 0.619, -0.209, 1.184],
    [0.115, -0.116, 1.278, 0.629, -0.086, 1.219],
    [0.24, 0.077, 1.288, 0.639, 0.055, 1.231],
    [0.362, 0.253, spec.height - 0.0018, 0.649, 0.201, 1.226],
    [0.45, 0.415, 1.2882, 0.659, 0.314, 1.209],
    [0.542, 0.575, 1.278, 0.672, 0.408, 1.165],
    [0.61, 0.675, 1.254, 0.681, 0.451, 1.097],
    [0.65, 0.729, 1.232, 0.686, 0.46, 1.029],
    [0.722, 0.833, 1.161, 0.694, 0.501, 0.963],
    [0.848, 0.986, 1.031, 0.704, 0.71, 0.914],
    [1, 1.115, 0.894, 0.713, 0.925, 0.875],
  ];
  function roof(u, v) {
    const q = 2 * u - 1,
      a = Math.abs(q);
    const [, x, y, w, rail, h] = profile(roofRows, v);
    return V(
      mix(x, rail, 0.501 * a * a + 0.499 * a ** 6),
      mix(y, h, 0.29 * a * a + 0.71 * a ** 7),
      q * w,
    );
  }
  // A fine woven bump map catches the soft boxes without tinting the fabric.
  const weave = new Uint8Array(256 * 256);
  let seed = 987;
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      weave[j * 256 + i] = 72 + ((i + j) % 2) * 36 + (seed >>> 25);
    }
  const texture = new T.DataTexture(weave, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  cloth.bumpMap = texture;
  cloth.bumpScale = 0.00046;
  const backlight = duct(
    [
      [0.171, 0.728],
      [0.196, 0.682],
      [0.27, 0.664],
      [0.5, 0.66],
      [0.73, 0.664],
      [0.804, 0.682],
      [0.829, 0.728],
      [0.851, 0.851],
      [0.838, 0.894],
      [0.785, 0.915],
      [0.5, 0.921],
      [0.215, 0.915],
      [0.162, 0.894],
      [0.149, 0.851],
    ],
    0.5,
    0.792,
  );
  softTop.add(
    patch(184, 140, roof, cloth, undefined, (i, j) =>
      backlight.inside((i - 0.5) / 184, (j - 0.5) / 140),
    ),
  );
  function rearPane(t, r) {
    const p = backlight.ring(t, r);
    return roof(p.x, p.y);
  }
  softTop.add(patch(156, 52, (u, v) => rearPane(u, v), backGlass));
  softTop.add(patch(156, 8, (u, v) => rearPane(u, 0.977 + v * 0.124).add(V(0.002, 0.002, 0)), black));
  softTop.add(curve((t) => rearPane(t, 1.078), 0.005, cloth));
  const heater = new T.MeshBasicMaterial({
    color: 0x292628,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
  });
  for (let i = 0; i < 9; i++) {
    const v = 0.698 + 0.023 * i;
    const span = 0.307 + 0.013 * sin((pi * i) / 8);
    softTop.add(
      curve((t) => roof(0.5 + span * (2 * t - 1), v).add(V(0.0018, 0.0018, 0)), 0.00075, heater),
    );
  }
  const piping = material(0x171718, 0.01, 0.86);
  for (const v of [0.04, 0.427, 0.605, 0.985]) {
    softTop.add(curve((t) => roof(t, v), 0.0026, piping));
  }
  const pillars = [];
  const stripePillars = racingMaterial(paint, true);
  stripePillars.color.set(0x101115);
  car.userData.setRaceTrim = (enabled) => {
    for (const pillar of pillars) {
      pillar.userData.baseMaterial ??= pillar.material;
      pillar.material = enabled ? stripePillars : pillar.userData.baseMaterial;
    }
  };
  for (const edge of [0, 1]) {
    const s = edge * 2 - 1;
    const sideRail = (t) => roof(edge, t * 0.65);
    softTop.add(curve((t) => roof(0.5 + s * (0.469 - 0.058 * t), t), 0.0022, piping));
    // Two stitched welts on the canvas frame the narrower rubber glass channel.
    softTop.add(curve((t) => sideRail(t).add(V(0, 0.008, 0)), 0.016, cloth));
    const seal = (t) => sideRail(t).add(V(-0.007 * smooth(t, 0.73, 1), -0.009, s * 0.001));
    softTop.add(curve(seal, 0.0105, rubber));
    softTop.add(curve((t) => seal(t).add(V(0, -0.006, s * 0.007)), 0.003, black));
    const aPillar = curve((t) => wind(edge, t).add(V(-0.003, 0.003, s * 0.007)), 0.028, paint);
    const joint = oval(wind(edge, 1).add(V(-0.002, 0.003, s * 0.004)), [0.028, 0.026, 0.027], black);
    joint.rotation.z = 0.53;
    pillars.push(aPillar);
    patch(56, 4, (t, v) => wind(edge - s * 0.019 * v, t), black);
    curve((t) => wind(edge, t).add(V(0.018, -0.006, s * 0.009)), 0.015, black);
    const backCorner = V(0.453, 0.878, s * 0.715);
    function windowPane(u, v) {
      const p = sideRail(u).lerp(backCorner, v);
      const deviation = wind(edge, 1 - v).sub(sideRail(0).lerp(backCorner, v));
      p.addScaledVector(deviation, 1 - u);
      p.z += s * (sin(pi * u) * v * 0.023 + sin(pi * v) * 0.007 * u);
      p.y -= 0.003 * sin(pi * u) * v;
      return p;
    }
    softTop.add(
      patch(92, 42, windowPane, tintedGlass, undefined, (i, j) => {
        const v = (j - 0.5) / 42;
        return v > 0.694 && (i - 0.5) / 92 < (0.137 * (v - 0.694)) / 0.306;
      }),
    );
    softTop.add(curve((t) => windowPane(1, t).add(V(0.008, 0, 0)), 0.016, cloth));
    softTop.add(curve((t) => windowPane(1, t).add(V(-0.009, 0, s * 0.001)), 0.0105, rubber));
    curve((t) => windowPane(t, 1), 0.013, black);
    curve((t) => windowPane(t, 1).add(V(0, -0.004, s * 0.012)), 0.003, trim);
    const quarter = (u, v) => {
      const t = 0.65 + 0.35 * u;
      const anchor = roof(edge, t);
      const base = V(mix(0.453, 0.925, u), 0.878 + 0.026 * sin(pi * u), s * mix(0.715, 0.713, u));
      // Follow the roof tangent through the crease. A straight ruled panel
      // here catches a hard triangular shadow next to the window.
      const tangent = anchor
        .clone()
        .sub(roof(edge - s * 0.004, t))
        .normalize();
      const mid = anchor.clone().addScaledVector(tangent, 0.39 * anchor.distanceTo(base));
      return anchor.lerp(mid, v).lerp(mid.lerp(base, v), v);
    };
    softTop.add(patch(68, 24, quarter, cloth));
    curve((t) => quarter(t, 1), 0.008, black);
    // Fixed triangular quarter window and the mirror plinth.
    const post = (t) => wind(edge, 0.306).lerp(windowPane(0.137, 1), t);
    curve(post, 0.007, black);
    patch(28, 14, (u, v) => wind(edge, 0.306 * u).lerp(windowPane(u * 0.137, 1), v), tintedGlass);
    patch(
      28,
      14,
      (u, v) =>
        wind(edge, 0.16 * u)
          .lerp(windowPane(u * 0.143, 1), v)
          .add(V(0, 0, 0.006 * s)),
      black,
    );
    // The wide foot of the mirror grows out of the window ledge. A
    // tapered stalk and a rubber base support the inner end of the shell.
    const mount = (t, v) => {
      const a = 2 * pi * t;
      return V(
        mix(-0.414, -0.481, v) + (0.082 - 0.043 * v) * cos(a) - 0.014 * sin(pi * v),
        0.802 + 0.126 * v + (0.027 - 0.007 * v) * sin(a) - 0.009 * cos(a) - 0.014 * sin(pi * v),
        s * (0.786 + 0.1 * v + 0.034 * sin(a) - 0.012 * cos(a) + 0.027 * sin(pi * v)),
      );
    };
    patch(64, 24, mount, paint);
    patch(60, 6, (u, v) => mount(u, v * 0.26).add(V(0.001, 0.002, s * 0.002)), black);
    // Asymmetric teardrop mirror cap and a recessed rear-facing glass.
    const mirrorRadius = 0.106;
    function mirror(t, r, depth) {
      const a = t * 2 * pi,
        q = cos(a) * r,
        rise = sin(a) * r;
      return V(
        -0.371 + 0.034 * q - depth,
        0.951 + 0.008 * q + 0.072 * rise + 0.012 * rise ** 2 + 0.016 * q * rise,
        s * (spec.mirrorSpan / 2 - mirrorRadius + q * mirrorRadius),
      );
    }
    patch(88, 32, (u, v) => mirror(u, sin((v * pi) / 2), 0.15 * cos((v * pi) / 2)), paint);
    curve((t) => mirror(t, 0.974, 0.008), 0.0026, black);
    patch(88, 10, (u, v) => mirror(u, 1 - v * 0.146, -0.008 * sin(v * pi)), black);
    patch(88, 20, (u, v) => mirror(u, v * 0.862, 0.002 - 0.004 * (1 - v * v)), lens);
    curve((t) => mirror(t, 0.87, -0.001), 0.0021, trim);
  }
  const crest = boxsterCrest();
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
    crest,
    lens,
  });
  cabin.add(...car.children.slice(start));
  car.add(cabin);
  car.userData.setRoofOpen = (open) => {
    softTop.visible = !open;
    screen.material = open ? clearGlass : windscreen;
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
    const insetFace = patch(144, 20, outline, mat);
    if (mat.map) {
      const geo = insetFace.geometry;
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox,
        { position, uv } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        const z = (position.getZ(i) - min.z) / (max.z - min.z);
        uv.setXY(i, z, (position.getY(i) - min.y) / (max.y - min.y));
      }
    }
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
  // Moulded reflector facets under the red and clear sections of the rear
  // lamps. A repeated prismatic surface breaks up the reflections at close range.
  function reflectorSheet(redLens) {
    const tile = document.createElement('canvas');
    tile.width = 1024;
    tile.height = 256;
    const c = tile.getContext('2d');
    const fill = c.createLinearGradient(0, 0, 0, tile.height);
    const stops = redLens
      ? ['#8a0812', '#ec1e24', '#ff222c', '#cb0b14', '#740713']
      : ['#464551', '#d0c9c5', '#98928f', '#efece9', '#484043'];
    stops.forEach((color, i) => fill.addColorStop(i / 4, color));
    c.fillStyle = fill;
    c.fillRect(0, 0, tile.width, tile.height);
    const pitch = redLens ? 55 : 13;
    for (let y = 0; y < 256; y += pitch)
      for (let x = 0; x < 1024; x += pitch) {
        const g = c.createRadialGradient(
          x + pitch * 0.52,
          y + pitch * 0.46,
          0,
          x + pitch * 0.5,
          y + pitch * 0.5,
          pitch * 0.57,
        );
        g.addColorStop(0, redLens ? '#ff948556' : '#ffffffb0');
        g.addColorStop(0.38, redLens ? '#ec1a2550' : '#ffffff07');
        g.addColorStop(0.68, redLens ? '#76000a40' : '#0c091760');
        g.addColorStop(1, redLens ? '#66081555' : '#11081655');
        c.fillStyle = g;
        c.fillRect(x, y, pitch - 1, pitch - 1);
        c.fillStyle = redLens ? '#ff786655' : '#ffffff66';
        c.fillRect(x, y + pitch * 0.73, pitch, 1.5);
      }
    const mat = new T.MeshPhysicalMaterial({
      map: new T.CanvasTexture(tile),
      color: 0xffffff,
      metalness: redLens ? 0.18 : 0.47,
      clearcoat: 0.73,
      clearcoatRoughness: 0.09,
      roughness: 0.27,
      side: T.DoubleSide,
      emissive: redLens ? 0x95070f : 0x8e8888,
    });
    mat.map.colorSpace = T.SRGBColorSpace;
    return mat;
  }
  const ruby = reflectorSheet(true),
    prism = reflectorSheet(false);
  // The position lights, dipped beams and rear clusters illuminate at night.
  // Reverse lights and the high brake strip stay off on a parked car.
  const reverseLens = prism.clone(),
    brakeLens = ruby.clone();
  car.userData.lamps = [];
  car.userData.lightsOn = (on) => {
    glass.emissive.setHex(on ? 0xd5eaff : 0);
    glass.emissiveIntensity = on ? 3 : 1;
    ruby.emissive.setHex(on ? 0xff0b04 : 0x95070f);
    ruby.emissiveIntensity = on ? 1.45 : 1;
    ruby.emissiveMap = on ? ruby.map : null;
    ruby.needsUpdate = true;
    prism.emissive.setHex(on ? 0xc9ddff : 0x8e8888);
    brakeLens.emissiveIntensity = reverseLens.emissiveIntensity = on ? 0.16 : 1;
  };
  const garnet = material(0x6e020b, 0.21, 0.2);
  // Upper and lower rim measurements on the curved rear quarter. Bow is the
  // convexity of the lens between those two edges, greatest above the bumper.
  const lampRows = [
    // station, top x,y,z, bottom x,y,z, bow
    [0, 2.023, 0.684, 0.536, 2.066, 0.551, 0.531, 0.004],
    [0.2, 1.949, 0.717, 0.62, 2.017, 0.552, 0.617, 0.019],
    [0.4, 1.848, 0.763, 0.705, 1.958, 0.554, 0.696, 0.029],
    [0.56, 1.76, 0.794, 0.772, 1.883, 0.557, 0.766, 0.032],
    [0.68, 1.712, 0.8, 0.813, 1.814, 0.569, 0.818, 0.025],
    [0.78, 1.676, 0.785, 0.86, 1.754, 0.601, 0.853, 0.015],
    [0.87, 1.633, 0.762, 0.884, 1.677, 0.641, 0.885, 0.008],
    [1, 1.551, 0.719, 0.892, 1.551, 0.719, 0.892, 0],
  ];
  const edges = lampRows[0].slice(1).map((_, k) => spline(lampRows, k + 1));
  for (const s of [-1, 1]) {
    function lensPoint(t, r = 1, h = 0) {
      const p = headlight.getPoint(t).lerp(lampCentre, 1 - r);
      return surface(p.x, s * p.y).add(V(-0.42 * h, h, 0));
    }
    patch(
      160,
      36,
      (u, v) => lensPoint(u, v, 0.004 - 0.086 * (1 - T.MathUtils.smoothstep(v, 0.68, 0.969))),
      alloy,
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
      const centre = surface(x, s * z).add(V(0.01, primary ? -0.011 : -0.017, 0));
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
      curve((t) => optic(t, 1, 0), 0.005, chrome);
      curve((t) => optic(t, 0.87, 0.001), 0.003, primary ? trim : reflector);
      patch(112, 32, (u, v) => optic(u, v, 0.019 * (1 - v * v)), primary ? glass : reflector);
      curve((t) => optic(t, 0.76, 0.008), 0.0017, reflector);
      if (primary) {
        car.userData.lamps.push({ type: 'beam', point: optic(0, 0, 0.061) });
        curve((t) => optic(t, 0.67, 0.011), 0.0016, chrome);
        curve((t) => optic(0.76 + 0.39 * t, 0.71, 0.011), 0.0011, light);
      } else oval(optic(0, 0, 0.02), [0.012, 0.012, 0.012], white);
    }
    projector(-1.777, 0.804, 0.135, 0.104, 0.059, true);
    projector(-2.002, 0.719, 0.088, 0.071, 0.038, false);
    // Fluted chrome reflector beneath the dipped-beam projector.
    patch(
      96,
      18,
      (u, v) => {
        const q = 0.778 + u * 0.122;
        const x = -2.074 + 0.106 * u ** 2 + v * (0.062 - 0.031 * u);
        return surface(x, s * q, -0.018 + 0.004 * sin(pi * v) + 0.001 * cos(26 * pi * u));
      },
      reflector,
    );
    curve((t) => surface(-2.055 + 0.096 * t * t, s * (0.765 + 0.126 * t), -0.011), 0.0025, alloy);
    reveal(radiator, s, 0.098);
    const bumper = (q, y, h = 0) => endPoint(front, s * q, y, h);
    // Two deep blades taper to the outer corner. A rounded leading edge
    // catches the studio strip light while the duct behind stays in shadow.
    for (const [q0, q1, y] of [
      [0.438, 0.911, 0.285],
      [0.452, 0.878, 0.244],
    ]) {
      patch(
        68,
        20,
        (u, v) => {
          const a = 2 * pi * v;
          const reach = 0.005 - 0.012 * u;
          return bumper(
            mix(q0, q1, u),
            y + 0.023 * u ** 1.65 + 0.0047 * sin(a),
            reach + 0.022 * (cos(a) - 1),
          );
        },
        louvre,
      );
    }
    const runningLight = [
      [0.478, 0.326],
      [0.529, 0.362],
      [0.582, 0.378],
      [0.735, 0.405],
      [0.855, 0.422],
      [0.901, 0.411],
      [0.914, 0.362],
      [0.882, 0.354],
      [0.676, 0.331],
      [0.542, 0.321],
    ];
    inset(runningLight, (u, v) => bumper(u, v, -0.007), prism, black, 0.005);
    inset(runningLight, (u, v) => bumper(u, v, -0.002), cover, chrome, 0.0018);
    car.userData.lamps.push({ type: 'running', point: bumper(0.72, 0.356, 0.015) });
    for (const q of [0.609, 0.668, 0.727, 0.786, 0.845]) {
      const y = 0.352 + (q - 0.6) * 0.143;
      curve(
        (t) => bumper(q + 0.018 * sin(t * 2 * pi), y + 0.02 * cos(t * 2 * pi), -0.002),
        0.0021,
        chrome,
      );
      const lamp = oval(bumper(q, y, -0.003), [0.007, 0.011, 0.013], reflector);
      lamp.rotation.y = -s * (0.45 + (q - 0.6) * 1.2);
    }
    curve((t) => bumper(0.514 + 0.386 * t, 0.325 + 0.034 * t ** 1.4, 0), 0.0024, light);
    curve((t) => bumper(0.57 + 0.007 * t, 0.323 + 0.054 * t, 0.001), 0.0027, trim);
    function tail(u, v, offset = 0) {
      const corner =
        0.046 * Math.max(0, (v - 0.82) / 0.18) ** 3 + 0.021 * Math.max(0, 1 - v / 0.098) ** 3;
      const t = mix(corner, 1, u);
      const [tx, ty, tz, bx, by, bz, bow] = edges.map((fn) => fn(t));
      const bulge = sin(pi * v) * (1.47 - v);
      return V(
        mix(tx, bx, v) + (bow * bulge + offset) * (1 - t ** 8),
        mix(ty, by, v),
        s * (mix(tz, bz, v) + 0.006 * bulge * sin(pi * t) + offset * t),
      );
    }
    patch(144, 56, tail, ruby);
    car.userData.lamps.push({ type: 'tail', point: tail(0.44, 0.36, 0.034) });
    // The return behind the rubber gasket closes the joint from every angle.
    for (const border of [(t) => tail(t, 0), (t) => tail(t, 1), (t) => tail(0, t)]) {
      patch(
        144,
        2,
        (u, v) => {
          const p = border(u);
          const turn = T.MathUtils.smoothstep(Math.abs(p.z), 0.76, 0.89);
          return p.add(V(-0.044 * v * (1 - turn), -0.015 * v * (1 - turn), -s * 0.027 * v));
        },
        garnet,
      );
      line(samples(100, border), 0.0041, black);
    }
    // The clear section follows the outer sweep of the red lens and has its
    // own narrow internal reflector seam.
    const reverse = (u, v) => {
      const t = 0.021 + 0.84 * u + 0.013 * (2 * v - 1) ** 6;
      const bottom = 0.916 - 0.034 * u ** 5;
      const bandWidth = (0.236 + 0.128 * u ** 3) * (1 - u ** 9);
      return tail(t, bottom - (1 - v) * bandWidth, 0.0021);
    };
    patch(128, 20, reverse, reverseLens);
    for (const v of [0, 1]) curve((t) => reverse(t, v), 0.0015, garnet);
    // The quarter-panel shut line runs into the leading tip of the tail lamp.
    line(
      [
        tail(1, 0),
        sidePoint(1.485, 0.685, s, 0.003),
        sidePoint(1.421, 0.65, s, 0.003),
        sidePoint(1.377, 0.636, s, 0.003),
      ],
      0.002,
      black,
    );
  }
  // The same enamel crest is used on the bonnet, wheel centres and horn pad.
  patch(26, 26, (u, v) => surface(-1.96 + 0.083 * v, (u - 0.5) * 0.077, 0.003), crest);
  for (const x of [front, rear]) {
    const dir = Math.sign(x);
    const plate = mesh(
      new T.BoxGeometry(0.006, 0.11, 0.48),
      x === front ? material(0xffffff, 0, 0.55) : material(0xffbf27),
    );
    plate.position.set(
      x === front ? -spec.length / 2 + 0.0035 : rear - 0.009,
      x === front ? 0.355 : 0.384,
      0,
    );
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
    (u, v) => surface(1.994 - v * 0.079, 0.215 - u * 0.43, 0.006),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(badge), transparent: true, side: T.DoubleSide }),
  );
  // The retractable spoiler is flush with the deck, below the script badge.
  curve((t) => surface(2.024 - 0.021 * (2 * t - 1) ** 2, 0.606 - t * 1.212, 0.002), 0.0027, black);
  // Folded hood cover and high-mounted brake light, set into the clamshell.
  curve((t) => surface(1.173 - 0.051 * (2 * t - 1) ** 4, 0.724 - t * 1.448, 0.002), 0.002, black);
  for (const s of [-1, 1]) {
    line(
      [
        surface(1.121, s * 0.724, 0.002),
        surface(1.068, s * 0.779, 0.002),
        surface(0.91, s * 0.799, 0.002),
        surface(0.703, s * 0.81, 0.002),
        surface(0.591, s * 0.802, 0.002),
      ],
      0.002,
      black,
    );
  }
  const brakeBar = (u, v) => {
    const q = (2 * u - 1) * (0.319 - 0.028 * v);
    return surface(
      1.137 + v * 0.066 - 0.038 * q * q,
      q,
      0.003 + 0.019 * sin(pi * v) * (1 - (2 * u - 1) ** 8),
    );
  };
  patch(80, 24, brakeBar, paint, (p) => [p.x, -p.z]);
  curve((t) => brakeBar(t, 0.76), 0.009, black);
  curve((t) => brakeBar(0.055 + 0.89 * t, 0.76).add(V(0.006, 0.003, 0)), 0.0053, brakeLens);
  // The two extraction slots follow the rolled lower lip of the bumper,
  // either side of a separate dark recess around the central tailpipe.
  patch(
    80,
    12,
    (u, v) => {
      const q = 0.36 * (u - 0.5);
      const p = end(rear, q, 1);
      return p.add(V(-0.134 * v, -0.052 * v, 0));
    },
    ventBlack,
  );
  for (const s of [-1, 1]) {
    const diffuser = (u, v) => {
      const q = 0.182 + u * 0.575;
      const h = valanceHeight(q) + 0.084 * v * Math.sqrt(1 - (2 * u - 1) ** 6);
      const p = endPoint(rear, s * q, h, 0.003);
      return p.add(V(0.005 * sin(pi * v), -0.002, 0));
    };
    patch(96, 24, diffuser, ventBlack);
    curve((t) => diffuser(t, 1), 0.005, louvre);
    for (const t of [0.22, 0.5, 0.78]) {
      patch(
        20,
        14,
        (u, v) => {
          const p = diffuser(t + 0.012 * cos(2 * pi * u), v * 0.93);
          return p.add(V(0.014 * sin(2 * pi * u) + 0.012 * (1 - v), -0.006 * (1 - v), 0));
        },
        black,
      );
    }
    for (const q of [0.452, 0.868]) {
      const sensor = (t, r = 1) =>
        endPoint(
          rear,
          s * (q + 0.012 * r * cos(2 * pi * t)),
          0.426 + 0.012 * r * sin(2 * pi * t),
          0.0015,
        );
      curve((t) => sensor(t), 0.0011, black);
    }
  }
  // Rolled stainless lip with a recessed inner wall.
  function tailpipe(t, depth, r) {
    const a = t * 2 * pi;
    const component = (n) => Math.sign(n) * Math.abs(n) ** 0.72;
    return V(
      spec.length / 2 - depth,
      0.169 + 0.044 * r * component(sin(a)),
      (0.103 + 0.005 * sin(a)) * r * component(cos(a)),
    );
  }
  patch(144, 28, (u, v) => tailpipe(u, 0.007 * (1 - sin(v * pi)), 0.914 + 0.086 * cos(v * pi)), chrome);
  patch(144, 10, (u, v) => tailpipe(u, 0.007 + 0.122 * v, 1), chrome);
  patch(144, 12, (u, v) => tailpipe(u, 0.007 + 0.087 * v, 0.828), black);
  patch(144, 4, (u, v) => tailpipe(u, 0.067, v * 0.83), shadowBlack);

  createWheels({
    car,
    axles,
    axleInfo,
    tyreRadius,
    rimRadius,
    mesh,
    material,
    black,
    chrome,
    red,
    crest,
  });
  return car;
}

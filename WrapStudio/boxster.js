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
    const step = smooth(y, 0.141, 0.184) * (1 - smooth(y, 0.228, 0.282));
    const scallop = Math.exp(-(((y - 0.273) / 0.014) ** 2));
    return (
      0.007 * sin(depth * pi) -
      (0.05 + 0.02 * ends) * depth ** 2.3 +
      rocker * (0.021 * step - 0.0035 * scallop) +
      rearBlend(x) * (0.014 * smooth(y, 0.196, 0.253) * (1 - smooth(y, 0.269, 0.297)))
    );
  }
  function pocket(x, y) {
    const u = (x - 0.353) / 0.116;
    const v = (y - 0.696 - 0.004 * u) / 0.045;
    // The bowl opens out under the grip, with a solid pad at either end.
    const radius = Math.abs(u) ** 2.55 + Math.abs(v) ** 2.55;
    return 0.024 * (1 - smooth(radius, 0.13, 0.966)) * (1 - 0.48 * smooth(Math.abs(u), 0.5, 0.88));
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
      // Ease the stamping into the wing with continuous curvature at the
      // inner flat and the shoulder to avoid a hard ring in the reflections.
      const lip = 1 - T.MathUtils.smootherstep(d, 0.008, 0.059);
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
  // Keep the two rigid axles 2.415 m apart. The original surface coordinates are
  // also the photo templates, so fit the vertices only when building 3D.
  const panelOffset = 0.115;
  const archCentres = axles.map((x) => x + panelOffset);
  // Estimated from the side profile. Moving both axles together reduces
  // the front overhang from 1,041 to 997 mm without scaling the body.
  const axleAdvance = 0.044;
  const fittedAxles = archCentres.map((x) => x - axleAdvance);
  car.userData.axles = fittedAxles.map((x) => ({ x, ...axleInfo(x) }));

  // Base section corrections in metres. Each row gives the longitudinal
  // station, centre lift, wing lift and the change at the belt line.
  const sections = [
    [-2.17, 0.068, 0.067, 0.068],
    [-1.91, 0.073, 0.056, 0.054],
    [-1.55, 0.077, 0.046, 0.046],
    [-1.21, 0.081, 0.039, 0.042],
    [-0.91, 0.077, 0.036, 0.036],
    [-0.61, 0.05, 0.02, 0.025],
    [-0.16, 0.027, 0.012, 0.017],
    [0.41, 0.014, 0.003, 0.009],
    [0.91, 0.034, 0.002, 0.013],
    [1.23, 0.039, 0.002, 0.019],
    [1.51, 0.034, 0.001, 0.025],
    [1.8, 0.032, 0.006, 0.036],
    [2.12, 0.043, 0.039, 0.049],
  ];
  const centreLift = spline(sections, 1, 0, 0),
    wingLift = spline(sections, 2, 0, 0),
    sideLift = spline(sections, 3, 0, 0);
  // The cabin is built in local space. Rear lenses already use fitted stations.
  let buildingTailLights = false;
  let buildingCabin = false;

  // Symmetric corrections from the full-car silhouettes. Warp the assembled
  // panels and their trim together, preserving the original wrap coordinates.
  function fitted(p) {
    if (buildingCabin) return p;
    if (!buildingTailLights) panelPoint(p);
    const { x, y } = p;
    const z = Math.abs(p.z);
    const wing = smooth(z, 0.25, 0.68);
    const lower = 1 - smooth(y, 0.29, 0.56);
    const nose = smooth(-x, 1.42, 1.93);
    const tail = smooth(x, 1.53, 1.99);
    const waist = smooth(y, 0.48, 0.79) * (1 - smooth(y, 0.84, 1.03));
    const spread = smooth(z, 0.15, 0.68) * (1 - smooth(z, 0.82, 0.9));
    let width = 0;

    // The bumper corners turn at different rates from the lower lips.
    // Leave the plate face and exhaust tip at the measured overall length.
    if (nose || tail) {
      const dx = nose ? -0.005 * wing - 0.012 * lower : 0.018 * wing + 0.01 * lower;
      p.x += (nose + tail) * dx * (1 - smooth(Math.abs(x), 2.025, 2.163));
      p.y += nose * mix(-0.014, -0.016, lower) + tail * mix(-0.012, 0.016, lower);
      width = nose * (0.005 + 0.016 * lower) - tail * (0.014 + 0.016 * lower);
    }

    // Roll the shoulders down into the doors, tighten the arch gaps and
    // bring the lower return inboard of the door skins.
    const frontWing = smooth(-x, 0.24, 1.04);
    const rearWing = smooth(x, 0.35, 1);
    const door = 1 - frontWing - rearWing;
    const middle = 1 - nose - tail;
    const station = archCentres[x < 0 ? 0 : 1];
    const arch = 1 - smooth(Math.abs(x - station), 0.28, 0.56);
    p.y -= middle * waist * (frontWing * mix(0.003, 0.015, wing) + rearWing * mix(-0.003, 0.014, wing));
    p.y -= arch * wing * smooth(y, 0.37, 0.63) * (1 - smooth(y, 0.68, 0.93)) * (x < 0 ? 0.011 : 0.008);
    width -= (0.009 * arch + 0.006 * door) * (1 - smooth(y, 0.75, 0.96));
    const rocker = lower * smooth(x, -0.99, -0.53) * (1 - smooth(x, 0.7, 1.14));
    const aftSill = smooth(x, -0.56, 0.24);
    p.y += mix(0.012, 0.021, aftSill) * rocker;
    width -= mix(0.002, 0.013, aftSill) * rocker;

    // Round the lower returns ahead of the front tyre and behind the rear
    // tyre. Blend the moulded spats into the return, clear of the tread.
    const end = Math.abs(x);
    const corner = smooth(end, 1.4, 1.71) * smooth(z, 0.46, 0.79);
    const skirt = 1 - smooth(y, 0.22, 0.5);
    const spat = smooth(end, 1.36, 1.54) * (1 - smooth(end, 1.7, 1.89));
    p.y += spat * wing * (1 - smooth(y, 0.18, 0.415)) * (x < 0 ? 0.024 : 0.032);
    p.y += corner * skirt * (x < 0 ? -0.006 : 0.009);
    const taper = x < 0 ? mix(-0.021, 0.005, skirt) : mix(-0.002, -0.021, skirt);
    p.z += Math.sign(p.z) * (width * spread + taper * corner * (1 - smooth(y, 0.54, 0.79)));

    // The sill rises just behind the front wheel, then levels out under
    // the door. Carry the same contour into the adjacent arch liners.
    if (p.y < 0.37) {
      const base = 1 - smooth(p.y, 0.175, 0.37);
      const sill = smooth(x, -1.1, -0.94) * (1 - smooth(x, 0.85, 1.04));
      const lift = mix(0.014, -0.004, smooth(x, -0.66, -0.31)) + 0.009 * smooth(x, 0.23, 0.69);
      p.y += base * (sill * lift - 0.019 * smooth(-x, 1.7, 1.98));
      p.z -= Math.sign(p.z) * base * sill * smooth(z, 0.45, 0.78) * 0.005;
      if (x > 1.4) {
        const rearEdge = smooth(x, 1.4, 1.56) * smooth(z, 0.35, 0.73);
        p.y +=
          base *
          (0.011 * rearEdge * (1 - smooth(x, 1.65, 1.81)) -
            0.009 * smooth(x, 1.65, 1.9) * smooth(z, 0.36, 0.55));
        p.z -= Math.sign(p.z) * 0.004 * base * rearEdge;
      }
    }

    // Shape the header, roof rails and rear canvas without lowering the crown.
    if (y > 0.77) {
      const roof = smooth(y, 0.84, 1.2);
      const aft = smooth(x, 0.21, 0.8);
      const rail = smooth(z, 0.23, 0.62);
      const mirror =
        smooth(z, 0.72, 0.865) * smooth(y, 0.77, 0.9) * (1 - smooth(Math.abs(x + 0.3), 0.23, 0.46));
      p.x += roof * mix(0.012, -0.022, aft) + 0.016 * mirror;
      p.y -= 0.008 * mirror + roof * (0.009 * rail + 0.005 * aft) * (1 - smooth(y, 1.23, 1.29));
      p.z -= Math.sign(p.z) * 0.011 * roof * rail * (1 - smooth(z, 0.72, 0.84));
    }

    // Move the openings and liners with the wheels. Blend the displacement
    // into the surrounding panels, leaving the centre of the car untouched.
    const archZone = 1 - smooth(Math.abs(p.x - station), 0.39, 0.67);
    const side = smooth(z, 0.31, 0.59) * (1 - smooth(y, 0.78, 0.88));
    p.x -= axleAdvance * side * archZone;

    // The bonnet rolls down between the two lamps. Sweep its leading
    // edge back but keep the centre grille and plate at full length.
    if (p.x < -1.43) {
      const forward = -p.x;
      const lead = smooth(forward, 1.43, 1.95);
      const outer = smooth(z, 0.16, 0.55);
      const crown = smooth(p.y, 0.441, 0.639);
      const lip = 1 - smooth(p.y, 0.215, 0.296);
      const tip = smooth(forward, 1.91, 2.17);
      // Round the front corner across the join between the end and side panels.
      // Work in physical coordinates because the two panels have different UV scales.
      if (p.y < 0.63 && z > 0.62 && forward > 1.568 && forward < 1.94) {
        const edge = smooth(z, 0.62, 0.75);
        const blend = smooth(forward, 1.592, 1.662) * (1 - smooth(forward, 1.711, 1.808));
        const t = forward - 1.61;
        const halfWidth = 0.858 - 0.186 * t - 1.7 * t * t;
        const tuck =
          0.045 * (1 - smooth(p.y, 0.143, 0.34)) +
          (0.006 + 0.033 * smooth(t, 0.015, 0.15)) * smooth(p.y, 0.38, 0.608);
        const sideWidth = mix(Math.abs(p.z), halfWidth - tuck, edge * blend * (1 - smooth(p.y, 0.527, 0.63)));
        // Run the rolled edge below the radiator out to the arch.
        const roll = smooth(forward, 1.568, 1.713) * (1 - smooth(forward, 1.802, 1.94));
        const height = p.y - 0.229 + 0.013 * smooth(forward, 1.61, 1.85);
        const ridge = 0.02 * Math.exp(-((height / 0.029) ** 2));
        const recess = 0.007 * Math.exp(-(((height - 0.042) / 0.042) ** 2));
        p.z = Math.sign(p.z) * (sideWidth + edge * roll * (ridge - recess));
      }
      // Keep the wing crown high over the short, swept rear edge of the headlamp.
      const brow = smooth(forward, 1.43, 1.62) * (1 - smooth(forward, 1.62, 1.87));
      p.y += 0.012 * brow * smooth(z, 0.42, 0.64) * smooth(p.y, 0.59, 0.73);
      const inset = 0.071 - 0.022 * outer - 0.049 * tip;
      p.x += mix(0.01 * lead * lip, lead * inset, crown);
      p.y -= lead * (0.011 + 0.008 * tip + 0.012 * outer) * smooth(p.y, 0.46, 0.633);
    }
    return p;
  }

  function panelPoint(p) {
    const { x, y } = p,
      z = Math.abs(p.z);
    const nose = smooth(-x, 1.59, 2.16),
      tail = smooth(x, 1.545, 2.11);
    const wing = mix(wingLift(x), sideLift(x), smooth(z, 0.7, 0.875));
    const upper = mix(centreLift(x), wing, smooth(z, 0.27, 0.69));
    const lower =
      (0.042 + 0.046 * smooth(y, 0.16, 0.36)) * smooth(-x, 1.57, 1.93) + 0.108 * smooth(x, 1.53, 1.89);
    const blend = smooth(y, 0.44, 0.83);
    p.y += mix(lower, upper, blend) * (1 - smooth(y, 0.86, 1.22));
    p.x += panelOffset * (1 - nose - tail) + 0.021 * smooth(x, -1.28, -0.61) * (1 - smooth(x, 1.02, 1.47));
    // Blend the lip into the bonnet and pull the intake corners forward.
    if (x < -1.53) {
      p.y -= 0.021 * nose * smooth(y, 0.392, 0.519) * (1 - smooth(y, 0.519, 0.69));
      p.x -= 0.037 * smooth(-x, 1.53, 1.9) * smooth(z, 0.49, 0.79) * (1 - smooth(y, 0.44, 0.68));
    }
    // A full lower bumper under a narrower shoulder. Use the same turn
    // through the corners for the lamp cover, gasket and adjoining panels.
    if (x > 1.44) {
      const shoulder = smooth(x, 1.46, 1.84) * smooth(z, 0.12, 0.535);
      const corner = smooth(x, 1.55, 1.83) * smooth(z, 0.18, 0.62);
      const skirt = corner * (1 - smooth(y, 0.29, 0.54));
      p.z -= Math.sign(p.z) * 0.057 * shoulder * smooth(y, 0.39, 0.64);
      p.x += 0.046 * skirt - 0.012 * corner * smooth(y, 0.51, 0.7);
      p.y += 0.034 * shoulder * smooth(y, 0.4, 0.55) * (1 - smooth(y, 0.55, 0.736)) - 0.03 * skirt;
    }
    return p;
  }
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
      sheen: 0.374,
      sheenColor: 0x9696a2,
      sheenRoughness: 0.86,
    }),
    trim = material(0x232730, 0.28, 0.31);
  const chrome = material(0xb9c0c8, 0.84, 0.19),
    alloy = material(0xb1b7c0, 0.65, 0.26);
  const glass = material(0x667e8e, 0.4, 0.1),
    lens = material(0x455869, 0.52, 0.14);
  const red = material(0xf00a15, 0.16, 0.24),
    white = material(0xe1ebf0, 0.35, 0.18);
  red.emissive.setHex(0x790306);
  const reflector = material(0xe5e9ef, 0.69, 0.177);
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
    obj.position.copy(fitted(pos.clone()));
    obj.scale.set(...size);
    return obj;
  }
  function line(points, r, mat, closed = false, parent) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => fitted(p.clone())),
      closed,
    );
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
    const vertex = new T.Vector3();
    let cursor = 0;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny,
          p = point(u, v);
        const k = j * (nx + 1) + i;
        fitted(vertex.copy(p)).toArray(xyz, 3 * k);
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
  // Share the fitted lamp outline between the wing cut-out, cover and seal.
  const headlight = new T.CatmullRomCurve3(
    [
      V(-2.075, 0.7, 0),
      V(-2.035, 0.599, 0),
      V(-1.946, 0.556, 0),
      V(-1.759, 0.632, 0),
      V(-1.639, 0.734, 0),
      V(-1.628, 0.859, 0),
      V(-1.725, 0.909, 0),
      V(-1.884, 0.917, 0),
      V(-2.018, 0.898, 0),
      V(-2.078, 0.815, 0),
    ],
    true,
  );
  const lampCentre = V(-1.835, 0.754, 0);
  const opening = headlight.getPoints(96).map((p) => p.lerp(lampCentre, 0.063));
  function insideLamp(x, q) {
    if (x < -2.1 || x > -1.55 || q < 0.53 || q > 0.96) return false;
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
      [0.733, 0.65],
      [0.733, 0.619],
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
      const width = 0.325 + (y - 0.372) * 0.281;
      const dx = Math.abs(p.z) - width + 0.032,
        dy = Math.abs(y - 0.378) - 0.065;
      const distance = Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
      p.x -= 0.074 * (1 - smooth(distance, -0.01, 0.036));
      // Carry the lower lip forward over the exhaust surround.
      p.x += 0.018 * (1 - smooth(y, 0.2, 0.3)) * (1 - smooth(Math.abs(q), 0.15, 0.46));
    }
    return p;
  }
  function valanceHeight(q) {
    const z = Math.abs(q);
    return 0.157 + 0.034 * smooth(z, 0.64, 1) + 0.064 * (1 - smooth(z, 0.109, 0.216));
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
      [0.432, 0.266],
      [0.46, 0.319],
      [0.53, 0.369],
      [0.682, 0.403],
      [0.811, 0.421],
      [0.85, 0.411],
      [0.875, 0.374],
      [0.868, 0.31],
      [0.832, 0.269],
      [0.774, 0.245],
      [0.66, 0.231],
      [0.503, 0.23],
      [0.45, 0.242],
    ],
    0.646,
    0.316,
  );
  const centreIntake = duct(
    [
      [-0.381, 0.234],
      [-0.35, 0.259],
      [-0.234, 0.265],
      [0, 0.263],
      [0.234, 0.265],
      [0.35, 0.259],
      [0.381, 0.234],
      [0.349, 0.226],
      [0, 0.226],
      [-0.349, 0.226],
    ],
    0,
    0.245,
  );
  // Extra samples for the tight return around the lip and registration recess.
  const resolution = 2;
  function frontHole(i, j) {
    const steps = (ny * resolution) / 4;
    const q = Math.abs((i - 0.5) / steps - 1);
    const y = mix(surface(front, q).y, sill(front), (j - 0.5) / steps);
    return radiator.inside(q, y) || centreIntake.inside(q, y);
  }
  for (const x of [front, rear]) {
    const across = (ny / 2) * resolution;
    const stride = across + 1;
    const bumper = patch(
      across,
      (ny / 4) * resolution,
      (u, v) => end(x, u * 2 - 1, v),
      paint,
      (p, u) => endUV(x, p, u * 2 - 1),
      x === front ? frontHole : undefined,
    );
    // Roll the panel edge across the UV seam. Each pair of coincident vertices
    // shares a tangent, with a short transition into each adjacent panel.
    const skin = body.geometry.attributes.normal,
      cap = bumper.geometry.attributes.normal;
    const blendDepth = (x === front ? 3 : 6) * resolution;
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
      const sideRow = Math.floor(k / stride);
      smoothEdge(cap, k, capStep, sideRow ? Math.min(blendDepth, sideRow) : blendDepth, sign);
    };
    for (let i = 0; i <= ny / 2; i++) blend(ny / 4 + i, i * resolution, stride);
    for (let i = 1; i <= ny / 4; i++) {
      blend(ny / 4 - i, i * resolution * stride, 1);
      blend((3 * ny) / 4 + i, i * resolution * stride + across, -1);
    }
    if (resolution === 2) {
      // Match midpoints to the neighbouring panel so its outline and
      // normal stay continuous across both sides of the UV seam.
      const { position } = bumper.geometry.attributes;
      function midpoint(k, delta, inward, depth) {
        for (let n = 0; n < depth; n++, k += inward) {
          const interpolate = (attribute) => {
            const a = V().fromBufferAttribute(attribute, k - delta);
            const b = V().fromBufferAttribute(attribute, k + delta);
            a.lerp(b, 0.5);
            if (attribute === cap) a.normalize();
            attribute.setXYZ(k, a.x, a.y, a.z);
          };
          if (n === 0) interpolate(position);
          interpolate(cap);
        }
      }
      for (let i = 1; i < across; i += 2) midpoint(i, 1, stride, blendDepth);
      for (let j = 1; j < across / 2; j += 2) {
        midpoint(j * stride, stride, 1, Math.min(j, blendDepth));
        midpoint(j * stride + across, stride, -1, Math.min(j, blendDepth));
      }
    }
    // The lower returns stop at the wheel housings. Following the bumper
    // inwards a fixed distance would leave the outer corners under the tyres.
    const limit = x === front ? -1.65 : 1.595;
    patch(
      144,
      12,
      (u, v) => {
        const p = end(x, 2 * u - 1, 1);
        p.x = mix(p.x, limit, v);
        p.y = mix(p.y, 0.156, v) - 0.009 * sin(pi * v);
        if (x === front) p.y += 0.026 * smooth(Math.abs(p.z), 0.66, 0.82) * sin(pi * v);
        p.z *= 1 - 0.058 * v;
        return p;
      },
      black,
    );
  }
  // Turn the undertray up into the wheel housings and beneath each bumper.
  const ventBlack = new T.MeshBasicMaterial({ color: 0x0c0d0e, side: T.DoubleSide });
  patch(
    104,
    20,
    (u, v) => {
      const x = mix(-1.69, 1.645, u);
      const q = 2 * v - 1;
      const turn = smooth(Math.abs(q), 0.86, 1);
      const edge = smooth(Math.abs(2 * u - 1), 0.92, 1);
      return V(x, 0.147 + 0.017 * turn + 0.019 * edge, q * 0.615);
    },
    ventBlack,
  );
  const louvre = new T.MeshPhysicalMaterial({
    color: 0x111216,
    roughness: 0.34,
    specularIntensity: 0.12,
    side: T.DoubleSide,
  });
  const intakeBlade = louvre.clone();
  intakeBlade.roughness = 0.17;
  intakeBlade.specularIntensity = 0.35;
  const ventAlloy = alloy.clone();
  ventAlloy.vertexColors = true;
  const shadowBlack = new T.MeshBasicMaterial({ color: 0x030406, side: T.DoubleSide });
  // The folded cooling fins sit behind the louvres. Map them in metres
  // across the duct so the pattern stays straight at the rounded corners.
  const fins = document.createElement('canvas');
  fins.width = 64;
  fins.height = 64;
  const fin = fins.getContext('2d');
  fin.fillStyle = '#08090c';
  fin.fillRect(0, 0, 64, 64);
  fin.fillStyle = '#17191b';
  for (let i = 0; i < 64; i += 8) fin.fillRect(i, 0, 2, 64);
  fin.fillStyle = '#242629';
  fin.fillRect(0, 0, 64, 5);
  fin.fillStyle = '#141619';
  fin.fillRect(0, 5, 64, 5);
  const core = new T.CanvasTexture(fins);
  core.colorSpace = T.SRGBColorSpace;
  core.wrapT = core.wrapS = T.RepeatWrapping;
  core.anisotropy = 4;
  const radiatorCore = new T.MeshBasicMaterial({ map: core, side: T.DoubleSide });
  function reveal(shape, s, deep) {
    const point = (u, r, inset) => {
      const p = shape.ring(u, r);
      return endPoint(front, s * p.x, p.y, inset);
    };
    const lip = (u, v) => point(u, 1.103 - 0.191 * v, 0.0006 - 0.0101 * v ** 4);
    patch(176, 16, lip, paint, (p, u, v) => endUV(front, p, s * shape.ring(u, 1.103 - 0.191 * v).x));
    patch(176, 8, (u, v) => point(u, 0.913 - 0.102 * v, -0.0095 - deep * v), ventBlack);
    const grille = patch(176, 10, (u, v) => point(u, 0.813 * v, -0.0095 - deep), radiatorCore);
    const { position, uv } = grille.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getZ(i) / 0.026, position.getY(i) / 0.009);
  }
  reveal(centreIntake, 1, 0.068);
  for (const y of [0.235, 0.245, 0.255]) {
    curve((t) => endPoint(front, 0.367 * (2 * t - 1), y, -0.018), 0.0022, louvre);
  }
  // The side indicators have a clear ribbed cover over a silver reflector.
  // Keep the amber source behind the flutes. Both wings share one lens map.
  function indicatorLens() {
    const tile = document.createElement('canvas');
    tile.width = 768;
    tile.height = 192;
    const c = tile.getContext('2d');
    const silver = c.createLinearGradient(0, 0, 0, 192);
    ['#373e49', '#cad3e2', '#949fab', '#fbfbf9', '#818b91', '#555967'].forEach((colour, i) =>
      silver.addColorStop(i / 5, colour),
    );
    c.fillStyle = silver;
    c.fillRect(0, 0, 768, 192);
    const lamp = c.createRadialGradient(601, 97, 5, 601, 97, 119);
    lamp.addColorStop(0, '#fff4be');
    lamp.addColorStop(0.21, '#ffb85a');
    lamp.addColorStop(0.42, '#d98329ff');
    lamp.addColorStop(0.7, '#28323bfa');
    lamp.addColorStop(1, '#a3621500');
    c.fillStyle = lamp;
    c.fillRect(0, 0, 768, 192);
    for (let x = 0; x < 768; x += 12) {
      const rib = c.createLinearGradient(x, 0, x + 12, 0);
      rib.addColorStop(0, '#0f18287d');
      rib.addColorStop(0.29, '#ffffffc7');
      rib.addColorStop(0.54, '#ffffff21');
      rib.addColorStop(1, '#1d253948');
      c.fillStyle = rib;
      c.fillRect(x, 0, 12, 192);
    }
    // The moulded horizontal ribs run parallel to the two long edges.
    for (let y = 0; y < tile.height; y += 24) {
      const band = c.createLinearGradient(0, y, 0, y + 24);
      band.addColorStop(0, '#1d263199');
      band.addColorStop(0.19, '#fdfdfdb6');
      band.addColorStop(0.34, '#edf1f440');
      band.addColorStop(0.68, '#bdccdf14');
      band.addColorStop(1, '#26303c94');
      c.fillStyle = band;
      c.fillRect(0, y, tile.width, 24);
    }
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return new T.MeshPhysicalMaterial({
      map,
      metalness: 0.29,
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.094,
      emissive: 0x8c9098,
      emissiveMap: map,
      emissiveIntensity: 0.55,
      side: T.DoubleSide,
    });
  }
  const indicator = indicatorLens();
  const bonnetJoint = [-1.965, 0.491];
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
          const edge = smooth(Math.abs(2 * u - 1), 0.42, 0.86);
          return V(p.x, mix(0.144 + 0.01 * edge, p.y, v), s * 0.617);
        },
        ventBlack,
      );
      for (const d of [-1, 1]) {
        const p = surface(arch(d < 0 ? 0 : 1), s * 2);
        // The front air deflector curves towards the tread at its lower edge.
        const deflector = axle < 0 && d < 0;
        const lip = (v) => (deflector ? 0.013 : 0) * v ** 2;
        const spat = (u, v) =>
          V(
            p.x + d * (0.031 * u - 0.016 * v * v - lip(v) * (1 - u)),
            mix(p.y + 0.096, 0.147 + 0.008 * (2 * u - 1) ** 2, v),
            p.z +
              s *
                (0.005 -
                  0.015 * u -
                  0.013 * v +
                  0.011 * sin(pi * v) -
                  (deflector ? 0.021 * (1 - v ** 4) : 0)),
          );
        patch(24, 12, spat, rubber);
        // Share the outer edge of the liner with the rubber spat.
        patch(
          16,
          12,
          (u, v) => {
            const inner = V(p.x - d * (0.007 + 0.012 * v * v), mix(radius + 0.044, 0.148, v), s * 0.584);
            return inner.lerp(spat(0, v), u);
          },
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
      [-1.62, 0.537],
      [-1.91, 0.505],
      bonnetJoint,
      [-1.997, 0.471],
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
    // The grip bridges the recessed finger bowl. Its two feet turn back
    // into the door, leaving room for the lock in the broader rear foot.
    const handle = (u, v, h) => {
      const x = 0.353 + u * 0.116;
      const y = 0.696 + 0.045 * v + 0.004 * u;
      const p = sidePoint(x, y, s);
      if (h !== undefined) p.z += s * (pocket(x, y) + h);
      return p;
    };
    const rounded = (x) => Math.sign(x) * Math.abs(x) ** 0.78;
    function grip(t, r = 1) {
      const a = t * 2 * pi;
      return handle(r * rounded(cos(a)), r * rounded(sin(a)));
    }
    patch(112, 24, (u, v) => grip(u, 0.96 * v).add(V(0, 0, 0.0014 * s)), black);
    line(
      samples(104, (t) => grip(t, 0.98)),
      0.00185,
      rubber,
    );
    line(
      samples(104, (t) => grip(t, 1.033)),
      0.0013,
      black,
    );
    const pull = (t, a) => {
      const u = 2 * t - 1;
      const boss = smooth(u, 0.29, 0.82);
      const foot = smooth(Math.abs(u), 0.56, 0.98);
      const end = Math.sqrt(Math.max(0, 1 - u ** 12));
      const height = 0.344 + 0.283 * boss + 0.065 * foot;
      const y = -0.046 + 0.015 * boss + 0.057 * foot + end * height * rounded(cos(a));
      const depth = 0.013 - 0.009 * foot + end * (0.012 + 0.003 * foot) * rounded(sin(a));
      return handle(0.962 * u, y, depth);
    };
    patch(88, 40, (t, v) => pull(t, 2 * pi * v), paint);
    // Joint between the lever and its fixed rear end.
    curve((t) => pull(0.784, 0.16 + 2.82 * t).add(V(0, 0, 0.0004 * s)), 0.0009, rubber);
    // Thin return along the lower edge catches the light in the recess.
    curve((t) => pull(0.087 + 0.67 * t, 2.6), 0.00085, trim);
    if (s < 0) {
      const barrel = (u, r, h) => {
        const a = 2 * pi * u;
        return handle(0.711 + 0.077 * r * cos(a), -0.031 + 0.2 * r * sin(a), h - 0.0014 * r * cos(a));
      };
      patch(56, 12, (u, v) => barrel(u, v, 0.0248 - 0.0008 * v ** 6), alloy);
      patch(56, 8, (u, v) => barrel(u, 1, 0.024 - 0.018 * v), trim);
      curve((t) => handle(0.711, -0.145 + 0.228 * t, 0.0249), 0.00105, black);
    }
    // A flared painted surround leads into a silver frame and four blades.
    const port = (u, r, offset) => {
      const p = sideDuct.ring(u, r);
      return sidePoint(p.x, p.y, s, offset);
    };
    // Overlap the last complete row of body triangles before rolling into
    // the intake. The reveal hides the stepped edge of the panel cut-out.
    patch(
      168,
      18,
      (u, v) => port(u, 1.128 - 0.153 * v, 0.0008 + 0.0007 * sin(pi * v) - 0.008 * smooth(v, 0.82, 1)),
      paint,
      (p) => [p.x, -p.z - s * (shoulder(p.x) - p.y)],
    );
    // Share the inner edge of the rolled rim with the dark duct wall.
    const throat = 0.891;
    patch(168, 10, (u, v) => port(u, mix(throat, 0.818, v), -0.033 - 0.046 * v), ventBlack);
    patch(168, 4, (u, v) => port(u, 0.818 * v, -0.079), shadowBlack);
    const collar = (u, v) => port(u, mix(1.006, throat, v), -0.001 - 0.032 * v ** 1.65);
    patch(168, 24, collar, alloy);
    line(
      samples(144, (t) => collar(t, 0.115)),
      0.0033,
      alloy,
    );
    // Intersect each fin with the same curved frame that cuts the panel.
    // Ends are buried in the silver return, even on the narrow bottom fin.
    const rim = samples(168, (t) => sideDuct.ring(t));
    function span(y) {
      let left = Infinity,
        right = -Infinity;
      for (let i = 1; i < rim.length; i++) {
        const a = rim[i - 1],
          b = rim[i];
        if (y < Math.min(a.y, b.y) || y >= Math.max(a.y, b.y)) continue;
        const x = mix(a.x, b.x, (y - a.y) / (b.y - a.y));
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      return [left, right];
    }
    for (const height of [0.606, 0.557, 0.51, 0.466]) {
      const steps = 24;
      const section = samples(steps, (v) => {
        const a = 2 * pi * v;
        const depth = 0.5 - 0.5 * cos(a);
        const y = height + 0.0045 * sin(a) + 0.009 * depth;
        const [left, right] = span(y);
        return { left, right, y, depth };
      });
      const blade = patch(
        44,
        steps,
        (u, v) => {
          const { left, right, y, depth } = section[Math.round(v * steps)];
          const bow = sin(pi * u);
          const inset = 0.0028 + 0.009 * depth;
          return sidePoint(
            mix(left + inset, right - inset, u),
            y + 0.0018 * bow,
            s,
            -0.009 - 0.044 * depth + 0.005 * bow,
          );
        },
        ventAlloy,
      );
      const { uv } = blade.geometry.attributes;
      const shade = new T.BufferAttribute(new Float32Array(uv.count * 3), 3);
      for (let i = 0; i < uv.count; i++) {
        const edge = Math.max(0, sin(pi * uv.getX(i)));
        const light =
          (0.42 + 0.58 * edge ** 0.45) * (0.065 + 1.23 * (0.5 + 0.5 * cos(2 * pi * uv.getY(i))) ** 3);
        shade.setXYZ(i, light, light, light);
      }
      blade.geometry.setAttribute('color', shade);
    }
    // The repeater rises towards the wheel. Its trailing edge follows the arch.
    function repeater(u, v, depth = 0) {
      const corner = 0.006 * (1 - Math.sqrt(1 - smooth(Math.abs(2 * v - 1), 0.675, 1) ** 2));
      // Sample further along the panel where the nose curls inwards.
      const t = u + 0.225 * sin(pi * u);
      const x = mix(-1.798 - 0.025 * v + corner, -1.559 + 0.028 * v - corner, t);
      const top = 0.611 + 0.016 * t - 0.0025 * sin(pi * t) + 0.001 * smooth(t, 0.6, 0.76);
      const y = top - (0.041 + 0.001 * t) * (1 - v);
      return sidePoint(x, y, s, 0.002 + depth);
    }
    patch(112, 48, (u, v) => repeater(u, v, 0.004 * sin(pi * v) * sin(pi * u)), indicator);
    // Trace the four sides once, with one shared point at each corner.
    const border = [
      ...samples(44, (u) => repeater(u, 0)).slice(0, -1),
      ...samples(12, (v) => repeater(1, v)).slice(0, -1),
      ...samples(44, (u) => repeater(1 - u, 1)).slice(0, -1),
      ...samples(12, (v) => repeater(0, 1 - v)).slice(0, -1),
    ];
    line(border, 0.00165, rubber, true);
    const joint = headlight.getPoint(0.75);
    line(
      [
        surface(joint.x, joint.y * s, 0.003),
        surface(-1.931, 0.957 * s, 0.002),
        sidePoint(-1.909, 0.619, s, 0.002),
        sidePoint(-1.865, 0.612, s, 0.002),
        repeater(0, 1),
      ],
      0.0017,
      black,
    );
    if (s < 0) {
      // The wing curves sharply at the shoulder. Find the point a fixed
      // distance down that curve instead of using an ellipse in UV space.
      const fuel = (t) => {
        const a = 2 * pi * t;
        const x = -1.04 + 0.104 * cos(a);
        const q = 0.942;
        const origin = surface(x, q * s);
        const distance = 0.076 * Math.abs(sin(a));
        let lo = q,
          hi = q + 0.12 * Math.sign(sin(a));
        for (let i = 0; i < 14; i++) {
          const mid = 0.5 * (lo + hi);
          if (surface(x, s * mid).distanceTo(origin) < distance) lo = mid;
          else hi = mid;
        }
        return surface(x, s * lo, 0.0009);
      };
      line(samples(96, fuel), 0.0017, black);
    }
  }
  // Glasshouse. Keep the header and painted A-pillars with the car when
  // the fabric top is lowered. The panes sit inside their weather seals.
  function wind(u, v) {
    const q = 2 * u - 1;
    return V(
      mix(-0.917 + 0.179 * q * q, -0.278 + 0.069 * q * q, v) - 0.017 * sin(v * pi),
      mix(0.814 + 0.029 * q * q, 1.25 - 0.061 * q * q, v) + 0.016 * sin(pi * v),
      q * mix(0.702, 0.625, v),
    );
  }
  // The mirror glass reflects the environment independently of the paint.
  const silvered = material(0x9aabba, 0.925, 0.067);
  silvered.onBeforeCompile = (shader) => reflectSky(shader, true);
  const softTop = new T.Group();
  car.add(softTop);
  // Draw the back faces first to avoid stripes where the panes overlap.
  function pane(tint, opacity) {
    const mat = material(tint, 0.74, 0.066);
    Object.assign(mat, { transparent: true, opacity, depthWrite: false });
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
  const windscreen = pane(0x576979, 0.683);
  const backGlass = pane(0x707b80, 0.77);
  const screen = patch(120, 52, wind, windscreen);
  // Recess the ceramic border behind the glass to avoid a coplanar seam.
  const frit = (u, v) => wind(u, v).add(V(0.002, -0.003, 0));
  // The bonded lower border flares up around both corners.
  const fritCorner = (u) => {
    const edge = 1 - clamp((Math.min(u, 1 - u) - 0.031) / 0.091);
    return 1 - Math.sqrt(1 - edge * edge);
  };
  patch(196, 8, (u, v) => frit(u, v * (0.092 + 0.012 * (2 * u - 1) ** 2 + 0.14 * fritCorner(u))), black);
  patch(184, 6, (u, v) => frit(u, 1 - v * (0.055 + 0.118 * fritCorner(u))), black);
  // A low moulded seal rolls over the bottom edge of the windscreen.
  patch(
    148,
    24,
    (u, v) => {
      const a = 2 * pi * v,
        end = 1 - smooth(Math.min(u, 1 - u), 0, 0.04);
      return wind(u, 0).add(V(0.013 * end + 0.014 * cos(a), 0.005 * end + 0.007 * sin(a), 0));
    },
    black,
  );
  // Use the same flattened cross-section for the painted header, its
  // radiused corners and the windscreen pillars. Work in screen coordinates
  // so all three surfaces meet exactly, including with the hood lowered.
  const roundedSection = (x) => Math.sign(x) * Math.abs(x) ** 0.61;
  const bendU = 0.034,
    bendV = 0.068;
  function frame(u, v, across, turn, side = 1) {
    const a = across * 2 * pi;
    const face = roundedSection(sin(a));
    const width = mix(0.029, 0.021, smooth(v, 0.02, 0.89));
    const edge = 0.003 + width * roundedSection(cos(a));
    const h = 0.005 + 0.011 * face;
    const p = wind(u, v);
    p.z += side * edge * cos(turn);
    p.x += 0.79 * edge * sin(turn) - 0.6 * h;
    p.y += 0.61 * edge * sin(turn) + 0.8 * h;
    return p;
  }
  const header = (t) => wind(mix(bendU, 1 - bendU, t), 1);
  curve((t) => header(t).add(V(0.009, -0.009, 0)), 0.016, black);
  curve((t) => header(t).add(V(0.021, -0.019, 0)), 0.011, rubber);
  patch(104, 32, (t, v) => frame(mix(bendU, 1 - bendU, t), 1, v, pi / 2), paint);
  // Stations through the tensioned soft top. The window opening has its own
  // edge coordinates, allowing the rear side of the window to be upright.
  const roofRows = [
    // station, centre x/y, half-width, side rail x/y
    [0, -0.278, 1.252, 0.625, -0.209, 1.189],
    [0.115, -0.116, 1.278, 0.629, -0.086, 1.213],
    [0.24, 0.077, 1.288, 0.639, 0.055, 1.215],
    [0.362, 0.253, spec.height - 0.0018, 0.649, 0.201, 1.209],
    [0.45, 0.415, 1.2882, 0.659, 0.314, 1.19],
    [0.542, 0.575, 1.278, 0.672, 0.41, 1.151],
    [0.61, 0.675, 1.254, 0.681, 0.448, 1.095],
    [0.65, 0.729, 1.232, 0.686, 0.459, 1.029],
    [0.722, 0.833, 1.161, 0.694, 0.504, 0.971],
    [0.848, 0.986, 1.031, 0.704, 0.71, 0.914],
    [1, 1.115, 0.894, 0.713, 0.925, 0.875],
  ];
  function roof(u, v) {
    const q = 2 * u - 1,
      a = Math.abs(q);
    const [, x, y, w, rail, h] = profile(roofRows, v);
    // Canvas settles between bows, with the largest deflection away
    // from the edge binding. Keep the rear glass on its own curvature.
    const start = v < 0.427 ? 0.04 : 0.427;
    const stop = v < 0.427 ? 0.427 : 0.605;
    const panel = clamp((v - start) / (stop - start));
    const sag = (v < 0.427 ? 0.0038 : 0.0019) * sin(pi * panel) ** 2 * (1 - a ** 4);
    // Seat the leading edge against the same parabolic header as the
    // windscreen. Fade into the softer canvas section behind the latch.
    const front = smooth(v, 0, 0.142);
    const bow = (a ** 6 - a * a) * front;
    return V(mix(x, rail, a * a + 0.5 * bow), mix(y, h, a * a + 0.52 * bow) - sag, q * w);
  }
  // A fine woven bump map catches the soft boxes without tinting the fabric.
  const weave = new Uint8Array(256 * 256 * 4);
  let seed = 987;
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const thread = (i + Math.floor(j / 2)) % 2;
      const tone = 126 + thread * 50 + (seed >>> 26);
      const k = (j * 256 + i) * 4;
      weave[k] = weave[k + 1] = weave[k + 2] = tone;
      weave[k + 3] = 255;
    }
  const texture = new T.DataTexture(weave, 256, 256, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = 8;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  cloth.bumpMap = texture;
  cloth.bumpScale = 0.00063;
  cloth.sheenColorMap = texture;

  const backlight = duct(
    [
      [0.195, 0.728],
      [0.228, 0.692],
      [0.295, 0.675],
      [0.5, 0.67],
      [0.705, 0.675],
      [0.772, 0.692],
      [0.805, 0.728],
      [0.823, 0.816],
      [0.804, 0.852],
      [0.754, 0.869],
      [0.5, 0.876],
      [0.246, 0.869],
      [0.196, 0.852],
      [0.177, 0.816],
    ],
    0.5,
    0.774,
  );
  const across = 184,
    rows = 140,
    railEnd = 0.65;
  const firstRow = Math.round(rows * railEnd);
  const canvasTop = patch(across, rows, roof, cloth, undefined, (i, j) =>
    backlight.inside((i - 0.5) / across, (j - 0.5) / rows),
  );
  softTop.add(canvasTop);
  function rearPane(t, r) {
    const p = backlight.ring(t, r);
    return roof(p.x, p.y);
  }
  softTop.add(patch(156, 52, (u, v) => rearPane(u, v), backGlass));
  softTop.add(patch(156, 8, (u, v) => rearPane(u, 0.983 + v * 0.094).add(V(0.002, 0.002, 0)), black));
  softTop.add(curve((t) => rearPane(t, 1.067), 0.0038, cloth));
  // Use the actual curved opening to terminate every heater strip at
  // the glass edge. Draw the thin tracks after the translucent pane.
  const heater = new T.MeshBasicMaterial({
    color: 0x503329,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const perimeter = samples(192, (t) => backlight.ring(t));
  for (let i = 0; i < 9; i++) {
    const v = 0.691 + 0.0201 * i;
    let span = 0;
    for (let j = 1; j < perimeter.length; j++) {
      const a = perimeter[j - 1],
        b = perimeter[j];
      if (v < Math.min(a.y, b.y) || v >= Math.max(a.y, b.y)) continue;
      span = Math.max(span, mix(a.x, b.x, (v - a.y) / (b.y - a.y)) - 0.5);
    }
    const strip = patch(
      88,
      2,
      (u, w) => roof(0.5 + span * (2 * u - 1), v + (w - 0.5) * 0.00077).add(V(0.0007, 0.0007, 0)),
      heater,
    );
    strip.renderOrder = 2;
    softTop.add(strip);
  }
  const piping = material(0x171718, 0.01, 0.86);
  piping.roughnessMap = texture;
  for (const v of [0.04, 0.427, 0.605, 0.985]) {
    softTop.add(curve((t) => roof(t, v), v === 0.427 ? 0.0026 : 0.0015, piping));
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
  const mirrorBase = material(0x141517, 0.22, 0.33);
  for (const edge of [0, 1]) {
    const s = edge * 2 - 1;
    const sideRail = (t) => roof(edge, t * railEnd);
    softTop.add(curve((t) => roof(0.5 + s * (0.469 - 0.058 * t), t), 0.0014, piping));
    // One channel sweeps from the header around the trailing corner.
    // Follow the normal in the side elevation as the rail turns upright.
    const backCorner = V(0.453, 0.878, s * 0.715);
    const path = new T.CatmullRomCurve3([
      ...samples(43, (t) => sideRail(0.918 * t)),
      sideRail(0.945),
      sideRail(0.968),
      sideRail(1),
      backCorner,
    ]);
    const edgeAt = (u, offset, depth) => {
      const p = path.getPointAt(u);
      const tangent = path.getTangentAt(u);
      const scale = offset / Math.hypot(tangent.x, tangent.y);
      return p.add(
        V(
          -scale * tangent.y - 0.002 * (1 - smooth(u, 0, 0.06)),
          scale * tangent.x,
          s * (depth - 0.37 * offset * tangent.x - 0.007 * (1 - smooth(u, 0, 0.04))),
        ),
      );
    };
    // The stitched binding is broad on the outside and rolls under the
    // canvas. The inner rubber seals the glass below the fabric.

    const binding = (u, v, centre, width, depth, r) => {
      const angle = 2 * pi * v;
      return edgeAt(u, centre + width * roundedSection(cos(angle)), depth + r * roundedSection(sin(angle)));
    };
    softTop.add(patch(144, 24, (u, v) => binding(u, v, 0.007, 0.016, 0.001, 0.009), piping));
    softTop.add(patch(144, 20, (u, v) => binding(u, v, -0.012, 0.0075, 0.002, 0.01), rubber));
    softTop.add(
      line(
        samples(128, (t) => edgeAt(t, -0.017, 0.011)),
        0.0018,
        black,
      ),
    );
    // Continue each pillar below the scuttle so the lower end is buried
    // in the wing even at a shallow viewing angle.
    const aPillar = patch(72, 32, (u, v) => frame(edge, mix(-0.04, 1 - bendV, u), v, 0, s), paint);
    const corner = patch(
      28,
      32,
      (u, v) => {
        const turn = (pi * u) / 2;
        return frame(edge - s * bendU * (1 - cos(turn)), 1 - bendV * (1 - sin(turn)), v, turn, s);
      },
      paint,
    );
    pillars.push(aPillar, corner);
    patch(56, 4, (t, v) => frit(edge - s * 0.031 * v, t), black);
    // Continue the inner weatherstrip around the bend to the header.
    const channel = samples(44, (t) => wind(edge, t * (1 - bendV)).add(V(0.009, -0.008, s * 0.01)));
    for (let j = 1; j <= 16; j++) {
      const a = (pi * j) / 32;
      const p = wind(edge - s * bendU * (1 - cos(a)), 1 - bendV * (1 - sin(a)));
      channel.push(p.add(V(0.009, -0.008, s * 0.01 * cos(a))));
    }
    line(channel, 0.0135, black);
    function windowPane(u, v) {
      const p = sideRail(u).lerp(backCorner, v);
      const deviation = wind(edge, 1 - v).sub(sideRail(0).lerp(backCorner, v));
      p.addScaledVector(deviation, 1 - u);
      p.y -= 0.003 * sin(pi * u) * v;
      // Use one smooth sheet fitted to the header, sill and channel
      // points. This keeps reflections continuous as the upper corner
      // turns down into the nearly vertical trailing edge.
      const x = p.x,
        h = p.y - 0.878;
      const base = 0.723 + 0.005 * x - 0.049 * x * x + 0.003 * x ** 3;
      const rake = -0.271 + 0.038 * x + 0.048 * x * x;
      p.z = s * (base + h * rake + h * h * (0.294 + 0.534 * x - 0.854 * h));
      return p;
    }
    // Split the glass and mirror mount along one continuous edge. The
    // boundary moves slightly forward as it drops to the belt moulding.
    const glassRows = 42;
    // Place the tip at a row boundary to keep the join exact.
    const mountRows = 26;
    const join = (glassRows - mountRows) / glassRows;
    const divider = (t) => t * (0.356 - 0.102 * t);
    const lowerRow = (t) => mix(join, 1, t);
    function doorGlass(u, v) {
      const left = v <= join ? 0 : divider((v - join) / (1 - join));
      return windowPane(mix(left, 1, u), v);
    }
    softTop.add(patch(92, glassRows, doorGlass, tintedGlass));
    softTop.add(
      line(
        samples(128, (t) => edgeAt(t, 0.016, 0.0101)),
        0.00088,
        cloth,
      ),
    );
    softTop.add(
      line(
        samples(128, (t) => edgeAt(t, -0.002, 0.0101)),
        0.00072,
        cloth,
      ),
    );
    // The belt seal has a flatter top and a thin rolled outer lip.
    const belt = (u, v) => {
      const a = 2 * pi * v;
      return windowPane(u, 1).add(
        V(
          0,
          0.001 + 0.011 * roundedSection(sin(a)) - 0.01 * (1 - smooth(u, 0, 0.035)),
          s * (0.003 + 0.016 * roundedSection(cos(a))),
        ),
      );
    };
    patch(112, 24, belt, rubber);
    curve((t) => belt(t, 0.08), 0.0018, black);
    const quarter = (u, v) => {
      const t = mix(railEnd, 1, u);
      const anchor = roof(edge, t);
      const base = V(mix(0.453, 0.925, u), 0.878 - 0.003 * u + 0.015 * sin(pi * u), s * mix(0.715, 0.713, u));
      // Follow the roof tangent through the crease. A straight ruled panel
      // here catches a hard triangular shadow next to the window.
      const tangent = anchor
        .clone()
        .sub(roof(edge - s * 0.004, t))
        .normalize();
      const mid = anchor.clone().addScaledVector(tangent, 0.39 * anchor.distanceTo(base));
      // Run the first row straight down the window post.
      mid.lerp(anchor.clone().lerp(base, 0.5), 1 - smooth(u, 0, 0.29));
      return anchor.lerp(mid, v).lerp(mid.lerp(base, v), v);
    };
    // Match the canvas vertices above the quarter panel. Reverse the
    // winding on the right so the fabric faces out on both sides.
    const nx = rows - firstRow,
      ny = 24;
    const sail = patch(nx, ny, (u, v) => quarter(edge ? 1 - u : u, v), cloth);
    const { uv, normal } = sail.geometry.attributes;
    const topNormals = canvasTop.geometry.attributes.normal;
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        column = edge ? nx - i : i;
      const n = V().fromBufferAttribute(topNormals, (firstRow + i) * (across + 1) + across * edge);
      const length = quarter(u, 0).distanceTo(quarter(u, 1));
      for (let j = 0; j <= ny; j++) {
        const k = j * (nx + 1) + column,
          v = j / ny;
        uv.setXY(k, edge + (s * v * length) / 1.35, mix(railEnd, 1, u));
        if (v < 0.52) {
          const blended = V()
            .fromBufferAttribute(normal, k)
            .lerp(n, 1 - smooth(v, 0, 0.52))
            .normalize();
          normal.setXYZ(k, blended.x, blended.y, blended.z);
        }
      }
    }
    softTop.add(sail);
    curve((t) => quarter(t, 1), 0.008, black);
    // The fixed black plinth follows the rake of the pillar on one
    // edge and carries the two mirror stays on its convex face.
    function plinth(u, t) {
      const p = windowPane(u * divider(t), lowerRow(t));
      p.z += s * t * (0.003 + 0.011 * sin(pi * u));
      return p;
    }
    const post = (t) => plinth(1, t);
    patch(
      40,
      mountRows,
      (u, t) => {
        const angle = 2 * pi * u;
        return post(t).add(
          V(
            (0.005 + t * 0.004) * roundedSection(cos(angle)),
            0,
            s * (0.007 + t * 0.005) * roundedSection(sin(angle)),
          ),
        );
      },
      rubber,
    );
    patch(40, mountRows, (u, v) => windowPane(u * divider(v), lowerRow(v)), black);
    patch(40, mountRows, plinth, mirrorBase);
    // The mirror folds at the triangular foot. A thin upper fin bridges
    // the gap above the lower stay and fades into the crown of the cap.
    const stay = (t, v) => {
      const a = 2 * pi * t;
      return V(
        mix(-0.548, -0.455, v) + (0.077 - 0.042 * v) * cos(a) - 0.014 * sin(pi * v),
        0.898 + 0.007 * v - 0.018 * sin(pi * v) + (0.02 - 0.011 * v) * sin(a) - 0.006 * cos(a),
        s * (0.696 + 0.171 * v + 0.009 * sin(a) - 0.013 * cos(a)),
      );
    };
    patch(64, 24, stay, paint);
    patch(60, 6, (u, v) => stay(u, v * 0.22).add(V(0, 0.003, s * 0.001)), rubber);
    const mirrorRadius = 0.125;
    function mirror(t, r, depth) {
      const a = t * 2 * pi;
      const q = r * cos(a);
      const rise = r * sin(a);
      return V(
        -0.371 + 0.034 * q - depth,
        0.934 + 0.01 * q + 0.073 * rise + 0.011 * rise ** 2 + 0.016 * q * rise,
        s * (spec.mirrorSpan / 2 - mirrorRadius + q * mirrorRadius),
      );
    }
    // A short return around the rear rim seats the rubber surround.
    const cap = (u, v) => mirror(u, sin((v * pi) / 2), 0.163 * cos((v * pi) / 2));
    patch(112, 40, cap, paint);
    patch(112, 16, (u, v) => mirror(u, 1 - v * 0.111, -0.008 * sin(v * pi * 0.91)), black);
    patch(112, 20, (u, v) => mirror(u, v * 0.893, 0.004 - 0.009 * (1 - v * v)), silvered);
    curve((t) => mirror(t, 0.893, -0.002), 0.0026, trim);
    // Edge of the moulded shell, just ahead of the rear bezel.
    curve((t) => cap(t, 0.92), 0.00094, rubber);
    patch(
      64,
      32,
      (u, v) => {
        const a = 2 * pi * v;
        const foot = V(
          -0.534 + 0.074 * cos(a),
          0.915 + 0.017 * sin(a) - 0.012 * cos(a),
          s * (0.696 - 0.004 * cos(a)),
        );
        const end = V(
          -0.442 + 0.046 * cos(a),
          0.967 + 0.007 * sin(a) - 0.005 * cos(a),
          s * (0.885 - 0.014 * cos(a)),
        );
        return foot
          .lerp(end, u)
          .add(V(-0.024 * sin(pi * u), -0.008 * sin(pi * u) - 0.004 * sin(a) * sin(pi * u), 0));
      },
      paint,
    );
  }
  const crest = boxsterCrest();
  const cabin = new T.Group();
  const start = car.children.length;
  buildingCabin = true;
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
  buildingCabin = false;
  cabin.position.set(0.136, 0.018, 0);
  car.add(cabin);
  car.userData.setRoofOpen = (open) => {
    softTop.visible = !open;
    screen.material = open ? clearGlass : windscreen;
  };
  car.userData.setRoofOpen(false);
  // Tie the scuttle into the rear corners of the bonnet. Follow the
  // painted surface until the return rises to meet the screen.
  const screenWidth = 2 * wind(1, 0).z;
  function scuttle(u, v) {
    const q = 2 * u - 1;
    const x = -0.97 + 0.098 * q * q + 0.106 * q ** 8;
    const lip = surface(x, 0.743 * q, 0.002);
    const foot = wind(0.5 + lip.z / screenWidth, 0.039 * smooth(Math.abs(q), 0.765, 1));
    const p = lip.clone().lerp(foot, v);
    const base = surface(p.x, 0.743 * q);
    p.y = Math.max(base.y + 0.002, p.y) + 0.0015 * sin(pi * v);
    return p;
  }
  patch(156, 16, scuttle, rubber);
  line(
    samples(96, (t) => scuttle(t, 0)),
    0.0027,
    black,
  );
  // A rubber wiping edge and a sprung spine follow the screen in three
  // dimensions. Offset along the local surface normal, including at the
  // outer ends where the glass bends around the pillars.
  const wiperFinish = material(0x17181b, 0.39, 0.37);
  function aboveScreen(u, v, h) {
    const across = wind(u + 0.0001, v).sub(wind(u - 0.0001, v));
    const up = wind(u, v + 0.0001).sub(wind(u, v - 0.0001));
    return wind(u, v).addScaledVector(across.cross(up).normalize(), h);
  }
  // Round the ends of a pressed steel section as well as its edges.
  function pressed(nx, point) {
    return patch(
      nx,
      20,
      (t, v) => {
        const taper = Math.sqrt(1 - (1 - clamp(Math.min(t, 1 - t) * nx * 0.9)) ** 2);
        return point(t, roundedSection(sin(2 * pi * v)) * taper, roundedSection(cos(2 * pi * v)) * taper);
      },
      wiperFinish,
    );
  }
  for (const [pivot, start, span, rise, tilt] of [
    // Driver and passenger sides, as viewed from the front.
    [0.115, 0.145, 0.404, 0.063, -0.025],
    [0.526, 0.591, 0.363, 0.057, -0.02],
  ]) {
    const sweep = (t) => rise + 0.019 * sin(pi * t) + tilt * (1 - t) ** 2;
    const blade = (t, offset, h) => aboveScreen(start + span * t, sweep(t) + offset, h);
    const contact = (t, v) => blade(t, 0.0035 * sin(2 * pi * v), 0.003 + 0.003 * cos(2 * pi * v));
    patch(88, 12, contact, rubber);
    pressed(88, (t, w, h) => {
      const spring = 0.63 + 0.37 * sin(pi * t);
      return blade(t, 0.011 * w * spring, 0.006 + (0.004 + 0.005 * h) * spring);
    });
    for (const end of [0, 1]) {
      pressed(16, (u, w, h) =>
        blade(end + (1 - 2 * end) * (0.022 * u - 0.003), 0.009 * w, 0.007 + 0.0055 * h),
      );
    }
    // A shallow carrier flexes above the blade with clips on either side.
    pressed(56, (u, w, h) => {
      const t = 0.204 + 0.552 * u;
      return blade(t, 0.0075 * w, 0.012 + 0.012 * sin(pi * u) + 0.0022 * h);
    });
    for (const t of [0.214, 0.746]) {
      pressed(16, (u, w, h) => blade(t + 0.027 * (u - 0.5), 0.012 * w, 0.011 + 0.005 * h));
    }
    pressed(28, (u, w, h) => blade(0.48 + 0.097 * (u - 0.5), 0.015 * w, 0.023 + 0.009 * h));
    const hub = scuttle(pivot, 0.4);
    // The spindle rises out of the scuttle under a stepped rubber boot.
    patch(
      44,
      16,
      (u, v) => {
        const r = (0.015 - 0.002 * smooth(v, 0.42, 0.6)) * (1 - smooth(v, 0.88, 1));
        return hub.clone().add(V(r * cos(2 * pi * u) - 0.003 * v, 0.027 * v - 0.005, r * sin(2 * pi * u)));
      },
      rubber,
    );
    const joint = blade(0.48, -0.002, 0.029);
    const root = hub.clone().add(V(-0.004, 0.016, 0));
    const arm = (t) => {
      const point = root.clone().lerp(joint, t);
      point.x -= 0.012 * sin(pi * t);
      point.y += 0.015 * sin(pi * t);
      return point;
    };
    const axis = joint.clone().sub(root).normalize();
    const cross = V(-0.63, 0.78, 0).cross(axis).normalize();
    const normal = axis.clone().cross(cross);
    function armPoint(t, w, h) {
      return arm(t).addScaledVector(cross, w).addScaledVector(normal, h);
    }
    pressed(28, (t, w, h) => armPoint(-0.038 + 0.307 * t, w * (0.014 - 0.005 * t), 0.008 * h));
    pressed(52, (t, w, h) => armPoint(0.238 + 0.776 * t, w * (0.007 - 0.003 * t), 0.003 * h));
    pressed(16, (t, w, h) => armPoint(0.221 + 0.054 * t, 0.01 * w, 0.009 * h));
    // Circular cap over the pivot bolt and the transverse hinge pin.
    patch(
      32,
      10,
      (u, v) => {
        const r = 0.009 * (1 - smooth(v, 0.68, 1));
        return armPoint(0.024, 0, 0.007 + v * 0.003)
          .addScaledVector(axis, r * cos(2 * pi * u))
          .addScaledVector(cross, r * sin(2 * pi * u));
      },
      black,
    );
    patch(
      24,
      12,
      (u, v) => {
        const r = 0.004 * Math.min(1, 12 * v, 12 * (1 - v));
        return armPoint(0.248, 0.023 * (v - 0.5), r * sin(2 * pi * u)).addScaledVector(
          axis,
          r * cos(2 * pi * u),
        );
      },
      trim,
    );
  }
  // A closed outline with concentric inset rings follows the curvature of each panel.
  function inset(coords, point, mat, edge, thickness = 0.006, axis = 'z') {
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
      return point(p.x, p.y, r);
    };
    const insetFace = patch(144, 20, outline, mat);
    if (mat.map) {
      const geo = insetFace.geometry;
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox,
        { position, uv } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        const u =
          axis === 'x'
            ? (position.getX(i) - min.x) / (max.x - min.x)
            : (position.getZ(i) - min.z) / (max.z - min.z);
        uv.setXY(i, u, (position.getY(i) - min.y) / (max.y - min.y));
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
  // The three stepped reflectors stop before the dark outer return.
  // Keep the light sources separate from the tinted plastic so only
  // the recessed part of the lamp glows with the sidelights on.
  function rearLens() {
    function sheet() {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 448;
      return canvas.getContext('2d');
    }
    const lens = sheet(),
      emit = sheet();
    const wash = (c, x, y, w, h, colors) => {
      const ramp = c.createLinearGradient(x, y, x, y + h);
      colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color));
      c.fillStyle = ramp;
      c.fillRect(x, y, w, h);
    };
    wash(lens, 0, 0, 1024, 448, ['#62000c', '#ca0315', '#a60012', '#ee071c', '#65000c']);
    emit.fillStyle = '#2b0000';
    emit.fillRect(0, 0, 1024, 448);
    for (const [y, h, count] of [
      [37, 76, 14],
      [121, 92, 15],
      [221, 78, 14],
    ]) {
      for (const c of [lens, emit]) {
        c.save();
        c.beginPath();
        c.roundRect(24, y, count * 46 + 10, h, [8, 32, 32, 8]);
        c.clip();
        wash(
          c,
          24,
          y,
          710,
          h,
          c === lens
            ? ['#ef2330', '#e91321', '#990115', '#ad0219', '#ed0f22']
            : ['#700000', '#ff0000', '#a00000', '#5f0000', '#db0000'],
        );
        for (let i = 0; i < count; i++) {
          const x = 51 + 46 * i;
          const cy = y + h * 0.54;
          const bowl = c.createRadialGradient(x, cy - 4, 1, x, cy, 23);
          bowl.addColorStop(0, c === lens ? '#fe7d6866' : '#ff8258');
          bowl.addColorStop(0.25, c === lens ? '#ff292550' : '#ff330b');
          bowl.addColorStop(0.73, '#57001130');
          bowl.addColorStop(1, '#80000500');
          c.fillStyle = bowl;
          c.fillRect(x - 23, cy - 23, 46, 46);
        }
        c.restore();
      }
    }
    // Prismatic fluting wraps around the outer corner of the wing.
    for (let i = 0; i < 1024; i += 6) {
      lens.fillStyle = i > 671 ? '#ff9a9229' : '#ff999410';
      lens.fillRect(i, 0, 2, 448);
    }
    const finish = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      map: new T.CanvasTexture(lens.canvas),
      emissiveMap: new T.CanvasTexture(emit.canvas),
      emissive: 0x650106,
      metalness: 0.17,
      roughness: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.085,
      side: T.DoubleSide,
    });
    finish.map.colorSpace = finish.emissiveMap.colorSpace = T.SRGBColorSpace;
    finish.map.anisotropy = finish.emissiveMap.anisotropy = 4;
    return finish;
  }
  // Fine prisms in the clear reverse lamps.

  function reflectorSheet() {
    const tile = document.createElement('canvas');
    tile.width = 1024;
    tile.height = 256;
    const c = tile.getContext('2d');
    const fill = c.createLinearGradient(0, 0, 0, tile.height);
    const stops = ['#464551', '#d0c9c5', '#98928f', '#efece9', '#484043'];
    stops.forEach((color, i) => fill.addColorStop(i / 4, color));
    c.fillStyle = fill;
    c.fillRect(0, 0, tile.width, tile.height);
    const pitch = 13;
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
        g.addColorStop(0, '#ffffffb0');
        g.addColorStop(0.38, '#ffffff07');
        g.addColorStop(0.68, '#0c091760');
        g.addColorStop(1, '#11081655');
        c.fillStyle = g;
        c.fillRect(x, y, pitch - 1, pitch - 1);
        c.fillStyle = '#ffffff66';
        c.fillRect(x, y + pitch * 0.73, pitch, 1.5);
      }
    const mat = new T.MeshPhysicalMaterial({
      map: new T.CanvasTexture(tile),
      color: 0xffffff,
      metalness: 0.47,
      clearcoat: 0.73,
      clearcoatRoughness: 0.09,
      roughness: 0.27,
      side: T.DoubleSide,
      emissive: 0x8e8888,
    });
    mat.map.colorSpace = T.SRGBColorSpace;
    return mat;
  }
  const flutedSilver = material(0xf4f5f7, 0.75, 0.15);
  flutedSilver.emissive.setHex(0x505055);
  const runningBulb = material(0xe4ecf5, 0.14, 0.17);
  const ruby = rearLens();
  // The position lights, dipped beams and rear clusters illuminate at night.
  // Reverse lights and the high brake strip stay off on a parked car.
  const reverseLens = reflectorSheet(),
    brakeLens = ruby.clone();
  const rearPlate = material(0xffffff, 0, 0.36);
  car.userData.lamps = [];
  car.userData.lightsOn = (on) => {
    glass.emissive.setHex(on ? 0xd5eaff : 0);
    glass.emissiveIntensity = on ? 3 : 1;
    ruby.emissive.setHex(on ? 0xff2110 : 0x650106);
    ruby.emissiveIntensity = on ? 2.2 : 1;

    flutedSilver.emissive.setHex(on ? 0x64768b : 0x505055);
    runningBulb.emissive.setHex(on ? 0xcbe4ff : 0x363b41);
    runningBulb.emissiveIntensity = on ? 3 : 1;
    brakeLens.emissiveIntensity = reverseLens.emissiveIntensity = on ? 0.16 : 1;
    rearPlate.emissive.setHex(on ? 0xffecd0 : 0);
  };
  const garnet = material(0x6e020b, 0.21, 0.2);
  // Lens rims fitted to the video silhouettes. The bow at mid-height follows
  // the quarter panel as it turns from the boot lid into the rear wing.
  const lampRows = [
    // station, top xyz, bottom xyz, bow xyz
    [0, 1.914, 0.795, 0.536, 2.049, 0.678, 0.529, 0.024, 0.011, 0.003],
    [0.15, 1.892, 0.802, 0.578, 2.033, 0.67, 0.573, 0.023, 0.011, 0.007],
    [0.3, 1.866, 0.811, 0.623, 2.006, 0.663, 0.623, 0.019, 0.009, 0.01],
    [0.45, 1.836, 0.822, 0.674, 1.969, 0.659, 0.681, 0.012, 0.006, 0.009],
    [0.6, 1.805, 0.833, 0.726, 1.92, 0.661, 0.738, 0.006, 0.003, 0.006],
    [0.7, 1.788, 0.835, 0.765, 1.884, 0.667, 0.773, 0.004, 0.002, 0.007],
    [0.78, 1.774, 0.829, 0.805, 1.845, 0.682, 0.799, 0.003, 0.002, 0.009],
    [0.87, 1.748, 0.805, 0.85, 1.79, 0.705, 0.84, 0.002, 0.001, 0.008],
    [0.935, 1.717, 0.777, 0.872, 1.742, 0.726, 0.866, 0.001, 0, 0.003],
    [1, 1.68, 0.747, 0.882, 1.68, 0.747, 0.882, 0, 0, 0],
  ];
  const edges = lampRows[0].slice(1).map((_, k) => spline(lampRows, k + 1));
  for (const s of [-1, 1]) {
    function lensPoint(t, r = 1, h = 0) {
      const p = headlight.getPoint(t).lerp(lampCentre, 1 - r);
      return surface(p.x, s * p.y).add(V(-0.42 * h, h, 0));
    }
    patch(160, 36, (u, v) => lensPoint(u, v, 0.005 - 0.092 * (1 - smooth(v, 0.666, 0.944))), alloy);
    patch(160, 44, (u, v) => lensPoint(u, v, 0.009 + 0.025 * (1 - v * v)), cover);
    for (const [size, h, r, mat] of [
      [1, 0.004, 0.004, black],
      [0.946, 0.006, 0.0026, chrome],
      [0.906, 0.003, 0.0018, reflector],
    ]) {
      line(
        samples(143, (t) => lensPoint((t * 143) / 144, size, h)),
        r,
        mat,
        true,
      );
    }
    // Keep the bowls aligned with the wing and the optical axis facing forward.
    // The lower opening angles in towards the bonnet as the panel curves away.
    function projector(x, z, dx, dz, radius, primary) {
      const centre = surface(x, s * z).add(V(0.005, primary ? -0.014 : -0.012, 0));
      const tilt = 0.45;
      const rise = cos(tilt),
        run = sin(tilt);
      function rim(t) {
        const a = pi * 2 * t;
        const lower = Math.max(0, -cos(a));
        const shift = primary ? 0.009 : -0.027;
        const p = surface(
          x + dx * cos(a) + shift * sin(a),
          s * (z + dz * sin(a) - (primary ? 0 : 0.003) * cos(a)),
          0.003,
        );
        p.y -= (primary ? 0.05 : 0.01) * lower ** 1.85;
        return p;
      }
      function optic(t, r, depth) {
        const a = pi * 2 * t,
          h = cos(a) * r * radius;
        return centre.clone().add(V(run * h - rise * depth, rise * h + run * depth, s * sin(a) * r * radius));
      }
      patch(
        224,
        22,
        (u, v) => {
          const ridge = 0.0006 * cos(56 * pi * u);
          const depth = (0.006 + ridge) * sin(pi * v);
          return rim(u)
            .lerp(optic(u, 1, -0.003), v)
            .add(V(depth, -depth, 0));
        },
        reflector,
      );
      curve(rim, 0.0026, chrome);
      curve((t) => optic(t, 1, 0), 0.003, chrome);
      curve((t) => optic(t, 0.87, 0.001), 0.003, primary ? trim : reflector);
      patch(
        144,
        32,
        (u, v) => {
          const flute = primary ? 0 : 0.001 * sin(48 * pi * u) * v * v;
          const depth = (primary ? 0.019 : -0.009) * (1 - v * v) + flute;
          return optic(u, v, depth);
        },
        primary ? glass : reflector,
      );
      curve((t) => optic(t, 0.76, primary ? 0.008 : -0.003), 0.0014, reflector);
      if (primary) {
        car.userData.lamps.push({ type: 'beam', point: fitted(optic(0, 0, 0.061)) });
        curve((t) => optic(t, 0.67, 0.011), 0.0016, chrome);
        curve((t) => optic(0.76 + 0.39 * t, 0.71, 0.011), 0.0011, light);
      } else oval(optic(0, 0, -0.003), [0.009, 0.009, 0.009], white);
    }
    projector(-1.748, 0.79, 0.098, 0.088, 0.052, true);
    projector(-1.941, 0.661, 0.084, 0.066, 0.036, false);
    // Sweep the fluted reflector around the outer return of the housing.
    patch(
      192,
      24,
      (u, v) => {
        const a = pi * u;
        const r = 0.883 - (0.038 + 0.424 * v) * sin(a);
        const ribs = 0.0008 * sin(48 * a) * sin(pi * v);
        return lensPoint(0.673 + 0.339 * u, r, -0.012 + (0.012 * sin(pi * v) - 0.007 * v + ribs) * sin(a));
      },
      reflector,
    );
    // The bumper joint crosses the short bridge from the bonnet to the lamp.
    const joint = headlight.getPoint(0.16);
    curve(
      (t) => surface(mix(bonnetJoint[0], joint.x, t), s * mix(bonnetJoint[1], joint.y, t), 0.0016),
      0.0017,
      black,
    );
    reveal(radiator, s, 0.098);
    const bumper = (q, y, h = 0) => endPoint(front, s * q, y, h);
    // Two deep blades taper to the outer corner. A rounded leading edge
    // catches the studio strip light while the duct behind stays in shadow.
    for (const [q0, q1, y] of [
      [0.44, 0.868, 0.296],
      [0.448, 0.84, 0.259],
    ]) {
      patch(
        68,
        20,
        (u, v) => {
          const a = 2 * pi * v;
          const bow = sin(pi * u);
          const reach = -0.006 + 0.011 * bow;
          const depth = 0.5 - 0.5 * cos(a);
          return bumper(
            mix(q0, q1, u),
            y + 0.008 * u + 0.023 * u ** 3 + 0.0022 * sin(a) + 0.004 * depth,
            reach - 0.022 * depth,
          );
        },
        intakeBlade,
      );
    }
    // Each station gives the lower and upper edges of the running light.
    // Seat the reflectors behind one wraparound cover, including the thin inner tip.
    const lensRows = [
      [0.48, 0.336, 0.336],
      [0.499, 0.335, 0.351],
      [0.541, 0.338, 0.367],
      [0.598, 0.341, 0.381],
      [0.701, 0.349, 0.397],
      [0.799, 0.362, 0.411],
      [0.848, 0.372, 0.408],
      [0.859, 0.377, 0.403],
      [0.865, 0.39, 0.39],
    ];
    const runningLight = lensRows
      .map(([q, , top]) => [q, top])
      .concat(
        lensRows
          .slice(1, -1)
          .reverse()
          .map(([q, bottom]) => [q, bottom]),
      );
    // Bring the housing over the rolled intake rim at each end.
    const housing = (q, y, depth) => {
      const seat = 0.003 + 0.009 * (1 - smooth(q, 0.53, 0.624) + smooth(q, 0.759, 0.825));
      return bumper(q, y, seat - depth);
    };
    const runningPoint = (q, v, depth) => {
      const [, bottom, top] = profile(lensRows, q);
      return housing(q, mix(bottom, top, v), depth);
    };
    inset(
      runningLight,
      (u, v, r) => housing(u, v, mix(0.021, 0.006, smooth(r, 0.95, 1))),
      black,
      rubber,
      0.003,
    );
    inset(runningLight, (u, v) => housing(u, v, 0.002), cover, chrome, 0.0018);
    car.userData.lamps.push({ type: 'running', point: fitted(runningPoint(0.687, 0.5, -0.015)) });
    // Slanted partitions separate two fluted end sections from the centre reflector.
    const inner = (v) => 0.584 + 0.016 * v;
    const outer = (v) => 0.774 + 0.009 * v;
    for (const partition of [inner, outer])
      curve(
        (t) => {
          const v = 0.055 + 0.89 * t;
          return runningPoint(partition(v), v, 0.005);
        },
        0.0017,
        trim,
      );
    for (const inside of [true, false]) {
      patch(
        96,
        12,
        (u, v) => {
          const span = 0.064 + 0.872 * v;
          const q = inside ? mix(0.486, inner(span), u) : mix(outer(span), 0.862, u);
          const ribs = 0.002 * sin(24 * pi * u) + (inside ? 0 : 0.001 * cos(6 * pi * v));
          const taper = smooth(inside ? u : 1 - u, 0, 0.22);
          return runningPoint(q, span, 0.005 + taper * (0.003 + ribs + 0.003 * sin(pi * v)));
        },
        flutedSilver,
      );
    }
    const centreLens = (u, v, depth) => runningPoint(mix(inner(v), outer(v), u), v, depth);
    for (let i = 0; i < 6; i++) {
      patch(
        12,
        16,
        (u, v) =>
          centreLens(
            (i + u) / 6,
            0.09 + 0.84 * v,
            0.006 + 0.009 * sin(pi * v) + 0.003 * sin(pi * u) + 0.001 * sin(4 * pi * v),
          ),
        flutedSilver,
      );
    }
    patch(
      48,
      12,
      (u, v) =>
        centreLens(
          0.5 + 0.32 * cos(pi * u),
          0.58 + 0.075 * sin(pi * u) * sin(2 * pi * v),
          0.008 + 0.003 * sin(pi * u) * cos(2 * pi * v),
        ),
      runningBulb,
    );
    curve((u) => runningPoint(0.494 + 0.36 * u, 0.128, 0.0048), 0.002, runningBulb);
    // Put the adjoining panel seam in the same space as the lens stations.
    const quarterSeam = [
      sidePoint(1.485, 0.685, s, 0.003),
      sidePoint(1.421, 0.65, s, 0.003),
      sidePoint(1.377, 0.636, s, 0.003),
    ].map(panelPoint);
    buildingTailLights = true;
    function tail(u, v, offset = 0) {
      const corner = 0.054 * Math.max(0, (v - 0.79) / 0.21) ** 3 + 0.018 * Math.max(0, 1 - v / 0.11) ** 3;
      const t = mix(corner, 1, u);
      const [tx, ty, tz, bx, by, bz, dx, dy, dz] = edges.map((fn) => fn(t));
      const bulge = 4 * v * (1 - v);
      return V(
        mix(tx, bx, v) + dx * bulge + offset * (1 - t ** 8),
        mix(ty, by, v) + dy * bulge,
        s * (mix(tz, bz, v) + dz * bulge + offset * t),
      );
    }
    const cluster = patch(144, 56, tail, ruby);
    // Project into a constant-height sheet as the wing narrows, instead
    // of compressing a complete stack of reflectors into the pointed tip.
    const lampUV = cluster.geometry.attributes.uv;
    for (let i = 0; i < lampUV.count; i++) {
      const u = lampUV.getX(i),
        v = lampUV.getY(i);
      const height = 1 - smooth(u, 0.635, 1);
      lampUV.setY(i, 0.5 + (0.5 - v) * height);
    }
    car.userData.lamps.push({ type: 'tail', point: fitted(tail(0.44, 0.36, 0.034)) });
    // The return behind the rubber gasket closes the joint from every angle.
    const topEdge = (t) => tail(t, 0);
    for (const border of [topEdge, (t) => tail(t, 1), (t) => tail(0, t)]) {
      patch(
        144,
        2,
        (u, v) => {
          const p = border(u);
          const turn = T.MathUtils.smoothstep(Math.abs(p.z), 0.73, 0.87);
          return p.add(V(-0.044 * v * (1 - turn), -0.015 * v * (1 - turn), -s * 0.027 * v));
        },
        garnet,
      );
      const gasket = samples(100, border);
      // Continue the upper seam across the painted strip to the boot lid.
      if (border === topEdge) {
        gasket.unshift(...samples(6, (u) => panelPoint(surface(1.956, s * mix(0.61, 0.674, u), 0.002))));
      }
      line(gasket, 0.0035, black);
    }
    // The clear section follows the outer sweep of the red lens and has its
    // own narrow internal reflector seam.
    const reverse = (u, v) => {
      const t = 0.027 + 0.76 * u + 0.013 * (2 * v - 1) ** 6;
      const bottom = 0.922 - 0.023 * u ** 5;
      const bandWidth = (0.211 + 0.074 * u ** 2) * (1 - u ** 9);
      return tail(t, bottom - (1 - v) * bandWidth, 0.0021);
    };
    patch(128, 20, reverse, reverseLens);
    for (const v of [0, 1]) curve((t) => reverse(t, v), 0.0015, garnet);
    // The quarter-panel shut line runs into the leading tip of the tail lamp.
    line([tail(1, 0), ...quarterSeam], 0.002, black);
    buildingTailLights = false;
  }
  // Enamel crest on the bonnet and steering wheel, silver on the centre caps.
  patch(26, 26, (u, v) => surface(-1.96 + 0.083 * v, (u - 0.5) * 0.077, 0.003), crest);
  // Rounded acrylic plates, with the public demo registration printed on
  // the face. Build the UVs in the plate's local plane before rotating it.
  function plaque(w, h, depth, r, mat) {
    const outline = new T.Shape();
    const x = w / 2,
      y = h / 2;
    outline.moveTo(x - r, y);
    outline.lineTo(-x + r, y);
    outline.quadraticCurveTo(-x, y, -x, y - r);
    outline.lineTo(-x, -y + r);
    outline.quadraticCurveTo(-x, -y, -x + r, -y);
    outline.lineTo(x - r, -y);
    outline.quadraticCurveTo(x, -y, x, -y + r);
    outline.lineTo(x, y - r);
    outline.quadraticCurveTo(x, y, x - r, y);
    const geometry = new T.ExtrudeGeometry(outline, {
      depth: depth - 0.002,
      curveSegments: 6,
      bevelThickness: 0.001,
      bevelSize: 0.001,
      bevelSegments: 3,
    });
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / w, 0.5 + position.getY(i) / h);
    geometry.translate(0, 0, 0.001 - depth);
    return mesh(geometry, mat);
  }

  for (const x of [front, rear]) {
    const dir = Math.sign(x);
    const face = fitted(V(x === front ? -spec.length / 2 : rear - 0.004, x === front ? 0.355 : 0.378, 0));
    const canvas = document.createElement('canvas');
    canvas.width = 2080;
    canvas.height = 440;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = x === front ? '#fcfcf9' : '#ffbc16';
    ctx.fillRect(0, 0, 2080, 440);
    ctx.strokeStyle = 'rgba(28,26,19,0.68)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(17, 17, 2046, 406, 17);
    ctx.stroke();
    ctx.fillStyle = '#090a0c';
    ctx.textAlign = 'center';
    ctx.font = 'bold 420px Arial';
    // Each character occupies the same space, including the narrower digits.
    for (let i = 0; i < 6; i++) {
      const centre = 1040 + (i - 2.5) * 284 + (i < 3 ? -65 : 65);
      ctx.fillText('BOX987'[i], centre, 372, 236);
    }
    const acrylic = x === rear ? rearPlate : material(0xffffff, 0, 0.36);
    acrylic.map = new T.CanvasTexture(canvas);
    acrylic.map.colorSpace = T.SRGBColorSpace;
    acrylic.map.anisotropy = 8;
    if (x === rear) {
      // Two lamps in the recess light the reflective backing. Use the printed
      // colour so the black registration stays dark as the plate lights up.
      acrylic.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          vec2 plateUV = vec2(abs(vMapUv.x - 0.5) - 0.265, (1.05 - vMapUv.y) * 0.21);
          float lightPool = 0.78 / (1.0 + 58.0 * dot(plateUV, plateUV));
          totalEmissiveRadiance *= diffuseColor.rgb * lightPool;
          `,
        );
      };
    }
    const plate = plaque(0.518, 0.108, 0.005, 0.006, acrylic);
    const frame = plaque(0.523, 0.113, x === front ? 0.061 : 0.046, 0.008, rubber);
    for (const part of [plate, frame]) {
      part.rotation.y = (dir * pi) / 2;
      part.position.copy(face);
    }
    frame.position.x -= dir * 0.005;
  }
  // The boot badge is one continuous chrome casting. It follows the owner's
  // script in its own plane, including the open B and the loops of o and e.
  const script = new T.Shape();
  script.moveTo(40, 124);
  script.lineTo(47, 117);
  script.bezierCurveTo(118, 122, 195, 121, 211, 105);
  script.bezierCurveTo(230, 87, 144, 85, 111, 105);
  script.lineTo(89, 112);
  script.bezierCurveTo(118, 91, 149, 71, 174, 70);
  script.lineTo(145, 87);
  script.bezierCurveTo(209, 87, 246, 79, 249, 70);
  script.bezierCurveTo(248, 58, 186, 59, 119, 71);
  script.bezierCurveTo(165, 45, 283, 45, 277, 71);
  script.bezierCurveTo(272, 83, 249, 86, 231, 89);
  script.bezierCurveTo(258, 95, 246, 110, 218, 117);
  script.bezierCurveTo(251, 118, 268, 108, 285, 98);
  script.bezierCurveTo(322, 76, 341, 88, 334, 101);
  script.bezierCurveTo(327, 96, 314, 97, 302, 102);
  script.bezierCurveTo(243, 128, 317, 132, 339, 109);
  script.quadraticCurveTo(349, 100, 343, 93);
  script.lineTo(387, 93);
  script.quadraticCurveTo(403, 101, 420, 95);
  script.quadraticCurveTo(452, 80, 464, 98);
  script.bezierCurveTo(446, 95, 392, 111, 404, 121);
  script.quadraticCurveTo(417, 132, 459, 117);
  script.quadraticCurveTo(497, 127, 518, 123);
  script.lineTo(487, 104);
  script.bezierCurveTo(465, 91, 526, 80, 561, 86);
  script.lineTo(558, 98);
  script.quadraticCurveTo(530, 91, 497, 99);
  script.lineTo(542, 119);
  script.quadraticCurveTo(565, 126, 622, 77);
  script.lineTo(580, 82);
  script.quadraticCurveTo(586, 68, 632, 67);
  script.lineTo(646, 60);
  script.lineTo(657, 61);
  script.lineTo(655, 67);
  script.lineTo(673, 67);
  script.lineTo(669, 75);
  script.lineTo(646, 76);
  script.lineTo(591, 117);
  script.quadraticCurveTo(585, 129, 636, 122);
  script.bezierCurveTo(632, 103, 671, 83, 699, 84);
  script.bezierCurveTo(735, 86, 702, 112, 664, 121);
  script.quadraticCurveTo(712, 128, 761, 85);
  script.lineTo(805, 88);
  script.lineTo(796, 96);
  script.quadraticCurveTo(768, 93, 729, 127);
  script.quadraticCurveTo(720, 135, 706, 129);
  script.quadraticCurveTo(670, 137, 641, 131);
  script.quadraticCurveTo(586, 140, 566, 125);
  script.quadraticCurveTo(527, 144, 458, 129);
  script.quadraticCurveTo(407, 145, 386, 121);
  script.lineTo(367, 135);
  script.quadraticCurveTo(343, 132, 382, 111);
  script.quadraticCurveTo(391, 99, 353, 101);
  script.bezierCurveTo(354, 129, 286, 146, 261, 124);
  script.quadraticCurveTo(151, 139, 40, 124);
  const loop = new T.Path();
  loop.moveTo(653, 117);
  loop.bezierCurveTo(688, 109, 713, 89, 682, 96);
  loop.quadraticCurveTo(663, 102, 653, 117);
  script.holes.push(loop);
  const badge = new T.ExtrudeGeometry(script, {
    depth: 5,
    bevelSize: 1.5,
    bevelThickness: 2,
    bevelSegments: 3,
    curveSegments: 10,
  });
  const badgePoints = badge.attributes.position;
  for (let i = 0; i < badgePoints.count; i++) {
    const u = (badgePoints.getX(i) - 422) / 765;
    const v = (badgePoints.getY(i) - 94) / 84;
    const p = surface(1.939 + v * 0.054, -u * 0.396, 0.002 + 0.00052 * badgePoints.getZ(i));
    fitted(p).toArray(badgePoints.array, 3 * i);
  }
  badge.computeVertexNormals();
  mesh(badge, material(0xf4f5f8, 0.72, 0.2));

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
      const q = 0.205 + u * 0.559;
      const h = valanceHeight(q) + 0.053 * v * Math.sqrt(1 - (2 * u - 1) ** 4);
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
          const p = diffuser(t + 0.007 * cos(2 * pi * u), v * 0.93);
          return p.add(V(0.009 * sin(2 * pi * u) + 0.006 * (1 - v), 0.003 * (1 - v), 0));
        },
        black,
      );
    }
    for (const q of [0.452, 0.868]) {
      const sensor = (t, r = 1) =>
        endPoint(rear, s * (q + 0.012 * r * cos(2 * pi * t)), 0.426 + 0.012 * r * sin(2 * pi * t), 0.0015);
      curve((t) => sensor(t), 0.0011, black);
    }
  }
  // Rolled stainless lip with a recessed inner wall.
  function tailpipe(t, depth, r) {
    const a = t * 2 * pi;
    const component = (n) => Math.sign(n) * Math.abs(n) ** 0.58;
    return V(
      spec.length / 2 - depth,
      0.164 + 0.039 * r * component(sin(a)),
      (0.098 + 0.003 * sin(a)) * r * component(cos(a)),
    );
  }
  const stainless = material(0xc8cdd2, 0.88, 0.136);
  stainless.onBeforeCompile = (shader) => reflectSky(shader);
  patch(144, 28, (u, v) => tailpipe(u, 0.007 * (1 - sin(v * pi)), 0.93 + 0.07 * cos(v * pi)), stainless);
  patch(144, 10, (u, v) => tailpipe(u, 0.007 + 0.21 * v, 1 - 0.19 * smooth(v, 0.42, 0.857)), stainless);
  // Taper from the rolled outlet into the darker inner pipe.
  const inner = material(0x29282a, 0.56, 0.42);
  patch(144, 16, (u, v) => tailpipe(u, 0.007 + 0.066 * v, 0.86 - 0.137 * v), inner);
  patch(144, 4, (u, v) => tailpipe(u, 0.072, v * 0.729), shadowBlack);

  createWheels({
    car,
    axles: fittedAxles,
    axleInfo,
    tyreRadius,
    rimRadius,
    mesh,
    material,
    black,
    chrome,
  });
  return car;
}

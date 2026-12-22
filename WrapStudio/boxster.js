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
      // Raised forward edge of the clamshell. Turn the crown down at the
      // shoulders to meet the rear quarters beside the fabric top.
      if (x > 0.55 && x < 1.242 && q < 0.809) {
        const back = x - 0.014 * (1 - (q / 0.81) ** 2);
        const roll = smooth(x, 0.55, 0.956) * (1 - smooth(back, 0.956, 1.242));
        y += roll * (0.07 - 0.017 * smooth(q, 0, 0.425)) * (1 - smooth(q, 0.452, 0.809));
      }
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
    if (p.x < -1.275) {
      const forward = -p.x;
      const lead = smooth(forward, 1.43, 1.95);
      const outer = smooth(z, 0.055, 0.6);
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
      // The centre of the bonnet carries further forward than the recesses
      // beside the lamps. Ease this change out before the wing and plate.
      const centre = Math.max(0, 1 - (z / 0.559) ** 2) ** 2 * smooth(forward, 1.346, 2.09);
      p.x += mix(0.01 * lead * lip, lead * inset - 0.031 * centre, crown);
      p.y += 0.029 * centre * smooth(p.y, 0.47, 0.658);
      p.y -= lead * (0.011 + 0.008 * tip + 0.012 * outer) * smooth(p.y, 0.46, 0.633);
    }
    // The back of the deck rolls forward into the tail lights above the
    // broadest part of the bumper. Shape the two wings and the lamp rims
    // together, so their shared seams follow the change in section.
    if (p.x > 1.417 && p.y > 0.445) {
      const width = Math.abs(p.z);
      const deck = smooth(p.x, 1.417, 1.819) * smooth(p.y, 0.445, 0.724);
      const inner = 1 - smooth(width, 0.472, 0.793);
      const rail = smooth(width, 0.733, 0.928);
      const atLamps = smooth(width, 0, 0.603);
      const upright = 1 - smooth(p.y, 0.641, 0.815);
      // Keep the spoiler's trailing edge flatter than the shoulder above
      // the lights. This small return fades away before reaching the lens.
      const outerLip =
        smooth(width, 0, 0.501) * (1 - smooth(width, 0.419, 0.568)) * smooth(p.x, 1.827, 2.055);
      p.x += deck * 0.018 * outerLip;
      p.y -= deck * 0.014 * outerLip;
      p.x -= deck * (0.007 + inner * (0.013 + 0.009 * atLamps) + 0.007 * rail);
      p.y += deck * (0.002 + 0.018 * upright + 0.016 * atLamps);
      p.z -= Math.sign(p.z) * deck * (atLamps * (0.011 + inner * (0.014 + 0.014 * upright)) + 0.041 * rail);
      // Tuck the lamp tips into the rounded shoulders. Let the change
      // fade into the bumper and the wheel arch below them.
      const tip = smooth(width, 0.708, 0.886) * smooth(p.x, 1.52, 1.71) * smooth(p.y, 0.546, 0.731);
      p.z -= Math.sign(p.z) * 0.014 * tip;
      p.y += 0.011 * tip;
      p.x -= 0.011 * tip;
    }
    if (p.x > 1.58 && p.y < 0.794 && Math.abs(p.z) > 0.11) shapeRearBumper(p);
    return p;
  }

  function shapeRearBumper(p) {
    // Round the rear bumper into the quarter panel. The two UV grids
    // have different directions here. Use the same section in metres on
    // both, with a shallower return at the lower edge than at the lamp.
    if (p.x > 1.622 && p.x < 2.011 && p.y < 0.695 && Math.abs(p.z) > 0.52) {
      const height = p.y;
      const h = height - 0.456;
      const side = smooth(Math.abs(p.z), 0.52, 0.708);
      const round = smooth(p.x, 1.622, 1.762) * (1 - smooth(p.x, 1.89, 2.011));
      const band = smooth(height, 0.247, 0.357) * (1 - smooth(height, 0.614, 0.695));
      const d = p.x - 1.84;
      const crown = 0.841 - 0.034 * h - 1.87 * h * h + 1.64 * h ** 3;
      const slope = 0.416 - 0.076 * h + 2.91 * h * h - 8.7 * h ** 3;
      const curvature = 1.65 - 1.94 * h + 10.6 * h * h;
      const halfWidth = crown - slope * d - curvature * d * d - 5.3 * d ** 3;
      p.z = Math.sign(p.z) * mix(Math.abs(p.z), halfWidth, 0.91 * side * round * band);
    }

    // Keep the valance and the folded edges of the slots together.
    // The apron stands slightly proud of the body below the parking
    // sensors. The taper leaves the central tailpipe tunnel unchanged.

    const { x, y } = p,
      w = Math.abs(p.z);
    const shoulder = smooth(x, 1.59, 1.8) * (1 - smooth(x, 1.912, 2.12)) * smooth(w, 0.38, 0.71);
    const waist = smooth(y, 0.31, 0.427) * (1 - smooth(y, 0.529, 0.673));
    const lower = 1 - smooth(y, 0.315, 0.482);
    const skirt = smooth(x, 1.581, 1.84) * (1 - smooth(y, 0.272, 0.431));
    const outlet = smooth(w, 0.118, 0.183) * (1 - smooth(w, 0.55, 0.779));
    const inner = smooth(w, 0.11, 0.155) * (1 - smooth(w, 0.234, 0.39));
    const side = smooth(x, 1.59, 1.8) * (1 - smooth(x, 1.99, 2.133)) * smooth(w, 0.48, 0.723);
    const tip = smooth(y, 0.532, 0.616) * (1 - smooth(y, 0.692, 0.794));
    p.x +=
      side * (0.012 * lower + 0.0025 * waist) +
      skirt * (0.0133 * outlet + 0.0055 * inner + 0.0028 * smooth(w, 0.425, 0.623));
    p.y -=
      skirt *
      (0.0102 * outlet +
        0.0106 * smooth(w, 0.38, 0.715) +
        0.017 * inner +
        0.0031 * smooth(w, 0.398, 0.558) * (1 - smooth(w, 0.58, 0.761)));
    p.z += Math.sign(p.z) * shoulder * (0.001 * waist - 0.0036 * lower + 0.0082 * tip);
  }

  function panelPoint(p) {
    const { x, y } = p,
      z = Math.abs(p.z);
    const nose = smooth(-x, 1.59, 2.16),
      tail = smooth(x, 1.545, 2.11);
    const wing = mix(wingLift(x), sideLift(x), smooth(z, 0.7, 0.875));
    const deck = smooth(x, 1.02, 1.39) * (1 - smooth(x, 1.77, 2.086));
    const crossfall = mix(smooth(z, 0.27, 0.69), smooth(z, 0.082, 0.692), deck);
    const upper = mix(centreLift(x), wing, crossfall);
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
  function line(points, r, mat, closed = false, parent, form) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => (form ? form(fitted(p.clone())) : fitted(p.clone()))),
      closed,
    );
    const steps = Math.max(20, points.length * 2, Math.ceil(path.getLength() / 0.006));
    const sides = r < 0.003 ? 8 : r < 0.009 ? 12 : r < 0.018 ? 18 : 24;
    path.arcLengthDivisions = Math.max(200, steps * 2);
    return mesh(new T.TubeGeometry(path, steps, r, sides, closed), mat, parent);
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const curve = (fn, r, mat) => line(samples(30, fn), r, mat);
  // UVs use the unformed panel. Apply the last shaping pass in
  // physical coordinates so adjoining panels share a common surface.
  function patch(nx, ny, point, mat, uv, { omitCell, form } = {}) {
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
        fitted(vertex.copy(p));
        if (form) form(vertex, u, v);
        vertex.toArray(xyz, 3 * k);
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
  // Long, continuous sections across the rear lid and the tops of the
  // wings. Work in metres after fitting the shoulder, so the crown of
  // the lid doesn't follow the changing width of the panel grid.
  const lidHeight = spline(
    [
      [1.22, 0.975],
      [1.317, 0.946],
      [1.41, 0.932],
      [1.564, 0.914],
      [1.695, 0.887],
      [1.819, 0.848],
      [1.942, 0.802],
      [2.104, 0.734],
    ],
    1,
    -0.315,
    -0.461,
  );
  const stopEdge = (q) => 1.19 - 0.005 * smooth(Math.abs(q), 0, 0.27);
  const stopSpan = (v) => 0.294 - 0.05 * v - 0.018 * Math.max(0, v) ** 6;
  function crownDeck(p, station, q, lift = 0) {
    // A shallow rebate for the unlit stop lamp directly under the
    // clamshell shut line. Blend it out around the ends of the lens.
    if (station > 1.17 && station < 1.272 && Math.abs(q) < 0.3) {
      const depth = (station - stopEdge(q)) / 0.081;
      const recess =
        smooth(depth, 0, 0.29) *
        (1 - smooth(depth, 0.45, 1)) *
        (1 - smooth(Math.abs(q), stopSpan(depth) - 0.021, stopSpan(depth)));
      p.y -= 0.006 * recess;
    }
    if (station <= 1.27 || Math.abs(q) >= 0.963) return p;
    const { x } = p,
      w = Math.abs(p.z);
    const fit =
      T.MathUtils.smootherstep(station, 1.27, 1.51) *
      (1 - T.MathUtils.smootherstep(station, 1.973, rear)) *
      (1 - T.MathUtils.smootherstep(Math.abs(q), 0.766, 0.963));
    const top = lidHeight(x) - (0.148 - 0.009 * smooth(x, 1.46, 1.9)) * w * w;
    const shoulder =
      (0.04 + 0.012 * smooth(x, 1.34, 1.65) - 0.026 * smooth(x, 1.69, 1.955)) *
      T.MathUtils.smootherstep(w, 0.334, 0.762);
    const drop = 3.55 * Math.max(0, w - 0.694) ** 2;
    p.y = mix(p.y, top + shoulder - drop + lift, fit);
    return p;
  }
  // Cross sections of the bumper, continuing along the wings. Radius
  // in tenths of a millimetre, sampled every 0.15 radians from the
  // centreline at 105 mm height intervals. A uniform cubic B-spline
  // keeps the reflections smooth across all three panel boundaries.
  const rearSections = [
    [7580, 7691, 8013, 8487, 8962, 9244, 9236, 8960, 8519, 8014, 7518, 7072],
    [8294, 8343, 8537, 8932, 9452, 9781, 9846, 9636, 9150, 8575, 8067, 7675],
    [8703, 8728, 8845, 9152, 9652, 9997, 10132, 9981, 9462, 8916, 8483, 8147],
    [8782, 8821, 8929, 9168, 9560, 9918, 10111, 9926, 9435, 9071, 8782, 8474],
    [8510, 8576, 8737, 8952, 9198, 9612, 9873, 9507, 9147, 9112, 8958, 8640],
    [7930, 8002, 8193, 8410, 8607, 9058, 9399, 9077, 8940, 9101, 8986, 8642],
    [7085, 7148, 7305, 7509, 7785, 8276, 8730, 8837, 8940, 9036, 8866, 8482],
    [5961, 5990, 6095, 6325, 6742, 7345, 8035, 8630, 8941, 8903, 8617, 8166],
  ];
  function sectionRadius(rows, u, v) {
    const i = Math.floor(u),
      j = Math.min(rows.length - 4, Math.floor(v));
    // At the centreline reflect the first control point across the car.
    const sample = (row) => cubicSection(row[Math.abs(i)], row[i + 1], row[i + 2], row[i + 3], u - i);
    return (
      0.0001 *
      cubicSection(sample(rows[j]), sample(rows[j + 1]), sample(rows[j + 2]), sample(rows[j + 3]), v - j)
    );
  }
  function cubicSection(a, b, c, d, t) {
    const s = 1 - t;
    return (
      (a * s ** 3 + b * (4 - 6 * t * t + 3 * t ** 3) + c * (4 - 6 * s * s + 3 * s ** 3) + d * t ** 3) / 6
    );
  }
  // The upper wings roll over a second axis running front to back
  // over the wheels. Longitudinal stations every 114 mm, angles every 0.225 rad.
  // The outer control rows set tangents outside the visible surface.
  const wingSections = [
    [3249, 2936, 2819, 2873, 3017, 3088, 2963, 2708, 2477, 2411, 2565, 2946, 3527],
    [3326, 2998, 2861, 2908, 3096, 3227, 3085, 2809, 2588, 2582, 2797, 3209, 3757],
    [3400, 3058, 2899, 2929, 3130, 3310, 3166, 2870, 2634, 2636, 2843, 3206, 3681],
    [3458, 3111, 2938, 2945, 3136, 3347, 3224, 2914, 2646, 2569, 2648, 2912, 3367],
    [3474, 3130, 2961, 2961, 3150, 3383, 3242, 2903, 2622, 2466, 2443, 2627, 3050],
    [3413, 3055, 2890, 2905, 3119, 3390, 3184, 2742, 2559, 2460, 2442, 2572, 2878],
    [3274, 2864, 2635, 2572, 2661, 3001, 3112, 2631, 2446, 2438, 2436, 2522, 2738],
    [3072, 2642, 2346, 2187, 2114, 2376, 2861, 2608, 2252, 2154, 2159, 2258, 2474],
    [2704, 2312, 2031, 1869, 1787, 1771, 1797, 1807, 1799, 1731, 1733, 1837, 2050],
    [1971, 1583, 1317, 1164, 1067, 924, 758, 786, 941, 1044, 1145, 1267, 1442],
    [788, 386, 119, -26, -100, -171, -245, -256, -172, -14, 187, 390, 587],
  ];
  function wingSkin(p, lift = 0) {
    const { x, y, z } = p;
    if (x <= 1.035 || x >= 1.905 || y <= 0.591 || Math.abs(z) <= 0.551) return p;
    const dy = y - 0.653,
      dz = Math.abs(z) - 0.6;
    const angle = Math.atan2(dy, dz);
    const arch = Math.hypot(x - fittedAxles[1], y - 0.334);
    const weight =
      smooth(x, 1.035, 1.36) *
      (1 - smooth(x, 1.772, 1.905)) *
      smooth(arch, 0.365, 0.462) *
      smooth(angle, -0.194, 0.17) *
      (1 - smooth(angle, 1.185, 1.755));
    if (!weight) return p;
    const target = sectionRadius(wingSections, (angle + 0.3) / 0.225, (x - 1.03) / 0.114);
    const scale = mix(1, (target + lift) / Math.hypot(dy, dz), weight);
    p.y = 0.653 + scale * dy;
    p.z = Math.sign(z) * (0.6 + scale * dz);
    return p;
  }
  function rearSkin(p, lift = 0) {
    const { x, y, z } = p;
    if (x <= 1.39 || y <= 0.318 || y >= 0.837) return p;
    const dx = x - 1.306,
      w = Math.abs(z);
    const theta = Math.atan2(w, dx);
    const shoulder = smooth(theta, 0.87, 1.16);
    const opening = 1 - (1 - smooth(w, 0.357, 0.494)) * (1 - smooth(y, 0.585, 0.61));
    const arch = Math.hypot(x - fittedAxles[1], Math.max(0, y - 0.334));
    const weight =
      opening *
      smooth(y, 0.318, 0.417) *
      (1 - smooth(y, 0.698 + 0.064 * shoulder, 0.738 + 0.099 * shoulder)) *
      smooth(x, 1.39, 1.61) *
      smooth(arch, 0.353, 0.446);
    if (!weight) return p;
    const target = sectionRadius(rearSections, theta / 0.15 - 1, (y - 0.3) / 0.105);
    // A soft horizontal break just below the lamps continues the
    // top edge of the number plate recess into the bumper corners.
    const band = smooth(theta, 0.316, 0.573) * (1 - smooth(theta, 0.75, 1.198));
    const shoulderLine = 0.588 - 0.033 * smooth(theta, 0.51, 1.12);
    const ledge = 0.0059 * Math.exp(-(((y - shoulderLine) / 0.066) ** 2));
    const lower = 0.0038 * Math.exp(-(((y - 0.446) / 0.094) ** 2));
    const scale = mix(1, (target + band * (ledge - lower) + lift) / Math.hypot(dx, z), weight);
    p.x = 1.306 + scale * dx;
    p.z *= scale;
    return p;
  }
  const body = patch(nx, ny, (u, v) => surface(mix(front, rear, u), v * 4 - 2), paint, bodyUV, {
    omitCell: (i, j) =>
      (i > cowl && i <= bulkhead && j > ny / 2 - edge && j <= ny / 2 + edge) ||
      sideHole(i, j) ||
      insideLamp(mix(front, rear, (i - 0.5) / nx), Math.abs((4 * (j - 0.5)) / ny - 2)),
    form: (p, u, v) => wingSkin(rearSkin(crownDeck(p, mix(front, rear, u), v * 4 - 2))),
  });
  // Locate trim on the actual panel at a given height, including the corners
  // where a line of constant height crosses several rows of the bumper mesh.
  function endPoint(x, q, y, offset = 0, p = surface(x, q)) {
    p.x += endInset(x, y, p.y, q) + Math.sign(x) * offset;
    p.y = y;
    p.z += q * flank(x, y, shoulder(x));
    if (x === rear) {
      // The number plate sits on a nearly flat pad. Round the four corners
      // of the opening before blending its sides back into the bumper.
      const width = 0.354 + (y - 0.38) * 0.255;
      const radius = 0.037 + 0.021 * (1 - smooth(y, 0.337, 0.43));
      const dx = Math.abs(p.z) - width + radius;
      const dy = Math.abs(y - 0.3765) - 0.094 + radius;
      const distance = Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - radius;
      // The top overhang casts a shadow across the number plate. The
      // shorter return at the bottom rolls out to a thin painted ledge.
      const lip = 1 - smooth(Math.abs(q), 0.21, 0.48);
      p.x +=
        lip *
        (0.006 * smooth(y, 0.451, 0.494) * (1 - smooth(y, 0.494, 0.622)) +
          0.022 * (1 - smooth(y, 0.21, 0.302)));
      // Two radii around the lower edge of the recess. A slim rolled
      // inner sill meets a wider, flatter return across the apron.
      const step = 1 - smooth(y, 0.298, 0.356);
      const reveal = mix(
        smooth(distance, -0.008, 0.018),
        0.33 * smooth(distance, -0.012, -0.002) + 0.67 * smooth(distance, -0.001, 0.015),
        step,
      );
      p.x = mix(2.097 + 0.034 * (y - 0.39) - 0.014 * p.z * p.z + offset, p.x, reveal);
    }
    return p;
  }
  const slotCentre = 0.503,
    slotRadius = 0.312;
  function valanceHeight(q) {
    const z = Math.abs(q);
    const centre = 1 - smooth(z, 0.102, 0.166);
    return 0.16 + 0.031 * smooth(z, 0.67, 1) + 0.069 * centre + 0.048 * slotArch(z);
  }
  function slotArch(q) {
    return Math.sqrt(Math.max(0, 1 - ((q - slotCentre) / slotRadius) ** 8));
  }
  function end(x, q, t, offset = 0) {
    const p = surface(x, q);
    const bottom = x === rear ? valanceHeight(q) : sill(x);
    let y = mix(p.y, bottom, t);
    if (x === rear) {
      // Keep the rows level across the plate recess. Let the arch above
      // each outlet affect only the lowermost rows, and match the side
      // panel vertices exactly along the two outer edges.
      const level =
        mix(0.67, 0.16, t) + (p.y - 0.67) * (1 - smooth(t, 0, 0.346)) + (bottom - 0.16) * smooth(t, 0.746, 1);
      y = mix(level, y, smooth(Math.abs(q), 0.69, 0.973));
    }
    return endPoint(x, q, y, offset, p);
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
  // The centre slot tucks under the number plate. Its ends run out
  // into the painted chin just short of the two radiator intakes.
  const slotHeight = 0.24;
  const centreIntake = duct(
    [
      [-0.397, 0.234],
      [-0.36, 0.249],
      [-0.234, 0.253],
      [-0.12, 0.252],
      [0, 0.252],
      [0.12, 0.252],
      [0.234, 0.253],
      [0.36, 0.249],
      [0.397, 0.234],
      [0.367, 0.228],
      [0.311, 0.228],
      [0.178, 0.229],
      [0, 0.229],
      [-0.178, 0.229],
      [-0.311, 0.228],
      [-0.367, 0.228],
    ],
    0,
    slotHeight,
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
      x === front ? { omitCell: frontHole } : { form: (p) => wingSkin(rearSkin(p)) },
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
      x === rear ? across : 144,
      12,
      (u, v) => {
        const p = end(x, 2 * u - 1, 1);
        p.x = mix(p.x, limit, v);
        // Leave a tunnel for the outlet until the pipe disappears forward
        // under the car. Follow the same arch as the valance at the join.
        const tunnel = x === rear ? 1 - smooth(Math.abs(p.z), 0.098, 0.152) : 0;
        const floor = mix(v, smooth(v, 0.495, 1), tunnel);
        p.y = mix(p.y, 0.156, floor) - 0.009 * sin(pi * floor);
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
  intakeBlade.specularIntensity = 0.6;
  intakeBlade.color.setHex(0x090b0e);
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
    // The centre slot needs more overlap vertically to cover a whole row
    // of bumper cells. Keep the ends clear of the radiator openings.
    function edge(u, v) {
      const p = shape.ring(u, mix(1.103, 0.912, v));
      if (shape === centreIntake) {
        p.x *= 1 - 0.034 * (1 - v);
        p.y += (p.y - slotHeight) * 0.18 * (1 - v);
      }
      return p;
    }
    const lip = (u, v) => {
      const p = edge(u, v);
      const inset = shape === centreIntake ? 0.00052 - 0.01002 * v ** 9 : 0.0006 - 0.0101 * v ** 4;
      return endPoint(front, s * p.x, p.y, inset);
    };
    patch(176, shape === centreIntake ? 32 : 16, lip, paint, (p, u, v) => endUV(front, p, s * edge(u, v).x));
    patch(176, 8, (u, v) => point(u, 0.913 - 0.102 * v, -0.0095 - deep * v), ventBlack);
    const grille = patch(176, 10, (u, v) => point(u, 0.813 * v, -0.0095 - deep), radiatorCore);
    const { position, uv } = grille.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getZ(i) / 0.026, position.getY(i) / 0.009);
  }
  reveal(centreIntake, 1, 0.068);
  for (const y of [0.234, 0.24, 0.246]) {
    curve((t) => endPoint(front, 0.375 * (2 * t - 1), y, -0.014), 0.0013, louvre);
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
  // The lid and spoiler have a narrow recessed joint, with the edges
  // of the two panels turning down towards a dark floor. Sample it
  // across the skin so the joint still fits on the curved corners.
  const shutLine = material(0x0a0b0e, 0.065, 0.64);
  const lidStart = [1.166, 0.695];
  const spoilerEnd = [2.023, 0.609];
  const lightJoint = [1.956, 0.616];
  function deckGap(stations, halfWidth) {
    const path = new T.CatmullRomCurve3(stations.map(([x, q]) => V(x, q, 0)));
    const steps = Math.ceil(path.getLength() / 0.0035);
    path.arcLengthDivisions = steps * 2;
    const row = path.getSpacedPoints(steps);
    const edge = row.map((p, i) => {
      const along = row[Math.min(steps, i + 1)].clone().sub(row[Math.max(0, i - 1)]);
      const border = smooth(p.x, 1.942, 2.084);
      // Convert lateral station to approximate metres on the deck.
      return V(-0.88 * along.y, along.x, 0)
        .normalize()
        .multiplyScalar(halfWidth * (1 + 0.62 * border));
    });
    const h = [-0.0006, 0.001, 0.0012, 0.00062, 0.00038, 0.00062, 0.0012, 0.001, -0.0006];
    function gapPoint(u, v) {
      const i = Math.round(u * steps),
        d = 2 * v - 1;
      return [row[i].x + d * edge[i].x, row[i].y + (d * edge[i].y) / 0.88, h[Math.round(v * (h.length - 1))]];
    }
    patch(steps, h.length - 1, (u, v) => surface(...gapPoint(u, v)), shutLine, undefined, {
      form(p, u, v) {
        const [x, q, lift] = gapPoint(u, v);
        wingSkin(crownDeck(p, x, q, lift), lift);
      },
    });
  }
  const bonnetJoint = [-1.965, 0.501];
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
        // Keep the rear liner inside the turned-under corner of the
        // bumper, even where the wheel opening flares into the sill.
        const tuck = axle > 0 && d > 0 ? 0.021 : 0;
        const lip = (v) => (deflector ? 0.013 : 0) * v ** 2;
        const spat = (u, v) =>
          V(
            p.x + d * (0.031 * u - 0.016 * v * v - lip(v) * (1 - u)),
            mix(p.y + 0.096, 0.147 + 0.008 * (2 * u - 1) ** 2, v),
            p.z +
              s *
                (0.005 -
                  tuck * (0.69 + 0.31 * u) -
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
    function seam(coords, radius = 0.003) {
      const path = new T.CatmullRomCurve3(coords.map(([x, u]) => V(x, u, 0)));
      line(
        samples(136, (t) => {
          const p = path.getPoint(t);
          return surface(p.x, s * p.y, 0.002);
        }),
        radius,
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
    seam(
      [
        [-0.766, 0.743],
        [-1.1, 0.656],
        [-1.62, 0.551],
        [-1.91, 0.519],
        bonnetJoint,
        [-2.006, 0.477],
        [-2.028, 0.422],
        [-2.04, 0.311],
        [-2.045, 0.159],
        [-2.047, 0.026],
        [-2.047, 0],
      ],
      0.0022,
    );
    // The shallow waist keeps the gap almost straight in rear elevation
    // as the deck narrows in plan. Both sides meet the spoiler at one point.
    deckGap(
      [
        lidStart,
        [1.293, 0.657],
        [1.46, 0.624],
        [1.57, 0.619],
        [1.68, 0.628],
        [1.77, 0.634],
        [1.856, 0.631],
        lightJoint,
        spoilerEnd,
        [2.069, 0.598],
        [2.098, 0.585],
        [2.112, 0.556],
        [2.116, 0.504],
        [2.117, 0.38],
        [2.113, 0.226],
        [2.113, 0],
      ].map(([x, q]) => [x, s * q]),
      0.00325,
    );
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
  const backGlass = pane(0x657278, 0.65);
  backGlass.metalness = 0.56;
  backGlass.roughness = 0.109;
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
    [0.848, 0.977, 1.033, 0.688, 0.688, 0.914],
    [1, 1.056, 0.901, 0.676, 0.85, 0.875],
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
      [0.186, 0.716],
      [0.224, 0.686],
      [0.292, 0.677],
      [0.5, 0.676],
      [0.708, 0.677],
      [0.776, 0.686],
      [0.814, 0.716],
      [0.832, 0.809],
      [0.81, 0.851],
      [0.76, 0.868],
      [0.5, 0.876],
      [0.24, 0.868],
      [0.19, 0.851],
      [0.168, 0.809],
    ],
    0.5,
    0.774,
  );
  const across = 184,
    rows = 140,
    railEnd = 0.65;
  const firstRow = Math.round(rows * railEnd);
  const canvasTop = patch(across, rows, roof, cloth, undefined, {
    omitCell: (i, j) => backlight.inside((i - 0.5) / across, (j - 0.5) / rows),
  });
  softTop.add(canvasTop);
  function rearPane(t, r) {
    const p = backlight.ring(t, r);
    return roof(p.x, p.y);
  }
  const windowPane = patch(168, 64, rearPane, backGlass);
  softTop.add(windowPane);
  // The small maker's mark at the foot of the glass uses the same
  // outlines as the sill lettering. Clamp the white margin outside
  // the mark, so only a tiny texture is needed for the entire pane.
  if (typeof sillLettering !== 'undefined') {
    const mark = document.createElement('canvas');
    mark.width = 512;
    mark.height = 64;
    const g = mark.getContext('2d');
    g.fillStyle = 'white';
    g.fillRect(0, 0, mark.width, mark.height);
    g.fillStyle = '#1c2023';
    g.translate(15, 10);
    g.scale(0.668, 0.78);
    g.fill(sillLettering, 'evenodd');
    const texture = new T.CanvasTexture(mark);
    texture.anisotropy = 4;
    backGlass.map = texture;
    const uv = windowPane.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const p = backlight.ring(uv.getX(i), uv.getY(i));
      uv.setXY(i, 0.5 + (0.5 - p.x) * 9.5, 0.5 + (0.854 - p.y) * 55);
    }
  }
  softTop.add(
    patch(
      168,
      12,
      (u, v) => {
        const lip = 0.0019 + 0.0018 * sin(pi * v);
        return rearPane(u, 0.983 + v * 0.078).add(V(lip, lip, 0));
      },
      rubber,
    ),
  );
  softTop.add(curve((t) => rearPane(t, 1.061), 0.0027, cloth));
  // Use the actual curved opening to terminate every heater strip at
  // the glass edge. Draw the thin tracks after the translucent pane.
  const heater = new T.MeshBasicMaterial({
    color: 0x503329,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const perimeter = samples(192, (t) => backlight.ring(t));
  for (let i = 0; i < 9; i++) {
    const v = 0.694 + 0.0186 * i;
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
  for (const v of [0.04, 0.427, 0.636]) {
    softTop.add(curve((t) => roof(t, v), v === 0.427 ? 0.0026 : 0.0015, piping));
  }
  // Follow the intersection of the sloping canvas and the painted cover
  // with a continuous rubber seal. The deck is close to linear in width
  // across the opening. Solve for the corresponding roof row at each edge.
  function hoodSeal(u) {
    let lo = 0.87,
      hi = 0.982;
    for (let i = 0; i < 9; i++) {
      const v = mix(lo, hi, 0.5);
      const p = roof(u, v);
      const q = (0.68 * p.z) / surface(p.x, 0.68).z;
      if (p.y > surface(p.x, q).y) lo = v;
      else hi = v;
    }
    return roof(u, lo);
  }
  softTop.add(line(samples(92, hoodSeal), 0.005, rubber));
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
      const base = V(mix(0.453, 0.85, u), 0.878 - 0.003 * u + 0.015 * sin(pi * u), s * mix(0.715, 0.676, u));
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

  function recessedOptics(material, depth) {
    // Project the view ray a few millimetres behind the clear cover.
    // The UV gradients follow its curved surface, so the individual
    // reflectors move behind the specular highlight as the car turns.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.opticDepth = { value: depth };
      shader.fragmentShader =
        'uniform float opticDepth;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 axis = cross(dx,dy);
        vec3 ray = normalize(vViewPosition)*opticDepth;
        vec2 offset = vec2(dot(cross(dy,axis),ray),dot(cross(axis,dx),ray))/max(dot(axis,axis),1e-20);
        vec2 shift = dFdx(vMapUv)*offset.x+dFdy(vMapUv)*offset.y;
        vec2 edge = min(vMapUv,1.-vMapUv);
        vec2 opticUV = vMapUv + clamp(shift,-.036,.036)*smoothstep(.0,.074,min(edge.x,edge.y));
        diffuseColor *= texture2D(map,opticUV);
      `,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance *= texture2D(emissiveMap,opticUV).rgb;
        #endif
      `,
          );
      reflectSky(shader);
    };
  }
  // Separate the three lit sections from the tinted plastic so the
  // outer return stays dark with the sidelights on.
  function rearLens() {
    function sheet() {
      const canvas = document.createElement('canvas');
      canvas.width = 2048;
      canvas.height = 896;
      const c = canvas.getContext('2d');
      c.scale(2, 2);
      return c;
    }
    const lens = sheet(),
      emit = sheet();
    const wash = (c, x, y, w, h, colors) => {
      const ramp = c.createLinearGradient(x, y, x, y + h);
      colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color));
      c.fillStyle = ramp;
      c.fillRect(x, y, w, h);
    };
    wash(lens, 0, 0, 1024, 448, ['#4c0009', '#e2091d', '#c3061a', '#f51927', '#63000c']);
    emit.fillStyle = '#0e0000';
    emit.fillRect(0, 0, 1024, 448);
    for (const [y, h, count] of [
      [34, 66, 14],
      [115, 90, 15],
      [215, 68, 14],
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
            ? ['#ff3e47', '#ec1028', '#90000b', '#ad0011', '#fd2a2d']
            : ['#470000', '#bb0000', '#700000', '#390000', '#bb0000'],
        );
        for (let i = 0; i < count; i++) {
          const x = 51 + 46 * i;
          const cy = y + h * 0.54;
          const bowl = c.createRadialGradient(x, cy - 4, 1, x, cy, 23);
          bowl.addColorStop(0, c === lens ? '#ff5a4840' : '#fff7ce');
          bowl.addColorStop(0.29, c === lens ? '#ff292540' : '#ff4d22');
          bowl.addColorStop(0.73, '#57001130');
          bowl.addColorStop(1, '#80000500');
          c.fillStyle = bowl;
          c.fillRect(x - 23, cy - 23, 46, 46);
          c.strokeStyle = c === lens ? '#ff847a3a' : '#ff200066';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(x, cy, 18, 0.15 * pi, 0.92 * pi);
          c.stroke();
        }
        c.restore();
      }
    }
    // Behind the lens, the three red chambers run into an unlit triangular
    // side reflector. Raised prisms scatter its return across the wing.
    lens.save();
    lens.beginPath();
    lens.moveTo(688, 0);
    lens.quadraticCurveTo(755, 218, 656, 448);
    lens.lineTo(1024, 448);
    lens.lineTo(1024, 0);
    lens.clip();
    wash(lens, 650, 0, 374, 448, ['#52020b', '#c30315', '#970011', '#d90719', '#550009']);
    for (let row = 0; row < 54; row++) {
      for (let x = 652 + (row % 2) * 5; x < 1024; x += 10) {
        const y = row * 8.5;
        lens.beginPath();
        lens.moveTo(x, y + 8);
        lens.lineTo(x + 4.7, y);
        lens.lineTo(x + 9.4, y + 8);
        lens.fillStyle = '#ff423450';
        lens.fill();
        lens.fillStyle = '#ff86874a';
        lens.fillRect(x + 4, y + 2, 1.5, 4);
      }
    }
    lens.restore();
    const shade = lens.createLinearGradient(0, 0, 1024, 0);
    for (const [p, c] of [
      [0, '#43000adb'],
      [0.04, '#c1081300'],
      [0.53, '#e10a1911'],
      [0.698, '#78000f55'],
      [0.812, '#ef082010'],
      [1, '#5b000bc9'],
    ])
      shade.addColorStop(p, c);
    lens.fillStyle = shade;
    lens.fillRect(0, 0, 1024, 448);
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
      roughness: 0.23,
      clearcoat: 0.52,
      clearcoatRoughness: 0.117,
      side: T.DoubleSide,
    });
    finish.map.colorSpace = finish.emissiveMap.colorSpace = T.SRGBColorSpace;
    finish.map.anisotropy = finish.emissiveMap.anisotropy = 4;
    recessedOptics(finish, 0.0068);
    return finish;
  }
  // Fine prisms in the clear reverse lamps.

  function reflectorSheet() {
    const tile = document.createElement('canvas');
    tile.width = 1024;
    tile.height = 256;
    const c = tile.getContext('2d');
    const fill = c.createLinearGradient(0, 0, 0, tile.height);
    const stops = ['#453847', '#86818b', '#d1ced2', '#fbf5e4', '#a79d99', '#f9f6f0', '#43333e'];
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    c.fillStyle = fill;
    c.fillRect(0, 0, tile.width, tile.height);
    // Darker transition where the clear strip turns up around the corner.
    const turn = c.createLinearGradient(0, 0, 1024, 0);
    for (const [stop, color] of [
      [0, '#70394832'],
      [0.32, '#ccf0ff15'],
      [0.71, '#4b576d3a'],
      [0.824, '#1613209c'],
      [0.94, '#ffe4df21'],
      [1, '#fff5ff79'],
    ])
      turn.addColorStop(stop, color);
    c.fillStyle = turn;
    c.fillRect(0, 0, 1024, 256);
    const pitch = 9;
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
      metalness: 0.57,
      clearcoat: 0.58,
      clearcoatRoughness: 0.09,
      roughness: 0.27,
      side: T.DoubleSide,
      emissive: 0x635e6a,
    });
    mat.map.colorSpace = T.SRGBColorSpace;
    mat.map.anisotropy = 4;
    recessedOptics(mat, 0.0042);
    return mat;
  }
  const flutedSilver = material(0xf8f6f3, 0.715, 0.127);
  flutedSilver.vertexColors = true;
  // The silvered reflectors have a dark cutoff beneath the bulb. Model
  // the flutes in relief and shade the recessed floors between facets.
  function facet(nx, ny, point, tone) {
    const part = patch(nx, ny, point, flutedSilver);
    const { uv } = part.geometry.attributes;
    const color = new T.BufferAttribute(new Float32Array(3 * uv.count), 3);
    for (let i = 0; i < uv.count; i++) {
      const level = tone(uv.getX(i), uv.getY(i));
      color.setXYZ(i, level, level, level);
    }
    part.geometry.setAttribute('color', color);
  }
  flutedSilver.emissive.setHex(0x3e3e41);
  const runningBulb = material(0xe4ecf5, 0.14, 0.17);
  const ruby = rearLens();
  // The position lights, dipped beams and rear clusters illuminate at night.
  // Reverse lights and the high brake strip stay off on a parked car.
  const reverseLens = reflectorSheet(),
    brakeLens = material(0x9faeb8, 0.43, 0.296);
  const rearPlate = material(0xffffff, 0, 0.36);
  car.userData.lamps = [];
  car.userData.lightsOn = (on) => {
    glass.emissive.setHex(on ? 0xd5eaff : 0);
    glass.emissiveIntensity = on ? 3 : 1;
    ruby.emissive.setHex(on ? 0xff2c14 : 0x650106);
    ruby.emissiveIntensity = on ? 2.07 : 0.26;

    flutedSilver.emissive.setHex(on ? 0x64768b : 0x3e3e41);
    runningBulb.emissive.setHex(on ? 0xcbe4ff : 0x363b41);
    runningBulb.emissiveIntensity = on ? 3 : 1;
    reverseLens.emissiveIntensity = on ? 0.04 : 0.52;
    rearPlate.emissive.setHex(on ? 0xffecd0 : 0);
  };
  const garnet = material(0x410209, 0.21, 0.19);
  // Lens rims fitted to the video silhouettes. The bow at mid-height follows
  // the quarter panel as it turns from the boot lid into the rear wing.
  const lampRows = [
    // station, top xyz, bottom xyz, bow xyz
    [0, 1.9116, 0.7908, 0.5443, 2.0411, 0.6885, 0.5271, 0.024, 0.011, 0.003],
    [0.15, 1.8905, 0.8036, 0.5787, 2.0277, 0.6783, 0.5678, 0.023, 0.011, 0.007],
    [0.3, 1.8665, 0.8161, 0.6191, 2.0029, 0.6693, 0.6177, 0.019, 0.009, 0.01],
    [0.45, 1.8383, 0.8288, 0.6684, 1.9685, 0.6583, 0.6778, 0.012, 0.006, 0.009],
    [0.6, 1.8079, 0.8349, 0.7215, 1.9197, 0.6548, 0.7377, 0.006, 0.003, 0.006],
    [0.7, 1.7899, 0.8326, 0.7613, 1.8792, 0.6589, 0.7772, 0.004, 0.002, 0.007],
    [0.78, 1.7761, 0.8226, 0.802, 1.8363, 0.6708, 0.8091, 0.003, 0.002, 0.009],
    [0.87, 1.7501, 0.7993, 0.8479, 1.7802, 0.6945, 0.8495, 0.002, 0.001, 0.008],
    [0.935, 1.7167, 0.7763, 0.8687, 1.7331, 0.7229, 0.8701, 0.001, 0, 0.003],
    [1, 1.675, 0.7515, 0.8789, 1.675, 0.7515, 0.8789, 0, 0, 0],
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
          const end = 1 - smooth(Math.min(u, 1 - u), 0, 0.14);
          const reach = -0.005 + 0.011 * bow - 0.013 * end;
          const depth = 0.5 - 0.5 * cos(a);
          return bumper(
            mix(q0, q1, u),
            y + 0.008 * u + 0.023 * u ** 3 + 0.0016 * sin(a) + 0.002 * depth,
            reach - 0.019 * depth,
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
      facet(
        112,
        24,
        (u, v) => {
          const span = 0.064 + 0.872 * v;
          const q = inside ? mix(0.486, inner(span), u) : mix(outer(span), 0.862, u);
          const ribs =
            0.0016 * sin((inside ? 18 : 14) * pi * u + 1.3 * v) + 0.0011 * cos((inside ? 2 : 4) * pi * v);
          const taper = smooth(inside ? u : 1 - u, 0, 0.22);
          return runningPoint(q, span, 0.005 + taper * (0.002 + ribs + 0.002 * sin(pi * v)));
        },
        (u, v) => 1.28 + 0.82 * cos((inside ? 18 : 14) * pi * u + 1.3 * v) + 0.4 * cos(2 * pi * v),
      );
    }
    const centreLens = (u, v, depth) => runningPoint(mix(inner(v), outer(v), u), v, depth);
    for (let i = 0; i < 6; i++) {
      facet(
        24,
        32,
        (u, v) =>
          centreLens(
            (i + u) / 6,
            0.04 + 0.92 * v,
            0.005 + 0.006 * sin(pi * v) + 0.003 * sin(pi * u) + 0.001 * sin(6 * pi * v),
          ),
        (u, v) => {
          const cutoff = smooth(v, 0.18, 0.31) * (1 - smooth(v, 0.42, 0.56));
          return mix(1.56 + 0.89 * sin(2 * pi * u - v) + 0.58 * cos(8 * pi * v), 0.045, cutoff);
        },
      );
    }
    patch(
      48,
      12,
      (u, v) =>
        centreLens(
          0.5 + 0.32 * cos(pi * u),
          0.576 + 0.054 * sin(pi * u) * sin(2 * pi * v),
          0.007 + 0.002 * sin(pi * u) * cos(2 * pi * v),
        ),
      runningBulb,
    );
    curve((u) => runningPoint(0.494 + 0.36 * u, 0.152, 0.005), 0.0024, runningBulb);
    // Put the adjoining panel seam in the same space as the lens stations.
    const quarterSeam = [
      sidePoint(1.485, 0.685, s, 0.003),
      sidePoint(1.421, 0.65, s, 0.003),
      sidePoint(1.377, 0.636, s, 0.003),
    ].map(panelPoint);
    buildingTailLights = true;
    function tail(u, v, offset = 0) {
      // Turn into the bottom edge on a radius. End the inside return
      // tangent to the lower edge, including the clear lens and gasket.
      const bend = Math.max(0, (v - 0.835) / 0.165);
      const corner = 0.066 * bend ** 2 + 0.013 * Math.max(0, 1 - v / 0.094) ** 3;
      v += 0.165 * bend * bend * (1 - bend) * (1 - smooth(u, 0, 0.315));
      const t = mix(corner, 1, u);
      const [tx, ty, tz, bx, by, bz, dx, dy, dz] = edges.map((fn) => fn(t));
      const bulge = 4 * v * (1 - v);
      const inside = 1 - smooth(t, 0, 0.39);
      const crown = 1 - smooth(t, 0.41, 0.82);
      return V(
        mix(tx, bx, v) + dx * bulge - inside * (0.005 * bulge - 0.003 * v) + offset * (1 - t ** 8),
        mix(ty, by, v) + dy * bulge - (1 - v) * (0.003 + 0.003 * sin(pi * t)) * crown,
        s * (mix(tz, bz, v) + dz * bulge + offset * t - 0.011 * inside * sin(0.75 * pi * v)),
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
    // Spread the glow over the lit section, leaving the outer return dark.
    const emitters = [0.14, 0.35, 0.56].map((u) => fitted(tail(u, 0.352, 0.046)));
    car.userData.lamps.push({ type: 'tail', point: emitters[1], emitters });
    // The return behind the rubber gasket closes the joint from every angle.
    for (const border of [(t) => tail(t, 0), (t) => tail(t, 1), (t) => tail(0, t)]) {
      patch(
        144,
        2,
        (u, v) => {
          const p = border(u);
          const turn = T.MathUtils.smoothstep(Math.abs(p.z), 0.73, 0.87);
          return p.add(V(-0.035 * v * (1 - turn), -0.019 * v * (1 - turn), -s * v * mix(0.005, 0.027, turn)));
        },
        garnet,
      );
      line(samples(100, border), 0.00225, black);
    }
    // The clear section follows the outer sweep of the red lens and has its
    // own narrow internal reflector seam.
    const reverse = (u, v) => {
      const t = 0.018 + 0.784 * u + 0.019 * (2 * v - 1) ** 6 * (1 - u);
      // Follow the shallow lower reflector edge through the middle of the
      // lamp, then turn up into the wing as the clear lens tapers away.
      const outer = smooth(u, 0.37, 0.91);
      const bottom = 0.923 - 0.026 * u - 0.081 * u ** 6 + 0.061 * outer - 0.016 * (1 - smooth(u, 0, 0.24));
      const bandWidth = (0.207 + 0.048 * u + 0.064 * u * u) * (1 - u ** 6.3);
      return tail(t, bottom - (1 - v) * bandWidth, 0.00165 + 0.00045 * sin(pi * v) * (1 - u ** 6));
    };
    patch(128, 20, reverse, reverseLens);
    // Trace the tapered tip once, returning around the radiused inner edge.
    line(
      [
        ...samples(85, (t) => reverse(t, 0)),
        ...samples(85, (t) => reverse(1 - t, 1)).slice(1),
        ...samples(16, (t) => reverse(0, 1 - t)).slice(1, -1),
      ],
      0.00068,
      garnet,
      true,
    );
    // The quarter-panel shut line runs into the leading tip of the tail lamp.
    line([tail(1, 0), ...quarterSeam], 0.0019, black, false, undefined, (p) =>
      wingSkin(rearSkin(p, 0.0022), 0.0022),
    );
    buildingTailLights = false;
    // The short joint above the light is stamped in the painted panel.
    deckGap(
      [
        [lightJoint[0], s * lightJoint[1]],
        [1.957, s * 0.666],
        [1.958, s * 0.699],
      ],
      0.00168,
    );
  }
  // Sweep the enamel face over the bonnet. The last two rings turn down
  // into a dark gasket, keeping the shield seated even at grazing angles.
  const shield = new T.Shape();
  boxsterCrestOutline(shield);
  const segments = 160;
  const shieldRim = shield.getSpacedPoints(segments);
  const emblem = crest.clone();
  emblem.vertexColors = true;
  const bonnetBadge = patch(
    segments,
    40,
    (u, v) => {
      const { x, y } = shieldRim[Math.round(u * segments)];
      const r = Math.min(v / 0.975, 1);
      const h = 0.0026 + 0.0014 * (1 - r * r) + 0.0005 * smooth(v, 0.88, 0.95) - 0.004 * smooth(v, 0.95, 1);
      return surface(-1.963 + 0.061 * (0.5 - mix(232, y, r) / 512), (x / 384 - 0.5) * 0.069 * r, h);
    },
    emblem,
  );
  const { uv: badgeUV } = bonnetBadge.geometry.attributes;
  const shade = new T.BufferAttribute(new Float32Array(badgeUV.count * 3), 3);
  for (let i = 0; i < badgeUV.count; i++) {
    const { x, y } = shieldRim[i % (segments + 1)];
    const v = badgeUV.getY(i);
    const r = Math.min(1, v / 0.975);
    badgeUV.setXY(i, mix(192, x, r) / 384, 1 - mix(232, y, r) / 512);
    const level = v > 0.96 ? 0.2 : 1;
    shade.setXYZ(i, level, level, level);
  }
  bonnetBadge.geometry.setAttribute('color', shade);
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

  // The front plate bends around the nose. Sample the face as well as the
  // edges so that the lettering follows the same arc as the backing.
  function frontPlaque(w, h, depth, corner, mat, backing = false) {
    const geometry = new T.BoxGeometry(w, h, depth, 80, 20, 4);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = (2 * position.getX(i)) / w;
      const v = (2 * position.getY(i)) / h;
      const t = clamp(0.5 - position.getZ(i) / depth);
      // Concentrate the samples at the small corner radii.
      let x = w * 0.5 * sin((u * pi) / 2);
      let y = h * 0.5 * sin((v * pi) / 2);
      const dx = Math.max(0, Math.abs(x) - w * 0.5 + corner);
      const dy = Math.max(0, Math.abs(y) - h * 0.5 + corner);
      if (dx && dy) {
        const shrink = 1 - Math.max(dx, dy) / Math.hypot(dx, dy);
        x -= Math.sign(x) * dx * shrink;
        y -= Math.sign(y) * dy * shrink;
      }
      const drop = 0.248 * x * x;
      const edge = 0.00055 * (2 * t - 1) ** 4;
      const returnDepth = backing ? 0.009 * t * t : 0;
      uv.setXY(i, 0.5 + x / w, 0.5 + y / h);
      position.setXYZ(
        i,
        x * (1 - ((edge + returnDepth) * 2) / w),
        y * (1 - ((edge + 0.45 * returnDepth) * 2) / h),
        -drop - depth * t,
      );
    }
    geometry.computeVertexNormals();
    return mesh(geometry, mat);
  }

  // Block lettering on the demo plate, drawn in a 50 by 79 grid.
  function platePrint(ctx) {
    const letters = {
      B: 'M0 0 H36 Q49 0 49 14 V28 Q49 36 43 39 Q50 42 50 51 V64 Q50 79 36 79 H0Z M14 13 V33 H32 Q36 33 36 29 V17 Q36 13 32 13 Z M14 46 V66 H32 Q36 66 36 62 V50 Q36 46 32 46Z',
      O: 'M14 0 H36 Q50 0 50 14 V65 Q50 79 36 79 H14 Q0 79 0 65 V14 Q0 0 14 0Z M18 13 Q14 13 14 17 V62 Q14 66 18 66 H32 Q36 66 36 62 V17 Q36 13 32 13 Z',
      X: 'M0 0 H15 L25 24 L35 0 H50 L33 39 L50 79 H35 L25 54 L15 79 H0 L17 39Z',
      9: 'M0 59 H14 V62 Q14 66 18 66 H32 Q36 66 36 62 V47 H14 Q0 47 0 33 V14 Q0 0 14 0 H36 Q50 0 50 14 V65 Q50 79 36 79 H14 Q0 79 0 65 Z M18 13 Q14 13 14 17 V30 Q14 34 18 34 H36 V17 Q36 13 32 13 Z',
      8: 'M14 0 H36 Q49 0 49 14 V28 Q49 36 43 39 Q50 42 50 51 V65 Q50 79 36 79 H14 Q0 79 0 65 V51 Q0 42 7 39 Q1 36 1 28 V14 Q1 0 14 0Z M18 13 Q14 13 14 17 V29 Q14 33 18 33 H32 Q36 33 36 29 V17 Q36 13 32 13 Z M18 46 Q14 46 14 50 V62 Q14 66 18 66 H32 Q36 66 36 62 V50 Q36 46 32 46Z',
      7: 'M0 0 H50 V13 L22 79 H7 L35 13 H0Z',
    };
    ctx.fillStyle = '#0c0d11';
    for (const [i, letter] of [...'BOX987'].entries()) {
      ctx.save();
      ctx.translate(1040 + (i - 2.5) * 254 + (i < 3 ? -50 : 50) - 100, 62);
      ctx.scale(4, 4);
      ctx.fill(new Path2D(letters[letter]), 'evenodd');
      ctx.restore();
    }
    for (const x of [175, 1905]) {
      const screw = ctx.createRadialGradient(x - 7, 211, 1, x, 220, 24);
      screw.addColorStop(0, '#999c9d');
      screw.addColorStop(0.4, '#2d3138');
      screw.addColorStop(0.92, '#090a0c');
      screw.addColorStop(1, '#56565a');
      ctx.fillStyle = screw;
      ctx.beginPath();
      ctx.arc(x, 220, 24, 0, 2 * pi);
      ctx.fill();
    }
  }
  for (const x of [front, rear]) {
    const dir = Math.sign(x);
    const face = fitted(V(x === front ? -spec.length / 2 : rear, x === front ? 0.355 : 0.403, 0));
    if (x === rear) face.add(V(-0.008, -0.012, 0));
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
    platePrint(ctx);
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
    const plate =
      x === front
        ? frontPlaque(0.52, 0.11, 0.005, 0.006, acrylic)
        : plaque(0.518, 0.108, 0.005, 0.006, acrylic);
    const frame =
      x === front
        ? frontPlaque(0.515, 0.105, 0.041, 0.007, rubber, true)
        : plaque(0.514, 0.105, 0.014, 0.008, rubber);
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
    const x = 1.936 + v * 0.044,
      q = -u * 0.326,
      lift = 0.00145 + 0.00042 * badgePoints.getZ(i);
    const p = fitted(surface(x, q, lift));
    crownDeck(p, x, q, lift).toArray(badgePoints.array, 3 * i);
  }
  badge.computeVertexNormals();
  mesh(badge, material(0xf8f9fa, 0.82, 0.144));

  // The retractable spoiler is flush with the deck, below the script badge.
  deckGap(
    [
      spoilerEnd,
      [2.022, 0.46],
      [2.024, 0.28],
      [2.026, 0],
      [2.024, -0.28],
      [2.022, -0.46],
      [spoilerEnd[0], -spoilerEnd[1]],
    ],
    0.00375,
  );
  // A separate painted spoiler with a rolled edge. Follow the aperture
  // on the lid, including the small radii at both trailing corners.
  function spoilerPanel() {
    const leading = spline(
      [
        [0, 2.026],
        [0.28, 2.024],
        [0.46, 2.022],
        [0.609, 2.023],
      ],
      1,
      0,
    );
    const trailing = spline(
      [
        [0, 2.113],
        [0.226, 2.113],
        [0.38, 2.117],
        [0.504, 2.116],
        [0.556, 2.112],
      ],
      1,
      0,
    );
    const ends = new T.CatmullRomCurve3([
      V(2.027, 0.603, 0),
      V(2.066, 0.592, 0),
      V(2.092, 0.58, 0),
      V(2.104, 0.568, 0),
      V(2.1074, 0.551, 0),
    ]);
    const sections = ends.getSpacedPoints(56);
    function section(u, v) {
      const side = sections[Math.round(v * (sections.length - 1))];
      const q = (u * 2 - 1) * side.y,
        w = Math.abs(q);
      const behind = smooth(w, 0.398, 0.558);
      const x = mix(mix(leading(w) + 0.0045, trailing(w) - 0.0049, v), side.x, behind);
      return [x, q];
    }
    patch(
      384,
      56,
      (u, v) => surface(...section(u, v)),
      paint,
      (p) => [p.x, -p.z],
      {
        form(p, u, v) {
          const [x, q] = section(u, v);
          crownDeck(p, x, q);
          const side = 1 - smooth(Math.min(u, 1 - u), 0, 0.0065);
          const end = 1 - smooth(Math.min(v, 1 - v), 0, 0.063);
          const roll = 1 - (1 - side) * (1 - end);
          p.y += 0.0018 + 0.00155 * sin(pi * v) + 0.0009 * v - 0.0032 * roll;
        },
      },
    );
  }
  // Folded hood cover and high-mounted brake light, set into the clamshell.
  const clamshell = [1.16, 0.72];
  const hinge = [
    clamshell,
    lidStart,
    [1.162, 0.603],
    [1.158, 0.475],
    [stopEdge(0.27), 0.27],
    [stopEdge(0), 0],
  ];
  deckGap(
    hinge.concat(
      hinge
        .slice(0, -1)
        .reverse()
        .map(([x, q]) => [x, -q]),
    ),
    0.0017,
  );
  for (const s of [-1, 1]) {
    deckGap(
      [
        clamshell,
        [1.143, 0.749],
        [1.105, 0.77],
        [1.048, 0.783],
        [0.91, 0.799],
        [0.703, 0.81],
        [0.591, 0.802],
      ].map(([x, q]) => [x, s * q]),
      0.0019,
    );
  }
  // High stop lamp. The main row of clear prisms sits above a narrow
  // return with a dark separator. Both stay unlit in street lighting.
  const stopLens = (u, v, lift) => {
    const q = (2 * u - 1) * stopSpan(v);
    return surface(stopEdge(q) + 0.081 * v, q, lift);
  };
  patch(
    176,
    36,
    (u, v) => stopLens(u, v, 0.0014 - 0.0036 * sin(pi * v) * (1 - smooth(Math.abs(2 * u - 1), 0.85, 1))),
    rubber,
  );
  patch(
    160,
    10,
    (u, v) => {
      const taper = Math.sqrt(1 - Math.max(0, 1 - Math.min(u, 1 - u) / 0.012) ** 2);
      return stopLens(0.086 + 0.828 * u, 0.689 + 0.063 * taper * (2 * v - 1), 0.0002 + 0.00032 * sin(pi * v));
    },
    alloy,
  );
  brakeLens.vertexColors = true;
  const brakeStrip = patch(
    312,
    22,
    (u, v) => {
      const taper = Math.sqrt(1 - Math.max(0, 1 - Math.min(u, 1 - u) / 0.018) ** 2);
      return stopLens(
        0.039 + 0.922 * u,
        0.389 + 0.178 * taper * (2 * v - 1),
        0.0012 + 0.00041 * sin(pi * v) + 0.000045 * cos(52 * pi * u) * sin(pi * v),
      );
    },
    brakeLens,
  );
  const stripUV = brakeStrip.geometry.attributes.uv;
  const stripTint = new T.BufferAttribute(new Float32Array(stripUV.count * 3), 3);
  for (let i = 0; i < stripUV.count; i++) {
    const v = stripUV.getY(i),
      u = stripUV.getX(i);
    const rib = 0.9 - 0.104 * cos(52 * pi * u) - 0.089 * cos(208 * pi * u);
    const light = (0.49 + 0.32 * sin(pi * v) ** 2 + 0.118 * smooth(v, 0.7, 0.85)) * rib;
    stripTint.setXYZ(i, light, light, light);
  }
  brakeStrip.geometry.setAttribute('color', stripTint);
  // The two extraction slots follow the rolled lower lip of the bumper,
  // either side of a separate dark recess around the central tailpipe.
  // Round the edge of the exhaust surround into the recessed tunnel.
  // Reduce the roll along the two short ends as it meets the undertray.
  const tunnel = material(0x111318, 0.18, 0.425);
  patch(
    128,
    40,
    (u, v) => {
      const q = 0.342 * (u - 0.5);
      const mouth = 1 - smooth(Math.abs(q), 0.119, 0.17);
      const p = end(rear, q, 1);
      const a = pi * Math.min(1, v / 0.375);
      const depth = Math.max(0, (v - 0.375) / 0.625);
      return p.add(
        V(
          0.0008 + 0.0041 * sin(a) * mouth - 0.166 * depth,
          (0.0032 * cos(a) - 0.0008) * mouth - 0.002 * depth,
          0,
        ),
      );
    },
    tunnel,
  );
  const slotStation = (u) => slotCentre - slotRadius * cos(pi * u);
  const sensorCaps = [];
  for (const s of [-1, 1]) {
    // Turn the edge of each opening into the floor. The three small
    // vanes sit behind the rolled rim and follow its curvature.
    const diffuser = (u, v) => {
      const q = slotStation(u);
      const flare = slotArch(q);
      const h = valanceHeight(q);
      const p = endPoint(rear, s * q, h);
      const depth = 1 - v;
      return p.add(V(0.003 - 0.076 * depth, -0.001 - 0.03 * flare * depth, -s * 0.006 * depth));
    };
    patch(112, 22, diffuser, ventBlack);
    // Fold the satin moulding over the cut edge, including the ends.
    patch(
      128,
      18,
      (u, v) => {
        const angle = pi * v;
        const q = slotStation(u);
        const r = 0.006 * smooth(u, 0, 0.06) * (1 - smooth(u, 0.94, 1));
        const p = endPoint(rear, s * q, valanceHeight(q) + r * (0.45 + cos(angle)));
        p.x += 0.007 * sin(angle) - 0.002 * cos(angle);
        return p;
      },
      trim,
    );
    for (const t of [0.314, 0.5, 0.686]) {
      patch(
        26,
        28,
        (u, v) => {
          const angle = 2 * pi * u;
          const p = diffuser(t + 0.0043 * cos(angle), v);
          p.y -= 0.009 * (1 + sin(angle)) * (1 - v ** 3);
          return p;
        },
        louvre,
      );
    }
    // ParkAssist discs sit in small elastomer collars. Measure the
    // surface tangents so the circles stay round on the bumper corners.
    for (const [q, y] of [
      [0.351, 0.379],
      [0.868, 0.414],
    ]) {
      const sample = (a, b) => rearSkin(fitted(endPoint(rear, s * a, b)));
      const across = sample(q + 0.001, y)
        .sub(sample(q - 0.001, y))
        .multiplyScalar(500);
      const up = sample(q, y + 0.001)
        .sub(sample(q, y - 0.001))
        .multiplyScalar(500);
      const shear = up.dot(across) / across.lengthSq();
      const radius = q < 0.5 ? 0.0178 : 0.014;
      const dy = radius / up.addScaledVector(across, -shear).length();
      const dq = radius / across.length();
      function polar(t, r) {
        const h = dy * r * sin(2 * pi * t);
        return [s * (q + dq * r * cos(2 * pi * t) - shear * h), y + h];
      }
      function sensor(t, r, depth) {
        const [a, b] = polar(t, r);
        return endPoint(rear, a, b, depth);
      }
      const rim = (v) => 0.00027 + 0.00145 * sin(pi * v) ** 2;
      patch(64, 14, (t, v) => sensor(t, 0.79 + 0.21 * v, rim(v)), rubber, undefined, {
        form: (p, u, v) => rearSkin(p, rim(v)),
      });
      sensorCaps.push({ polar, sensor });
    }
  }
  // A constant-width rolled lip turns into the flared finisher. Offsetting
  // each half-axis in metres keeps the side walls as thin as the top.
  const wall = 0.0059;
  function tailpipe(t, depth, taper, inset = 0) {
    const a = t * 2 * pi;
    const section = (n, exponent) => Math.sign(n) * Math.abs(n) ** mix(exponent, 1, taper);
    const halfWidth = (0.0948 + 0.0026 * sin(a)) * (1 - 0.336 * taper) - inset;
    const halfHeight = 0.0318 * (1 - 0.239 * taper) - inset;
    return V(
      spec.length / 2 - depth,
      0.1795 + halfHeight * section(sin(a), 0.572) - 0.0042 * taper,
      halfWidth * section(cos(a), 0.568),
    );
  }
  const stainless = material(0xc8cdd2, 0.91, 0.17);
  stainless.onBeforeCompile = (shader) => reflectSky(shader);
  patch(
    160,
    24,
    (u, v) => tailpipe(u, 0.004 * (1 - sin(pi * v)), 0, wall * 0.5 * (1 - cos(pi * v))),
    stainless,
  );
  patch(160, 36, (u, v) => tailpipe(u, 0.004 + 0.21 * v, smooth(v, 0.14, 0.87)), stainless);
  const inner = material(0xb0aeac, 0.79, 0.236);
  inner.vertexColors = true;
  // Light entering from the open end falls off along the inside walls.
  // Attenuate the environment reflection as well as the base colour.
  inner.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight *= vColor.r;\n#include <opaque_fragment>',
    );
  };
  const outlet = patch(
    160,
    52,
    (u, v) => tailpipe(u, 0.004 + 0.144 * v, smooth(v, 0.022, 0.554), wall),
    inner,
  );
  const wallUV = outlet.geometry.attributes.uv;
  const soot = new T.BufferAttribute(new Float32Array(wallUV.count * 3), 3);
  for (let i = 0; i < wallUV.count; i++) {
    const depth = wallUV.getY(i);
    const side = cos(2 * pi * wallUV.getX(i)) ** 2;
    const value = 0.014 + (0.51 + 0.46 * side) * Math.exp(-depth * (9 - 6.6 * side));
    soot.setXYZ(i, value, value, value);
  }
  outlet.geometry.setAttribute('color', soot);
  patch(
    160,
    8,
    (u, v) => {
      const p = tailpipe(u, 0.148 + 0.023 * (1 - v), 1, wall);
      p.z *= v;
      p.y = mix(0.1753, p.y, v);
      return p;
    },
    shadowBlack,
  );

  // Use the bumper UVs on each painted face so a wrap flows over it.
  const sensorHeight = (v) => 0.00162 - 0.00115 * v ** 4;
  for (const { polar, sensor } of sensorCaps) {
    patch(
      64,
      10,
      (u, v) => sensor(u, 0.84 * v, sensorHeight(v)),
      paint,
      (p, u, v) => endUV(rear, p, polar(u, 0.84 * v)[0]),
      { form: (p, u, v) => rearSkin(p, sensorHeight(v)) },
    );
  }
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
  spoilerPanel();
  return car;
}

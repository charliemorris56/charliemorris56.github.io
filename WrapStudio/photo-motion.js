'use strict';

// A single view only records the visible surfaces. Lift overlapping patches
// into camera space and splat them over a short arc. The texture for every
// patch comes from the same wrap pass as the still photo.
let depthSource;
function loadPhotoDepth() {
  if (!depthSource) {
    depthSource = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'photo-depth.js';
      script.onload = () => resolve(typeof photoDepth !== 'undefined');
      // Still photos remain usable when only the depth file is unavailable.
      script.onerror = () => resolve(false);
      document.head.append(script);
    });
  }
  return depthSource;
}

function photoCloud(view, width, height) {
  const T = THREE;
  const { cols, rows, depth, pivot, focal } = photoDepth[view];
  const bytes = atob(depth);
  const points = new Array(cols * rows);
  let cursor = 0,
    previous = 0;
  for (let i = 0; i < points.length; i++) {
    const code = bytes.charCodeAt(cursor++);
    if (!code) {
      previous = 0;
      continue;
    }
    previous =
      code === 255
        ? bytes.charCodeAt(cursor++) + 256 * bytes.charCodeAt(cursor++)
        : previous + code - 127;
    const distance = previous * 0.001;
    const u = ((i % cols) + 0.5) / cols,
      v = 1 - (Math.floor(i / cols) + 0.5) / rows;
    // Back-project an image sample along its ray from the camera.
    points[i] = new T.Vector3(
      ((u - 0.5) * width * distance) / focal,
      ((v - 0.5) * height * distance) / focal,
      pivot - distance,
    );
  }
  const indices = [];
  points.forEach((_, i) => indices.push(i));
  // For these short movements, points that can overlap retain the same
  // relative depth order. Draw the background layers first.
  indices.sort((a, b) => points[a].z - points[b].z);
  const count = indices.length;
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const uAxis = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const vAxis = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
  const a = new T.Vector3(),
    b = new T.Vector3();
  for (let k = 0; k < count; k++) {
    const i = indices[k],
      col = i % cols;
    const p = points[i],
      d = pivot - p.z;
    // Tangents define an oriented elliptical footprint. Ignore derivatives
    // across the silhouette and limit stretching across depth discontinuities.
    const left = col && points[i - 1],
      right = col < cols - 1 && points[i + 1];
    const top = points[i - cols],
      bottom = points[i + cols];
    if (left && right) a.subVectors(right, left).multiplyScalar(0.5);
    if (top && bottom) b.subVectors(top, bottom).multiplyScalar(0.5);
    if (!(left && right) || Math.abs(a.z) > 0.065) a.set((width * d) / (cols * focal), 0, 0);
    if (!(top && bottom) || Math.abs(b.z) > 0.065) b.set(0, (height * d) / (rows * focal), 0);
    pos.setXYZ(k, p.x, p.y, p.z);
    uAxis.setXYZ(k, a.x, a.y, a.z);
    vAxis.setXYZ(k, b.x, b.y, b.z);
    uv.setXY(k, (col + 0.5) / cols, 1 - (Math.floor(i / cols) + 0.5) / rows);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', pos);
  geometry.setAttribute('uAxis', uAxis);
  geometry.setAttribute('vAxis', vAxis);
  geometry.setAttribute('uv', uv);
  return geometry;
}

function photoMotion(scene, subject, camera, frameScale, frameOffset) {
  const T = THREE;
  const capture = new T.Scene();
  const original = new T.Mesh(subject.geometry, subject.material);
  original.frustumCulled = false;
  capture.add(original);
  const uniforms = {
    frameScale: { value: frameScale },
    frameOffset: { value: frameOffset },
    viewport: { value: new T.Vector2() },
    stepUV: { value: new T.Vector2() },
    lens: { value: new T.Vector2() },
    pivot: { value: 1 },
    rotation: { value: new T.Matrix3() },
    surface: { value: null },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      attribute vec3 uAxis,vAxis;
      uniform vec2 frameScale,frameOffset,viewport,lens;
      uniform float pivot;
      uniform mat3 rotation;
      varying vec2 centre;
      varying vec4 toPatch;
      vec2 projectPoint(vec3 p) {
        vec3 q=rotation*p;
        return q.xy*lens/(pivot-q.z)*frameScale+frameOffset;
      }
      void main() {
        vec2 p=projectPoint(position);
        vec2 x=(projectPoint(position+uAxis)-p)*viewport*.5;
        vec2 y=(projectPoint(position+vAxis)-p)*viewport*.5;
        float det=x.x*y.y-y.x*x.y;
        gl_Position=vec4(p,0.,1.);
        // Project the local covariance into screen space. The fragment
        // shader inverts the ellipse to recover the original print detail.
        float size=ceil(3.1*max(length(vec2(x.x,y.x)),length(vec2(x.y,y.y)))+1.);
        gl_PointSize=size;
        toPatch=vec4(y.y,-x.y,-y.x,x.x)*(size/max(.001,det));
        centre=uv;
      }`,
    fragmentShader: `
      uniform sampler2D surface;
      uniform vec2 stepUV;
      varying vec2 centre;
      varying vec4 toPatch;
      void main() {
        vec2 offset=mat2(toPatch.xy,toPatch.zw)*vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
        float r2=dot(offset,offset);
        vec4 texel=texture2D(surface,centre+offset*stepUV);
        float gaussian=exp(-2.75*r2);
        // Combine transmittance across the overlapping Gaussian footprints.
        // Preserve the soft alpha edge of the original cutout.
        float opacity=1.-pow(max(.00001,1.-texel.a),.875*gaussian);
        if(opacity<.003)discard;
        gl_FragColor=vec4(texel.rgb,opacity);
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new T.Points(new T.BufferGeometry(), mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 1;
  scene.add(cloud);
  const full = new T.Vector2(1, 1),
    zero = new T.Vector2();
  const turn = new T.Matrix4(),
    pitch = new T.Matrix4();
  const axis = new T.Vector3(),
    contact = new T.Vector3();
  let target, key;
  function bake(plate, cacheKey) {
    if (key === cacheKey) return;
    const { width, height } = plate;
    if (!target) {
      target = new T.WebGLRenderTarget(width, height, { depthBuffer: false });
      target.texture.colorSpace = T.SRGBColorSpace;
      target.texture.generateMipmaps = true;
      target.texture.minFilter = T.LinearMipmapLinearFilter;
      uniforms.surface.value = target.texture;
    }
    target.setSize(width, height);
    const material = subject.material,
      values = material.uniforms;
    const previous = renderer.getRenderTarget(),
      blend = material.blending;
    // Bake only when the vinyl or lighting changes, never on each drag.
    try {
      original.geometry = plate.geometry;
      material.blending = T.NoBlending;
      values.frameScale.value = full;
      values.frameOffset.value = zero;
      renderer.setRenderTarget(target);
      renderer.render(capture, camera);
      key = cacheKey;
    } finally {
      renderer.setRenderTarget(previous);
      values.frameScale.value = frameScale;
      values.frameOffset.value = frameOffset;
      material.blending = blend;
    }
  }
  return function move(plate, view, night, tilt) {
    const moving = tilt.lengthSq() > 0 && typeof photoDepth !== 'undefined';
    subject.visible = !moving;
    cloud.visible = moving;
    const shift = subject.material.uniforms.contactShift.value;
    shift.set(0, 0, 0, 0);
    if (!moving) return;
    const { cols, rows, focal, pivot } = photoDepth[view];
    const { width, height } = plate;
    plate.cloud ??= photoCloud(view, width, height);
    cloud.geometry = plate.cloud;
    const cacheKey = [
      view,
      active,
      mapMode,
      night,
      paint.color.getHex(),
      paint.roughness,
      paint.map?.uuid,
      paint.map?.version,
      paint.map?.matrix.elements,
    ].join('|');
    bake(plate, cacheKey);
    const side = view === 'side';
    const yaw = (side ? 0.115 : 0.067) * tilt.x;
    const elevation = (side ? 0.073 : 0.048) * tilt.y;
    axis.set(0, 1, side ? 0.27 : 0.15).normalize();
    turn.makeRotationAxis(axis, yaw);
    pitch.makeRotationX(-elevation);
    uniforms.rotation.value.setFromMatrix4(turn.multiply(pitch));
    // Keep the contact shadow underneath the wheel patches as they move.
    function tyre(index, u, v, distance) {
      contact.set(
        ((u - 0.5) * width * distance) / focal,
        ((0.5 - v) * height * distance) / focal,
        pivot - distance,
      );
      contact.applyMatrix4(turn);
      const scale = focal / (pivot - contact.z);
      shift.setComponent(index, 0.5 + (contact.x * scale) / width - u);
      shift.setComponent(index + 1, 0.5 - (contact.y * scale) / height - v);
    }
    if (side) {
      tyre(0, 0.154, 0.812, 5.56);
      tyre(2, 0.75, 0.938, 5.038);
    } else {
      tyre(0, 0.115, view === 'front' ? 0.91 : 0.853, 3.055);
      tyre(2, 0.885, view === 'front' ? 0.91 : 0.853, 3.055);
    }
    uniforms.stepUV.value.set(1 / cols, 1 / rows);
    uniforms.lens.value.set((2 * focal) / width, (2 * focal) / height);
    uniforms.pivot.value = pivot;
    renderer.getDrawingBufferSize(uniforms.viewport.value);
  };
}

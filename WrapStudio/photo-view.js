'use strict';

// Calibrate a grid against wheel centres, panel gaps and the badges in the
// three plates. World coordinates in metres follow the 3D model, with -X at
// the nose. The uneven intervals account for foreshortening in each camera.
function photoSurface(view, width, height) {
  const geometry = new THREE.PlaneGeometry(2, 2, 156, 116);
  const { uv } = geometry.attributes;
  const body = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
  const repeat = new THREE.BufferAttribute(new Float32Array(uv.count * 2), 2);
  const { smoothstep, lerp } = THREE.MathUtils;
  function curve(knots) {
    return (v) => {
      if (v <= knots[0]) return knots[1];
      for (let i = 2; i < knots.length; i += 2) {
        if (v <= knots[i])
          return lerp(knots[i - 1], knots[i + 1], (v - knots[i - 2]) / (knots[i] - knots[i - 2]));
      }
      return knots[knots.length - 1];
    };
  }
  const length = curve([
    15, -2.15, 93, -1.8, 137, -1.6, 255, -1.245, 412, -0.86, 505, -0.6, 830, 0.12, 945, 0.366, 1020,
    0.55, 1130, 0.773, 1340, 1.17, 1540, 1.535, 1600, 1.69, 1720, 2, 1760, 2.16,
  ]);
  const sill = curve([0, 639, 410, 666, 850, 693, 1135, 720, 1760, 756]);
  const rail = curve([0, 360, 200, 334, 500, 351, 980, 361, 1360, 374, 1760, 416]);
  const front = view === 'front';
  const ppm = curve(
    front
      ? [375, 475, 555, 582, 686, 650, 840, 706, 995, 750, 1205, 730]
      : [400, 579, 481, 616, 675, 673, 795, 694, 1021, 728, 1120, 708],
  );
  const deck = curve(
    front
      ? [
          371, -0.84, 445, -1.08, 575, -1.405, 687, -1.72, 766, -1.936, 842, -2.018, 980, -2.137, 1205,
          -2.118,
        ]
      : [389, 0.977, 484, 1.262, 575, 1.58, 685, 1.956, 725, 2.02, 785, 2.099, 920, 2.171, 1111, 2.112],
  );
  const bumper = curve(
    front
      ? [377, 0.828, 556, 0.754, 766, 0.617, 842, 0.572, 982, 0.483, 1205, 0.153]
      : [
          395, 0.928, 483, 0.889, 576, 0.813, 722, 0.719, 785, 0.659, 883, 0.572, 1017, 0.399, 1111,
          0.169,
        ],
  );

  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) * width,
      v = (1 - uv.getY(i)) * height;
    let x, y, z;
    if (view === 'side') {
      x = length(u);
      y = 0.158 + (0.706 * (sill(u) - v)) / (sill(u) - rail(u));
      const overhang = smoothstep(1.47, 2.16, Math.abs(x));
      const crown = Math.max(0, (y - 0.81) / 0.342);
      z = lerp(0.844 + 0.025 * smoothstep(0.42, 1.07, x) - 0.352 * overhang, 0, crown);
      x += Math.sign(x) * 0.087 * crown;
      y = Math.min(y, 0.845);
    } else {
      const end = front ? -1 : 1;
      z = ((627 - u) * end) / ppm(v);
      const corner = smoothstep(0.365, 0.965, Math.abs(z));
      x = deck(v) - end * corner * (front ? 0.43 : 0.365);
      y = bumper(v) + 0.085 * corner * smoothstep(0.46, 0.68, bumper(v));
    }
    body.setXYZ(i, x, y, z);
    repeat.setXY(i, ...boxsterSurface.photoRepeat({ x, y, z }, view));
  }
  geometry.setAttribute('body', body);
  const maps = panelCoordinates(body, repeat);
  if (view !== 'side') {
    // Match the relatively flat centre of both luggage lids. Blend into the
    // side mapping as the panels roll away around the headlamps.
    for (let i = 0; i < uv.count; i++) {
      const z = body.getZ(i);
      const mix = smoothstep(0.44, 0.71, Math.abs(z));
      maps.alpine.setY(i, lerp(0.5 - (z * 0.83) / 3, maps.alpine.getY(i), mix));
    }
  }
  return { geometry, maps };
}

// The script contains only local data URLs. Delay both network transfer and
// decoding until a photo is requested. This also works from a local file.
let photoSource;
function loadPhotoSource() {
  if (!photoSource) {
    photoSource = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'photo-images.js';
      script.onerror = () => {
        photoSource = null;
        script.remove();
        reject(new Error('Unable to load photos'));
      };
      script.onload = () => {
        if (typeof boxsterPhotos === 'undefined') script.onerror();
        else resolve(boxsterPhotos);
      };
      document.head.append(script);
    });
  }
  return photoSource;
}

// Both Side buttons use this framing so the controls, canvas aspect and
// available space cause the same shift in 3D and in the reference photo.
function photoFrame(view, ratio) {
  const h = canvas.clientHeight;
  const tools = document.querySelector('.tools').offsetHeight;
  const views = $('views').offsetHeight;
  const fit = (ratio * h) / canvas.clientWidth;
  const [cap, fraction, centre] =
    view === 'side' ? [0.892, 0.83, 0.07] : view === 'front' ? [0.731, 0.91, 0.018] : [0.825, 0.8, 0.02];
  const room = Math.max(0.32, 0.9 - (tools + views + 22) / h);
  const y = Math.min(cap, 0.904 / fit, room / fraction);
  return { x: y * fit, y, lift: (views - tools) / h + y * centre };
}

function createPhotoView() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const scale = new THREE.Vector2(1, 1),
    offset = new THREE.Vector2();
  const values = {
    photo: { value: null },
    mask: { value: null },
    ink: { value: null },
    useInk: { value: false },
    racing: { value: false },
    night: { value: false },
    base: { value: paint.color },
    rough: { value: 0 },
    projection,
    angle: { value: 0 },
    printMatrix: { value: new THREE.Matrix3() },
    frameScale: { value: scale },
    frameOffset: { value: offset },
    contactShift: { value: new THREE.Vector4() },
  };

  const shadowMaterial = new THREE.ShaderMaterial({
    uniforms: values,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      uniform vec2 frameScale,frameOffset;
      varying vec2 plate;
      void main() {
        plate=(position.xy-frameOffset)/frameScale*vec2(.5,-.5)+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 plate;
      uniform vec4 contactShift;
      uniform int angle;
      vec2 ground;
      uniform bool night;
      float shade(vec2 origin,vec2 spread) {
        vec2 p=(ground-origin)/spread;
        return exp(-dot(p,p));
      }
      void main() {
        float t=angle==0?(plate.x-.154)/.596:(plate.x-.115)/.77;
        ground=plate-mix(contactShift.xy,contactShift.zw,clamp(t,0.,1.));
        float d;
        if (angle==0) {
          // y grows down the plate
          float y=ground.y-.208*(ground.x-.5);
          float floor=(y-.812)/.155;
          d=1.16*exp(-floor*floor-pow(abs(ground.x-.50)/.45,4.));
          d+=1.6*shade(vec2(.154,.812),vec2(.076,.024));
          d+=1.7*shade(vec2(.75,.938),vec2(.087,.027));
        } else {
          float y=(angle==1?.915:.855);
          d=1.4*shade(vec2(.5,y),vec2(.47,.082));
          d+=.93*shade(vec2(.5,y-.028),vec2(.54,.12));
          d+=1.1*shade(vec2(.115,y),vec2(.091,.032));
          d+=1.1*shade(vec2(.885,y),vec2(.091,.032));
        }
        gl_FragColor=vec4(.00065,.00086,.00123,1.-exp(-d*(night?1.85:1.15)));
        #include <colorspace_fragment>
      }`,
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shadowMaterial);
  scene.add(contact);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: values,
    vertexShader: `
      uniform vec2 frameScale, frameOffset;
      uniform mat3 printMatrix;
      attribute vec2 printUV;
      attribute vec3 body;
      varying vec2 vUv, placement;
      varying vec3 panel;
      void main() {
        vUv=uv;
        placement=(printMatrix*vec3(printUV,1.)).xy;
        panel=body;
        gl_Position=vec4(position.xy*frameScale+frameOffset,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D photo, mask, ink;
      uniform vec3 base;
      uniform bool useInk, racing, night;
      uniform float rough;
      uniform int projection, angle;
      varying vec2 vUv,placement;
      varying vec3 panel;
      ${samplePrint}
      ${racingGraphics}
      float brightness(vec3 c) {return dot(c,vec3(.2126,.7152,.0722));}
      float glow(vec2 d) {return exp(-dot(d,d));}
      float sweep(float h, float centre, float radius) {
        float q=(h-centre)/radius;
        return exp(-q*q);
      }
      // Light wrap at the arch lips and the recesses below brightwork.
      // The source is black, so these curves restore some of the diffuse
      // falloff that would be visible on a lighter film.
      float contours(vec2 uv,float gloss) {
        if(angle==0) {
          vec2 p=uv*vec2(1774.,887.);
          float front=length((p-vec2(255.,590.))/vec2(156.,171.));
          float rear=length((p-vec2(1338.,665.))/vec2(204.,195.));
          float arch=min(front,rear);
          vec2 intake=vec2(p.x+.935*(p.y-549.)-1026.,p.y-549.);
          float shadow=glow(intake/vec2(118.,79.));
          float door=glow((p-vec2(941.,477.))/vec2(65.,21.));
          return 1.+.13*sweep(arch,1.12,.09)-.23*sweep(arch,.968,.054)
                   -.36*shadow-.27*door-.19*sweep(panel.y,.31,.103)
                   +.09*gloss*sweep(panel.y,.68,.044);
        }
        float w=abs(uv.x-.5);
        if(angle==1) {
          float lip=sweep(uv.y,.935-1.02*w*w,.034);
          return 1.-.31*lip-.19*sweep(uv.y,.811-.17*w*w,.05);
        }
        float recess=glow(vec2(w/.249,(uv.y-.77)/.076));
        return 1.-.48*recess-.19*sweep(uv.y,.641,.024)
            +.12*gloss*sweep(uv.y,.85-.11*w*w,.015);
      }
      void main() {
        vec4 pixel=texture2D(photo,vUv);
        vec3 parts=texture2D(mask,vUv).rgb;
        vec3 source=pixel.rgb;
        float light=brightness(source);
        vec2 xy=vec2(vUv.x,1.-vUv.y);
        if (angle==2 && abs(xy.y-.546)<.012 && abs(xy.x-.5)<.087) {
          // Keep the chrome Boxster script and its cast shadow.
          parts.r*=smoothstep(.018,.061,light)*(1.-smoothstep(.21,.45,light));
        }
        vec3 pigment=base;
        if(useInk) {
          vec4 layer=wrapLayer(ink,placement,panel,projection);
          pigment=mix(pigment,layer.rgb,layer.a);
        } else if(racing) {
          float stripes=angle==1?noseGraphics(panel):angle==2?rearGraphics(panel):
            max(doorGraphics(panel),max(noseGraphics(panel),rearGraphics(panel)));
          pigment=mix(pigment,vec3(.98,.004,.012),stripes);
        }
        // Treat the black car as a reflection pass. Retain the real highlights
        // and panel shading even when the film itself has light-coloured ink.
        float gloss=1.-smoothstep(.1,1.,rough);
        float facing=smoothstep(.19,.85,panel.y);
        float undercut=1.-smoothstep(.13,.395,panel.y);
        float rounding=angle==0?smoothstep(1.67,2.17,abs(panel.x)):smoothstep(.596,.926,abs(panel.z));
        float ambient=.38+.15*facing+.75*min(.435,sqrt(light));
        float diffuse=ambient*(1.-.44*undercut)*(1.-.31*rounding)*contours(xy,gloss);
        float strength=.2+.83*gloss;
        if(useInk || racing) strength*=.77;
        float value=max(pigment.r,max(pigment.g,pigment.b));
        vec3 reflection=source*strength*(1.-.59*sqrt(value));
        vec3 body=reflection+pigment*diffuse;
        vec3 result=mix(source,body,parts.r);
        if(night) {
          float amber=exp(-pow(abs(xy.x-.23)*3.,2.));
          vec3 street=mix(vec3(.175,.246,.43),vec3(.72,.41,.168),amber);
          vec3 sky=vec3(.065,.104,.238);
          vec3 field=mix(sky,street,.32+.68*facing);
          result=mix(source*field,reflection*field+pigment*field*diffuse,parts.r);
          vec2 head=(vec2(abs(xy.x-.5),xy.y)-vec2(.39,.503));
          if(angle==1){
            result+=vec3(.65,.81,1.)*(.182*glow(head*11.)+1.53*glow(head*33.));
            result+=vec3(.56,.79,1.)*.29*glow(head*vec2(5.,117.));
          }
          result+=parts.g*vec3(.74,.856,1.)*(light*.77+.19);
          result+=parts.b*vec3(.872,.009,.004)*(.26+source.r);
          if(angle!=1){
            vec2 delta=angle==2?vec2(abs(xy.x-.5)-.382,xy.y-.546):vec2((xy.x-.919)*2.,xy.y-.504);
            result+=vec3(.22,.008,.002)*glow(delta*vec2(8.,14.));
          }
        }
        // Make the near-opaque body solid while preserving soft edge pixels.
        gl_FragColor=vec4(result,clamp((pixel.a-.015)/.955,0.,1.));
        #include <colorspace_fragment>
      }`,
  });

  const plates = new Map();
  const subject = new THREE.Mesh(new THREE.BufferGeometry(), material);
  subject.frustumCulled = false;
  subject.renderOrder = 1;
  scene.add(subject);
  const move = photoMotion(scene, subject, camera, scale, offset);
  async function load(view) {
    if (plates.has(view)) return;
    const [sources, hasDepth] = await Promise.all([loadPhotoSource(), loadPhotoDepth()]);
    zoomPhoto.setDepth(hasDepth);
    const image = new Image();
    image.src = sources[view];
    await image.decode();
    if (plates.has(view)) return;
    const { width, height } = image;
    const { geometry, maps } = photoSurface(view, width, height);
    const photo = new THREE.Texture(image);
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.needsUpdate = true;
    const mask = photoMask(view, width, height);
    plates.set(view, { geometry, maps, photo, mask, width, height });
  }
  function draw(view, night, background, transparent, exporting) {
    const plate = plates.get(view);
    if (!plate) return;
    const { width, height, geometry, maps, photo, mask } = plate;
    subject.geometry = geometry;
    geometry.setAttribute('printUV', maps[mapMode]);
    values.photo.value = photo;
    values.mask.value = mask;
    values.night.value = night;
    values.angle.value = ['side', 'front', 'rear'].indexOf(view);
    values.racing.value = active === 'stripe';
    values.ink.value = paint.map;
    values.useInk.value = !!paint.map;
    values.rough.value = paint.roughness;
    if (paint.map) values.printMatrix.value.copy(paint.map.matrix);
    const framing = photoFrame(view, width / height);
    scale.set(framing.x, framing.y);
    offset.set(0, framing.lift);
    contact.visible = !transparent;
    scene.background = transparent ? null : background;
    if (exporting && transparent) {
      // Preserve the entire projected silhouette on transparent exports.
      scale.setScalar(1 - 0.07 * Math.min(1, zoomPhoto.tilt.length()));
      offset.set(0, 0);
    } else {
      scale.multiplyScalar(zoomPhoto.scale);
      offset.multiplyScalar(zoomPhoto.scale).add(zoomPhoto.offset);
    }
    move(plate, view, night, zoomPhoto.tilt);
    if (night && !transparent) street.drawPhoto(view, framing.x);
    renderer.autoClear = !night || transparent;
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = true;
    }
  }
  return { load, draw };
}

// Screen-space zoom is shared by the cutout, contact shadow and street
// camera. Anchor the selected detail under the mouse or the pinch midpoint.
function photoControls() {
  const offset = new THREE.Vector2();
  const centre = new THREE.Vector2();
  const tilt = new THREE.Vector2();
  let depthReady = false;
  let scale = 1,
    start = null,
    moved = false;
  const fingers = new Map();
  function update() {
    const limit = scale - 1;
    offset.clampScalar(-limit, limit);
    $('stage').classList.toggle('zoomed', scale > 1);
    const tilted = tilt.lengthSq() > 0;
    $('fit').textContent = tilted && scale === 1 ? 'Reset' : Math.round(100 * scale) + '%';
    $('drag-hint').textContent = photoMode
      ? scale > 1
        ? 'Drag to pan'
        : depthReady
          ? 'Drag to tilt'
          : 'Click to zoom'
      : 'Drag to rotate';
    $('zoom-out').disabled = scale <= 1;
    $('zoom-in').disabled = scale >= 4;
    draw();
  }
  function zoom(factor, focus = centre) {
    const next = THREE.MathUtils.clamp(scale * factor, 1, 4);
    offset
      .sub(focus)
      .multiplyScalar(next / scale)
      .add(focus);
    scale = next;
    update();
  }
  function tiltQuery() {
    const x = Math.round(100 * tilt.x),
      y = Math.round(100 * tilt.y);
    return (x || y) && [x, y].join(',');
  }
  function reset(initialTilt = null) {
    start = null;
    fingers.clear();
    tilt.set(0, 0);
    if (initialTilt && /^-?\d{1,3},-?\d{1,3}$/.test(initialTilt)) {
      tilt.fromArray(initialTilt.split(',').map(Number)).multiplyScalar(0.01).clampScalar(-1, 1);
    }
    scale = 1;
    update();
  }
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      (2 * (e.clientX - b.left)) / b.width - 1,
      1 - (2 * (e.clientY - b.top)) / b.height,
    );
  }
  function gesture() {
    const [a, b] = fingers.values();
    if (!a) return null;
    if (!b) return { anchor: a };
    const distance = Math.hypot((a.x - b.x) * canvas.clientWidth, (a.y - b.y) * canvas.clientHeight);
    return { anchor: a.clone().lerp(b, 0.5), distance: Math.max(1, distance) };
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!photoMode) return;
      e.preventDefault();
      zoom(Math.exp(-Math.sign(e.deltaY) * 0.13), point(e));
    },
    { passive: false },
  );
  // Pinches and drags belong to the preview. Suppress the browser's
  // synthetic fling so the next tap on the controls is delivered.
  canvas.addEventListener(
    'touchmove',
    (event) => {
      if (photoMode && event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
  canvas.addEventListener('pointerdown', (e) => {
    if (!photoMode || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, point(e));
    moved = fingers.size > 1;
    start = gesture();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!start || !fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, point(e));
    const next = gesture();
    if (!moved && start.anchor.distanceTo(next.anchor) < 0.009) return;
    moved = true;
    if (depthReady && scale === 1 && !next.distance && fingers.size === 1) {
      tilt.addScaledVector(next.anchor.clone().sub(start.anchor), 1.62).clampScalar(-1, 1);
    } else offset.add(next.anchor).sub(start.anchor);
    if (next.distance && start.distance) zoom(next.distance / start.distance, next.anchor);
    else update();
    start = next;
  });
  function release(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (!moved && e.type === 'pointerup' && start) {
      if (scale === 1) zoom(2, start.anchor);
      else reset();
    }
    start = gesture();
    if (!start && e.type === 'pointerup') syncLink(active);
    moved = true;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  function fit() {
    reset();
    syncLink(active);
  }
  $('fit').onclick = fit;
  $('zoom-out').onclick = () => zoom(0.8);
  $('zoom-in').onclick = () => zoom(1.25);
  function key(event) {
    if (event.shiftKey && depthReady && event.key.startsWith('Arrow')) {
      if (event.key === 'ArrowRight') tilt.x += 0.25;
      if (event.key === 'ArrowLeft') tilt.x -= 0.25;
      if (event.key === 'ArrowDown') tilt.y -= 0.25;
      if (event.key === 'ArrowUp') tilt.y += 0.25;
      tilt.clampScalar(-1, 1);
      update();
      syncLink(active);
      event.preventDefault();
      return true;
    }
    switch (event.key) {
      case '+':
      case '=':
        zoom(1.25);
        break;
      case '-':
        zoom(0.8);
        break;
      case '0':
        fit();
        break;
      default:
        return false;
    }
    event.preventDefault();
    return true;
  }
  return {
    get scale() {
      return scale;
    },
    offset,
    tilt,
    tiltQuery,
    setDepth(value) {
      depthReady = value;
      if (!value && tilt.lengthSq()) fit();
      update();
    },
    reset,
    key,
  };
}

// Co-ordinates are in metres on the Boxster. The nose faces -X. Using the
// actual surface positions keeps stripes continuous across the bumper seams.
const racingGraphics = `
  float band(float distanceFromCentre, float halfWidth) {
    float aa = max(.0003, .55 * fwidth(distanceFromCentre));
    return 1. - smoothstep(halfWidth-aa, halfWidth+aa, abs(distanceFromCentre));
  }

  // Fade very fine stripes into their average coverage at distance.
  float comb(float phase, float fill) {
    float pixel = max(.0001, fwidth(phase));
    float d = abs(fract(phase + .5) - .5);
    return mix(1.-smoothstep(.5*fill-.5*pixel,.5*fill+.5*pixel,d),
               fill, smoothstep(.45,1.,pixel));
  }

  float doorGraphics(vec3 p) {
    // Each band bends rearwards just below the door handle.
    float q = p.x + .71*abs(p.y-.575);
    float ink = max(band(q+.95,.044), band(q+.825,.042));
    ink = max(ink,band(q+.68,.042));
    ink = max(ink,band(q+.503,.084));
    ink = max(ink,band(q+.26,.046));
    ink = max(ink,band(q+.071,.042));
    ink = max(ink,band(q-.082,.038));
    ink = max(ink,band(q-.205,.032));
    ink = max(ink,band(q-.302,.027));
    float fade = smoothstep(.39,.83,q);
    float fine = comb((q-.375)*29.,.93-.83*fade);
    ink = max(ink,fine*smoothstep(.337,.341,q)*(1.-fade*fade));
    return ink*smoothstep(.58,.735,abs(p.z));
  }

  float noseGraphics(vec3 p) {
    float x=p.x, y=p.y, z=p.z;
    // The fan is on the left when seen from the front. It wraps behind
    // the lamp and steps down around the outside of the lower intake.
    float wing=smoothstep(.68,.85,-z);
    float arc=y+.87*max(z+.73,0.)+.22*(x+2.);
    float corner=y+.85*abs(x+1.796)-.16;
    float phase=mix((arc-.36)/.087,(corner-.21)/.108,wing);
    float fan=comb(phase,.54);
    float insideEdge=.29+.49*max(0.,x+2.09)+.45*max(0.,.45-y);
    fan*=smoothstep(insideEdge,insideEdge+.005,-z)*(1.-smoothstep(-1.41,-1.28,x));
    fan*=smoothstep(.364,.37,y)+ (1.-smoothstep(.364,.37,y))*smoothstep(.625,.64,-z);
    // Swept stripes at the windscreen break up into fine lines across the bonnet.
    float sweep=x+.868+.36*(z+.21);
    float cowl=comb(sweep/.099,.5);
    float hairlines=comb(sweep/.027,.49);
    float hood=mix(cowl,hairlines,smoothstep(-.26,-.25,z));
    hood*=band(sweep+.117,.149)*(1.-smoothstep(-.14,.38,z));
    hood*=smoothstep(.63,.71,y)*smoothstep(-1.43,-1.21,x);
    float centre=band(z,.032)*smoothstep(-1.862,-1.856,x);
    return max(max(fan,hood),centre)*(1.-smoothstep(-.77,-.765,x));
  }

  float rearGraphics(vec3 p) {
    float x=p.x, y=p.y, z=p.z;
    float centre=band(z,.032)*smoothstep(1.03,1.04,x)*(1.-smoothstep(1.88,1.89,x));
    float diffuser=.162+.085*(1.-smoothstep(.43,.62,abs(z)));
    float panel=smoothstep(diffuser,diffuser+.006,y)*(1.-smoothstep(.415,.422,y));
    panel*=1.-smoothstep(.839,.845,abs(z)+.51*max(0.,y-.28));
    float q=z+.39*(y-.46);
    float taper=smoothstep(-.13,.52,q);
    float ribs=comb(q/.034,.065+.89*taper)*smoothstep(-.15,-.14,q);
    float tail=mix(ribs,comb(q/.155,.68),smoothstep(.547,.551,q));
    tail*=smoothstep(.407,.415,y)*(1.-smoothstep(.583,.594,y));
    return max(centre,max(panel,tail)*smoothstep(1.741,1.75,x));
  }

  float roofGraphics(vec3 p) {
    if(p.x<-.18 && p.y<1.23)return comb((p.y+.02)/.108,.42);
    float q=p.x+.47*abs(p.z)-.33;
    float bars=comb(q/.15,.57);
    float fade=smoothstep(.32,.65,q);
    bars=mix(bars,comb(q/.032,.84-.74*fade),smoothstep(.25,.26,q));
    bars*=1.-smoothstep(.40,.68,q);
    return max(bars,band(p.z,.032));
  }
`;

function racingMaterial(base, roof = false) {
  const mat = base.clone();
  mat.customProgramCacheKey = () => (roof ? 'stripe-roof' : 'stripe-body');
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 racePosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nracePosition=position;',
      );
    const pattern = roof
      ? 'roofGraphics(racePosition)'
      : 'max(doorGraphics(racePosition),max(noseGraphics(racePosition),rearGraphics(racePosition)))';
    shader.fragmentShader =
      'varying vec3 racePosition;\n' +
      racingGraphics +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        float coverage=${pattern};
        vec3 pigment=vec3(.98,.004,.012);
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment,coverage);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight=mix(outgoingLight,pigment,.31*coverage);
        #include <opaque_fragment>
      `,
        );
  };
  return mat;
}

function stripePreview() {
  const canvas = document.createElement('canvas');
  canvas.width = 260;
  canvas.height = 190;
  const c = canvas.getContext('2d');
  c.fillStyle = '#141519';
  c.fillRect(0, 0, 260, 190);
  c.fillStyle = '#ed1021';
  for (const [x, w] of [
    [12, 14],
    [43, 16],
    [88, 34],
    [136, 17],
    [174, 16],
    [205, 12],
    [226, 10],
    [243, 8],
    [257, 6],
    [269, 4],
    [279, 3],
    [288, 2],
  ]) {
    c.beginPath();
    c.moveTo(x - 49, 0);
    c.lineTo(x, 80);
    c.lineTo(x - 65, 190);
    c.lineTo(x + w - 65, 190);
    c.lineTo(x + w, 80);
    c.lineTo(x + w - 49, 0);
    c.fill();
  }
  return canvas;
}

// Local displacement in source pixels. Transparent areas leave the original illustration untouched.
const vertex = `
  attribute vec2 position;
  uniform vec4 view;
  varying vec2 source;
  void main() {
    source = view.xy + view.zw * (position * vec2(.5,-.5) + .5);
    gl_Position = vec4(position,0.,1.);
  }`;

const fragment = `
  varying vec2 source;
  uniform vec4 crop;
  uniform sampler2D portrait;
  uniform sampler2D eyelid;
  uniform vec4 hair;
  uniform vec3 gesture;
  float area(vec2 point, vec2 center, vec2 radii) {
    return 1. - smoothstep(.25,1.,length((point-center)/radii));
  }
  void main() {
    vec2 p = source;
    float crown = area(p, vec2(1280.,208.), vec2(190.,60.));
    float right = area(p, vec2(1496.,450.), vec2(95.,115.));
    float left = area(p, vec2(1152.,450.), vec2(75.,90.));
    float shoulder = area(p, vec2(1440.,734.), vec2(230.,225.));
    float head = area(p, vec2(1348.,330.), vec2(265.,208.));
    p.x += (right*2.1 + left*1.5)*hair.x + crown*hair.y;
    p.y += crown*hair.z + right*hair.w + shoulder*gesture.x - head*gesture.y;

    float mask = max(max(crown, right), max(left, shoulder));
    float opacity = smoothstep(0., .14, max(mask, head*gesture.y));
    vec3 color = texture2D(portrait, (p-crop.xy)/crop.zw).rgb * opacity;
    if (gesture.z > 0.) {
      vec2 uv = (p-vec2(1255.,297.))/vec2(90.,75.);
      float inside = step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
      vec4 closed = texture2D(eyelid, clamp(uv,0.,1.));
      float alpha = closed.a * inside * gesture.z;
      color = mix(color, closed.rgb, alpha);
      opacity = mix(opacity, 1., alpha);
    }
    gl_FragColor = vec4(color, opacity);
  }`;

function smooth(a, b, t) {
  const x = Math.max(0, Math.min(1, (t-a)/(b-a)));
  return x * x * (3 - 2 * x);
}

// Compute wind, breathing and blink curves just once per frame.
export function poses(time, sinceTouch) {
  const wind = Math.sin(time * .93 + .4);
  const pet = smooth(0, .12, sinceTouch) * (1 - smooth(.73, 1.16, sinceTouch));
  const phase = (time + 3.7) % 7.9;
  const blink = smooth(0, .09, phase) * (1 - smooth(.12, .27, phase));
  const petBlink = smooth(0, .13, sinceTouch) * (1 - smooth(.68, .94, sinceTouch));
  return [
    wind, wind * .85 + pet * Math.sin(sinceTouch * 13) * 1.9,
    .8 * Math.sin(time * 1.14), .65 * Math.sin(time * .8 + 1),
    2.3 * Math.sin(time * 1.32), pet * 2.2, Math.max(blink, petBlink)
  ];
}

// Keep a small border beyond the maximum displacement. No second image download.
export async function portraitTexture(image) {
  if (typeof createImageBitmap === "function") {
    const crop = [1050, 96, 622, 845];
    try {
      const bitmap = await createImageBitmap(image, ...crop);
      return { image: bitmap, crop, close: () => bitmap.close() };
    } catch { /* Use the decoded image if cropping is unavailable. */ }
  }
  return { image, crop: [0, 0, 1672, 941] };
}

export function createCharacter(gl, base, blink) {
  const program = gl.createProgram(), buffer = gl.createBuffer();
  const shaders = [], textures = [];
  function dispose() {
    gl.useProgram(null);
    if (buffer) gl.deleteBuffer(buffer);
    for (const texture of textures) gl.deleteTexture(texture);
    for (const shader of shaders) gl.deleteShader(shader);
    if (program) gl.deleteProgram(program);
  }
  function attach(type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Shader unavailable");
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  const uniform = name => gl.getUniformLocation(program, name);
  function texture(image, unit, name) {
    const tex = gl.createTexture();
    if (!tex) throw new Error("Texture unavailable");
    textures.push(tex);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(uniform(name), unit);
  }
  try {
    if (!program || !buffer) throw new Error("Renderer unavailable");
    const precise = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision;
    const precision = precise ? "precision highp float;\n" : "precision mediump float;\n";
    attach(gl.VERTEX_SHADER, precision + vertex);
    attach(gl.FRAGMENT_SHADER, precision + fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Link failed");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4fv(uniform("crop"), base.crop);
    texture(base.image, 0, "portrait");
    texture(blink, 1, "eyelid");
    if (gl.getError() !== gl.NO_ERROR) throw new Error("Texture upload failed");
    const view = uniform("view"), hair = uniform("hair"), gesture = uniform("gesture");
    return {
      dispose,
      resize(bounds) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform4fv(view, bounds);
      },
      draw(time, sinceTouch) {
        const [wind, topX, topY, rightY, breath, pet, blink] = poses(time, sinceTouch);
        gl.uniform4f(hair, wind, topX, topY, rightY);
        gl.uniform3f(gesture, breath, pet, blink);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

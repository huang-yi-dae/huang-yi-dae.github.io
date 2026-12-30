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
  uniform vec4 hair;
  float area(vec2 point, vec2 center, vec2 radii) {
    return 1. - smoothstep(.25,1.,length((point-center)/radii));
  }
  void main() {
    vec2 p = source;
    // The original portrait's eye, cheeks, neck, and clothing stay untouched.
    // These source-coordinate ellipses cover only loose strands and their edge.
    float crown = area(p, vec2(1232.,205.), vec2(108.,40.));
    float fringe = area(p, vec2(1146.,316.), vec2(42.,49.));
    float left = area(p, vec2(1161.,459.), vec2(36.,65.));
    float right = area(p, vec2(1526.,429.), vec2(40.,82.));
    p.x += 2.7*fringe*hair.x + 3.1*left*hair.x + 3.4*right*hair.y + 1.6*crown*hair.y;
    p.y += 2.2*crown*hair.z + 1.1*fringe*hair.z + 1.2*left*hair.w + 1.8*right*hair.w;
    float mask = max(max(crown, fringe), max(left, right));
    float opacity = smoothstep(0., .14, mask);
    vec3 color = texture2D(portrait, (p-crop.xy)/crop.zw).rgb * opacity;
    gl_FragColor = vec4(color, opacity);
  }`;

// An eight-second periodic, gentle breeze: no blinking, breathing or camera motion.
export const LOOP_SECONDS = 8;
export function poses(time) {
  const phase = (time % LOOP_SECONDS) * 2 * Math.PI / LOOP_SECONDS;
  const wind = Math.sin(phase);
  return [
    wind,
    .78 * wind + .17 * Math.sin(2 * phase),
    .60 * wind + .12 * Math.sin(2 * phase),
    .8 * wind - .13 * Math.sin(2 * phase)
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

export function createCharacter(gl, base) {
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
    if (gl.getError() !== gl.NO_ERROR) throw new Error("Texture upload failed");
    const view = uniform("view"), hair = uniform("hair");
    return {
      dispose,
      resize(bounds) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform4fv(view, bounds);
      },
      draw(time) {
        const [wind, topX, topY, rightY] = poses(time);
        gl.uniform4f(hair, wind, topX, topY, rightY);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/** Compiles two shaders and takes them into use. Returns null, and says why, when they do not fit. */
export function build(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(program);
  return program;
}

/** Full-screen fragment shader on a canvas. Returns null when WebGL2 is missing. */
export function shaderCanvas(canvas, vertex, fragment) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const program = build(gl, vertex, fragment);
  if (!program) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(program, i);
    const at = gl.getUniformLocation(program, name);
    uniforms[name.replace("[0]", "")] = type === gl.SAMPLER_2D ? picture() : {
      [gl.INT]: (v) => gl.uniform1i(at, v),
      [gl.FLOAT]: (v) => gl.uniform1f(at, v),
      [gl.FLOAT_VEC2]: (v) => gl.uniform2fv(at, v),
      [gl.FLOAT_VEC3]: (v) => gl.uniform3fv(at, v),
      [gl.FLOAT_VEC4]: (v) => gl.uniform4fv(at, v),
    }[type];
  }

  // The one picture a shader may use: a canvas, or { width, height, data } with one byte per pixel.
  function picture() {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    return (source) => {
      if (source.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, source.width, source.height, 0, gl.RED, gl.UNSIGNED_BYTE, source.data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    };
  }

  // Slow machines get fewer pixels, not fewer frames. A steady 30 a second is a power saver, not a slow machine.
  let scale = Math.min(devicePixelRatio || 1, 2);
  let slow = 0;
  return {
    draw(values, dt) {
      slow = dt > 0.036 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && scale > 0.5) { scale *= 0.8; slow = 0; }
      const width = Math.round(canvas.clientWidth * scale);
      const height = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      uniforms.uRes([width, height]);
      for (const [name, value] of Object.entries(values)) uniforms[name](value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// WebGL port of pend00's CC0 VHS and CRT monitor effect, using MrEliptik's scene settings.
// https://github.com/MrEliptik/godot_ui_components/blob/main/scenes/balatro/shaders/vhs.gdshader
// https://github.com/MrEliptik/godot_ui_components/blob/main/scenes/balatro/balatro.tscn
const crtVertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * vec2(0.5, -0.5) + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`

const crtFragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D picture;
uniform vec2 size;
uniform float scale;

void main() {
  vec2 offset = uv - 0.5;
  float radius2 = dot(offset, offset);
  // Taper the bend to zero on each boundary so the picture fills the glass.
  vec2 glass = uv + offset * (0.30 * radius2 * radius2) * (1.0 - 4.0 * offset * offset);

  // The nearest-filtered game canvas is already a pixel grid.
  vec3 color = texture2D(picture, glass).rgb;
  vec2 phase = glass * size * 3.14159265;
  vec3 stripes = abs(sin(phase.x + vec3(0.0, 1.05, 2.1)));
  vec3 grille = smoothstep(vec3(0.85), vec3(0.95), stripes);
  float row = smoothstep(0.382, 0.882, abs(sin(phase.y)));

  // Fade out subpixel detail before the display undersamples it.
  float detail = smoothstep(1.0, 2.5, scale);
  color *= mix(vec3(1.0), grille, 0.085 * detail);
  color = min(color * mix(1.0, 1.4, detail), 1.0);
  color *= mix(1.0, row, 0.15 * detail);
  gl_FragColor = vec4(color, 1.0);
}`

export function attachCRT(source) {
  if (!window.WebGLRenderingContext || !window.ResizeObserver) return
  const output = document.createElement('canvas')
  const gl = output.getContext('webgl', { alpha: false, antialias: false, depth: false })
  if (!gl) return

  const program = gl.createProgram()
  for (const [type, code] of [
    [gl.VERTEX_SHADER, crtVertex],
    [gl.FRAGMENT_SHADER, crtFragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.bindAttribLocation(program, 0, 'position')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('CRT unavailable', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const size = gl.getUniformLocation(program, 'size')
  const scale = gl.getUniformLocation(program, 'scale')
  let visible = false
  function render() {
    if (!visible) return
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Keep the unfiltered canvas underneath for context loss and low-power devices.
  output.className = 'crt-output'
  output.setAttribute('aria-hidden', 'true')
  source.after(output)
  const observer = new window.ResizeObserver(([entry]) => {
    visible = entry.contentRect.width > 0
    if (!visible) return
    const width = Math.min(1920, Math.round(entry.contentRect.width * window.devicePixelRatio))
    output.width = width
    output.height = Math.round((width * source.height) / source.width)
    gl.viewport(0, 0, width, output.height)
    gl.uniform2f(size, source.width, source.height)
    gl.uniform1f(scale, width / source.width)
    render()
    source.parentElement.classList.add('crt-on')
  })
  output.addEventListener('webglcontextlost', () => {
    visible = false
    observer.disconnect()
    output.remove()
    source.parentElement.classList.remove('crt-on')
  })
  observer.observe(source)
  return render
}

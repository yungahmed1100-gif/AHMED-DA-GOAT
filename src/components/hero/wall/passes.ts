import type { Program, Target } from './gl';
import type { Lights } from './scene';
import { FIXTURE_COUNT } from './shaders/common';

/** The few WebGL steps every layer needs. */
export function createPasses(gl: WebGLRenderingContext) {
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  return {
    bindTexture(program: Program, name: string, unit: number, texture: WebGLTexture | null) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(program.uniform(name), unit);
    },
    setLights(program: Program, lights: Lights) {
      (['a', 'b', 'aim', 'wash', 'tube'] as const).forEach((key) => {
        const name = { a: 'barA', b: 'barB', aim: 'aim', wash: 'wash', tube: 'tube' }[key];
        const location = program.uniform(`${name}[0]`);
        if (location) gl.uniform3fv(location, lights[key].slice(0, FIXTURE_COUNT).flat());
      });
    },
    drawQuad(program: Program) {
      const corner = program.attribute('corner');
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(corner);
    },
    /** Draws into a target from now on, or onto the canvas. */
    aim(target: Target | null, width: number, height: number) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
      gl.viewport(0, 0, width, height);
    },
    destroy: () => gl.deleteBuffer(quad),
  };
}

export type Passes = ReturnType<typeof createPasses>;

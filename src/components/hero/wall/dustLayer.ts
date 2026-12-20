import { createProgram } from './gl';
import type { Passes } from './passes';
import type { Lights } from './scene';
import { DUST_FRAGMENT, DUST_VERTEX } from './shaders/dust';

const COUNT = 320;

/** Specks drifting through the light, drawn afresh every frame. */
export function createDustLayer(gl: WebGLRenderingContext, passes: Passes) {
  const program = createProgram(gl, DUST_VERTEX, DUST_FRAGMENT);
  const seeds = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: COUNT * 4 }, () => Math.random()), gl.STATIC_DRAW);

  return {
    draw(lights: Lights, time: number, { width, height, ratio }: { width: number; height: number; ratio: number }) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(program.handle);
      gl.uniform2f(program.uniform('size'), width, height);
      gl.uniform1f(program.uniform('ratio'), ratio);
      gl.uniform1f(program.uniform('time'), time);
      passes.setLights(program, lights);
      const seed = program.attribute('seed');
      gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
      gl.enableVertexAttribArray(seed);
      gl.vertexAttribPointer(seed, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, COUNT);
      gl.disableVertexAttribArray(seed);
    },
    destroy() {
      gl.deleteBuffer(seeds);
      gl.deleteProgram(program.handle);
    },
  };
}

import { loadView, type ViewFiles, type ViewRequest } from './view';
import type { ViewReply } from './view.worker';

/** Prepares views away from the page, one at a time. If the browser cannot start the worker, the page does it. */
export function createViewLoader() {
  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./view.worker.ts', import.meta.url), { type: 'module' });
  } catch (error) {
    console.warn('The figure is prepared on the page, because a worker could not start', error);
  }

  const ask = (target: Worker, request: ViewRequest) =>
    new Promise<ViewFiles>((resolve, reject) => {
      target.onmessage = ({ data }: MessageEvent<ViewReply>) => ('files' in data ? resolve(data.files) : reject(new Error(data.error)));
      target.onerror = () => reject(new Error('The worker could not be loaded'));
      target.postMessage(request);
    });

  return {
    async load(request: ViewRequest): Promise<ViewFiles> {
      if (!worker) return loadView(request);
      try {
        return await ask(worker, request);
      } catch {
        // Once it has failed it would fail again. If the page fails as well, that error is the one to report.
        worker.terminate();
        worker = null;
        return loadView(request);
      }
    },
    close: () => worker?.terminate(),
  };
}

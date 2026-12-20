import { loadView, type ViewRequest } from './view';

export type ViewReply = { files: Awaited<ReturnType<typeof loadView>> } | { error: string };

self.onmessage = async ({ data }: MessageEvent<ViewRequest>) => {
  try {
    const files = await loadView(data);
    self.postMessage({ files } satisfies ViewReply, { transfer: [files.color, files.light, files.shape.buffer] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) } satisfies ViewReply);
  }
};

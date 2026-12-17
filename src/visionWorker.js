import { createDetector } from './detector.js';

const fail = (e) => postMessage({ failed: String(e?.message || e) });
const ready = createDetector(true, (what, kind) => postMessage({ ready: what, kind }));
ready.then((d) => d.all).catch(fail);

onmessage = async ({ data: { what, image } }) => {
  const { run } = await ready;
  const out = { what };
  try {
    Object.assign(out, run(what, image));
  } catch (e) {
    out.error = String(e?.message || e);
  }
  image.close();
  postMessage(out);
};

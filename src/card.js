// Ảnh dọc 9:16 (1080x1920) vẽ lại từ Tree mới, giữ đúng món đồ đội đầu người xem đã chọn ở Pha 1.
import { Tree } from './tree.js';

export const inApp = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|TikTok|musical_ly|Bytedance/i.test(
  navigator.userAgent
);

export async function makeCard(name, wish, headwear = 'crown') {
  const w = 360;
  const h = 640;
  const d = 3; // 1080 x 1920
  const c = document.createElement('canvas');
  c.width = w * d;
  c.height = h * d;
  const x = c.getContext('2d');
  const tree = new Tree({ name, wish, headwear, w, h, d });
  await new Promise((r) => setTimeout(r, 40));
  x.scale(d, d);
  tree.draw(x, tree.T.end + 1);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Không tạo được ảnh'))), 'image/png'));
}

const fileName = (name) =>
  `cay-thong-${name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-') || 'noel'}.png`;

export async function saveCard(blob, name) {
  if (inApp) return 'show';
  const file = new File([blob], fileName(name), { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches) {
    if (!navigator.canShare?.({ files: [file] })) return 'show';
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      return e.name === 'AbortError' ? 'cancelled' : 'show';
    }
  }
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'saved';
}

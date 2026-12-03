/**
 * Turning a picture someone pastes or drops into one the diagram can keep: shrunk so its longest side is at most
 * 1600, and saved as WebP (or JPEG where WebP isn't available), getting smaller until it's under about 1 MB.
 * The diagram file holds it, so this is what keeps diagrams with pictures small enough to save and share.
 */
const LONGEST = 1600, BUDGET = 1_000_000;

export async function shrink(file: Blob): Promise<{ src: string; width: number; height: number } | null> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return null;            // no SVG: it can carry script
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  let scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < 5; attempt++) {
    const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
    const quality = attempt < 2 ? 0.85 : 0.7;
    let src = canvas.toDataURL('image/webp', quality);
    if (!src.startsWith('data:image/webp')) src = canvas.toDataURL('image/jpeg', quality);
    if (src.length <= BUDGET || attempt === 4) return { src, width: bitmap.width, height: bitmap.height };
    scale *= 0.75;
  }
  return null;
}

/** The pictures among what was pasted or dropped. */
export const picturesIn = (data: DataTransfer | null): File[] => [...(data?.files ?? [])].filter(f => f.type.startsWith('image/'));

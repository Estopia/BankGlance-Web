import { make } from './store.svelte.js';

// Shrinks a photo so it's still easy to read but doesn't fill the disk.
export async function shrink(file) {
  let pic;
  try { pic = await createImageBitmap(file); } catch { throw new Error("That file can't be opened as a photo. Use a JPEG, PNG or screenshot."); }
  const by = Math.min(1, 1600 / Math.max(pic.width, pic.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(pic.width * by)); c.height = Math.max(1, Math.round(pic.height * by));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height); pic.close();
  return c.toDataURL('image/jpeg', 0.75);
}
export const savePhoto = (id, data) => make('photo', { id, data });
export const getPhoto = (id) => make('photo', { id });

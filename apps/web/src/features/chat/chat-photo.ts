import { CHAT_PHOTO } from '@kaufcheck/shared';

/** A photo for the assistant, made in the browser. */
export interface PickedPhoto {
  /** Base64 of the JPEG that goes to the assistant. */
  data: string;
  /** A small copy for the conversation (kept with it on this device), as a data URL. */
  thumb: string;
}

/** Said to the visitor when a photo cannot be used. */
export class PhotoError extends Error {}

const THUMB_EDGE = 320;
/** Larger files are not even opened (a phone's photo has a few MB). */
const MAX_FILE_BYTES = 30 * 1024 * 1024;
/** Tried in turn until the JPEG is small enough. */
const QUALITIES = [0.85, 0.7, 0.55];

function draw(image: HTMLImageElement, edge: number): HTMLCanvasElement {
  const factor = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoError('Das Foto ließ sich nicht verkleinern.');
  // A JPEG has no transparency: a screenshot with some gets a white background.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const jpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

/** A file as a data URL: the page shows no other kind of picture (its CSP has no blob:). */
const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new PhotoError('Das Foto ließ sich nicht lesen.'));
    reader.readAsDataURL(blob);
  });

/**
 * The photo as the assistant gets it: drawn anew as a JPEG no larger than Claude works
 * with, upright as taken. Drawn anew, it has none of the camera's metadata (no location).
 */
export async function preparePhoto(file: File): Promise<PickedPhoto> {
  if (file.type && !file.type.startsWith('image/'))
    throw new PhotoError('Das ist kein Foto. Wähl bitte ein Bild aus.');
  if (file.size > MAX_FILE_BYTES) throw new PhotoError('Das Foto ist zu groß.');
  const image = new Image();
  image.src = await dataUrl(file);
  try {
    await image.decode();
  } catch {
    throw new PhotoError(
      'Dieses Bild kann dein Browser nicht öffnen. Versuch es mit einem JPEG oder PNG.',
    );
  }
  const canvas = draw(image, CHAT_PHOTO.maxEdge);
  let data = '';
  for (const quality of QUALITIES) {
    const blob = await jpeg(canvas, quality);
    if (!blob || blob.type !== 'image/jpeg') break;
    if (blob.size <= CHAT_PHOTO.maxBytes) {
      data = (await dataUrl(blob)).split(',')[1] ?? '';
      break;
    }
  }
  if (!data) throw new PhotoError('Das Foto ließ sich nicht verkleinern. Versuch ein anderes.');
  return { data, thumb: draw(image, THUMB_EDGE).toDataURL('image/jpeg', 0.7) };
}

import { CHAT_PHOTO, type ChatPhoto } from '@kaufcheck/shared';
import type { AiImageInput } from '../../infrastructure/ai/types';
import { AppError } from '../../lib/errors';

/** Start-of-frame markers carry the size; DHT (C4), JPG (C8) and DAC (CC) do not. */
const isFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

/**
 * Width and height of a JPEG from its frame header, once its image data starts after it;
 * null when it is none.
 */
export function jpegSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  let size: { width: number; height: number } | null = null;
  while (at + 3 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    // Fill bytes, and markers without a length.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    // The image data: only after a frame header.
    if (marker === 0xda) return size;
    if (marker === 0xd9) return null;
    const length = bytes.readUInt16BE(at + 2);
    if (length < 2) return null;
    if (isFrame(marker) && !size) {
      if (at + 9 > bytes.length) return null;
      size = { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  return null;
}

/**
 * The photo of the newest message for the model: a whole JPEG no larger than the browser
 * makes it, in plain base64. Anything else is refused before it counts or reaches the AI
 * provider.
 */
export function chatPhotoInput(photo: ChatPhoto): AiImageInput {
  const bytes = Buffer.from(photo.data, 'base64');
  const whole =
    bytes.length <= CHAT_PHOTO.maxBytes &&
    bytes.toString('base64') === photo.data &&
    bytes.at(-2) === 0xff &&
    bytes.at(-1) === 0xd9;
  const size = whole ? jpegSize(bytes) : null;
  if (
    !size ||
    size.width < 1 ||
    size.height < 1 ||
    size.width > CHAT_PHOTO.maxEdge ||
    size.height > CHAT_PHOTO.maxEdge
  ) {
    throw new AppError('VALIDATION_ERROR', {
      message: 'Das Foto ließ sich nicht lesen. Bitte wähl es noch einmal aus.',
      internalReason: 'chat_photo_invalid',
    });
  }
  return { mediaType: photo.mediaType, data: photo.data };
}

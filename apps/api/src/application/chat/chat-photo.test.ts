import { describe, expect, it } from 'vitest';
import { chatPhotoInput, jpegSize } from './chat-photo';

const frame = (marker: number, width: number, height: number) => [
  0xff,
  marker,
  0x00,
  0x11,
  0x08,
  height >> 8,
  height & 0xff,
  width >> 8,
  width & 0xff,
  0x03,
  0x01,
  0x11,
  0x00,
  0x02,
  0x11,
  0x01,
  0x03,
  0x11,
  0x01,
];

/** The start of the image data, with some of it. */
const scan = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34];

describe('jpegSize', () => {
  it('reads the size after other segments and fill bytes, also of a progressive JPEG', () => {
    const app1 = [0xff, 0xe1, 0x00, 0x06, 0x45, 0x78, 0x69, 0x66];
    const table = [0xff, 0xc4, 0x00, 0x03, 0x00];
    expect(
      jpegSize(
        Buffer.from([0xff, 0xd8, ...app1, ...table, 0xff, ...frame(0xc2, 1568, 1176), ...scan]),
      ),
    ).toEqual({ width: 1568, height: 1176 });
  });

  it('finds none in other formats, cut-off files or before the image data', () => {
    expect(jpegSize(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBeNull();
    expect(jpegSize(Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]))).toBeNull();
    expect(jpegSize(Buffer.from([0xff, 0xd8, 0xff, 0xda, 0x00, 0x08, 0, 0, 0, 0]))).toBeNull();
    expect(jpegSize(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]))).toBeNull();
    // A frame header with no image data after it.
    expect(jpegSize(Buffer.from([0xff, 0xd8, ...frame(0xc0, 100, 100), 0xff, 0xd9]))).toBeNull();
  });
});

describe('chatPhotoInput', () => {
  const bytes = (width: number, height: number) => [
    0xff,
    0xd8,
    ...frame(0xc0, width, height),
    ...scan,
    0xff,
    0xd9,
  ];
  const photo = (width: number, height: number) => ({
    mediaType: 'image/jpeg' as const,
    data: Buffer.from(bytes(width, height)).toString('base64'),
  });

  it('passes a JPEG up to the long edge Claude works with', () => {
    expect(chatPhotoInput(photo(1568, 1568))).toEqual(photo(1568, 1568));
  });

  it('refuses larger or empty ones', () => {
    expect(() => chatPhotoInput(photo(1569, 100))).toThrow('Das Foto ließ sich nicht lesen');
    expect(() => chatPhotoInput(photo(100, 0))).toThrow('Das Foto ließ sich nicht lesen');
  });

  it('refuses a cut-off JPEG, text behind a frame header, and base64 written otherwise', () => {
    const data = (list: number[]) => ({
      mediaType: 'image/jpeg' as const,
      data: Buffer.from(list).toString('base64'),
    });
    expect(() => chatPhotoInput(data(bytes(100, 100).slice(0, -2)))).toThrow('nicht lesen');
    expect(() =>
      chatPhotoInput(
        data([0xff, 0xd8, ...frame(0xc0, 100, 100), ...Buffer.from('Hallo'), 0xff, 0xd9]),
      ),
    ).toThrow('nicht lesen');
    // The same bytes, but the last character with bits Base64 leaves unused.
    const plain = photo(100, 100).data;
    const odd = plain.replace(/(.)(=*)$/, (_, last: string, pad: string) =>
      String.fromCharCode(last.charCodeAt(0) + 1).concat(pad),
    );
    expect(Buffer.from(odd, 'base64')).toEqual(Buffer.from(plain, 'base64'));
    expect(() => chatPhotoInput({ ...photo(100, 100), data: odd })).toThrow('nicht lesen');
  });
});

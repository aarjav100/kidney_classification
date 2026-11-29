import { describe, expect, it } from 'vitest';
import { validateFile } from './validateFile';
describe('CT upload requirements', () => {
  for (const [extension, mime] of [['png', 'image/png'], ['jpg', 'image/jpeg'], ['bmp', 'image/bmp']] as const) {
    it(`accepts ${extension}`, () => expect(validateFile(new File(['slice'], `ct.${extension}`, { type: mime }))).toBeNull());
  }
  it('accepts exactly 10 MB', () => expect(validateFile(new File([new Uint8Array(10 * 1024 * 1024)], 'ct.png', { type: 'image/png' }))).toBeNull());
  it('rejects a 12 MB image', () => expect(validateFile(new File([new Uint8Array(12 * 1024 * 1024)], 'ct.png', { type: 'image/png' }))).not.toBeNull());
  it('rejects text', () => expect(validateFile(new File(['hello'], 'ct.txt', { type: 'text/plain' }))).not.toBeNull());
  it('rejects disguised non-images', () => expect(validateFile(new File(['hello'], 'ct.png', { type: 'text/plain' }))).not.toBeNull());
  it('rejects empty files', () => expect(validateFile(new File([], 'ct.png', { type: 'image/png' }))).not.toBeNull());
});
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkHealth, parsePrediction, predict } from './analysisApi';
const result = { predicted_class: 'Normal', confidence: 0.94, probabilities: { Cyst: 0.02, Normal: 0.94, Stone: 0.02, Tumor: 0.02 }, mask_coverage_percent: 6, mask_png: 'data:image/png;base64,AA==', overlay_png: 'data:image/png;base64,AA==' };
afterEach(() => vi.unstubAllGlobals());
describe('external analysis contract', () => {
  it('posts multipart file to /predict and parses the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result }); vi.stubGlobal('fetch', fetchMock);
    const file = new File(['slice'], 'ct.png'); const signal = new AbortController().signal;
    expect(await predict(file, signal, false)).toEqual(result);
    const [url, request] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:8000/predict'); expect(request.method).toBe('POST'); expect(request.body.get('file')).toBe(file); expect(request.signal.aborted).toBe(false);
  });
  for (const status of [400, 413]) it(`maps ${status} to a recoverable failure`, async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status }));
    await expect(predict(new File(['slice'], 'ct.png'), new AbortController().signal, false)).rejects.toThrow();
  });
  it('reports network failure', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network'))); await expect(predict(new File(['slice'], 'ct.png'), new AbortController().signal, false)).rejects.toThrow('Cannot reach'); });
  it('health requires status ok', async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'ok' }) })); expect(await checkHealth(new AbortController().signal, false)).toBe(true); });
  it('reports backend offline', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline'))); expect(await checkHealth(new AbortController().signal, false)).toBe(false); });
  it('rejects malformed response', () => expect(() => parsePrediction({ ...result, confidence: 1.5 })).toThrow());
  it('rejects missing classes', () => expect(() => parsePrediction({ ...result, probabilities: { Normal: 0.94 } })).toThrow());
  it('rejects unsafe image URLs', () => expect(() => parsePrediction({ ...result, overlay_png: 'javascript:alert(1)' })).toThrow());
});
import { describe, expect, it } from 'vitest';
import { analysisReducer as reduce } from './analysisReducer';
import type { AnalysisState, PredictionResponse } from '../types/analysis';
const upload = { file: new File(['image'], 'ct.png'), origin: { x: 10, y: 20 } };
const result: PredictionResponse = { predicted_class: 'Normal', confidence: 0.9, probabilities: { Cyst: 0.04, Normal: 0.9, Stone: 0.03, Tumor: 0.03 }, mask_coverage_percent: 6, mask_png: 'data:image/png;base64,AA==', overlay_png: 'data:image/png;base64,AA==' };
describe('analysis state machine', () => {
  it('follows drop, validation, flight, analysis and result', () => {
    let state: AnalysisState = { status: 'idle' };
    state = reduce(state, { type: 'DRAG_ENTER' }); expect(state.status).toBe('dragOver');
    state = reduce(state, { type: 'UPLOAD', upload }); expect(state.status).toBe('validating');
    state = reduce(state, { type: 'VALID' }); expect(state.status).toBe('aligning');
    state = reduce(state, { type: 'ALIGNED' }); expect(state.status).toBe('inserting');
    state = reduce(state, { type: 'INSERTED' }); expect(state.status).toBe('locked');
    state = reduce(state, { type: 'LOCKED' }); expect(state.status).toBe('analyzing');
    state = reduce(state, { type: 'SUCCESS', result }); expect(state.status).toBe('result');
  });
  it('cannot skip flight from idle', () => expect(reduce({ status: 'idle' }, { type: 'LOCKED' }).status).toBe('idle'));
  it('cannot accept results outside analysis', () => expect(reduce({ status: 'inserting', upload }, { type: 'SUCCESS', result }).status).toBe('inserting'));
  it('prevents double uploads while busy', () => {
    const state: AnalysisState = { status: 'analyzing', upload };
    expect(reduce(state, { type: 'UPLOAD', upload: { ...upload, origin: { x: 50, y: 60 } } })).toBe(state);
  });
  it('keeps a valid image on failure and retries', () => {
    const state = reduce({ status: 'analyzing', upload }, { type: 'FAIL', message: 'Offline' });
    expect(state).toEqual({ status: 'error', upload, message: 'Offline' });
    expect(reduce(state, { type: 'RETRY' })).toEqual({ status: 'analyzing', upload });
  });
  it('does not keep invalid images', () => expect(reduce({ status: 'validating', upload }, { type: 'FAIL', message: 'Invalid', invalid: true })).toEqual({ status: 'error', upload: null, message: 'Invalid' }));
  it('ejects before clearing a result', () => expect(reduce({ status: 'result', upload, result }, { type: 'EJECT' })).toEqual({ status: 'ejecting', upload }));
  it('reset clears image and result', () => expect(reduce({ status: 'result', upload, result }, { type: 'RESET' })).toEqual({ status: 'idle' }));
});
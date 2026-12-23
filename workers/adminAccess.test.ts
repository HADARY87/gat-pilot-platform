import { afterEach, expect, it, vi } from 'vitest';
import worker from './index';

afterEach(() => vi.unstubAllGlobals());

it.each(['/api/admin/archive-and-delete-user', '/api/admin/generate-replacement-question'])(
  'requires sign-in before contacting any services for %s',
  async (path) => {
    const upstream = vi.fn(() => { throw new Error('Unit tests cannot call upstream services'); });
    vi.stubGlobal('fetch', upstream);
    const assets = vi.fn();
    const response = await worker.fetch(new Request(`https://safwa.test${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    }), { ASSETS: { fetch: assets } });
    expect(response.status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
    expect(assets).not.toHaveBeenCalled();
  }
);

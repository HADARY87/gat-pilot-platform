import { afterEach, expect, it, vi } from 'vitest';
import worker from './index';
import { handleMoyasarPaymentVerification } from './payment-webhook';

const user = '11111111-1111-4111-8111-111111111111';
const plan = '22222222-2222-4222-8222-222222222222';
const subscription = '33333333-3333-4333-8333-333333333333';
const paymentEnv = {
  SUPABASE_URL: 'https://database.test', SUPABASE_ANON_KEY: 'fake-publishable',
  SUPABASE_SERVICE_ROLE_KEY: 'fake-service-role', MOYASAR_SECRET_KEY: 'fake-moyasar',
};
const env = { ...paymentEnv, ASSETS: { fetch: vi.fn() } };
const send = (path: string, body: object) => new Request(`https://app.test${path}`, {
  method: 'POST', headers: { Authorization: 'Bearer fixture-session', 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const BAD_ARCHIVE = { archive_id: 'fixture', archived_user_id: plan };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([503, 200])('does not delete if archive fails or returns a mismatched receipt (%s)', async (status) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const fetchMock = vi.fn((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (options?.method === 'DELETE') throw new Error('Unexpected delete');
    if (path === '/auth/v1/user') return Response.json({ id: subscription });
    if (path.endsWith('/is_admin')) return Response.json(true);
    if (path.endsWith('/profiles')) return Response.json([{ id: user, role: 'student' }]);
    if (path.includes('/auth/v1/admin/users/')) return Response.json({ email: 'student@example.test' });
    if (path.endsWith('/admin_archive_and_reset_account')) return Response.json(BAD_ARCHIVE, { status });
    throw new Error('Unexpected request');
  });
  vi.stubGlobal('fetch', fetchMock);
  const response = await worker.fetch(send('/api/admin/archive-and-delete-user', { identifier: user }), env);
  expect(response.status).toBe(502);
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
  expect((await response.json()).step).toBe(status === 200 ? 'archive_receipt' : 'archive_rpc');
});

it('reports recovery failure instead of generating an unsent link', async () => {
  const fetchMock = vi.fn((url: string) => {
    expect(new URL(url).pathname).toBe('/auth/v1/recover');
    expect(new URL(url).searchParams.get('redirect_to')).toBe('https://app.test/login');
    return Response.json({ message: 'captcha required' }, { status: 403 });
  });
  vi.stubGlobal('fetch', fetchMock);
  const response = await worker.fetch(send('/api/auth/fallback-reset-password', {
    email: 'fixture-recovery@example.test', redirectTo: 'https://app.test/login',
  }), env);
  expect(response.status).toBe(403);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('keeps an unknown email indistinguishable from an accepted recovery request', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ code: 'user_not_found' }, { status: 404 }))
    .mockResolvedValueOnce(Response.json({}));
  vi.stubGlobal('fetch', fetchMock);
  const request = () => send('/api/auth/fallback-reset-password', { email: 'fixture-unknown@example.test' });
  const missing = await worker.fetch(request(), env);
  const accepted = await worker.fetch(request(), env);
  expect(missing.status).toBe(200);
  expect(accepted.status).toBe(200);
  expect(await missing.json()).toEqual(await accepted.json());
});

it.each([true, false])('reports activation only when the transaction confirms a subscription (%s)', async (ok) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const mock = vi.fn((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path === '/auth/v1/user') return Response.json({ id: user });
    if (path === '/v1/payments/payment_fixture') {
      return Response.json({ status: 'paid', amount: 9900, currency: 'SAR', metadata: { user_id: user, plan_id: plan } });
    }
    if (path === '/rest/v1/plans') return Response.json([{ id: plan, code: 'annual', title_ar: 'باقة تجريبية', price_sar: 99 }]);
    if (path === '/rest/v1/rpc/activate_verified_moyasar_payment') {
      expect(JSON.parse(String(options?.body))).toMatchObject({
        p_user_id: user, p_plan_id: plan, p_gateway_payment_id: 'payment_fixture', p_amount_sar: 99,
      });
      return ok ? Response.json({ status: 'already_activated', subscription_id: subscription }) : Response.json({}, { status: 400 });
    }
    throw new Error('Unexpected request: no direct writes allowed');
  });
  vi.stubGlobal('fetch', mock);
  const response = await handleMoyasarPaymentVerification(send('/api/payments/webhook', { payment_id: 'payment_fixture' }), paymentEnv);
  expect(response.status).toBe(ok ? 200 : 500);
  expect((await response.json()).activated).toBe(ok);
  expect(mock).toHaveBeenCalledTimes(4);
});

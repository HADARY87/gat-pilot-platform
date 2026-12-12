import http from 'k6/http';
http.setResponseCallback(http.expectedStatuses(200, 206, 404));
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.TARGET_URL || 'https://alsafwa-platform.alsafwa-platform.workers.dev').replace(/\/+$/, '');
const MEDIA_SAMPLE = __ENV.MEDIA_PATH || '/media/listening/sample.mp3';
const MAX_VUS = Number(__ENV.MAX_VUS || 100);

export const options = {
  stages: [
    { duration: '30s', target: Math.min(20, MAX_VUS) },
    { duration: '1m', target: MAX_VUS },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  const homeRes = http.get(`${BASE_URL}/`);
  check(homeRes, {
    'home status 200': (r) => r.status === 200,
    'home has CSP': (r) => Boolean(r.headers['Content-Security-Policy']),
  });

  const spaRes = http.get(`${BASE_URL}/dashboard`);
  check(spaRes, {
    'spa route status 200': (r) => r.status === 200,
  });

  const mediaRes = http.get(`${BASE_URL}${MEDIA_SAMPLE}`);
  check(mediaRes, {
    'media status valid': (r) => [200, 206, 304, 404].includes(r.status),
  });

  sleep(1);
}
import http from 'k6/http';
http.setResponseCallback(http.expectedStatuses(200, 206, 404));
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.TARGET_URL || 'https://alsafwa-platform.alsafwa-platform.workers.dev').replace(/\/+$/, '');
const MEDIA_SAMPLE = __ENV.MEDIA_PATH || '/media/listening/sample.mp3';
const MAX_VUS = Number(__ENV.MAX_VUS || 100);
const EXPLICIT_MAX_VUS = __ENV.MAX_VUS ? Number(__ENV.MAX_VUS) : null;
const LOAD_PROFILE = (__ENV.LOAD_PROFILE || '').toLowerCase();
const RAMP_TIERS = [25, 50, 100, 250, 500, 1000, 2500, 5000];

function buildStages(profile, maxVus, explicitMaxVus) {
  if (profile === 'smoke') {
    const target = explicitMaxVus ? Math.min(25, explicitMaxVus) : 25;
    return [
      { duration: '20s', target },
      { duration: '40s', target },
      { duration: '15s', target: 0 },
    ];
  }

  if (profile === 'ramp') {
    const cap = explicitMaxVus || 5000;
    const tiers = RAMP_TIERS.filter((tier) => tier <= cap);
    if (tiers.length === 0 || tiers[tiers.length - 1] < cap) {
      tiers.push(cap);
    }
    return [
      ...tiers.map((target) => ({ duration: '45s', target })),
      { duration: '1m', target: cap },
      { duration: '30s', target: 0 },
    ];
  }

  if (profile === 'soak') {
    const target = explicitMaxVus || 500;
    return [
      { duration: '30s', target: Math.min(25, target) },
      { duration: '1m', target: Math.min(100, target) },
      { duration: '1m', target },
      { duration: '10m', target },
      { duration: '30s', target: 0 },
    ];
  }

  if (profile === 'spike') {
    const peak = explicitMaxVus || 2500;
    const base = Math.min(25, peak);
    return [
      { duration: '30s', target: base },
      { duration: '15s', target: peak },
      { duration: '45s', target: peak },
      { duration: '20s', target: base },
      { duration: '20s', target: 0 },
    ];
  }

  return [
    { duration: '30s', target: Math.min(20, maxVus) },
    { duration: '1m', target: maxVus },
    { duration: '30s', target: 0 },
  ];
}

export const options = {
  stages: buildStages(LOAD_PROFILE, MAX_VUS, EXPLICIT_MAX_VUS),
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
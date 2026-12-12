import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 20,
  duration: '30s',
};

export default function () {
  const res = http.get('https://alsafwa-platform.alsafwa-platform.workers.dev/');
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}

import http from 'k6/http';
import { check, sleep, fail } from 'k6';
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';
import { config } from './lib/config.js';
import { getMeasured } from './lib/requests.js';
import { registrationDuration } from './lib/metrics.js';

const searchTerms = new SharedArray('termos de busca', () =>
  JSON.parse(open('./data/search-terms.json'))
);

if (searchTerms.length === 0) {
  throw new Error('A massa de termos de busca está vazia');
}

export const options = {
  scenarios: {
    usuarios_fechado: {
      executor: 'ramping-vus',
      exec: 'closedModel',
      startVUs: 0,
      stages: [
        { duration: '15s', target: config.closedVus },
        { duration: '60s', target: config.closedVus },
        { duration: '15s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
    throughput_aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'openModel',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 250,
      maxVUs: 400,
      stages: [
        { duration: '15s', target: config.openRate },
        { duration: '60s', target: config.openRate },
        { duration: '15s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_duration{name:GET /products}': ['avg<=400'],
    'http_req_duration{name:GET /search/products}': ['avg<=400'],
    'http_req_duration{name:GET /orders}': ['avg<=400'],
    'application_errors{endpoint:GET /products}': ['rate<=0.01'],
    'application_errors{endpoint:GET /search/products}': ['rate<=0.01'],
    'application_errors{endpoint:GET /orders}': ['rate<=0.01'],
    invalid_responses: ['rate==0'],
    transport_errors: ['rate==0'],
    'checks{scenario:usuarios_fechado}': ['rate==1'],
    dropped_iterations: ['count==0'],
  },
};

export function setup() {
  const response = http.post(
    `${config.baseUrl}/auth/login`,
    JSON.stringify({ email: config.email, password: config.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'POST /auth/login (setup)' } }
  );
  if (!check(response, { 'setup: login realizado': (r) => r.status === 200 })) {
    fail(`Falha no login do setup: HTTP ${response.status}`);
  }
  const token = response.json('token');
  if (!token || typeof token !== 'string') {
    fail('Login do setup não retornou um token válido');
  }
  return { token };
}

export function closedModel() {
  const email = `k6-${crypto.randomUUID()}@example.local`;
  const password = 'senha-k6-123';
  const headers = { 'Content-Type': 'application/json' };
  const registered = http.post(
    `${config.baseUrl}/auth/register`,
    JSON.stringify({ name: 'Usuário k6', email, password }),
    { headers, tags: { name: 'POST /auth/register' } }
  );
  registrationDuration.add(registered.timings.duration);
  if (!check(registered, { 'cadastro: status 201': (r) => r.status === 201 })) {
    sleep(1);
    return;
  }
  const login = http.post(
    `${config.baseUrl}/auth/login`,
    JSON.stringify({ email, password }),
    { headers, tags: { name: 'POST /auth/login' } }
  );
  if (!check(login, { 'login: status 200': (r) => r.status === 200 })) {
    sleep(1);
    return;
  }
  const token = login.json('token');
  if (!check(token, { 'login: token presente': (value) => typeof value === 'string' && value.length > 0 })) {
    sleep(1);
    return;
  }
  const profile = http.get(`${config.baseUrl}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    tags: { name: 'GET /users/me' },
  });
  check(profile, { 'perfil: status 200': (r) => r.status === 200 });
  sleep(1);
}

export function openModel(data) {
  const iteration = exec.scenario.iterationInTest;
  switch (iteration % 3) {
    case 0:
      getMeasured('/products?page=1&limit=10', 'GET /products');
      break;
    case 1: {
      const term = searchTerms[Math.floor(iteration / 3) % searchTerms.length];
      getMeasured(`/search/products?q=${encodeURIComponent(term)}&limit=10`, 'GET /search/products');
      break;
    }
    default:
      getMeasured('/orders', 'GET /orders', data.token);
  }
}

export function handleSummary(data) {
  const metrics = data.metrics;
  const selected = Object.fromEntries(
    Object.entries(metrics).filter(([name]) =>
      name.startsWith('application_errors') ||
      name.startsWith('http_req_duration{name:') ||
      ['invalid_responses', 'transport_errors', 'dropped_iterations', 'checks', 'http_reqs'].includes(name)
    )
  );
  return {
    'test\\k6\\summary.json': JSON.stringify({ metrics }, null, 2),
    stdout: `${JSON.stringify(selected, null, 2)}\n`,
  };
}

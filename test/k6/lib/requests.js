import http from 'k6/http';
import { check } from 'k6';
import { config } from './config.js';
import { applicationErrors, invalidResponses, transportErrors } from './metrics.js';

export function getMeasured(path, name, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = http.get(`${config.baseUrl}${path}`, {
    headers,
    tags: { name, endpoint: name },
  });
  applicationErrors.add(response.status >= 500, { endpoint: name });
  invalidResponses.add(response.status > 0 && response.status < 500 && response.status !== 200, { endpoint: name });
  transportErrors.add(response.status === 0, { endpoint: name });
  check(response, { [`${name}: status 200`]: (r) => r.status === 200 });
  return response;
}

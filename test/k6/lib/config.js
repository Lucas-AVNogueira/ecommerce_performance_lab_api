function positiveInteger(name, fallback) {
  const value = __ENV[name] === undefined ? fallback : Number(__ENV[name]);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} deve ser um inteiro positivo`);
  }
  return value;
}

export const config = {
  baseUrl: (__ENV.BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  email: __ENV.API_EMAIL || 'admin@ecommerce.local',
  password: __ENV.API_PASSWORD || '123456',
  openRate: positiveInteger('OPEN_RATE', 100),
  closedVus: positiveInteger('CLOSED_VUS', 3),
};

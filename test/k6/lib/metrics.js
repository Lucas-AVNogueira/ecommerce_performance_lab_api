import { Rate, Trend } from 'k6/metrics';

export const applicationErrors = new Rate('application_errors');
export const invalidResponses = new Rate('invalid_responses');
export const transportErrors = new Rate('transport_errors');
export const registrationDuration = new Trend('registration_duration', true);

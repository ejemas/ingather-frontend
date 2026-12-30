// Plans and payments (Dec 2026). Always uses the account's own sign-in, never a city pass:
// plans are bought from the organiser's (or HQ's) own account.
import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS, attachApiErrorHandling } from './apiErrorUtils';

const BillingAPI = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' }
}));

BillingAPI.interceptors.request.use((config) => {
  try {
    const token = window.localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (error) {
    // Storage blocked: the request goes without a sign-in and the server answers 401.
  }
  return config;
});

export const getBillingSummary = async () => (await BillingAPI.get('/billing/summary')).data;
export const getEventPlan = async (preEventId) => (await BillingAPI.get(`/billing/events/${preEventId}`)).data;
export const getHqPages = async () => (await BillingAPI.get('/billing/hq-pages')).data;
export const getPayment = async (reference) => (await BillingAPI.get(`/billing/payments/${encodeURIComponent(reference)}`)).data;

// { plan, preEventId?, items? } -> { reference, checkoutLink, amount }
export const startCheckout = async (body) => (await BillingAPI.post('/billing/checkout', body)).data;

// Sends the organiser to Nomba's secure payment page.
export const goToCheckout = async (body) => {
  const result = await startCheckout(body);
  window.location.assign(result.checkoutLink);
  return result;
};

export const naira = (value) => `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

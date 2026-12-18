// Cities (Nov 2026). These calls always use the account's own sign-in, never a city pass,
// so HQ's Cities page keeps working while a city is open in this tab.
import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS, attachApiErrorHandling } from './apiErrorUtils';
import { clearDashboardCache } from './dashboardCache';

const CityAPI = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' }
}));

CityAPI.interceptors.request.use((config) => {
  try {
    const token = window.localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (error) {
    // Storage blocked: the request goes without a sign-in and the server answers 401.
  }
  return config;
});

CityAPI.interceptors.response.use(
  (response) => {
    if (String(response.config?.method || 'get').toLowerCase() !== 'get') clearDashboardCache();
    return response;
  },
  (error) => Promise.reject(error)
);

const PublicAPI = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' }
}));

// Remembered briefly so the dashboard menu does not ask on every page.
let statusCache = { at: 0, promise: null };
const STATUS_TTL_MS = 60 * 1000;

export const clearCityStatusCache = () => { statusCache = { at: 0, promise: null }; };

export const getCityStatus = ({ fresh = false } = {}) => {
  if (!fresh && statusCache.promise && Date.now() - statusCache.at < STATUS_TTL_MS) return statusCache.promise;
  const promise = CityAPI.get('/cities/status').then((response) => response.data);
  statusCache = { at: Date.now(), promise };
  promise.catch(() => { if (statusCache.promise === promise) clearCityStatusCache(); });
  return promise;
};

const done = (promise) => promise.then((response) => {
  clearCityStatusCache();
  return response.data;
});

export const getCitiesOverview = async () => (await CityAPI.get('/cities')).data;
// Every city's RSVPs for the HQ export ('upcoming' or 'all' RSVP pages). Read-only.
export const getCitiesExport = async (range = 'upcoming') => (await CityAPI.get('/cities/export', { params: { range } })).data;
// Every city's RSVPs, a page at a time (view-only). params: { range, city, status, q, page }
export const getAllCityRsvps = async (params = {}) => (await CityAPI.get('/cities/rsvps', { params })).data;
export const addCity = (data) => done(CityAPI.post('/cities', data));
export const renameCity = (cityId, cityName) => done(CityAPI.put(`/cities/${cityId}`, { cityName }));
export const replaceCityLead = (cityId, email) => done(CityAPI.put(`/cities/${cityId}/lead`, { email }));
export const removeCityLead = (cityId) => done(CityAPI.delete(`/cities/${cityId}/lead`));
export const resendCityInvite = (cityId) => done(CityAPI.post(`/cities/${cityId}/resend-invite`));
export const removeCity = (cityId) => done(CityAPI.delete(`/cities/${cityId}`));
export const cancelJoinInvite = (inviteId) => done(CityAPI.delete(`/cities/invites/${inviteId}`));
export const getCityActivity = async (cityId) => (await CityAPI.get(`/cities/${cityId}/activity`)).data;
export const openCity = async (cityId) => (await CityAPI.post(`/cities/${cityId}/manage`)).data;

export const acceptJoinInvite = (inviteId) => done(CityAPI.post(`/cities/join-invites/${inviteId}/accept`));
export const declineJoinInvite = (inviteId) => done(CityAPI.post(`/cities/join-invites/${inviteId}/decline`));
export const leaveHq = () => done(CityAPI.post('/cities/leave'));

export const getLeadInvite = async (token) => (await PublicAPI.get(`/cities/lead-invite/${encodeURIComponent(token)}`)).data;
export const acceptLeadInvite = async (token, password) => (
  await PublicAPI.post(`/cities/lead-invite/${encodeURIComponent(token)}/accept`, { password })
).data;

import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS, attachApiErrorHandling } from './apiErrorUtils';
import { clearDashboardCache } from './dashboardCache';
import { endCityMode, getActiveToken, getCityMode } from '../utils/cityMode';

const API = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json'
  }
}));

// Add token to requests if it exists. While HQ is managing a city in this tab, that city's pass is used.
API.interceptors.request.use(
  (config) => {
    const token = getActiveToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// After any change is saved (anything that is not a plain read), or when the sign-in has ended,
// forget the remembered workspace summary so the next page shows the new numbers.
API.interceptors.response.use(
  (response) => {
    if (String(response.config?.method || 'get').toLowerCase() !== 'get') clearDashboardCache();
    return response;
  },
  (error) => {
    if (error?.response?.status === 401) clearDashboardCache();
    // The city HQ was managing is no longer part of HQ, or the pass ended: go back to Cities
    // (HQ's own sign-in is untouched) instead of letting the page treat it as a sign-out.
    const code = error?.response?.data?.code;
    if (getCityMode() && (code === 'CITY_ACCESS_ENDED' || error?.response?.status === 401)) {
      endCityMode();
      clearDashboardCache();
      window.location.assign(`/cities?ended=${code === 'CITY_ACCESS_ENDED' ? 'removed' : 'signin'}`);
      return new Promise(() => {});
    }
    return Promise.reject(error);
  }
);

export default API;

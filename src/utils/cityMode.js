// Cities (Nov 2026): HQ "managing" one of its cities.
//
// When HQ opens a city's dashboard, the server gives a city pass (a sign-in for that city).
// It is kept in sessionStorage, so it belongs to this browser tab only and ends when the tab
// closes. HQ's own sign-in in localStorage is never replaced, so "Back to HQ" is instant.
const CITY_MODE_KEY = 'ingather-city-pass';

export const getCityMode = () => {
  try {
    const raw = window.sessionStorage.getItem(CITY_MODE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.token !== 'string' || !data.city || !data.city.id) return null;
    return data;
  } catch (error) {
    return null;
  }
};

export const startCityMode = ({ token, city }) => {
  try {
    window.sessionStorage.setItem(CITY_MODE_KEY, JSON.stringify({
      token,
      city: {
        id: city.id,
        name: String(city.name || ''),
        cityName: String(city.cityName || ''),
        hqName: String(city.hqName || '')
      }
    }));
    return true;
  } catch (error) {
    return false;
  }
};

export const endCityMode = () => {
  try {
    window.sessionStorage.removeItem(CITY_MODE_KEY);
  } catch (error) {
    // Storage blocked: nothing was saved.
  }
};

// The sign-in every dashboard request uses: the city pass while managing a city, otherwise the account's own.
export const getActiveToken = () => {
  const mode = getCityMode();
  if (mode) return mode.token;
  try {
    return window.localStorage.getItem('token') || '';
  } catch (error) {
    return '';
  }
};

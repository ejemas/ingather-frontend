// Plan prices shown on the website and in the dashboard. What people are really charged is worked out
// by the server (backend/utils/billingPlans.js): change both together.
export const PLAN_PRICES = {
  single: 4999,
  large: 9999,
  recurring: 14999,
  hqEventBase: 10000,
  hqEventCityStandard: 4000,
  hqEventCityLarge: 8000,
  hqMonthlyBase: 20000,
  hqMonthlyPerCity: 10000
};

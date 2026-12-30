import axios from 'axios';
import API from './axios';
import { API_BASE_URL, API_TIMEOUT_MS, attachApiErrorHandling } from './apiErrorUtils';

const PublicAPI = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json'
  }
}));

export const createPreEvent = async (data) => {
  const response = await API.post('/pre-events', data);
  return response.data;
};

export const getPreEvents = async () => {
  const response = await API.get('/pre-events');
  return response.data;
};

export const getPreEvent = async (id) => {
  const response = await API.get(`/pre-events/${id}`);
  return response.data;
};

export const updatePreEvent = async (id, data) => {
  const response = await API.put(`/pre-events/${id}`, data);
  return response.data;
};

export const resendRsvpQrEmail = async (preEventId, rsvpId) => {
  const response = await API.post(`/pre-events/${preEventId}/rsvps/${rsvpId}/resend-qr`);
  return response.data;
};

export const sendImportedRsvpQrBatch = async (preEventId) => {
  const response = await API.post(
    `/pre-events/${preEventId}/rsvps/send-imported-qr-batch`,
    undefined,
    { timeout: 120000 }
  );
  return response.data;
};

// options (all optional): { defaultTicketType, updateExistingTicketTypes } for files with a ticket type column.
export const importPreEventRsvps = async (preEventId, rows, options = {}) => {
  const payload = { rows };
  if (options.defaultTicketType) payload.defaultTicketType = options.defaultTicketType;
  if (options.updateExistingTicketTypes) payload.updateExistingTicketTypes = true;
  const response = await API.post(`/pre-events/${preEventId}/rsvps/import`, payload);
  return response.data;
};

// Ticket types (Regular, VIP, Front Row ...) on an RSVP page. Only the organiser sets these.
export const getTicketTiers = async (preEventId) => {
  const response = await API.get(`/pre-events/${preEventId}/ticket-tiers`);
  return response.data;
};

export const createTicketTier = async (preEventId, data) => {
  const response = await API.post(`/pre-events/${preEventId}/ticket-tiers`, data);
  return response.data;
};

export const updateTicketTier = async (preEventId, tierId, data) => {
  const response = await API.put(`/pre-events/${preEventId}/ticket-tiers/${tierId}`, data);
  return response.data;
};

// moveTo: another type's id to move this type's guests to, or empty to leave them with no type.
export const deleteTicketTier = async (preEventId, tierId, moveTo = '') => {
  const response = await API.delete(`/pre-events/${preEventId}/ticket-tiers/${tierId}`, {
    params: moveTo ? { moveTo } : undefined
  });
  return response.data;
};

export const reorderTicketTiers = async (preEventId, ids) => {
  const response = await API.put(`/pre-events/${preEventId}/ticket-tiers/order`, { ids });
  return response.data;
};

// tierId: a type's id, or null for no type.
export const setRsvpTicketTier = async (preEventId, rsvpId, tierId) => {
  const response = await API.put(`/pre-events/${preEventId}/rsvps/${rsvpId}/ticket-tier`, { tierId: tierId || null });
  return response.data;
};

export const getRsvpQrEmailQuota = async () => {
  const response = await API.get('/pre-events/qr-email-quota');
  return response.data;
};

export const addManualPreEventRsvp = async (preEventId, formData, sendQrEmail = true, ticketTierId = '') => {
  const payload = { formData, sendQrEmail };
  if (ticketTierId) payload.ticketTierId = ticketTierId;
  const response = await API.post(`/pre-events/${preEventId}/rsvps/manual`, payload);
  return response.data;
};

export const deletePreEvent = async (id) => {
  const response = await API.delete(`/pre-events/${id}`);
  return response.data;
};

export const getPublicPreEvent = async (slug) => {
  const response = await PublicAPI.get(`/pre-events/public/${slug}`);
  return response.data;
};

export const submitPreEventRsvp = async (slug, formData) => {
  const response = await PublicAPI.post(`/pre-events/public/${slug}/rsvps`, { formData });
  return response.data;
};

export const getDiscoverPreEvents = async (params = {}) => {
  const response = await PublicAPI.get('/pre-events/discover', { params });
  return response.data;
};

// A guest's own RSVP pass, opened from the link in their RSVP email. No sign-in needed.
export const getRsvpPass = async (token) => {
  const response = await PublicAPI.get(`/pre-events/pass/${encodeURIComponent(token)}`);
  return response.data;
};

// City picker (Dec 2026): on an HQ's own RSVP page, guests choose their city and go to that city's RSVP page.
export const getCityPicker = async (preEventId) => {
  const response = await API.get(`/cities/picker/${preEventId}`);
  return response.data;
};

export const saveCityPicker = async (preEventId, { enabled, routes }) => {
  const response = await API.put(`/cities/picker/${preEventId}`, { enabled, routes });
  return response.data;
};

// Personalized links (Jan 2027): ingather.app/<name> opens an RSVP page.
export const openEventLink = async (name) => (await PublicAPI.get(`/pre-events/link/${encodeURIComponent(name)}`)).data;
export const getEventLink = async (preEventId) => (await API.get(`/pre-events/${preEventId}/link`)).data;
export const checkEventLink = async (preEventId, name) => (await API.get(`/pre-events/${preEventId}/link/check`, { params: { name } })).data;
export const saveEventLink = async (preEventId, name) => (await API.put(`/pre-events/${preEventId}/link`, { name })).data;

// "I'll be attending" flyer (Dec 2026, paid plans).
export const getAttendingFlyer = async (preEventId) => (await API.get(`/pre-events/${preEventId}/flyer`)).data;
export const saveAttendingFlyer = async (preEventId, data) => (
  await API.put(`/pre-events/${preEventId}/flyer`, data, { timeout: 60000 })
).data;
// Counts one finished flyer. Sends no guest details, and never gets in the guest's way.
export const countAttendingFlyer = (slug) => PublicAPI.post(`/pre-events/public/${encodeURIComponent(slug)}/flyer/made`).catch(() => {});

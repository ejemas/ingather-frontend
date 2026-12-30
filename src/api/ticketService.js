// Ticket sales (Dec 2026). Buying is public; everything else uses the organiser's sign-in.
import axios from 'axios';
import API from './axios';
import { API_BASE_URL, API_TIMEOUT_MS, attachApiErrorHandling } from './apiErrorUtils';

const PublicAPI = attachApiErrorHandling(axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' }
}));

// { items: [{ tierId, quantity }], formData, guestNames, replaces? } -> { reference, status, total, checkoutLink? }
export const createTicketOrder = async (slug, body) => (
  await PublicAPI.post(`/tickets/public/${encodeURIComponent(slug)}/orders`, body, { timeout: 45000 })
).data;
export const getTicketOrder = async (reference) => (await PublicAPI.get(`/tickets/public/orders/${encodeURIComponent(reference)}`)).data;

export const getTicketStatus = async () => (await API.get('/tickets/status')).data;
export const getTicketSetup = async (preEventId) => (await API.get(`/tickets/events/${preEventId}`)).data;
export const saveTicketSettings = async (preEventId, body) => (await API.put(`/tickets/events/${preEventId}/settings`, body)).data;
export const getTicketSales = async (preEventId, params) => (await API.get(`/tickets/events/${preEventId}/sales`, { params })).data;
export const getRefundableTickets = async (preEventId) => (await API.get(`/tickets/events/${preEventId}/refunds`)).data;
// { everyone: true } or { ticketIds }, with confirm: 'REFUND' and the total amount on screen.
export const refundTickets = async (preEventId, body) => (await API.post(`/tickets/events/${preEventId}/refunds`, body, { timeout: 60000 })).data;
export const getBanks = async () => (await API.get('/tickets/banks')).data;
export const lookupBankAccount = async (body) => (await API.post('/tickets/bank/lookup', body)).data;
export const cancelBankChange = async () => (await API.delete('/tickets/bank/change')).data;
export const saveBankAccount = async (body) => (await API.put('/tickets/bank', body)).data;

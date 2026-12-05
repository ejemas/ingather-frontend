// Public certificate checks for the hidden page /verify. No sign-in.
import axios from 'axios';
import { API_BASE_URL } from './apiErrorUtils';

const client = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

export const verifyCertificate = (code) => client.get(`/certificates/${encodeURIComponent(code)}`);
export const getCertificateFile = (code) => client.get(`/certificates/${encodeURIComponent(code)}/file`, { responseType: 'blob', timeout: 60000 });

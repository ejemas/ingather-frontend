import { createContext, useContext } from 'react';

export const AdminSessionContext = createContext(null);
export const useAdminSession = () => useContext(AdminSessionContext);

// The "admin" role is for helpers: only the waitlist (people waiting), help and broadcasts.
// Keep in step with ROLE_SECTIONS in backend/middleware/adminAuth.js (the server enforces it too).
export const ROLE_SECTIONS = { admin: ['waitlist', 'help', 'broadcasts'] };
// The activity log and everything about money are for owners only, whatever the role.
const OWNER_ONLY = ['activity', 'payouts', 'payments', 'orders'];
export const canOpen = (role, section) => role === 'owner'
  || (!OWNER_ONLY.includes(section) && (!ROLE_SECTIONS[role] || ROLE_SECTIONS[role].includes(section)));
export const homeFor = (role) => (ROLE_SECTIONS[role] ? '/admin/leads' : '/admin');

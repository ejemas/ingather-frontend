import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { EventTemplateProvider } from './context/EventTemplateContext';
import './styles/globals.css';

const Settings = lazy(() => import('./pages/Settings'));
const Help = lazy(() => import('./pages/Help'));
const AllPrograms = lazy(() => import('./pages/AllPrograms'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'));
const Register = lazy(() => import('./pages/Register'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CreateProgram = lazy(() => import('./pages/CreateProgram'));
const ProgramDetail = lazy(() => import('./pages/ProgramDetail'));
const ScanPage = lazy(() => import('./pages/ScanPage'));
const PreEvents = lazy(() => import('./pages/PreEvents'));
const CreatePreEvent = lazy(() => import('./pages/CreatePreEvent'));
const PreEventDetail = lazy(() => import('./pages/PreEventDetail'));
const TicketSales = lazy(() => import('./pages/TicketSales'));
const Cities = lazy(() => import('./pages/Cities'));
const CityInvite = lazy(() => import('./pages/CityInvite'));
const RsvpPage = lazy(() => import('./pages/RsvpPage'));
const FlyerPage = lazy(() => import('./pages/FlyerPage'));
const Billing = lazy(() => import('./pages/Billing'));
const BillingReturn = lazy(() => import('./pages/BillingReturn'));
const RsvpCheckinPage = lazy(() => import('./pages/RsvpCheckinPage'));
const RsvpScannerPage = lazy(() => import('./pages/RsvpScannerPage'));
const AdminWaitlistPage = lazy(() => import('./pages/AdminWaitlistPage'));
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const ConfirmDevice = lazy(() => import('./pages/ConfirmDevice'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const VerifyCertificate = lazy(() => import('./pages/VerifyCertificate'));

function RouteFallback() {
  return (
    <div className="app-route-loading" aria-live="polite" aria-label="Loading page">
      <div className="spinner"></div>
    </div>
  );
}

function App() {
  return (
    <ToastProvider>
      <EventTemplateProvider>
        <Router>
          <div className="App">
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/settings" element={<Settings />} />
                <Route path="/billing" element={<Billing />} />
                <Route path="/billing/return" element={<BillingReturn />} />
                <Route path="/help" element={<Help />} />
                <Route path="/help/:number" element={<Help />} />
                <Route path="/programs" element={<AllPrograms />} />
                <Route path="/" element={<LandingPage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/pre-events" element={<PreEvents />} />
                <Route path="/pre-events/create" element={<CreatePreEvent />} />
                <Route path="/pre-events/:id" element={<PreEventDetail />} />
                <Route path="/pre-events/:id/tickets" element={<TicketSales />} />
                <Route path="/cities" element={<Cities />} />
                <Route path="/city-invite/:token" element={<CityInvite />} />
                <Route path="/create-program" element={<CreateProgram />} />
                <Route path="/program/:id" element={<ProgramDetail />} />
                <Route path="/program/:id/edit" element={<CreateProgram />} />
                <Route path="/scan/:programId" element={<ScanPage />} />
                <Route path="/rsvp/:slug" element={<RsvpPage />} />
                <Route path="/rsvp/:slug/flyer" element={<FlyerPage />} />
                <Route path="/rsvp-checkin/:token" element={<RsvpCheckinPage />} />
                <Route path="/rsvp-scanner/:scannerToken" element={<RsvpScannerPage />} />
                {/* Sign-up is open to everyone (Dec 2026); old waitlist links lead to it. */}
                <Route path="/waitlist" element={<Navigate to="/register" replace />} />
                <Route path="/admin/waitlist" element={<AdminWaitlistPage />} />
                <Route path="/admin/*" element={<AdminApp />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/confirm-device" element={<ConfirmDevice />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/privacy" element={<LegalPage doc="privacy" />} />
                <Route path="/terms" element={<LegalPage doc="terms" />} />
                <Route path="/contact" element={<LegalPage doc="contact" />} />
                <Route path="/verify" element={<VerifyCertificate />} />
                <Route path="/verify/:code" element={<VerifyCertificate />} />
                {/* Personalized event links. Fixed pages above always win; keep their names in backend/utils/eventLinks.js. */}
                <Route path="/:linkName" element={<RsvpPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </div>
        </Router>
      </EventTemplateProvider>
    </ToastProvider>
  );
}

export default App;

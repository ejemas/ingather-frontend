// Hidden page for checking an Ingather intern certificate: ingather.app/verify (or /verify/ING-XXXX-XXXX
// from the QR code). Not linked anywhere on the site and kept out of search engines.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCertificateFile, verifyCertificate } from '../api/certificateService';
import { certificateDate, certificatePeriod, normalizeCertificateId } from '../utils/certificateId';
import '../styles/IgVerify.css';

const Check = (size = 18) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
const Cross = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>;
const Search = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
const Shield = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>;
const Download = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></svg>;

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = 'Verify a certificate · Ingather';
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
}

function CertificateFile({ code, fileType, name }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made = '';
    let alive = true;
    setUrl('');
    setFailed(false);
    getCertificateFile(code)
      .then(({ data }) => {
        if (!alive) return;
        made = URL.createObjectURL(data);
        setUrl(made);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [code]);

  if (failed) return <p className="ig-vf-note">The certificate image could not load right now. The details above are confirmed.</p>;
  if (!url) return <div className="ig-vf-file-skel" aria-label="Loading the certificate" role="status" />;
  const extension = fileType === 'application/pdf' ? 'pdf' : fileType === 'image/png' ? 'png' : 'jpg';
  return (
    <div className="ig-vf-file">
      {fileType === 'application/pdf'
        ? <iframe className="ig-vf-file-view is-pdf" src={url} title={`Certificate for ${name}`} />
        : <img className="ig-vf-file-view" src={url} alt={`Certificate for ${name}`} />}
      <span className="ig-vf-file-btns">
        <a className="ig-vf-download" href={url} download={`Ingather-certificate-${code}.${extension}`}>{Download}Download certificate</a>
        {fileType === 'application/pdf' ? <a className="ig-vf-download" href={url} target="_blank" rel="noopener noreferrer">Open full certificate</a> : null}
      </span>
    </div>
  );
}

export default function VerifyCertificate() {
  useNoIndex();
  const { code: codeParam } = useParams();
  const navigate = useNavigate();
  const [value, setValue] = useState(codeParam || '');
  const [inputError, setInputError] = useState('');
  const [state, setState] = useState({ status: 'idle' }); // idle | loading | valid | revoked | missing | error
  const [attempt, setAttempt] = useState(0); // pressing Verify again on the same ID checks it again
  const resultRef = useRef(null);

  // The ID in the address (from the QR code, or after pressing Verify) is checked straight away.
  useEffect(() => {
    if (!codeParam) { setState({ status: 'idle' }); return undefined; }
    const code = normalizeCertificateId(codeParam);
    setValue(code || codeParam);
    if (!code) { setState({ status: 'missing', code: codeParam }); return undefined; }
    let alive = true;
    setState({ status: 'loading', code });
    verifyCertificate(code)
      .then(({ data }) => {
        if (!alive) return;
        if (data.valid) setState({ status: 'valid', code, certificate: data.certificate });
        else setState({ status: 'revoked', code });
      })
      .catch((error) => {
        if (!alive) return;
        const status = error?.response?.status;
        if (status === 404) setState({ status: 'missing', code });
        else if (status === 429) setState({ status: 'error', code, message: 'Too many checks from your connection. Wait 15 minutes and try again.' });
        else setState({ status: 'error', code, message: 'We could not check this certificate right now. Check your connection and try again.' });
      });
    return () => { alive = false; };
  }, [codeParam, attempt]);

  useEffect(() => {
    if (['valid', 'revoked', 'missing', 'error'].includes(state.status) && resultRef.current && window.innerWidth < 760) {
      resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [state.status]);

  const submit = (e) => {
    e.preventDefault();
    const code = normalizeCertificateId(value);
    if (!code) {
      setInputError('Certificate IDs look like ING-7KQ4-X9M2. Check the ID on the certificate and try again.');
      return;
    }
    setInputError('');
    if (code === normalizeCertificateId(codeParam)) {
      setAttempt((n) => n + 1);
      return;
    }
    navigate(`/verify/${code}`, { replace: Boolean(codeParam) });
  };

  const cert = state.certificate;
  return (
    <div className="ig-vf">
      <header className="ig-vf-top">
        <Link to="/" className="ig-vf-logo" aria-label="Ingather home"><img src="/ingather-logo.png" alt="Ingather" /></Link>
      </header>

      <main className="ig-vf-main">
        <section className="ig-vf-card ig-vf-ask" aria-labelledby="ig-vf-title">
          <span className="ig-vf-shield">{Shield}</span>
          <h1 id="ig-vf-title">Verify a certificate</h1>
          <p>Enter the certificate ID printed on an Ingather certificate to confirm it is real.</p>
          <form className="ig-vf-form" onSubmit={submit} noValidate>
            <label htmlFor="ig-vf-id" className="ig-vf-label">Certificate ID</label>
            <div className={`ig-vf-inputrow${inputError ? ' is-bad' : ''}`}>
              <span className="ig-vf-input-ic">{Search}</span>
              <input
                id="ig-vf-id"
                value={value}
                onChange={(e) => { setValue(e.target.value.toUpperCase()); setInputError(''); }}
                placeholder="ING-XXXX-XXXX"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={24}
                aria-invalid={Boolean(inputError)}
                aria-describedby={inputError ? 'ig-vf-id-error' : undefined}
              />
              <button type="submit" disabled={state.status === 'loading'}>{state.status === 'loading' ? 'Checking…' : 'Verify'}</button>
            </div>
            {inputError ? <p id="ig-vf-id-error" className="ig-vf-error" role="alert">{inputError}</p> : null}
          </form>
        </section>

        <div ref={resultRef} aria-live="polite">
          {state.status === 'valid' && cert ? (
            <section className="ig-vf-card ig-vf-result is-valid" aria-label="Verified certificate">
              <div className="ig-vf-badge is-valid"><span>{Check(16)}</span>Verified certificate</div>
              <p className="ig-vf-lead">This certificate is real. It was issued by Ingather.</p>
              <div className="ig-vf-person">
                <h2>{cert.fullName}</h2>
                <p>{cert.role}</p>
              </div>
              <dl className="ig-vf-facts">
                {certificatePeriod(cert.startDate, cert.endDate) ? <div><dt>Internship</dt><dd>{certificatePeriod(cert.startDate, cert.endDate)}</dd></div> : null}
                <div><dt>Issued on</dt><dd>{certificateDate(cert.issuedOn)}</dd></div>
                <div><dt>Certificate ID</dt><dd className="ig-vf-mono">{cert.code}</dd></div>
                <div><dt>Issued by</dt><dd>{cert.issuer}</dd></div>
              </dl>
              {cert.fileType ? <CertificateFile code={cert.code} fileType={cert.fileType} name={cert.fullName} /> : null}
            </section>
          ) : null}

          {state.status === 'revoked' ? (
            <section className="ig-vf-card ig-vf-result is-revoked" aria-label="Certificate no longer valid">
              <div className="ig-vf-badge is-revoked"><span>{Cross}</span>No longer valid</div>
              <p className="ig-vf-lead">The certificate <strong className="ig-vf-mono">{state.code}</strong> was issued by Ingather but has been cancelled. It should not be accepted.</p>
              <p className="ig-vf-note">Questions? <Link to="/contact">Contact Ingather</Link>.</p>
            </section>
          ) : null}

          {state.status === 'missing' ? (
            <section className="ig-vf-card ig-vf-result is-missing" aria-label="No certificate found">
              <div className="ig-vf-badge is-missing"><span>{Cross}</span>No certificate found</div>
              <p className="ig-vf-lead">We could not find a certificate with the ID <strong className="ig-vf-mono">{state.code}</strong>.</p>
              <ul className="ig-vf-tips">
                <li>Check every character against the certificate. IDs look like <span className="ig-vf-mono">ING-7KQ4-X9M2</span>.</li>
                <li>IDs never use the letters O, I or L, or the numbers 0 or 1.</li>
                <li>If it still does not match, the certificate may not be from Ingather. <Link to="/contact">Contact us</Link> to check.</li>
              </ul>
            </section>
          ) : null}

          {state.status === 'error' ? (
            <section className="ig-vf-card ig-vf-result is-missing" aria-label="Could not check">
              <p className="ig-vf-lead">{state.message}</p>
            </section>
          ) : null}

          {state.status === 'loading' ? <div className="ig-vf-card ig-vf-loading" role="status" aria-label="Checking the certificate"><span /><span /><span /></div> : null}
        </div>
      </main>

      <footer className="ig-vf-foot">Ingather · Great events. Better managed.</footer>
    </div>
  );
}

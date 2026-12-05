// Admin Interns: certificates for Ingather's interns. Each certificate gets an ID (e.g. ING-7KQ4-X9M2)
// that employers check on the hidden page ingather.app/verify. Owners add, change, revoke and delete;
// viewers can look. The page is locked for the Admin (helper) role, on the server too.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { useAdminSession } from './AdminSession';
import { AdminIcon } from './AdminIcons';
import { certificateDate, certificatePeriod, publicSiteUrl, verifyUrl } from '../../utils/certificateId';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const sizeWords = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const checkWords = (n) => (n ? `Checked ${n} ${n === 1 ? 'time' : 'times'}` : 'Not checked yet');

const checkFile = (file) => {
  if (!file) return 'Choose a file.';
  if (!FILE_TYPES.includes(file.type)) return 'Use a PDF, PNG or JPEG file.';
  if (file.size > MAX_FILE_BYTES) return 'That file is too large. Use one under 5 MB.';
  return '';
};

function Dialog({ title, children, onClose, busy, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  return (
    <div className="ig-ad-modal-wrap" role="presentation" onClick={() => !busy && onClose()}>
      <div className={`ig-ad-modal ig-ad-in-modal${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ig-ad-in-title" onClick={(e) => e.stopPropagation()}>
        <div className="ig-ad-in-modal-head">
          <h2 id="ig-ad-in-title">{title}</h2>
          <button type="button" className="ig-ad-icon-btn" aria-label="Close" onClick={onClose} disabled={busy}><AdminIcon name="close" size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CopyButton({ text, label, copiedLabel = 'Copied' }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className="ig-ad-sbtn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setCopied(false), 2000);
        } catch (e) { setCopied(false); }
      }}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}

// Name, role and dates. Used to add an intern and to edit one.
function DetailsForm({ start, busy, error, onSubmit, onCancel, submitLabel, withFile }) {
  const [form, setForm] = useState({
    fullName: start?.fullName || '',
    role: start?.role || '',
    startDate: start?.startDate || '',
    endDate: start?.endDate || '',
    issuedOn: start?.issuedOn || today()
  });
  const [file, setFile] = useState(null);
  const [localError, setLocalError] = useState('');
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setLocalError(''); };

  const submit = (e) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) { setLocalError("Add the intern's full name."); return; }
    if (form.role.trim().length < 2) { setLocalError('Add their role, for example Social Media Manager Intern.'); return; }
    if (form.startDate && form.endDate && form.endDate < form.startDate) { setLocalError('The end date is before the start date.'); return; }
    if (file) {
      const problem = checkFile(file);
      if (problem) { setLocalError(problem); return; }
    }
    onSubmit(form, file);
  };

  const shown = localError || error;
  return (
    <form className="ig-ad-in-form" onSubmit={submit} noValidate>
      <label className="ig-ad-field">Full name, as on the certificate
        <input className="ig-ad-input" value={form.fullName} onChange={set('fullName')} maxLength={160} autoFocus placeholder="e.g. Olamitoyosi Favour Olamilekan" />
      </label>
      <label className="ig-ad-field">Role
        <input className="ig-ad-input" value={form.role} onChange={set('role')} maxLength={160} placeholder="e.g. Social Media Manager Intern" />
      </label>
      <div className="ig-ad-in-dates">
        <label className="ig-ad-field">Start date
          <input className="ig-ad-input" type="date" value={form.startDate} onChange={set('startDate')} />
        </label>
        <label className="ig-ad-field">End date
          <input className="ig-ad-input" type="date" value={form.endDate} min={form.startDate || undefined} onChange={set('endDate')} />
        </label>
        <label className="ig-ad-field">Issued on
          <input className="ig-ad-input" type="date" value={form.issuedOn} onChange={set('issuedOn')} />
        </label>
      </div>
      {withFile ? (
        <label className="ig-ad-field">Certificate file <span className="ig-ad-in-optional">optional, you can add it later</span>
          <input className="ig-ad-in-file" type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { setFile(e.target.files?.[0] || null); setLocalError(''); }} />
          <span className="ig-ad-in-hint">PDF, PNG or JPEG, up to 5 MB. Employers see it when they check the ID.</span>
        </label>
      ) : null}
      {shown ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{shown}</p> : null}
      <div className="ig-ad-modal-actions">
        <button type="button" className="ig-ad-btn-2" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="ig-ad-btn" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}

function AddDialog({ onClose, onAdded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (form, file) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await adminData.internAdd(form);
      let intern = data.intern;
      let uploadError = '';
      if (file) {
        try {
          const res = await adminData.internUpload(intern.id, file);
          intern = res.data.intern;
        } catch (err) {
          uploadError = adminErrorMessage(err, 'The certificate file did not upload. Add it again from the intern.');
        }
      }
      onAdded(intern, uploadError);
    } catch (err) {
      setError(adminErrorMessage(err, 'Could not add this intern.'));
      setBusy(false);
    }
  };
  return (
    <Dialog title="Add an intern" onClose={onClose} busy={busy}>
      <p>We make a certificate ID for them. Put the ID (or the QR code) on their certificate so employers can check it.</p>
      <DetailsForm busy={busy} error={error} onSubmit={submit} onCancel={onClose} submitLabel="Add intern" withFile />
    </Dialog>
  );
}

function EditDialog({ intern, onClose, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (form) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await adminData.internSave(intern.id, form);
      onSaved(data.intern);
    } catch (err) {
      setError(adminErrorMessage(err, 'Could not save these details.'));
      setBusy(false);
    }
  };
  return (
    <Dialog title={`Edit ${intern.fullName}`} onClose={onClose} busy={busy}>
      <p>The certificate ID stays the same, so a certificate that is already printed keeps working.</p>
      <DetailsForm start={intern} busy={busy} error={error} onSubmit={submit} onCancel={onClose} submitLabel="Save" />
    </Dialog>
  );
}

// The uploaded certificate, shown from the admin server (never a public link).
function FilePreview({ intern }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const fileKey = intern.file ? `${intern.id}:${intern.file.name}:${intern.file.size}` : '';
  useEffect(() => {
    if (!fileKey) return undefined;
    let made = '';
    let alive = true;
    setUrl('');
    setFailed(false);
    adminData.internFile(intern.id)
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
  }, [fileKey, intern.id]);

  if (!intern.file) return null;
  if (failed) return <p className="ig-ad-small ig-ad-muted">Could not show the certificate here. Try again later.</p>;
  if (!url) return <span className="ig-ad-skel ig-ad-in-preview-skel" />;
  if (intern.file.type === 'application/pdf') {
    return (
      <>
        <iframe className="ig-ad-in-preview is-pdf" src={url} title={`Certificate for ${intern.fullName}`} />
        <a className="ig-ad-in-link" href={url} target="_blank" rel="noopener noreferrer">Open the PDF in a new tab</a>
      </>
    );
  }
  return <img className="ig-ad-in-preview" src={url} alt={`Certificate for ${intern.fullName}`} />;
}

function DetailDialog({ intern, isOwner, fresh, onClose, onChanged, onDeleted, onEdit, toast }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(''); // '' | 'revoke' | 'delete'
  const fileInput = useRef(null);
  const qrWrap = useRef(null);
  const link = verifyUrl(intern.code);

  const run = async (kind, action) => {
    if (busy) return;
    setBusy(kind);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(adminErrorMessage(err, 'That did not work. Please try again.'));
    } finally {
      setBusy('');
    }
  };

  const upload = (file) => {
    const problem = checkFile(file);
    if (problem) { setError(problem); return; }
    run('upload', async () => {
      const { data } = await adminData.internUpload(intern.id, file);
      onChanged(data.intern);
      toast('Certificate uploaded');
    });
  };

  const downloadQr = () => {
    const canvas = qrWrap.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `Ingather-certificate-QR-${intern.code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (confirm === 'delete') {
    return (
      <Dialog title={`Delete ${intern.fullName}'s certificate?`} onClose={() => setConfirm('')} busy={!!busy}>
        <p>This removes the certificate and its file for good. The ID <strong>{intern.code}</strong> will show "No certificate found" to anyone who checks it.</p>
        <p>If the certificate was already given out, <strong>revoke</strong> it instead, so employers see it is no longer valid.</p>
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={() => { setConfirm(''); setError(''); }} disabled={!!busy}>Cancel</button>
          <button type="button" className="ig-ad-btn is-red" disabled={!!busy} onClick={() => run('delete', async () => {
            await adminData.internDelete(intern.id);
            onDeleted(intern);
          })}>{busy === 'delete' ? 'Deleting…' : 'Delete for good'}</button>
        </div>
      </Dialog>
    );
  }

  if (confirm === 'revoke') {
    return (
      <Dialog title={`Revoke ${intern.fullName}'s certificate?`} onClose={() => setConfirm('')} busy={!!busy}>
        <p>Anyone who checks <strong>{intern.code}</strong> will see that this certificate is no longer valid, and the certificate file will not show. You can restore it later.</p>
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={() => { setConfirm(''); setError(''); }} disabled={!!busy}>Cancel</button>
          <button type="button" className="ig-ad-btn is-red" disabled={!!busy} onClick={() => run('revoke', async () => {
            const { data } = await adminData.internRevoke(intern.id, true);
            onChanged(data.intern);
            setConfirm('');
            toast('Certificate revoked');
          })}>{busy === 'revoke' ? 'Revoking…' : 'Revoke'}</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={intern.fullName} onClose={onClose} busy={!!busy} wide>
      {fresh ? (
        <div className="ig-ad-in-fresh" role="status">
          <AdminIcon name="check" size={16} strokeWidth={2.4} />
          <span><strong>Certificate ID created.</strong> Add the ID or the QR code to the certificate. Employers enter the ID at {publicSiteUrl().replace(/^https?:\/\//, '')}/verify.</span>
        </div>
      ) : null}

      <div className="ig-ad-in-summary">
        <span className={`ig-ad-pill ${intern.revoked ? 'is-red' : 'is-green'}`}>{intern.revoked ? 'Revoked' : 'Valid'}</span>
        <span>{intern.role}</span>
        {certificatePeriod(intern.startDate, intern.endDate) ? <span>{certificatePeriod(intern.startDate, intern.endDate)}</span> : null}
        <span>Issued {certificateDate(intern.issuedOn)}</span>
        <span>{checkWords(intern.verifyCount)}</span>
      </div>

      <section className="ig-ad-in-idbox" aria-label="Certificate ID">
        <div className="ig-ad-in-idtext">
          <span className="ig-ad-in-label">Certificate ID</span>
          <code className="ig-ad-in-code">{intern.code}</code>
          <span className="ig-ad-in-label" style={{ marginTop: 8 }}>Verify link</span>
          <a className="ig-ad-in-link" href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\//, '')}</a>
          <span className="ig-ad-in-copy">
            <CopyButton text={intern.code} label="Copy ID" />
            <CopyButton text={link} label="Copy link" />
          </span>
        </div>
        <div className="ig-ad-in-qr">
          <span ref={qrWrap} className="ig-ad-in-qr-img">
            <QRCodeCanvas value={link} size={512} marginSize={2} level="M" style={{ width: 112, height: 112 }} />
          </span>
          <button type="button" className="ig-ad-sbtn" onClick={downloadQr}>Download QR</button>
        </div>
      </section>

      <section className="ig-ad-in-filebox" aria-label="Certificate file">
        <div className="ig-ad-in-filehead">
          <span>
            <strong>Certificate</strong>
            <small>{intern.file ? `${intern.file.name} · ${sizeWords(intern.file.size)}` : 'No file yet. Employers will see the details without the certificate.'}</small>
          </span>
          {isOwner ? (
            <span className="ig-ad-in-filebtns">
              <input ref={fileInput} type="file" accept="application/pdf,image/png,image/jpeg" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
              <button type="button" className="ig-ad-sbtn is-ink" onClick={() => fileInput.current?.click()} disabled={!!busy}>
                {busy === 'upload' ? 'Uploading…' : intern.file ? 'Replace' : 'Upload certificate'}
              </button>
              {intern.file ? (
                <button type="button" className="ig-ad-sbtn" disabled={!!busy} onClick={() => run('remove', async () => {
                  const { data } = await adminData.internRemoveFile(intern.id);
                  onChanged(data.intern);
                  toast('Certificate file removed');
                })}>{busy === 'remove' ? 'Removing…' : 'Remove'}</button>
              ) : null}
            </span>
          ) : null}
        </div>
        <FilePreview intern={intern} />
      </section>

      {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}

      {isOwner ? (
        <div className="ig-ad-in-actions">
          <span className="ig-ad-in-danger">
            {intern.revoked ? (
              <button type="button" className="ig-ad-link ig-ad-link-orange" disabled={!!busy} onClick={() => run('restore', async () => {
                const { data } = await adminData.internRevoke(intern.id, false);
                onChanged(data.intern);
                toast('Certificate is valid again');
              })}>{busy === 'restore' ? 'Restoring…' : 'Restore certificate'}</button>
            ) : (
              <button type="button" className="ig-ad-link ig-ad-link-red" onClick={() => { setConfirm('revoke'); setError(''); }} disabled={!!busy}>Revoke</button>
            )}
            <button type="button" className="ig-ad-link ig-ad-link-red" onClick={() => { setConfirm('delete'); setError(''); }} disabled={!!busy}>Delete</button>
          </span>
          <span className="ig-ad-in-main-btns">
            <button type="button" className="ig-ad-btn-2" onClick={onEdit} disabled={!!busy}>Edit details</button>
            <button type="button" className="ig-ad-btn" onClick={onClose} disabled={!!busy}>Done</button>
          </span>
        </div>
      ) : (
        <div className="ig-ad-modal-actions"><button type="button" className="ig-ad-btn" onClick={onClose}>Close</button></div>
      )}
    </Dialog>
  );
}

export default function AdminInterns() {
  const { session } = useAdminSession();
  const isOwner = session.admin?.role === 'owner';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [fresh, setFresh] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data: res } = await adminData.interns();
      setData(res);
    } catch (err) {
      if (err?.response?.status !== 401) setError(adminErrorMessage(err, 'Could not load interns. Please try again.'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toast = useCallback((text, tone = 'ok') => {
    setToastMsg({ text, tone });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 4500);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // Keep the list in step after a change, then refresh the totals from the server.
  const replace = useCallback((intern) => {
    setData((d) => (d ? { ...d, interns: d.interns.map((x) => (x.id === intern.id ? intern : x)) } : d));
    load();
  }, [load]);

  const interns = data?.interns || [];
  const q = query.trim().toLowerCase();
  const shown = q ? interns.filter((i) => `${i.fullName} ${i.role} ${i.code}`.toLowerCase().includes(q)) : interns;
  const open = openId ? interns.find((i) => i.id === openId) : null;
  const totals = data?.totals || { total: 0, valid: 0, revoked: 0, checks: 0 };

  return (
    <>
      <div className="ig-ad-pagehead">
        <div className="ig-ad-pagehead-text">
          <h1>Interns</h1>
          <p>Certificates for Ingather interns. Employers check an ID at the hidden page {publicSiteUrl().replace(/^https?:\/\//, '')}/verify.</p>
        </div>
        {isOwner && !data?.setupNeeded ? (
          <button type="button" className="ig-ad-btn" onClick={() => setAdding(true)}><AdminIcon name="plus" size={16} />Add intern</button>
        ) : null}
      </div>

      {error ? <div className="ig-ad-notice is-red" role="alert"><AdminIcon name="warn" size={16} /><span>{error} <button type="button" className="ig-ad-link ig-ad-link-orange" onClick={load}>Try again</button></span></div> : null}

      {data?.setupNeeded ? (
        <div className="ig-ad-notice" role="note">
          <AdminIcon name="warn" size={16} />
          <span>Interns are not switched on yet. Run the intern certificates SQL in Supabase (SQL Editor), then refresh this page.</span>
        </div>
      ) : null}

      <div className="ig-ad-in-stats" aria-label="Totals">
        {[
          ['Certificates', totals.total],
          ['Valid', totals.valid],
          ['Revoked', totals.revoked],
          ['Employer checks', totals.checks]
        ].map(([label, value]) => (
          <div key={label} className="ig-ad-in-stat">
            <span>{label}</span>
            <strong>{data ? value.toLocaleString('en-US') : '–'}</strong>
          </div>
        ))}
      </div>

      <section className="ig-ad-panel gap-10" aria-label="Interns">
        <div className="ig-ad-panel-head">
          <span><h2>All interns</h2><small>{data ? `${interns.length} ${interns.length === 1 ? 'certificate' : 'certificates'}` : ''}</small></span>
        </div>
        {interns.length > 5 ? (
          <label className="ig-ad-search">
            <AdminIcon name="search" size={16} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, role or ID" aria-label="Search interns" />
          </label>
        ) : null}
        <div className="ig-ad-in-list">
          {!data ? <span className="ig-ad-skel" style={{ height: 160, display: 'block' }} /> : null}
          {data && interns.length === 0 && !data.setupNeeded ? (
            <div className="ig-ad-in-empty">
              <span className="ig-ad-in-empty-ic"><AdminIcon name="interns" size={22} /></span>
              <strong>No interns yet</strong>
              <span>{isOwner ? 'Add your first intern to make their certificate ID.' : 'The owner adds interns here.'}</span>
              {isOwner ? <button type="button" className="ig-ad-btn" onClick={() => setAdding(true)}><AdminIcon name="plus" size={16} />Add intern</button> : null}
            </div>
          ) : null}
          {data && interns.length > 0 && shown.length === 0 ? <p className="ig-ad-empty">No intern matches "{query}".</p> : null}
          {shown.map((i) => (
            <button key={i.id} type="button" className="ig-ad-in-row" onClick={() => { setOpenId(i.id); setFresh(false); }}>
              <span className="ig-ad-in-who">
                <strong>{i.fullName}</strong>
                <span>{i.role}{certificatePeriod(i.startDate, i.endDate) ? ` · ${certificatePeriod(i.startDate, i.endDate)}` : ''}</span>
              </span>
              <code className="ig-ad-in-chip">{i.code}</code>
              <span className="ig-ad-in-meta">
                <span className={`ig-ad-pill ${i.revoked ? 'is-red' : 'is-green'}`}>{i.revoked ? 'Revoked' : 'Valid'}</span>
                {i.file ? null : <span className="ig-ad-pill is-orange">No file</span>}
                <span className="ig-ad-in-checks">{checkWords(i.verifyCount)}</span>
              </span>
              <span className="ig-ad-in-chev"><AdminIcon name="chev" size={16} /></span>
            </button>
          ))}
        </div>
      </section>

      {adding ? (
        <AddDialog
          onClose={() => setAdding(false)}
          onAdded={(intern, uploadError) => {
            setAdding(false);
            setData((d) => (d ? { ...d, interns: [intern, ...d.interns] } : d));
            load();
            setOpenId(intern.id);
            setFresh(true);
            if (uploadError) toast(uploadError, 'warn');
          }}
        />
      ) : null}
      {open && !editing ? (
        <DetailDialog
          intern={open}
          isOwner={isOwner}
          fresh={fresh}
          onClose={() => { setOpenId(null); setFresh(false); }}
          onChanged={replace}
          onDeleted={(intern) => {
            setOpenId(null);
            setData((d) => (d ? { ...d, interns: d.interns.filter((x) => x.id !== intern.id) } : d));
            load();
            toast(`${intern.fullName}'s certificate was deleted`);
          }}
          onEdit={() => setEditing(open)}
          toast={toast}
        />
      ) : null}
      {editing ? (
        <EditDialog
          intern={editing}
          onClose={() => setEditing(null)}
          onSaved={(intern) => { setEditing(null); replace(intern); toast('Details saved'); }}
        />
      ) : null}
      {toastMsg ? (
        <div className={`ig-ad-toast${toastMsg.tone === 'warn' ? ' is-warn' : ''}`} role="status">
          <span className="ig-ad-toast-ic"><AdminIcon name={toastMsg.tone === 'warn' ? 'warn' : 'check'} size={14} strokeWidth={2.4} /></span>
          {toastMsg.text}
        </div>
      ) : null}
    </>
  );
}

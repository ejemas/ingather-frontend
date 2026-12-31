// Admin Links (Jan 2027): every personalized link. Owners can remove one that is rude or pretends to be someone else.
import React, { useState } from 'react';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { useAdminSession } from './AdminSession';
import { Dialog, DoneNote, ErrorNote, ListFoot, PageHead, SearchBox, SuspendDialog, Table, dayWord, usePagedList, useSearch } from './AdminShared';

function RemoveDialog({ link, onClose, onDone, onSuspend }) {
  const [block, setBlock] = useState(true);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (!reason.trim()) { setError('Write a short reason. The organiser reads it.'); return; }
    setBusy(true);
    setError('');
    try {
      await adminData.linkRemove(link.name, { block, reason: reason.trim() });
      onDone(`ingather.app/${link.name} is removed. We've emailed ${link.organiser}.`);
    } catch (err) {
      setError(adminErrorMessage(err, 'Could not remove this link. Please try again.'));
      setBusy(false);
    }
  };
  return (
    <Dialog title="Remove this link?" onClose={onClose} busy={busy}>
      <form className="ig-ad-in-form" onSubmit={submit} noValidate>
        <p><strong>ingather.app/{link.name}</strong> will stop working. The event page itself stays open on its normal link. We'll email the organiser.</p>
        <label className="ig-ad-check"><input type="checkbox" checked={block} onChange={(event) => setBlock(event.target.checked)} />Block this name so nobody can use it again</label>
        <label className="ig-ad-field">Reason for the organiser
          <input className="ig-ad-input" value={reason} maxLength={300} onChange={(event) => { setReason(event.target.value); setError(''); }} placeholder="For example: it looks like a scam" />
        </label>
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <button type="button" className="ig-ad-link ig-ad-link-red ig-ad-mo-link" onClick={onSuspend} disabled={busy}>Suspend the organiser instead</button>
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-ad-btn is-red" disabled={busy}>{busy ? 'Removing…' : 'Remove link'}</button>
        </div>
      </form>
    </Dialog>
  );
}

export default function AdminLinks() {
  const { session } = useAdminSession();
  const owner = session.admin?.role === 'owner';
  const { query, setQuery, search } = useSearch();
  const [removing, setRemoving] = useState(null);
  const [suspending, setSuspending] = useState(null);
  const [note, setNote] = useState('');
  const list = usePagedList((page) => adminData.links({ q: search || undefined, page }), 'links', search, 'Could not load links. Please try again.');
  const done = (text) => { setRemoving(null); setSuspending(null); setNote(text); list.reload(); };
  return (
    <>
      <PageHead title="Personalized links" text="Every short link organisers have made. Remove any that is rude or pretends to be someone else." />
      <DoneNote text={note} />
      <section className="ig-ad-panel ig-ad-wl" aria-label="Personalized links">
        <SearchBox value={query} onChange={setQuery} placeholder="Search link, event or organiser" />
        {list.error ? <ErrorNote text={list.error} onRetry={list.reload} /> : null}
        {list.items.length ? (
          <Table label="Personalized links" cols={[['Link', { width: '32%' }], ['Event', { width: '27%' }], ['Organiser'], ['Made'], ...(owner ? [['', {}]] : [])]}
            rows={list.items.map((link) => ({
              key: link.name,
              cells: [<span key="l" className="ig-ad-tb-two">{link.slug ? <a href={link.url} target="_blank" rel="noreferrer">ingather.app/{link.name}</a> : <strong>ingather.app/{link.name}</strong>}{link.current ? null : <span>Earlier name, still opens the page</span>}</span>,
                link.eventTitle || 'Event was deleted', link.organiser, dayWord(link.createdAt),
                ...(owner ? [<button key="r" type="button" className="ig-ad-sbtn" aria-label={`Remove ingather.app/${link.name}`} onClick={() => { setNote(''); setRemoving(link); }}>Remove</button>] : [])]
            }))} />
        ) : list.loading ? <span className="ig-ad-skel" style={{ display: 'block', height: 180 }} />
          : list.error ? null : <p className="ig-ad-empty">{search ? `No link matches “${search}”.` : 'Nobody has made a personalized link yet.'}</p>}
        <ListFoot shown={list.items.length} total={list.data?.total || 0} word="links" loading={list.loading} onMore={list.more} />
      </section>
      {removing ? <RemoveDialog link={removing} onClose={() => setRemoving(null)} onDone={done} onSuspend={() => { setSuspending(removing); setRemoving(null); }} /> : null}
      {suspending ? (
        <SuspendDialog name={suspending.organiser} onClose={() => setSuspending(null)}
          onSubmit={async (body) => { await adminData.orgSuspend(suspending.organiserId, body); done(`${suspending.organiser} is suspended. Their pages are closed.`); }} />
      ) : null}
    </>
  );
}

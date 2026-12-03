import React from 'react';

// "You have unsaved changes" with an info icon, shown above a Save button while there are edits to save.
function IgUnsavedNote({ className = 'ig-pd-dirty', text = 'You have unsaved changes' }) {
  return (
    <span className={className} role="status">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 7.6h.01" />
      </svg>
      {text}
    </span>
  );
}

export default IgUnsavedNote;

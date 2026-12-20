export function Topbar() {
  return (
    <header className="topbar">
      <div className="topbar-spacer" />
      <button className="notification-button" aria-label="Notifications">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9z"/><path d="M10 21h4"/></svg>
        <span className="notification-dot" />
      </button>
      <div className="profile">
        <div className="avatar">JD</div>
        <div className="profile-copy">
          <strong>John Doe</strong>
          <span>Admin</span>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 10l5 5 5-5"/></svg>
      </div>
    </header>
  )
}

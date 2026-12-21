export default function AuthLayout({ children, eyebrow = 'Daily 365', title, subtitle }) {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <aside className="brand-panel">
          <div>
            <div className="brand-mark">365</div>
            <p className="brand-name">Daily 365</p>
            <div className="brand-copy">
              <h2>Every Day Counts.</h2>
              <p>Unified employee attendance, work schedules, leave workflows, and HR analytics in one secure platform.</p>
            </div>
          </div>
          <div className="brand-highlights">
            <span>Year-round 365-day attendance tracking</span>
            <span>Server-verified check-in and overnight shift support</span>
            <span>Role-based access protected by database policies</span>
          </div>
        </aside>

        <div className="form-panel">
          <div className="mobile-brand">
            <div className="brand-mark">365</div>
            <span>Daily 365</span>
          </div>
          <div className="form-container">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p className="subtitle">{subtitle}</p>
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}

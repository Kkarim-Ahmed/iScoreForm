import logo from '../../assets/iscore-logo.png';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthStore } from '../../store/auth.store';
import LanguageSwitcher from './LanguageSwitcher';
import PageToggle from './PageToggle';
import { Link, useNavigate } from 'react-router-dom';

/**
 * `showLogout` defaults false, not true: PageShell is also used by the public
 * respond/enter pages (a separate bundle with no /login route at all), and
 * those must never show a logout control that doesn't apply to them.
 */
export default function PageShell({ title, subtitle, showToggle, showLogout = false, children }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      <header className="shell__header">
        {/* Locked to LTR so the logo and language switcher keep their positions in Arabic. */}
        <div className="shell__header-inner">
          <Link to="/" style={{ display: 'block', outline: 'none' }}>
            <img className="brand__logo" src={logo} alt={t('common.brand')} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {showLogout && (
              <button type="button" className="shell__logout" onClick={handleLogout}>
                {t('common.logout')}
              </button>
            )}
            <LanguageSwitcher />
          </div>
        </div>
      </header>
      <div className="shell__hero">
        {/* Oversized logo "i" glyphs drifting behind the title. */}
        <span className="hero-glyph hero-glyph--1" aria-hidden="true" />
        <span className="hero-glyph hero-glyph--2" aria-hidden="true" />
        <span className="hero-glyph hero-glyph--3" aria-hidden="true" />
        <svg className="shell__wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,45 C240,95 480,5 720,32 C960,60 1200,12 1440,50 L1440,90 L0,90 Z" fill="currentColor" />
        </svg>
        <div className="shell__hero-inner">
          {showToggle && <PageToggle />}
          <h1 className="shell__page-title">{title}</h1>
          {subtitle && <p className="shell__page-subtitle">{subtitle}</p>}
        </div>
      </div>
      <main className="shell__main">{children}</main>
    </div>
  );
}

import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/form/Button';
import TextField from '../components/form/TextField';
import PageShell from '../components/layout/PageShell';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuthStore } from '../store/auth.store';

/**
 * The one gate in front of the admin app. There's a single shared password —
 * no usernames, no accounts — so this is as small as a login page gets.
 */
export default function LoginPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuthStore();

  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!password) return;
    setError(null);
    try {
      await login(password);
      // Sent back to wherever ProtectedRoute intercepted them, or My Forms.
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <PageShell title={t('login.title')} showLogout={false}>
      <form onSubmit={handleSubmit} className="login-form" noValidate>
        {error && (
          <div className="form-alert" role="alert">
            {error}
          </div>
        )}
        <TextField
          label={t('login.passwordLabel')}
          type="password"
          placeholder={t('login.passwordPlaceholder')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoFocus
          required
        />
        <Button type="submit" disabled={isLoading || !password}>
          {isLoading ? t('login.submitting') : t('login.submit')}
        </Button>
      </form>
    </PageShell>
  );
}

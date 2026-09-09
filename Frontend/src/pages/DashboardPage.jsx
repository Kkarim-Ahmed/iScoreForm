import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/form/Button';
import PageShell from '../components/layout/PageShell';
import { useLanguage } from '../i18n/LanguageContext';
import { useDashboardStore } from '../store/dashboard.store';
import QuestionCard from './dashboard/QuestionCard';
import usePrintMode from './dashboard/usePrintMode';
// Imported here, not from styles/index.css — entry-form.jsx (the public form)
// loads index.css too, and the @page rule in here must not follow it there.
import '../styles/dashboard.css';

export default function DashboardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { dashboardData, isLoading, error, fetchDashboard, clearDashboard } = useDashboardStore();
  const [isPrinting, triggerPrint] = usePrintMode(dashboardData?.title);

  useEffect(() => {
    fetchDashboard(id);
    return () => clearDashboard();
  }, [id, fetchDashboard, clearDashboard]);

  if (isLoading && !dashboardData) {
    return <PageShell title={t('dashboard.title')} showLogout><p>{t('formsList.loading')}</p></PageShell>;
  }

  if (error) {
    return (
      <PageShell title={t('dashboard.error')} showLogout>
        <div className="form-alert">{error}</div>
        <Button variant="ghost" onClick={() => navigate('/')}>{t('dashboard.back')}</Button>
      </PageShell>
    );
  }

  if (!dashboardData) return null;

  const generatedDate = new Date(dashboardData.generatedAt).toLocaleString();

  return (
    <PageShell title={dashboardData.title} subtitle={t('dashboard.title')} showToggle showLogout>
      {/* Screen-hidden, print-only: static block flow instead of a fixed
          running header, which Chrome handles inconsistently. */}
      <div className="dash-print-header">
        <h2>{dashboardData.title}</h2>
        <p>{t('dashboard.totalResponses')}: {dashboardData.totalResponses}</p>
        <p>{t('dashboard.generatedOn', { date: generatedDate })}</p>
      </div>

      <div className="dash-actions">
        <Button variant="ghost" onClick={() => navigate('/')}>{t('dashboard.back')}</Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div className="dashboard__stat">
            <span className="dashboard__stat-value">{dashboardData.totalResponses}</span>
            <span className="dashboard__stat-label">{t('dashboard.totalResponses')}</span>
          </div>
          <Button onClick={triggerPrint}>{t('dashboard.download')}</Button>
        </div>
      </div>

      {dashboardData.totalResponses === 0 ? (
        <p>{t('dashboard.noResponses')}</p>
      ) : (
        <>
          {dashboardData.excludedCount > 0 && (
            <p className="dashboard__note">
              {t('dashboard.notCharted', { count: dashboardData.excludedCount })}
            </p>
          )}
          <div className="dash-grid">
            {dashboardData.questions.map((question) => (
              <QuestionCard key={question.questionId} question={question} isPrinting={isPrinting} />
            ))}
          </div>
        </>
      )}
    </PageShell>
  );
}

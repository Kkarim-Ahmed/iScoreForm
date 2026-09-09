import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/form/Button';
import DrawPanel from '../components/DrawPanel';
import PageShell from '../components/layout/PageShell';
import { useLanguage } from '../i18n/LanguageContext';
import { usePrizeDrawStore } from '../store/prizeDraw.store';

/**
 * The gameshow half of a prize draw: just the wheel. Adding names, importing
 * Excel, and managing eligibility all live on their own screen
 * (PrizeDrawEntrantsPage) — this one only ever needs the entrant count and
 * the draw's own winners, so it stays focused on spinning.
 */
export default function PrizeDrawDashboardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const {
    activeItem: draw,
    entriesData,
    isLoading,
    error,
    fetchPrizeDrawById,
    listEntries,
  } = usePrizeDrawStore();

  useEffect(() => {
    fetchPrizeDrawById(id).catch(() => {});
    // Only the total is needed here — page 1, limit 1 is the cheapest way to
    // get it without pulling the whole entrant table onto this screen.
    listEntries(id, { page: 1, limit: 1 }).catch(() => {});
    return () => {
      usePrizeDrawStore.getState().clearEntries();
    };
  }, [id, fetchPrizeDrawById, listEntries]);

  if (isLoading && !draw) {
    return (
      <PageShell title={t('draw.pageTitle')} showToggle showLogout>
        <div className="dashboard__bar">
          <Button variant="ghost" onClick={() => navigate('/')}>
            {t('prizeDashboard.back')}
          </Button>
        </div>
        <p>{t('prizeDashboard.loading')}</p>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell title={t('prizeDashboard.error')} showLogout>
        <div className="form-alert">{error}</div>
        <Button variant="ghost" onClick={() => navigate('/')}>
          {t('prizeDashboard.back')}
        </Button>
      </PageShell>
    );
  }

  const total = entriesData?.total ?? 0;

  return (
    <PageShell
      title={draw?.title ? t('draw.pageTitleFor', { title: draw.title }) : t('draw.pageTitle')}
      subtitle={draw?.prizeDetails || undefined}
      showToggle
      showLogout
    >
      <div className="dashboard__bar">
        <Button variant="ghost" onClick={() => navigate('/')}>
          {t('prizeDashboard.back')}
        </Button>
        <div className="dashboard__stat">
          <span className="dashboard__stat-value">{total}</span>
          <span className="dashboard__stat-label">{t('prizeDashboard.totalEntries')}</span>
        </div>
      </div>

      <DrawPanel drawId={id} draw={draw} entryCount={total} />
    </PageShell>
  );
}

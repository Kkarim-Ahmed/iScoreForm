import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/form/Button';
import FormSection from '../components/form/FormSection';
import PageShell from '../components/layout/PageShell';
import ShareLink from '../components/ShareLink';
import InvalidLinkPage from './InvalidLinkPage';
import { useLanguage } from '../i18n/LanguageContext';
import { useFormsStore } from '../store/forms.store';
import { usePrizeDrawStore } from '../store/prizeDraw.store';
import { useQuestionnaireStore } from '../store/questionnaire.store';
import { buildFormUrl } from '../utils/formLink';

const rowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: '1rem',
  padding: '0.55rem 0',
  borderBottom: '1px solid var(--color-border, #eee)',
};

/**
 * One form's own screen: what it is, how many replies it has, and everything
 * you can do with it. Reached by clicking a row in My Forms, which is what
 * lets the row itself stay a single line.
 */
export default function FormOverviewPage() {
  const { id, formType } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const isDraw = formType === 'prizeDraw';

  const [form, setForm] = useState(null);
  const [replyCount, setReplyCount] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);

  const { fetchQuestionnaireById, listResponses } = useQuestionnaireStore();
  const { fetchPrizeDrawById, listEntries } = usePrizeDrawStore();
  const { deleteForm, restoreForm } = useFormsStore();

  const load = useCallback(async () => {
    try {
      const data = isDraw ? await fetchPrizeDrawById(id) : await fetchQuestionnaireById(id);
      setForm(data);
      // The reply count drives the warning shown before editing questions.
      try {
        const page = isDraw
          ? await listEntries(id, { page: 1, limit: 1 })
          : await listResponses(id, { page: 1, limit: 1 });
        setReplyCount(page?.total ?? 0);
      } catch {
        setReplyCount(null); // Not worth blocking the page over.
      }
    } catch {
      setNotFound(true);
    }
  }, [id, isDraw, fetchPrizeDrawById, fetchQuestionnaireById, listEntries, listResponses]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) return <InvalidLinkPage />;
  if (!form) {
    return <PageShell title={t('formsList.loading')} showLogout><p>{t('formsList.loading')}</p></PageShell>;
  }

  const kind = isDraw
    ? t('formsList.typePrizeDraw')
    : t('formsList.typeQuestionnaire');

  const isDeleted = Boolean(form.deletedAt);
  const isClosed = form.status === 'closed';
  const canEdit = !isDeleted && !isClosed;

  const openReplies = () => {
    if (isDraw) navigate(`/prize-draw/${id}/entrants`);
    else navigate(`/responses/${id}`);
  };

  const repliesLabel = isDraw ? t('formsList.viewEntries') : t('formsList.viewResponses');

  const handleDelete = async () => {
    setPendingDelete(false);
    await deleteForm(id, formType).catch(() => {});
    navigate('/');
  };

  const handleRestore = async () => {
    await restoreForm(id, formType).catch(() => {});
    load();
  };

  return (
    <PageShell title={form.title} subtitle={form.description || undefined} showToggle showLogout>
      <div style={{ marginBottom: '1.5rem' }}>
        <Button variant="ghost" onClick={() => navigate('/')}>{t('overview.back')}</Button>
      </div>

      {isDeleted && (
        <div className="notice" style={{ marginBottom: '1.5rem' }}>
          <h2 className="notice__title">{t('overview.deletedTitle')}</h2>
          <p className="notice__body">{t('overview.deletedBody')}</p>
          <div style={{ marginTop: '1rem' }}>
            <Button onClick={handleRestore}>{t('formsList.restore')}</Button>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="notice" style={{ marginBottom: '1.5rem' }}>
          <h2 className="notice__title">{t('formsList.deleteTitle', { title: form.title })}</h2>
          <p className="notice__body">{t('formsList.deleteBody', { days: 14 })}</p>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
            <Button onClick={handleDelete}>{t('formsList.deleteConfirm')}</Button>
            <Button variant="secondary" onClick={() => setPendingDelete(false)}>
              {t('formsList.deleteCancel')}
            </Button>
          </div>
        </div>
      )}

      <FormSection title={t('overview.details')} icon="document">
        <div style={rowStyle}>
          <span>{t('formsList.tableType')}</span>
          <strong>{kind}</strong>
        </div>
        <div style={rowStyle}>
          <span>{t('formsList.tableStatus')}</span>
          <strong style={{ textTransform: 'capitalize' }}>{form.status}</strong>
        </div>
        <div style={rowStyle}>
          <span>{t('formsList.tableDate')}</span>
          <strong>{new Date(form.createdAt).toLocaleDateString()}</strong>
        </div>
        <div style={rowStyle}>
          <span>{t('formsList.tableEndDate')}</span>
          <strong>{form.endDate ? new Date(form.endDate).toLocaleDateString() : '—'}</strong>
        </div>
        <div style={{ ...rowStyle, borderBottom: 'none' }}>
          <span>{isDraw ? t('overview.entriesCount') : t('overview.responsesCount')}</span>
          <strong>{replyCount === null ? '—' : replyCount}</strong>
        </div>
      </FormSection>

      <FormSection title={t('overview.share')} icon="list">
        <ShareLink url={buildFormUrl(id, isDraw ? 'prizeDraw' : 'questionnaire')} />
      </FormSection>

      <div className="form-actions" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <Button onClick={openReplies}>{repliesLabel}</Button>
        {isDraw ? (
          <Button variant="secondary" onClick={() => navigate(`/prize-dashboard/${id}`)}>
            {t('formsList.openDraw')}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => navigate(`/dashboard/${id}`)}>
            {t('dashboard.openButton')}
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={!canEdit}
          onClick={() => navigate(isDraw ? `/prize-draw/${id}/edit` : `/questionnaire/${id}/edit`)}
        >
          {t('overview.edit')}
        </Button>
        {!isDeleted && (
          <Button variant="ghost" onClick={() => setPendingDelete(true)}>
            {t('formsList.delete')}
          </Button>
        )}
      </div>

      {!canEdit && !isDeleted && (
        <p style={{ marginTop: '0.75rem', color: 'var(--color-muted, #666)' }}>
          {t('overview.closedNote')}
        </p>
      )}
    </PageShell>
  );
}

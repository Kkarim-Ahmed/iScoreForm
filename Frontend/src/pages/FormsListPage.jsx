import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/form/Button';
import PageShell from '../components/layout/PageShell';
import { useFormsStore } from '../store/forms.store';
import { useLanguage } from '../i18n/LanguageContext';

/** Where a card goes: the form's own screen, which holds every action. */
const detailPath = (form) =>
  `/form/${form.formType === 'prizeDraw' ? 'prizeDraw' : 'questionnaire'}/${form._id}`;

export default function FormsListPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);

  const { formsData, deletedData, isLoading, error, listForms, listDeletedForms } = useFormsStore();

  const refresh = useCallback(async () => {
    try {
      await Promise.all([listForms({ page, limit: 10 }), listDeletedForms().catch(() => {})]);
    } catch {
      // Errors captured in store
    }
  }, [page, listForms, listDeletedForms]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const typeLabel = (form) =>
    form.formType === 'prizeDraw'
      ? t('formsList.typePrizeDraw')
      : t('formsList.typeQuestionnaire');

  const deletedItems = deletedData?.items || [];
  const retentionDays = deletedData?.retentionDays ?? 14;

  /**
   * One form, as a single tap target. Every action a form has — share, replies,
   * dashboard, edit, delete, restore — lives on the screen this opens, so the
   * card carries none of its own: on a phone a row of small buttons is both
   * hard to hit accurately and wider than the screen.
   */
  const formCard = (form, meta) => (
    <Link
      key={form._id + form.formType}
      to={detailPath(form)}
      className="form-card"
      aria-label={t('formsList.openForm', { title: form.title })}
    >
      <span className="form-card__body">
        <span className="form-card__title">{form.title}</span>
        <span className="form-card__tags">
          <span className="form-card__badge">{typeLabel(form)}</span>
          {meta}
        </span>
      </span>
      <span className="form-card__go" aria-hidden="true">›</span>
    </Link>
  );

  return (
    <PageShell title={t('formsList.title')} showToggle showLogout>
      {error && (
        <div className="form-alert" role="alert" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}

      <div className="forms-actions">
        <Button onClick={() => navigate('/questionnaire')} icon="plus">
          {t('formsList.createQuestionnaire')}
        </Button>
        <Button onClick={() => navigate('/prize-draw')} variant="secondary" icon="plus">
          {t('formsList.createPrizeDraw')}
        </Button>
        <Button variant="ghost" onClick={() => setShowDeleted((open) => !open)}>
          {showDeleted
            ? t('formsList.hideDeleted')
            : t('formsList.showDeleted', { count: deletedItems.length })}
        </Button>
      </div>

      {showDeleted ? (
        <>
          <h2 style={{ marginBottom: '0.5rem' }}>{t('formsList.deletedTitle')}</h2>
          <p style={{ marginBottom: '1.5rem', opacity: 0.75 }}>
            {t('formsList.deletedHint', { days: retentionDays })}
          </p>
          {deletedItems.length === 0 ? (
            <p>{t('formsList.noDeleted')}</p>
          ) : (
            <div className="form-cards">
              {deletedItems.map((form) =>
                formCard(
                  form,
                  <>
                    <span className="form-card__status form-card__status--deleted">
                      {form.daysLeft <= 1
                        ? t('formsList.lastDay')
                        : t('formsList.daysLeft', { count: form.daysLeft })}
                    </span>
                    <span className="form-card__date">
                      {t('formsList.cardDeleted', {
                        date: new Date(form.deletedAt).toLocaleDateString(),
                      })}
                    </span>
                  </>,
                ),
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {isLoading && !formsData ? (
            <p>{t('formsList.loading')}</p>
          ) : formsData?.items?.length === 0 ? (
            <p>{t('formsList.noForms')}</p>
          ) : (
            <div className="form-cards">
              {formsData?.items?.map((form) =>
                formCard(
                  form,
                  <>
                    <span className={`form-card__status form-card__status--${form.status}`}>
                      {form.status}
                    </span>
                    <span className="form-card__date">
                      {t('formsList.cardCreated', {
                        date: new Date(form.createdAt).toLocaleDateString(),
                      })}
                    </span>
                    {form.endDate && (
                      <span className="form-card__date">
                        {t('formsList.cardEnds', {
                          date: new Date(form.endDate).toLocaleDateString(),
                        })}
                      </span>
                    )}
                  </>,
                ),
              )}
            </div>
          )}

          {formsData && formsData.totalPages > 1 && (
            <div className="forms-pager">
              <Button disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                {t('formsList.previous')}
              </Button>
              <span>
                {t('formsList.pageInfo', {
                  page: formsData.page,
                  totalPages: formsData.totalPages || Math.ceil(formsData.total / formsData.limit),
                })}
              </span>
              <Button
                disabled={page >= Math.ceil(formsData.total / formsData.limit)}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('formsList.next')}
              </Button>
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}

import { useEffect, useRef, useState } from 'react';
import Button from '../components/form/Button';
import DateField from '../components/form/DateField';
import FormSection from '../components/form/FormSection';
import Select from '../components/form/Select';
import TextArea from '../components/form/TextArea';
import TextField from '../components/form/TextField';
import PageShell from '../components/layout/PageShell';
import ShareLink from '../components/ShareLink';
import { useLanguage } from '../i18n/LanguageContext';
import { buildFormUrl } from '../utils/formLink';
import { DESCRIPTION_MAX, TITLE_MAX, hasErrors, validatePrizeDraw } from '../utils/validation';
import { usePrizeDrawStore } from '../store/prizeDraw.store';
import { useQuestionnaireStore } from '../store/questionnaire.store';

const emptyForm = () => ({
  title: '',
  description: '',
  prizeDetails: '',
  entryMethod: 'automatic',
  questionnaireId: '',
  winnerCount: '1',
  startDate: '',
  endDate: '',
});

import { useNavigate, useParams } from 'react-router-dom';

/** Turns a saved draw into the shape this editor works in. */
const formFromApi = (data) => ({
  title: data.title || '',
  description: data.description || '',
  prizeDetails: data.prizeDetails || '',
  entryMethod: data.entryMethod || 'automatic',
  questionnaireId: data.questionnaireId ? String(data.questionnaireId) : '',
  winnerCount: String(data.winnerCount ?? 1),
  startDate: data.startDate ? new Date(data.startDate).toISOString().slice(0, 10) : '',
  endDate: data.endDate ? new Date(data.endDate).toISOString().slice(0, 10) : '',
});

export default function CreatePrizeDrawPage() {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const isEditing = Boolean(editId);
  const { t } = useLanguage();
  const [values, setValues] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(null);
  // Entries already received, so the warning can say how many are affected.
  const [replyCount, setReplyCount] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const firstInvalidRef = useRef(null);
  const shouldFocus = useRef(false);

  const {
    createPrizeDraw,
    updatePrizeDraw,
    fetchPrizeDrawById,
    listEntries,
    isLoading,
    error: storeError,
    clearError,
  } = usePrizeDrawStore();

  // Editing: pull the saved draw in and fill the editor with it.
  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchPrizeDrawById(editId);
        if (!cancelled) setValues(formFromApi(data));
        const page = await listEntries(editId, { page: 1, limit: 1 }).catch(() => null);
        if (!cancelled && page) setReplyCount(page.total || 0);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [isEditing, editId, fetchPrizeDrawById, listEntries]);
  const { questionnairesData, listQuestionnaires } = useQuestionnaireStore();

  const requiresQuestionnaire = values.entryMethod === 'questionnaire';

  // The picker only has to be populated once the creator gates the draw.
  useEffect(() => {
    if (requiresQuestionnaire && !questionnairesData) {
      listQuestionnaires({ page: 1, limit: 100 }).catch(() => {});
    }
  }, [requiresQuestionnaire, questionnairesData, listQuestionnaires]);

  useEffect(() => {
    if (shouldFocus.current && firstInvalidRef.current) {
      firstInvalidRef.current.focus();
      shouldFocus.current = false;
    }
  });

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    clearError();
    const nextErrors = validatePrizeDraw(values, t);
    setErrors(nextErrors);

    if (hasErrors(nextErrors)) {
      shouldFocus.current = true;
      return;
    }

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      prizeDetails: values.prizeDetails.trim(),
      entryMethod: values.entryMethod,
      questionnaireId: requiresQuestionnaire ? values.questionnaireId : null,
      winnerCount: Number(values.winnerCount),
      startDate: values.startDate,
      endDate: values.endDate,
    };

    try {
      const data = isEditing
        ? await updatePrizeDraw(editId, payload)
        : await createPrizeDraw(payload);
      setSaved(data);
    } catch (err) {
      // Store handles error state
    }
  };

  const reset = () => {
    if (isEditing) {
      navigate(`/form/prizeDraw/${editId}`);
      return;
    }
    setValues(emptyForm());
    setErrors({});
    setSaved(null);
    clearError();
  };

  if (loadFailed) {
    return (
      <PageShell title={t('prizeDraw.editTitle')} showToggle showLogout>
        <div className="form-alert" role="alert">{storeError || t('overview.loadFailed')}</div>
        <div style={{ marginTop: '1rem' }}>
          <Button onClick={() => navigate('/')}>{t('overview.back')}</Button>
        </div>
      </PageShell>
    );
  }

  if (saved) {
    return (
      <PageShell title={isEditing ? t('prizeDraw.editTitle') : t('prizeDraw.pageTitle')} showToggle showLogout>
        <div className="success">
          <div className="success__badge" aria-hidden="true">✓</div>
          <h2 className="success__title">
            {isEditing ? t('prizeDraw.savedTitle') : t('prizeDraw.successTitle')}
          </h2>
          <p className="success__body">
            {t('prizeDraw.successBody', {
              title: saved.title,
              start: new Date(saved.startDate).toLocaleDateString(),
              end: new Date(saved.endDate).toLocaleDateString(),
            })}
          </p>
          <ShareLink url={buildFormUrl(saved._id, 'prizeDraw')} />
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1rem' }}>
            {isEditing ? (
              <Button onClick={() => navigate(`/form/prizeDraw/${saved._id}`)}>
                {t('overview.backToForm')}
              </Button>
            ) : (
              <Button onClick={reset}>{t('common.createAnother')}</Button>
            )}
            <Button variant="secondary" onClick={() => navigate(`/prize-draw/${saved._id}/entrants`)}>
              {t('formsList.viewEntries')}
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const entryMethods = [
    { value: 'automatic', label: t('prizeDraw.methods.automatic') },
    { value: 'manual', label: t('prizeDraw.methods.manual') },
    { value: 'questionnaire', label: t('prizeDraw.methods.questionnaire') },
  ];

  const questionnaireOptions = [
    { value: '', label: t('prizeDraw.chooseQuestionnairePlaceholder') },
    ...(questionnairesData?.items || []).map((questionnaire) => ({
      value: questionnaire._id,
      label: questionnaire.title,
    })),
  ];

  const firstErrorField = [
    'title',
    'prizeDetails',
    'winnerCount',
    'questionnaireId',
    'startDate',
    'endDate',
  ].find(
    (field) => errors[field],
  );

  return (
    <PageShell
      title={isEditing ? t('prizeDraw.editTitle') : t('prizeDraw.pageTitle')}
      subtitle={isEditing ? t('prizeDraw.editSubtitle') : t('prizeDraw.pageSubtitle')}
      showToggle
      showLogout
    >
      {isEditing && (
        <div style={{ marginBottom: '1.5rem' }}>
          <Button variant="ghost" onClick={() => navigate(`/form/prizeDraw/${editId}`)}>
            {t('overview.backToForm')}
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {hasErrors(errors) && <div className="form-alert" role="alert">{t('validation.formHasErrors')}</div>}
        {storeError && <div className="form-alert" role="alert">{storeError}</div>}

        {isEditing && replyCount > 0 && (
          <div className="notice" role="status" style={{ marginBottom: '1.5rem' }}>
            <h2 className="notice__title">{t('prizeDraw.editWarnTitle', { count: replyCount })}</h2>
            <p className="notice__body">{t('prizeDraw.editWarnBody')}</p>
          </div>
        )}

        <FormSection title={t('prizeDraw.basicSection')} icon="document">
          <TextField
            ref={firstErrorField === 'title' ? firstInvalidRef : undefined}
            label={t('prizeDraw.title')}
            placeholder={t('prizeDraw.titlePlaceholder')}
            maxLength={TITLE_MAX}
            value={values.title}
            error={errors.title}
            onChange={setField('title')}
          />
          <TextArea
            label={t('prizeDraw.description')}
            hint={t('common.optional')}
            placeholder={t('prizeDraw.descriptionPlaceholder')}
            maxLength={DESCRIPTION_MAX}
            value={values.description}
            error={errors.description}
            onChange={setField('description')}
          />
        </FormSection>

        <FormSection title={t('prizeDraw.prizeSection')} icon="gift">
          <TextArea
            ref={firstErrorField === 'prizeDetails' ? firstInvalidRef : undefined}
            label={t('prizeDraw.prizeDetails')}
            placeholder={t('prizeDraw.prizeDetailsPlaceholder')}
            maxLength={DESCRIPTION_MAX}
            value={values.prizeDetails}
            error={errors.prizeDetails}
            onChange={setField('prizeDetails')}
          />
          <TextField
            ref={firstErrorField === 'winnerCount' ? firstInvalidRef : undefined}
            label={t('prizeDraw.winnerCount')}
            hint={t('prizeDraw.winnerCountHint')}
            type="number"
            min="1"
            max="50"
            value={values.winnerCount}
            error={errors.winnerCount}
            onChange={setField('winnerCount')}
          />
          <Select
            label={t('prizeDraw.entryMethod')}
            hint={t('prizeDraw.entryMethodHint')}
            options={entryMethods}
            value={values.entryMethod}
            onChange={setField('entryMethod')}
          />
          {requiresQuestionnaire && (
            <Select
              ref={firstErrorField === 'questionnaireId' ? firstInvalidRef : undefined}
              label={t('prizeDraw.chooseQuestionnaire')}
              hint={t('prizeDraw.chooseQuestionnaireHint')}
              options={questionnaireOptions}
              value={values.questionnaireId}
              error={errors.questionnaireId}
              onChange={setField('questionnaireId')}
            />
          )}
        </FormSection>

        <FormSection title={t('prizeDraw.scheduleSection')} icon="calendar">
          <DateField
            ref={firstErrorField === 'startDate' ? firstInvalidRef : undefined}
            label={t('prizeDraw.startDate')}
            value={values.startDate}
            error={errors.startDate}
            onChange={setField('startDate')}
          />
          <DateField
            ref={firstErrorField === 'endDate' ? firstInvalidRef : undefined}
            label={t('prizeDraw.endDate')}
            value={values.endDate}
            error={errors.endDate}
            onChange={setField('endDate')}
          />
        </FormSection>

        <div className="form-actions">
          <Button type="submit" disabled={isLoading}>
            {isLoading
              ? t('common.saving')
              : isEditing
                ? t('prizeDraw.saveChanges')
                : t('prizeDraw.submit')}
          </Button>
          <Button variant="ghost" onClick={reset} disabled={isLoading}>
            {isEditing ? t('common.discard') : t('common.cancel')}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}

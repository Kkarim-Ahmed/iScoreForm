import { useEffect, useRef, useState } from 'react';
import Button from '../components/form/Button';
import FormSection from '../components/form/FormSection';
import TextArea from '../components/form/TextArea';
import TextField from '../components/form/TextField';
import PageShell from '../components/layout/PageShell';
import ShareLink from '../components/ShareLink';
import { useLanguage } from '../i18n/LanguageContext';
import { buildFormUrl } from '../utils/formLink';
import { DESCRIPTION_MAX, TITLE_MAX, hasErrors, validateQuestionnaire } from '../utils/validation';
import QuestionEditor from './questionnaire/QuestionEditor';
import { useQuestionnaireStore } from '../store/questionnaire.store';
import { questionKeyOf } from '../shared/branching';
import { pruneBranching } from '../utils/branching';

const SERVER_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api$/, '') : 'http://localhost:3000';

// `key` is the question's identity everywhere: it goes to the server, comes
// back unchanged, and is what stored answers are matched on. The editor reuses
// it as its own `id` so there is only ever one identity to keep track of.
const newQuestion = (type = 'short', pageNumber = 1) => {
  const key = crypto.randomUUID();
  return {
    id: key,
    key,
    text: '',
    type,
    pageNumber,
    // Required by default; the editor offers an "Optional" tick to opt out.
    isRequired: true,
    options: [],
    // { questionKey, values } — show this question only when an earlier
    // multipleChoice question was answered one of `values`. null = always shown.
    showIf: null,
  };
};

const emptyForm = () => ({
  title: '',
  description: '',
  endDate: '',
  imageBanner: '',
  backgroundImage: '',
  pages: [{ pageNumber: 1, title: '', description: '' }],
  questions: [newQuestion('short', 1)],
});

/** Turns a saved questionnaire into the shape this editor works in. */
const formFromApi = (data) => {
  const pages = Array.isArray(data.pages) && data.pages.length > 0
    ? data.pages.map((p, idx) => ({
        pageNumber: p.pageNumber || idx + 1,
        title: p.title || '',
        description: p.description || '',
      }))
    : [{ pageNumber: 1, title: '', description: '' }];

  return {
    title: data.title || '',
    description: data.description || '',
    endDate: data.endDate ? new Date(data.endDate).toISOString().slice(0, 10) : '',
    imageBanner: data.imageBanner || '',
    backgroundImage: data.backgroundImage || '',
    pages,
    questions: (data.questions || []).map((question) => {
      // Anything not listed here is dropped, and the save payload below would
      // then persist the loss — so the key (and the showIf rule that
      // references keys) has to be carried through by hand.
      const key = questionKeyOf(question);
      return {
        id: key,
        key,
        text: question.text || '',
        type: question.type || 'short',
        pageNumber: question.pageNumber || 1,
        isRequired: Boolean(question.isRequired),
        options: (question.options || []).map((value) => ({ id: crypto.randomUUID(), value })),
        showIf: question.showIf
          ? { questionKey: question.showIf.questionKey, values: [...(question.showIf.values || [])] }
          : null,
      };
    }),
  };
};

import { useNavigate, useParams } from 'react-router-dom';

export default function CreateQuestionnairePage() {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const isEditing = Boolean(editId);
  const { t } = useLanguage();
  const [values, setValues] = useState(emptyForm);
  const [activePage, setActivePage] = useState(1);
  const [bannerFile, setBannerFile] = useState(null);
  const [backgroundFile, setBackgroundFile] = useState(null);
  const [backgroundPreview, setBackgroundPreview] = useState('');
  const [removeBackground, setRemoveBackground] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(null);
  const [bannerError, setBannerError] = useState(null);
  const [backgroundError, setBackgroundError] = useState(null);
  // How many people have already answered, so the warning can say so before
  // a question is renamed out from under their stored answers.
  const [replyCount, setReplyCount] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  // Show-if rules dropped by pruneBranching after a structural edit (a
  // question removed, retyped, moved to another page, or an option removed).
  const [droppedRules, setDroppedRules] = useState([]);
  const firstInvalidRef = useRef(null);
  const fileInputRef = useRef(null);
  const bgInputRef = useRef(null);
  const shouldFocus = useRef(false);

  const {
    createQuestionnaire,
    updateQuestionnaire,
    fetchQuestionnaireById,
    listResponses,
    uploadBanner,
    uploadBackground,
    deleteBackground,
    isLoading,
    error: storeError,
    clearError,
  } = useQuestionnaireStore();

  // Editing: pull the saved form in and fill the editor with it.
  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchQuestionnaireById(editId);
        if (!cancelled) {
          setValues(formFromApi(data));
          if (data.backgroundImage) {
            setBackgroundPreview(data.backgroundImage);
          }
        }
        const page = await listResponses(editId, { page: 1, limit: 1 }).catch(() => null);
        if (!cancelled && page) setReplyCount(page.total || 0);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [isEditing, editId, fetchQuestionnaireById, listResponses]);

  useEffect(() => {
    if (shouldFocus.current && firstInvalidRef.current) {
      firstInvalidRef.current.focus();
      shouldFocus.current = false;
    }
  });

  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const updateQuestion = (updated) => {
    const previous = values.questions.find((question) => question.id === updated.id);
    const optionIdsBefore = new Set((previous?.options || []).map((option) => option.id));
    const optionIdsAfter = new Set((updated.options || []).map((option) => option.id));
    const optionRemoved = [...optionIdsBefore].some((id) => !optionIdsAfter.has(id));
    // Only a structural edit invalidates rules — never a plain rename, which
    // fires this on every keystroke and would otherwise nuke a rule before
    // the author finishes typing.
    const structural =
      previous &&
      (previous.type !== updated.type ||
        previous.pageNumber !== updated.pageNumber ||
        optionRemoved);

    const nextQuestions = values.questions.map((question) =>
      question.id === updated.id ? updated : question,
    );

    if (!structural) {
      setValues((current) => ({ ...current, questions: nextQuestions }));
      return;
    }

    const { questions: pruned, dropped } = pruneBranching(nextQuestions);
    if (dropped.length) setDroppedRules((current) => [...current, ...dropped]);
    setValues((current) => ({ ...current, questions: pruned }));
  };

  const addQuestion = (pageNumber = activePage) => {
    setValues((current) => ({
      ...current,
      questions: [
        ...current.questions,
        newQuestion('short', pageNumber),
      ],
    }));
  };

  // Multi-page management
  const addPage = () => {
    setValues((current) => {
      const nextPageNum = current.pages.length + 1;
      const newPages = [
        ...current.pages,
        { pageNumber: nextPageNum, title: '', description: '' },
      ];
      return {
        ...current,
        pages: newPages,
        questions: [
          ...current.questions,
          newQuestion('short', nextPageNum),
        ],
      };
    });
    setActivePage(values.pages.length + 1);
  };

  const removePage = (pageNumberToRemove) => {
    if (values.pages.length <= 1) return;

    // Re-assign questions from removed page to previous page (or page 1)
    const targetPage = Math.max(1, pageNumberToRemove - 1);
    const reassignedQuestions = values.questions.map((q) => {
      if (q.pageNumber === pageNumberToRemove) {
        return { ...q, pageNumber: targetPage };
      } else if (q.pageNumber > pageNumberToRemove) {
        return { ...q, pageNumber: q.pageNumber - 1 };
      }
      return q;
    });

    const updatedPages = values.pages
      .filter((p) => p.pageNumber !== pageNumberToRemove)
      .map((p, idx) => ({ ...p, pageNumber: idx + 1 }));

    // Page reassignment can strand a rule behind its source (or the other
    // way around), so re-check every rule against the moved pages.
    const { questions: pruned, dropped } = pruneBranching(reassignedQuestions);
    if (dropped.length) setDroppedRules((current) => [...current, ...dropped]);

    setValues((current) => ({
      ...current,
      pages: updatedPages,
      questions: pruned,
    }));

    setActivePage((curr) => (curr >= pageNumberToRemove ? Math.max(1, curr - 1) : curr));
  };

  const updatePageMeta = (pageNumber, field, val) => {
    setValues((current) => ({
      ...current,
      pages: current.pages.map((p) =>
        p.pageNumber === pageNumber ? { ...p, [field]: val } : p,
      ),
    }));
  };

  const handleBackgroundChange = (file) => {
    if (!file) return;
    setBackgroundFile(file);
    setRemoveBackground(false);
    setBackgroundPreview(URL.createObjectURL(file));
  };

  const handleClearBackground = () => {
    setBackgroundFile(null);
    setBackgroundPreview('');
    setRemoveBackground(true);
    if (bgInputRef.current) bgInputRef.current.value = '';
  };

  const removeQuestion = (id) => {
    const remaining = values.questions.filter((question) => question.id !== id);
    const { questions: pruned, dropped } = pruneBranching(remaining);
    if (dropped.length) setDroppedRules((current) => [...current, ...dropped]);

    setValues((current) => ({
      ...current,
      questions: pruned,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    clearError();
    setBannerError(null);
    setBackgroundError(null);
    const nextErrors = validateQuestionnaire(values, t);
    
    // Validate endDate if provided
    if (values.endDate) {
      const end = new Date(values.endDate);
      if (isNaN(end.getTime())) {
        nextErrors.endDate = t('validation.required') || 'Invalid date';
      }
    }
    
    // Check banner file size
    if (bannerFile && bannerFile.size > 5 * 1024 * 1024) {
      nextErrors.banner = t('validation.fileTooLarge', { max: 5 }) || 'Banner file must be under 5MB';
    }

    // Check background file size
    if (backgroundFile && backgroundFile.size > 8 * 1024 * 1024) {
      nextErrors.background = t('validation.fileTooLarge', { max: 8 }) || 'Background image must be under 8MB';
    }

    setErrors(nextErrors);

    if (hasErrors(nextErrors)) {
      shouldFocus.current = true;
      return;
    }

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      endDate: values.endDate ? new Date(values.endDate).toISOString() : undefined,
      // Literal, not read from state — this is what self-heals legacy 'survey' docs.
      formType: 'standard',
      pages: values.pages,
      questions: values.questions.map(({ key, text, type, options, isRequired, pageNumber, showIf }) => ({
        key,
        text: text.trim(),
        type,
        isRequired,
        pageNumber: pageNumber || 1,
        showIf,
        ...(type === 'multipleChoice' || type === 'checkbox'
          ? { options: options.map((option) => option.value.trim()).filter(Boolean) }
          : {}),
      })),
    };

    try {
      const data = isEditing
        ? await updateQuestionnaire(editId, payload)
        : await createQuestionnaire(payload);
      
      // Upload banner if selected
      if (bannerFile) {
        try {
          const formData = new FormData();
          formData.append('banner', bannerFile);
          await uploadBanner(data._id, formData);
        } catch (bannerErr) {
          setBannerError(bannerErr.message || 'Failed to upload banner image.');
        }
      }

      // Upload background if selected
      if (backgroundFile) {
        try {
          const bgFormData = new FormData();
          bgFormData.append('background', backgroundFile);
          await uploadBackground(data._id, bgFormData);
        } catch (bgErr) {
          setBackgroundError(bgErr.message || 'Failed to upload background image.');
        }
      } else if (removeBackground && isEditing) {
        try {
          await deleteBackground(data._id);
        } catch {}
      }

      setSaved(data);
    } catch (err) {
      // Store handles error for form creation
    }
  };

  const reset = () => {
    if (isEditing) {
      navigate(`/form/questionnaire/${editId}`);
      return;
    }
    setValues(emptyForm());
    setActivePage(1);
    setBannerFile(null);
    setBackgroundFile(null);
    setBackgroundPreview('');
    setRemoveBackground(false);
    setErrors({});
    setBannerError(null);
    setBackgroundError(null);
    setDroppedRules([]);
    setSaved(null);
    clearError();
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (bgInputRef.current) bgInputRef.current.value = '';
  };

  if (loadFailed) {
    return (
      <PageShell title={t('questionnaire.editTitle')} showToggle showLogout>
        <div className="form-alert" role="alert">{storeError || t('overview.loadFailed')}</div>
        <div style={{ marginTop: '1rem' }}>
          <Button onClick={() => navigate('/')}>{t('overview.back')}</Button>
        </div>
      </PageShell>
    );
  }

  if (saved) {
    return (
      <PageShell title={isEditing ? t('questionnaire.editTitle') : t('questionnaire.pageTitle')} showToggle showLogout>
        <div className="success">
          <div className="success__badge" aria-hidden="true">✓</div>
          <h2 className="success__title">
            {isEditing ? t('questionnaire.savedTitle') : t('questionnaire.successTitle')}
          </h2>
          <p className="success__body">
            {isEditing
              ? t('questionnaire.savedBody', { title: saved.title })
              : t('questionnaire.successBody', { title: saved.title, count: saved.questions.length })}
          </p>
          {bannerError && (
            <div className="form-alert" role="alert" style={{ marginBottom: '1rem', backgroundColor: '#fff3cd', color: '#856404', borderColor: '#ffeeba' }}>
              <strong>Warning:</strong> {bannerError}
            </div>
          )}
          {backgroundError && (
            <div className="form-alert" role="alert" style={{ marginBottom: '1rem', backgroundColor: '#fff3cd', color: '#856404', borderColor: '#ffeeba' }}>
              <strong>Warning:</strong> {backgroundError}
            </div>
          )}
          <ShareLink url={buildFormUrl(saved._id, 'questionnaire')} />
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1rem' }}>
            {isEditing ? (
              <Button onClick={() => navigate(`/form/questionnaire/${saved._id}`)}>
                {t('overview.backToForm')}
              </Button>
            ) : (
              <Button onClick={reset}>{t('common.createAnother')}</Button>
            )}
            <Button variant="secondary" onClick={() => navigate(`/responses/${saved._id}`)}>
              {t('formsList.viewResponses')}
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const firstInvalidQuestionId = errors.title
    ? null
    : values.questions.find((question) => errors.questions?.[question.id]?.text)?.id;

  const pageOptions = values.pages.map((p) => ({
    value: p.pageNumber,
    label: p.title ? `${t('questionnaire.pageLabel', { number: p.pageNumber })} (${p.title})` : t('questionnaire.pageLabel', { number: p.pageNumber }) || `Page ${p.pageNumber}`,
  }));

  const currentPageMeta = values.pages.find((p) => p.pageNumber === activePage) || {
    pageNumber: activePage,
    title: '',
    description: '',
  };

  const activePageQuestions = values.questions.filter(
    (q) => (q.pageNumber || 1) === activePage,
  );

  return (
    <PageShell
      title={isEditing ? t('questionnaire.editTitle') : t('questionnaire.pageTitle')}
      subtitle={isEditing ? t('questionnaire.editSubtitle') : t('questionnaire.pageSubtitle')}
      showToggle
      showLogout
    >
      {isEditing && (
        <div style={{ marginBottom: '1.5rem' }}>
          <Button variant="ghost" onClick={() => navigate(`/form/questionnaire/${editId}`)}>
            {t('overview.backToForm')}
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {hasErrors(errors) && <div className="form-alert" role="alert">{t('validation.formHasErrors')}</div>}
        {storeError && <div className="form-alert" role="alert">{storeError}</div>}

        {isEditing && replyCount > 0 && (
          <div className="notice" role="status" style={{ marginBottom: '1.5rem' }}>
            <h2 className="notice__title">{t('questionnaire.editWarnTitle', { count: replyCount })}</h2>
            <p className="notice__body">{t('questionnaire.editWarnBody')}</p>
          </div>
        )}

        <FormSection title={t('questionnaire.basicSection')} icon="document">
          <TextField
            ref={errors.title ? firstInvalidRef : undefined}
            label={t('questionnaire.title')}
            placeholder={t('questionnaire.titlePlaceholder')}
            maxLength={TITLE_MAX}
            value={values.title}
            error={errors.title}
            onChange={setField('title')}
          />
          <TextArea
            label={t('questionnaire.description')}
            hint={t('common.optional')}
            placeholder={t('questionnaire.descriptionPlaceholder')}
            maxLength={DESCRIPTION_MAX}
            value={values.description}
            error={errors.description}
            onChange={setField('description')}
          />
          <TextField
            type="date"
            label={t('questionnaire.endDate')}
            hint={t('common.optional')}
            value={values.endDate}
            error={errors.endDate}
            onChange={setField('endDate')}
          />
          <div className="form-field">
            <label className="form-field__label">{t('questionnaire.bannerImage') || 'Banner Header Image (Optional)'}</label>
            <p className="form-field__hint">Max 5MB. JPG, PNG, WebP.</p>
            <div className="file-field">
              <input
                className="file-field__input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                ref={fileInputRef}
                onChange={(e) => setBannerFile(e.target.files[0])}
              />
              {bannerFile && (
                <Button
                  type="button"
                  variant="danger-ghost"
                  onClick={() => {
                    setBannerFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  {t('common.clear') || 'Clear'}
                </Button>
              )}
            </div>
            {errors.banner && <p className="form-field__error" role="alert">{errors.banner}</p>}
          </div>
        </FormSection>

        {/* ── Custom Styling & Background Section ── */}
        <FormSection
          title={t('questionnaire.stylingSection') || 'Styling & Custom Background'}
          description={t('questionnaire.stylingHint') || 'Customize the form appearance by uploading a custom full-page background.'}
          icon="sparkles"
        >
          <div className="form-field">
            <label className="form-field__label">{t('questionnaire.backgroundImage') || 'Custom Page Background'}</label>
            <p className="form-field__hint">
              {t('questionnaire.backgroundHint') || 'Upload a background image to display behind the form for respondents (Max 8MB: JPG, PNG, WebP).'}
            </p>
            
            <div className="file-field">
              <input
                className="file-field__input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                ref={bgInputRef}
                onChange={(e) => handleBackgroundChange(e.target.files[0])}
              />
              {backgroundPreview && (
                <Button
                  type="button"
                  variant="danger-ghost"
                  onClick={handleClearBackground}
                >
                  {t('questionnaire.removeBackground') || 'Remove background'}
                </Button>
              )}
            </div>

            {backgroundPreview && (
              <div className="background-preview-card" style={{ marginTop: '0.85rem' }}>
                <span className="background-preview-card__label">{t('questionnaire.previewBackground') || 'Background Preview:'}</span>
                <div
                  className="background-preview-card__image"
                  style={{
                    backgroundImage: `url(${backgroundPreview.startsWith('blob:') || backgroundPreview.startsWith('http') ? backgroundPreview : `${SERVER_URL}${backgroundPreview}`})`,
                  }}
                />
              </div>
            )}
            {errors.background && <p className="form-field__error" role="alert">{errors.background}</p>}
          </div>
        </FormSection>

        {droppedRules.length > 0 && (
          <div className="notice" role="status" style={{ marginBottom: '1.5rem', textAlign: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
              <div>
                <h2 className="notice__title">{t('questionnaire.branching.noticeTitle')}</h2>
                <ul className="notice__body" style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                  {droppedRules.map((item, idx) => (
                    <li key={idx}>
                      {t('questionnaire.branching.noticeItem', {
                        question: item.text.trim() || t('questionnaire.branching.untitledQuestion'),
                        reason: t(`questionnaire.branching.reasons.${item.reason}`),
                      })}
                    </li>
                  ))}
                </ul>
              </div>
              <Button type="button" variant="ghost" onClick={() => setDroppedRules([])}>
                {t('common.dismiss')}
              </Button>
            </div>
          </div>
        )}

        {/* ── Questions & Multi-Page Section ── */}
        <FormSection
          title={t('questionnaire.questionsSection')}
          description={t('questionnaire.questionsHint')}
          icon="list"
        >
          {/* Page Switcher Tabs */}
          <div className="page-tabs-wrapper">
            <div className="page-tabs-header">
              <span className="page-tabs-title">{t('questionnaire.pagesTitle') || 'Form Pages:'}</span>
              <div className="page-tabs-list">
                {values.pages.map((p) => {
                  const qCount = values.questions.filter((q) => (q.pageNumber || 1) === p.pageNumber).length;
                  const isActive = p.pageNumber === activePage;
                  return (
                    <button
                      key={p.pageNumber}
                      type="button"
                      className={`page-tab-btn ${isActive ? 'page-tab-btn--active' : ''}`}
                      onClick={() => setActivePage(p.pageNumber)}
                    >
                      <span>{t('questionnaire.pageLabel', { number: p.pageNumber }) || `Page ${p.pageNumber}`}</span>
                      <span className="page-tab-btn__count">({qCount})</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="page-tab-btn page-tab-btn--add"
                  onClick={addPage}
                  title={t('questionnaire.addPageHint') || 'Add another page to this form'}
                >
                  + {t('questionnaire.addPage') || 'Add Page'}
                </button>
              </div>
            </div>

            {/* Current Page Settings */}
            {values.pages.length > 1 && (
              <div className="page-meta-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>
                    {t('questionnaire.pageSettings', { number: activePage }) || `Page ${activePage} Details (Optional)`}
                  </h4>
                  <Button
                    type="button"
                    variant="danger-ghost"
                    className="btn--sm"
                    onClick={() => removePage(activePage)}
                  >
                    {t('questionnaire.removePage') || 'Delete this page'}
                  </Button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                  <TextField
                    label={t('questionnaire.pageTitleLabel') || 'Page Title (Optional)'}
                    placeholder={t('questionnaire.pageTitlePlaceholder') || 'e.g. Personal Information'}
                    value={currentPageMeta.title}
                    onChange={(e) => updatePageMeta(activePage, 'title', e.target.value)}
                  />
                  <TextField
                    label={t('questionnaire.pageDescLabel') || 'Page Description (Optional)'}
                    placeholder={t('questionnaire.pageDescPlaceholder') || 'Short note at the top of this page'}
                    value={currentPageMeta.description}
                    onChange={(e) => updatePageMeta(activePage, 'description', e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Question Editors for Active Page */}
          {activePageQuestions.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px dashed #d1d5db', marginBlock: '1rem' }}>
              <p style={{ margin: '0 0 1rem 0', color: '#6b7280' }}>
                {t('questionnaire.noQuestionsOnPage') || `No questions on Page ${activePage} yet.`}
              </p>
              <Button type="button" variant="secondary" onClick={() => addQuestion(activePage)}>
                + {t('questionnaire.addQuestionToPage', { page: activePage }) || `Add question to Page ${activePage}`}
              </Button>
            </div>
          ) : (
            activePageQuestions.map((question, pageIdx) => {
              const globalIndex = values.questions.findIndex((q) => q.id === question.id);
              // Only earlier, non-blank multipleChoice questions on the same
              // or an earlier page can be a trigger for this question.
              const availableSources = values.questions
                .slice(0, globalIndex === -1 ? pageIdx : globalIndex)
                .filter(
                  (candidate) =>
                    candidate.type === 'multipleChoice' &&
                    candidate.text.trim() &&
                    (candidate.pageNumber || 1) <= (question.pageNumber || 1) &&
                    candidate.options.some((option) => option.value.trim()),
                )
                .map((candidate) => ({
                  key: candidate.key,
                  text: candidate.text,
                  options: candidate.options.map((option) => option.value.trim()).filter(Boolean),
                }));
              return (
                <QuestionEditor
                  key={question.id}
                  question={question}
                  index={globalIndex !== -1 ? globalIndex : pageIdx}
                  errors={errors.questions?.[question.id]}
                  canRemove={values.questions.length > 1}
                  pageOptions={pageOptions}
                  availableSources={availableSources}
                  onChange={updateQuestion}
                  onRemove={() => removeQuestion(question.id)}
                  firstInvalidRef={question.id === firstInvalidQuestionId ? firstInvalidRef : undefined}
                />
              );
            })
          )}

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => addQuestion(activePage)}>
              + {values.pages.length > 1 ? (t('questionnaire.addQuestionToPage', { page: activePage }) || `Add question to Page ${activePage}`) : t('questionnaire.addQuestion')}
            </Button>
            {values.pages.length > 1 && (
              <Button type="button" variant="ghost" onClick={addPage}>
                + {t('questionnaire.addPage') || 'Add New Page'}
              </Button>
            )}
          </div>
        </FormSection>

        <div className="form-actions">
          <Button type="submit" disabled={isLoading}>
            {isLoading
              ? t('common.saving')
              : isEditing
                ? t('questionnaire.saveChanges')
                : t('questionnaire.submit')}
          </Button>
          <Button variant="ghost" onClick={reset} disabled={isLoading}>
            {isEditing ? t('common.discard') : t('common.cancel')}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}


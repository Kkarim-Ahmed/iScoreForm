import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '../components/form/Button';
import FormSection from '../components/form/FormSection';
import TextField from '../components/form/TextField';
import QuestionField from '../components/form/QuestionField';
import PageShell from '../components/layout/PageShell';
import { useLanguage } from '../i18n/LanguageContext';
import { useQuestionnaireStore } from '../store/questionnaire.store';
import { MAX_UPLOAD_BYTES, isAcceptedUpload } from '../utils/uploads';
import InvalidLinkPage from './InvalidLinkPage';
import { computeVisibility, questionKeyOf } from '../shared/branching';

const SERVER_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api$/, '') : 'http://localhost:3000';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RespondQuestionnairePage({ id }) {
  const { t } = useLanguage();
  const [currentPage, setCurrentPage] = useState(1);
  const [employeeId, setEmployeeId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  // The employee ID the server has told us already answered. Held separately
  // from `errors` because handleSubmit rebuilds that object from scratch.
  const [duplicateId, setDuplicateId] = useState('');
  const [done, setDone] = useState(false);
  const firstInvalidRef = useRef(null);
  const shouldFocus = useRef(false);
  // The employee ID a background duplicate check was started for, so a slow
  // reply about an ID the responder has since edited can be discarded.
  const checkedIdRef = useRef('');

  const { activeItem: form, isLoading, error: storeError, fetchQuestionnaireById, submitResponse, checkDuplicate, clearError } = useQuestionnaireStore();

  useEffect(() => {
    fetchQuestionnaireById(id);
    return () => clearError();
  }, [id, fetchQuestionnaireById, clearError]);

  useEffect(() => {
    if (shouldFocus.current && firstInvalidRef.current) {
      firstInvalidRef.current.focus();
      shouldFocus.current = false;
    }
  });

  // Iterates page *numbers*, so handleSubmit must keep using this raw value —
  // never the shrunk visible-page count — or it silently skips validating
  // high-numbered hidden pages.
  const totalPages = form
    ? Math.max(
        1,
        ...(form.pages?.map((p) => p.pageNumber) || [1]),
        ...(form.questions?.map((q) => q.pageNumber || 1) || [1]),
      )
    : 1;

  // answers/errors are keyed by the question's stable key (not _id) so they
  // can feed the evaluator directly.
  const visibility = useMemo(
    () => computeVisibility(form?.questions || [], new Map(Object.entries(answers))),
    [form, answers],
  );
  const isShown = (question) => visibility.get(questionKeyOf(question)) !== false;

  // Page numbers holding at least one visible question. Page 1 always
  // counts — it carries the identity fields — even if every question on it
  // is currently hidden.
  const visiblePages = useMemo(() => {
    const pages = new Set([1]);
    (form?.questions || []).forEach((question) => {
      if (visibility.get(questionKeyOf(question)) !== false) {
        pages.add(question.pageNumber || 1);
      }
    });
    return Array.from(pages).sort((a, b) => a - b);
  }, [form, visibility]);

  const isLastVisiblePage = visiblePages[visiblePages.length - 1] === currentPage;

  const setAnswer = (qId, value) => setAnswers((current) => ({ ...current, [qId]: value }));

  // Editing the ID invalidates whatever the last check said about it.
  const handleEmployeeIdChange = (event) => {
    setEmployeeId(event.target.value);
    setDuplicateId('');
    setErrors((current) => {
      if (!current.employeeId) return current;
      const { employeeId: _removed, ...rest } = current;
      return rest;
    });
  };

  // Tell the responder they have already answered before they fill the rest in.
  const handleEmployeeIdBlur = async () => {
    const value = employeeId.trim();
    checkedIdRef.current = value;
    if (!value) return;

    const hasResponded = await checkDuplicate(id, value);
    // Ignore a reply for an ID that is no longer in the field.
    if (!hasResponded || checkedIdRef.current !== value) return;

    setDuplicateId(value);
    setErrors((current) => ({ ...current, employeeId: t('validation.alreadySubmitted') }));
  };

  const validatePageQuestions = (pageNumber) => {
    const pageErrors = {};

    if (pageNumber === 1) {
      if (!employeeId.trim()) {
        pageErrors.employeeId = t('validation.employeeIdRequired') || 'Employee ID is required';
      } else if (employeeId.trim() === duplicateId) {
        pageErrors.employeeId = t('validation.alreadySubmitted');
      }

      if (!firstName.trim()) {
        pageErrors.firstName = t('validation.firstNameRequired') || 'First name is required';
      }

      if (!lastName.trim()) {
        pageErrors.lastName = t('validation.lastNameRequired') || 'Last name is required';
      }
    }

    // A hidden question — even a required one — must never block Next/Submit.
    const pageQuestions = form.questions.filter((q) => (q.pageNumber || 1) === pageNumber && isShown(q));

    pageQuestions.forEach((question) => {
      const key = questionKeyOf(question);
      const answer = answers[key];
      const isFile = question.type === 'file';
      const isCheckbox = question.type === 'checkbox';
      const blank = isFile
        ? !answer
        : isCheckbox
          ? !Array.isArray(answer) || answer.length === 0
          : typeof answer === 'string'
            ? !answer.trim()
            : answer === undefined || answer === null;

      if (question.isRequired && blank) {
        if (question.type === 'multipleChoice' || question.type === 'checkbox') pageErrors[key] = t('validation.chooseOption');
        else if (question.type === 'rating') pageErrors[key] = t('validation.chooseRating');
        else pageErrors[key] = t('validation.answerRequired');
      }

      if (!blank && question.type === 'email' && !EMAIL_PATTERN.test(String(answer).trim())) {
        pageErrors[key] = t('validation.emailInvalid') || 'Invalid email address';
      }

      if (!blank && question.type === 'file' && !isAcceptedUpload(answer)) {
        pageErrors[key] = t('validation.fileType');
      }

      if (!blank && question.type === 'file' && answer.size > MAX_UPLOAD_BYTES) {
        pageErrors[key] = t('validation.fileTooLarge', { max: 10 });
      }
    });

    return pageErrors;
  };

  const handleNextPage = (event) => {
    event.preventDefault();
    const pageErrors = validatePageQuestions(currentPage);
    setErrors(pageErrors);

    if (Object.keys(pageErrors).length > 0) {
      shouldFocus.current = true;
      return;
    }

    // Step through visible pages only — a fully-hidden page is skipped.
    const idx = visiblePages.indexOf(currentPage);
    if (idx !== -1 && idx < visiblePages.length - 1) {
      setCurrentPage(visiblePages[idx + 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevPage = () => {
    const idx = visiblePages.indexOf(currentPage);
    if (idx > 0) {
      setCurrentPage(visiblePages[idx - 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form) return;

    // Validate all pages
    let allErrors = {};
    let firstErrorPage = null;

    for (let p = 1; p <= totalPages; p++) {
      const pErrors = validatePageQuestions(p);
      if (Object.keys(pErrors).length > 0) {
        allErrors = { ...allErrors, ...pErrors };
        if (firstErrorPage === null) firstErrorPage = p;
      }
    }

    setErrors(allErrors);
    if (Object.keys(allErrors).length) {
      if (firstErrorPage && firstErrorPage !== currentPage) {
        setCurrentPage(firstErrorPage);
      }
      shouldFocus.current = true;
      return;
    }

    // Build FormData payload
    const formData = new FormData();
    formData.append('employeeId', employeeId.trim());
    formData.append('firstName', firstName.trim());
    formData.append('lastName', lastName.trim());
    
    // Hidden questions are never sent — the server re-derives visibility
    // independently anyway, so this is a courtesy, not the enforcement point.
    const responsesPayload = form.questions.filter(isShown).map((question) => {
      // questionKey lets the server match this answer to its question by
      // identity rather than by wording, which two questions can share.
      const questionKey = questionKeyOf(question);
      const answer = answers[questionKey];
      const isFile = question.type === 'file';
      const val = typeof answer === 'string' ? answer.trim() : answer;

      if (isFile && answer) {
        formData.append(`file_${question._id}`, answer);
        return { question: question.text, questionKey, type: question.type, answer: null }; // File is handled via multer
      } else {
        return { question: question.text, questionKey, type: question.type, answer: val };
      }
    });

    formData.append('responses', JSON.stringify(responsesPayload));

    try {
      await submitResponse(id, formData);
      setDone(true);
    } catch (err) {
      if (err.status === 409) {
        setDuplicateId(employeeId.trim());
        setErrors({ employeeId: t('validation.alreadySubmitted') });
        if (currentPage !== 1) setCurrentPage(1);
        shouldFocus.current = true;
      }
    }
  };

  if (isLoading && !form) {
    return <PageShell title="Loading..."><p>Loading form...</p></PageShell>;
  }

  if (!form) {
    return <InvalidLinkPage />;
  }

  if (form.endDate) {
    const endOfDay = new Date(form.endDate);
    endOfDay.setHours(0, 0, 0, 0);
    if (new Date() >= endOfDay) {
      return (
        <PageShell title={form.title}>
          <div className="success" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <h2 className="success__title">{t('respond.notOpenTitleGeneric') || 'This form is closed'}</h2>
            <p className="success__body">{t('respond.notOpenAfterGeneric', { date: new Date(form.endDate).toLocaleDateString() }) || `Entries closed on ${new Date(form.endDate).toLocaleDateString()}.`}</p>
          </div>
        </PageShell>
      );
    }
  }

  if (done) {
    return (
      <PageShell title={form.title}>
        <div className="success">
          <div className="success__badge" aria-hidden="true">✓</div>
          <h2 className="success__title">{t('respond.successTitle')}</h2>
          <p className="success__body">{t('respond.successBody', { title: form.title })}</p>
        </div>
      </PageShell>
    );
  }

  // Determine which field should get focus on error
  const firstErrorKey = Object.keys(errors)[0];

  const visibleQuestions = form.questions.filter(isShown);
  const currentPageQuestions = visibleQuestions.filter(
    (q) => (q.pageNumber || 1) === currentPage,
  );
  const visiblePageNumber = visiblePages.indexOf(currentPage) + 1;

  const currentPageMeta = form.pages?.find((p) => p.pageNumber === currentPage);

  const customBgStyle = form.backgroundImage
    ? {
        backgroundImage: `url(${form.backgroundImage.startsWith('blob:') || form.backgroundImage.startsWith('http') ? form.backgroundImage : `${SERVER_URL}${form.backgroundImage}`})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
        backgroundAttachment: 'fixed',
        minHeight: '100vh',
      }
    : undefined;

  return (
    <div style={customBgStyle} className={form.backgroundImage ? 'form-custom-bg-wrapper' : ''}>
      <PageShell title={form.title} subtitle={form.description || undefined}>

        {form.imageBanner && (
          <div style={{ marginBottom: '2rem' }}>
            <img 
              src={`${SERVER_URL}${form.imageBanner}`} 
              alt="Form Banner" 
              style={{ width: '100%', maxHeight: '300px', objectFit: 'cover', borderRadius: '8px' }} 
            />
          </div>
        )}

        {/* Multi-page Stepper Header — counts visible pages only, so a fully
            hidden page never shows up as a step. */}
        {visiblePages.length > 1 && (
          <div className="form-stepper">
            <div className="form-stepper__header">
              <span className="form-stepper__label">
                {t('respond.pageOf', { current: visiblePageNumber, total: visiblePages.length }) || `Page ${visiblePageNumber} of ${visiblePages.length}`}
              </span>
              {currentPageMeta?.title && (
                <span className="form-stepper__page-title">— {currentPageMeta.title}</span>
              )}
            </div>
            <div className="form-stepper__track">
              <div
                className="form-stepper__fill"
                style={{ width: `${(visiblePageNumber / visiblePages.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        {currentPageMeta?.description && (
          <p className="page-section-desc" style={{ color: '#4b5563', fontStyle: 'italic', marginBottom: '1.25rem' }}>
            {currentPageMeta.description}
          </p>
        )}

        <form onSubmit={isLastVisiblePage ? handleSubmit : handleNextPage} noValidate encType="multipart/form-data">
          {Object.keys(errors).length > 0 && (
            <div className="form-alert" role="alert">{t('validation.fixHighlighted')}</div>
          )}
          {storeError && <div className="form-alert" role="alert">{storeError}</div>}

          {/* User details on page 1 */}
          {currentPage === 1 && (
            <FormSection title={t('respond.yourDetails') || 'Your Details'}>
              <TextField
                ref={firstErrorKey === 'employeeId' ? firstInvalidRef : undefined}
                label={`${t('respond.employeeId') || 'Employee ID'} *`}
                value={employeeId}
                error={errors.employeeId}
                onChange={handleEmployeeIdChange}
                onBlur={handleEmployeeIdBlur}
                dir="auto"
              />
              <TextField
                ref={firstErrorKey === 'firstName' ? firstInvalidRef : undefined}
                label={`${t('respond.firstName') || 'First Name'} *`}
                placeholder={t('respond.firstNamePlaceholder') || 'Enter your first name'}
                value={firstName}
                error={errors.firstName}
                onChange={(e) => setFirstName(e.target.value)}
                dir="auto"
              />
              <TextField
                ref={firstErrorKey === 'lastName' ? firstInvalidRef : undefined}
                label={`${t('respond.lastName') || 'Last Name'} *`}
                placeholder={t('respond.lastNamePlaceholder') || 'Enter your last name'}
                value={lastName}
                error={errors.lastName}
                onChange={(e) => setLastName(e.target.value)}
                dir="auto"
              />
            </FormSection>
          )}

          {/* Questions belonging to the current page — counter runs over
              visible questions only, so it never counts a hidden one. */}
          {currentPageQuestions.map((question) => {
            const key = questionKeyOf(question);
            const visibleIndex = visibleQuestions.findIndex((q) => q._id === question._id);
            return (
              <FormSection key={question._id}>
                <p className="respond__counter">
                  {t('respond.questionOf', { number: visibleIndex + 1, total: visibleQuestions.length })}
                </p>
                <QuestionField
                  question={question}
                  error={errors[key]}
                  value={answers[key]}
                  onChange={(val) => setAnswer(key, val)}
                  inputRef={key === firstErrorKey ? firstInvalidRef : undefined}
                />
              </FormSection>
            );
          })}

          {/* Navigation Controls */}
          <div className="form-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
            {visiblePages.indexOf(currentPage) > 0 ? (
              <Button type="button" variant="ghost" onClick={handlePrevPage}>
                ← {t('respond.prevPage') || 'Previous'}
              </Button>
            ) : <div />}

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {!isLastVisiblePage ? (
                <Button type="button" onClick={handleNextPage}>
                  {t('respond.nextPage') || 'Next'} →
                </Button>
              ) : (
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? (t('respond.submitting') || 'Submitting...') : t('respond.submit')}
                </Button>
              )}
            </div>
          </div>
        </form>
      </PageShell>
    </div>
  );
}


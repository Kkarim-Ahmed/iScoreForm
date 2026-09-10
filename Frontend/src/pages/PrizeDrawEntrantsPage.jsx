import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/form/Button';
import TextField from '../components/form/TextField';
import PageShell from '../components/layout/PageShell';
import { useLanguage } from '../i18n/LanguageContext';
import { usePrizeDrawStore } from '../store/prizeDraw.store';

const PAGE_SIZE = 20;

/**
 * The setup half of a prize draw: add names one by one or import them from
 * Excel, search the entrant list, and manage who is eligible to win. The
 * wheel itself lives on its own screen (PrizeDrawDashboardPage) — separating
 * the two means adding names never fights the wheel for screen space, and
 * opening the wheel never has to scroll past a spreadsheet importer first.
 */
export default function PrizeDrawEntrantsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Manual entry form state
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [manualLoading, setManualLoading] = useState(false);
  const [manualSuccess, setManualSuccess] = useState(null);
  const [manualError, setManualError] = useState(null);
  const nameInputRef = useRef(null);

  // Bulk paste state
  const [bulkText, setBulkText] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkSuccess, setBulkSuccess] = useState(null);
  const [bulkError, setBulkError] = useState(null);

  // Excel import state
  const [excelLoading, setExcelLoading] = useState(false);
  const [excelSuccess, setExcelSuccess] = useState(null);
  const [excelError, setExcelError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Delete entrant confirmation state
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    activeItem: draw,
    entriesData,
    isLoading,
    error,
    fetchPrizeDrawById,
    listEntries,
    addManualEntry,
    deleteEntry,
    toggleEntryBlock,
    uploadExcelEntries,
    downloadTemplate,
    bulkPasteNames,
  } = usePrizeDrawStore();

  const [togglingEntryId, setTogglingEntryId] = useState(null);

  useEffect(() => {
    fetchPrizeDrawById(id).catch(() => {});
    return () => {
      usePrizeDrawStore.getState().clearEntries();
    };
  }, [id, fetchPrizeDrawById]);

  useEffect(() => {
    listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined }).catch(() => {});
  }, [id, page, appliedSearch, listEntries]);

  const applySearch = (event) => {
    event.preventDefault();
    setAppliedSearch(search.trim());
    setPage(1);
  };

  const clearSearch = () => {
    setSearch('');
    setAppliedSearch('');
    setPage(1);
  };

  const handleAddManualEntry = async (event) => {
    event.preventDefault();
    if (!name.trim()) return;

    setManualError(null);
    setManualSuccess(null);
    setManualLoading(true);

    try {
      await addManualEntry(id, {
        name: name.trim(),
        employeeId: employeeId.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      });

      const addedName = name.trim();
      setName('');
      setEmployeeId('');
      setEmail('');
      setPhone('');
      setManualSuccess(t('prizeDashboard.addedSuccess', { name: addedName }));

      // Refresh entries list to show the new addition
      await listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined });

      // Automatically keep focus on name input for rapid consecutive entries
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 50);
    } catch (err) {
      setManualError(err.message);
    } finally {
      setManualLoading(false);
    }
  };

  const handleBulkPaste = async (event) => {
    event.preventDefault();
    const trimmed = bulkText.trim();
    if (!trimmed) {
      setBulkError(t('prizeDashboard.bulkPasteEmpty'));
      return;
    }

    setBulkError(null);
    setBulkSuccess(null);
    setBulkLoading(true);

    try {
      const result = await bulkPasteNames(id, trimmed);
      const added = result?.addedCount || 0;
      const skipped = result?.skippedCount || 0;

      if (skipped > 0) {
        setBulkSuccess(t('prizeDashboard.bulkPastePartial', { count: added, skipped }));
      } else {
        setBulkSuccess(t('prizeDashboard.bulkPasteSuccess', { count: added }));
      }

      setBulkText('');

      // Refresh entries list
      await listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined });
    } catch (err) {
      setBulkError(err.message);
    } finally {
      setBulkLoading(false);
    }
  };

  // Count non-empty lines for the live preview counter
  const bulkLineCount = bulkText
    ? bulkText.split(/\r?\n|\r/).filter((line) => line.trim()).length
    : 0;

  const handleDeleteEntry = async () => {
    if (!confirmDeleteEntry) return;
    setDeleting(true);
    try {
      await deleteEntry(id, confirmDeleteEntry._id);
      setConfirmDeleteEntry(null);
      await listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined });
    } catch (err) {
      setManualError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleBlock = async (entry) => {
    if (togglingEntryId || isEntryWinner(entry._id)) return;
    setTogglingEntryId(entry._id);
    try {
      await toggleEntryBlock(id, entry._id);
      await listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined });
    } catch (err) {
      setManualError(err.message || 'Failed to update participant eligibility.');
    } finally {
      setTogglingEntryId(null);
    }
  };

  const handleFileSelect = async (file) => {
    if (!file) return;
    setExcelError(null);
    setExcelSuccess(null);
    setExcelLoading(true);

    try {
      const result = await uploadExcelEntries(id, file);
      const added = result?.addedCount || 0;
      const skipped = result?.skippedCount || 0;
      if (skipped > 0) {
        setExcelSuccess(t('prizeDashboard.excelImportPartial', { count: added, skipped }));
      } else {
        setExcelSuccess(t('prizeDashboard.excelImportSuccess', { count: added, filename: file.name }));
      }
      await listEntries(id, { page, limit: PAGE_SIZE, search: appliedSearch || undefined });
    } catch (err) {
      setExcelError(err.message || 'Failed to import Excel file.');
    } finally {
      setExcelLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDownloadTemplate = () => {
    downloadTemplate(id).catch(() => {});
  };

  if (isLoading && !draw) {
    return (
      <PageShell title={t('prizeDashboard.title')} showToggle showLogout>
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

  const entries = entriesData?.items || [];
  const total = entriesData?.total ?? 0;
  const totalPages = entriesData?.totalPages || Math.ceil(total / PAGE_SIZE) || 1;
  const isGated = draw?.entryMethod === 'questionnaire';
  const isManualDraw = draw?.entryMethod === 'manual';

  const isEntryWinner = (entryId) =>
    (draw?.winners || []).some((winner) => String(winner.entryId) === String(entryId));

  const formatEmployeeId = (empId) =>
    empId && !empId.startsWith('__manual_') ? empId : '—';

  return (
    <PageShell
      title={draw?.title ? t('prizeDashboard.titleFor', { title: draw.title }) : t('prizeDashboard.title')}
      subtitle={draw?.prizeDetails || undefined}
      showToggle
      showLogout
    >
      <div className="dashboard__bar">
        <Button variant="ghost" onClick={() => navigate('/')}>
          {t('prizeDashboard.back')}
        </Button>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="dashboard__stat">
            <span className="dashboard__stat-value">{total}</span>
            <span className="dashboard__stat-label">{t('prizeDashboard.totalEntries')}</span>
          </div>
          <Button variant="secondary" onClick={() => navigate(`/prize-dashboard/${id}`)}>
            {t('prizeDashboard.openWheel')}
          </Button>
        </div>
      </div>

      {isManualDraw && (
        <p className="dashboard__note">
          {t('prizeDashboard.manualModeNotice')}
        </p>
      )}

      {isGated && (
        <p className="dashboard__note">
          {draw?.questionnaire?.title
            ? t('prizeDashboard.gatedBy', { title: draw.questionnaire.title })
            : t('prizeDashboard.gatedGeneric')}
        </p>
      )}

      {/* Manual Name Entry Section */}
      <section className="manual-add">
        <header className="manual-add__header">
          <h3 className="manual-add__title">{t('prizeDashboard.manualAddTitle')}</h3>
          <p className="manual-add__hint">{t('prizeDashboard.manualAddHint')}</p>
        </header>

        {manualError && (
          <div className="form-alert" role="alert">
            {manualError}
          </div>
        )}

        {manualSuccess && (
          <div className="manual-add__alert--success" role="status">
            <span>{manualSuccess}</span>
            <Button variant="ghost" className="btn--sm" onClick={() => setManualSuccess(null)}>
              ✕
            </Button>
          </div>
        )}

        <form onSubmit={handleAddManualEntry} noValidate style={{ marginBlockStart: 'var(--space-3)' }}>
          <div className="manual-add__row">
            <TextField
              ref={nameInputRef}
              label={t('prizeDashboard.colName')}
              placeholder={t('prizeDashboard.fullNamePlaceholder')}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (manualError) setManualError(null);
              }}
              dir="auto"
              maxLength={120}
              required
            />
            <div className="manual-add__actions">
              <Button type="submit" disabled={manualLoading || !name.trim()}>
                {manualLoading ? t('prizeDashboard.addingName') : t('prizeDashboard.addNameSubmit')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowOptional((current) => !current)}
              >
                {showOptional
                  ? t('prizeDashboard.hideOptional')
                  : t('prizeDashboard.showOptional')}
              </Button>
            </div>
          </div>

          {showOptional && (
            <div className="manual-add__optional-grid">
              <TextField
                label={t('prizeDashboard.colEmployeeId')}
                placeholder={t('prizeDashboard.employeeIdPlaceholder')}
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                dir="auto"
                maxLength={60}
              />
              <TextField
                label={t('prizeDashboard.colEmail')}
                placeholder={t('prizeDashboard.emailPlaceholder')}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={160}
              />
              <TextField
                label={t('prizeDashboard.colPhone')}
                placeholder={t('prizeDashboard.phonePlaceholder')}
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={40}
              />
            </div>
          )}
        </form>
      </section>

      {/* Bulk Paste Names Section */}
      <section className="manual-add bulk-paste">
        <header className="manual-add__header">
          <h3 className="manual-add__title">📋 {t('prizeDashboard.bulkPasteTitle')}</h3>
          <p className="manual-add__hint">{t('prizeDashboard.bulkPasteHint')}</p>
        </header>

        {bulkError && (
          <div className="form-alert" role="alert" style={{ marginBlockStart: 'var(--space-2)' }}>
            {bulkError}
          </div>
        )}

        {bulkSuccess && (
          <div className="manual-add__alert--success" role="status" style={{ marginBlockStart: 'var(--space-2)' }}>
            <span>{bulkSuccess}</span>
            <Button variant="ghost" className="btn--sm" onClick={() => setBulkSuccess(null)}>
              ✕
            </Button>
          </div>
        )}

        <form onSubmit={handleBulkPaste} noValidate style={{ marginBlockStart: 'var(--space-3)' }}>
          <div className="bulk-paste__textarea-wrapper">
            <textarea
              className="bulk-paste__textarea"
              placeholder={t('prizeDashboard.bulkPastePlaceholder')}
              value={bulkText}
              onChange={(event) => {
                setBulkText(event.target.value);
                if (bulkError) setBulkError(null);
              }}
              dir="auto"
              rows={6}
            />
            {bulkLineCount > 0 && (
              <span className="bulk-paste__count">
                {bulkLineCount} {bulkLineCount === 1 ? 'name' : 'names'}
              </span>
            )}
          </div>
          <div className="bulk-paste__actions">
            <Button type="submit" disabled={bulkLoading || !bulkText.trim()}>
              {bulkLoading ? t('prizeDashboard.bulkPasteAdding') : t('prizeDashboard.bulkPasteSubmit')}
            </Button>
            {bulkText.trim() && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setBulkText('');
                  setBulkError(null);
                  setBulkSuccess(null);
                }}
              >
                ✕
              </Button>
            )}
          </div>
        </form>
      </section>

      {/* Excel Bulk Upload Section */}
      <section className="manual-add excel-import">
        <header
          className="manual-add__header"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div>
            <h3 className="manual-add__title">{t('prizeDashboard.excelImportTitle')}</h3>
            <p className="manual-add__hint">{t('prizeDashboard.excelImportHint')}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="btn--sm"
            onClick={handleDownloadTemplate}
            style={{ fontSize: '0.85rem' }}
          >
            📊 {t('prizeDashboard.downloadTemplate')}
          </Button>
        </header>

        {excelError && (
          <div className="form-alert" role="alert" style={{ marginBlockStart: 'var(--space-2)' }}>
            {excelError}
          </div>
        )}

        {excelSuccess && (
          <div className="manual-add__alert--success" role="status" style={{ marginBlockStart: 'var(--space-2)' }}>
            <span>{excelSuccess}</span>
            <Button variant="ghost" className="btn--sm" onClick={() => setExcelSuccess(null)}>
              ✕
            </Button>
          </div>
        )}

        <div
          className={`excel-dropzone ${isDragging ? 'excel-dropzone--active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            accept=".xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
            style={{ display: 'none' }}
          />
          <div className="excel-dropzone__content">
            <span className="excel-dropzone__icon" aria-hidden="true">
              📁
            </span>
            <div>
              <span className="excel-dropzone__btn-text">
                {excelLoading ? t('prizeDashboard.uploadingExcel') : t('prizeDashboard.excelUploadBtn')}
              </span>
              <p className="excel-dropzone__hint">{t('prizeDashboard.excelDropHint')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter and Search Section */}
      <form className="dashboard__filters" onSubmit={applySearch}>

        <TextField
          label={t('prizeDashboard.search')}
          placeholder={t('prizeDashboard.searchPlaceholder')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          dir="auto"
        />
        <div className="dashboard__filter-actions">
          <Button type="submit">{t('prizeDashboard.searchSubmit')}</Button>
          <Button type="button" variant="ghost" onClick={clearSearch}>
            {t('prizeDashboard.clear')}
          </Button>
        </div>
      </form>

      {/* Entrants Data Table */}
      <div className="data-table__wrapper">
        {isLoading && !entriesData ? (
          <p>{t('prizeDashboard.loading')}</p>
        ) : entries.length === 0 ? (
          <p>{appliedSearch ? t('prizeDashboard.noMatches') : t('prizeDashboard.noEntries')}</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('prizeDashboard.colName')}</th>
                <th>{t('prizeDashboard.colEmployeeId')}</th>
                <th>{t('prizeDashboard.colEmail')}</th>
                <th>{t('prizeDashboard.colPhone')}</th>
                <th>{t('prizeDashboard.colDate')}</th>
                {isGated && <th>{t('prizeDashboard.colQuestionnaire')}</th>}
                <th>{t('prizeDashboard.colEligibility')}</th>
                <th>{t('prizeDashboard.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const won = isEntryWinner(entry._id);
                const isBlocked = Boolean(entry.isBlocked);
                return (
                  <tr key={entry._id}>
                    <td className="data-table__strong" dir="auto">
                      {entry.name}
                    </td>
                    <td dir="auto">{formatEmployeeId(entry.employeeId)}</td>
                    <td>{entry.email || '—'}</td>
                    <td>{entry.phone || '—'}</td>
                    <td>{new Date(entry.createdAt).toLocaleDateString()}</td>
                    {isGated && (
                      <td>
                        {entry.questionnaireResponseId
                          ? t('prizeDashboard.answered')
                          : t('prizeDashboard.notAnswered')}
                      </td>
                    )}
                    <td>
                      {won ? (
                        <span className="badge badge--winner" title={t('prizeDashboard.cannotExcludeWinner')}>
                          🏆 {t('draw.winnerLabel')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={`eligibility-btn ${isBlocked ? 'eligibility-btn--blocked' : 'eligibility-btn--eligible'}`}
                          onClick={() => handleToggleBlock(entry)}
                          disabled={togglingEntryId === entry._id}
                          title={isBlocked ? t('prizeDashboard.toggleToInclude') : t('prizeDashboard.toggleToExclude')}
                          aria-label={isBlocked ? t('prizeDashboard.excludedFromWinning') : t('prizeDashboard.canWin')}
                        >
                          <span className="eligibility-btn__indicator" />
                          <span>
                            {isBlocked ? t('prizeDashboard.excludedFromWinning') : t('prizeDashboard.canWin')}
                          </span>
                        </button>
                      )}
                    </td>
                    <td>
                      <Button
                        variant="danger-ghost"
                        className="btn--sm"
                        disabled={won}
                        onClick={() => setConfirmDeleteEntry(entry)}
                        title={won ? t('prizeDashboard.cannotDeleteWinner') : t('prizeDashboard.deleteEntry')}
                      >
                        {t('prizeDashboard.deleteEntry')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>

          </table>
        )}
      </div>

      {isGated && draw?.questionnaireId && entries.length > 0 && (
        <Button
          variant="secondary"
          onClick={() => navigate(`/responses/${draw.questionnaireId}`)}
        >
          {t('prizeDashboard.viewAnswers')}
        </Button>
      )}

      {totalPages > 1 && (
        <div className="dashboard__pager">
          <Button disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
            {t('formsList.previous')}
          </Button>
          <span>{t('formsList.pageInfo', { page, totalPages })}</span>
          <Button disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
            {t('formsList.next')}
          </Button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteEntry && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-entry-title">
          <div className="modal__panel">
            <h3 className="modal__title" id="delete-entry-title">
              {t('prizeDashboard.deleteModalTitle')}
            </h3>
            <p className="modal__body">
              {t('prizeDashboard.deleteConfirm', { name: confirmDeleteEntry.name })}
            </p>
            <div className="modal__actions">
              <Button variant="ghost" onClick={() => setConfirmDeleteEntry(null)} disabled={deleting}>
                {t('prizeDashboard.deleteCancel')}
              </Button>
              <Button variant="danger-ghost" onClick={handleDeleteEntry} disabled={deleting}>
                {deleting ? t('prizeDashboard.deletingEntry') : t('prizeDashboard.deleteEntry')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

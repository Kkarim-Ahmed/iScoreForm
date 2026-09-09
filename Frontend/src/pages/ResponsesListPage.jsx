import { useEffect, useState } from 'react';
import Button from '../components/form/Button';
import TextField from '../components/form/TextField';
import PageShell from '../components/layout/PageShell';
import { useQuestionnaireStore } from '../store/questionnaire.store';
import { useLanguage } from '../i18n/LanguageContext';
import axiosClient from '../api/axiosClient';
import { exportQuestionnaireResponses } from '../api/questionnaire.api';
import { useParams, useNavigate } from 'react-router-dom';

export default function ResponsesListPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [employeeId, setEmployeeId] = useState('');
  const [fileName, setFileName] = useState('');
  const [appliedEmployeeId, setAppliedEmployeeId] = useState('');
  const [appliedFileName, setAppliedFileName] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  
  const { activeItem: form, responsesData, isLoading, error, fetchQuestionnaireById, listResponses } = useQuestionnaireStore();

  useEffect(() => {
    fetchQuestionnaireById(id);
  }, [id, fetchQuestionnaireById]);

  useEffect(() => {
    listResponses(id, { page, limit: 10, employeeId: appliedEmployeeId, fileName: appliedFileName });
  }, [id, page, appliedEmployeeId, appliedFileName, listResponses]);

  const handleFilter = (e) => {
    e.preventDefault();
    setAppliedEmployeeId(employeeId);
    setAppliedFileName(fileName);
    setPage(1); // Reset to first page on filter change
  };

  const clearFilters = () => {
    setEmployeeId('');
    setFileName('');
    setAppliedEmployeeId('');
    setAppliedFileName('');
    setPage(1);
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const blob = await exportQuestionnaireResponses(id);
      const blobUrl = window.URL.createObjectURL(new Blob([blob], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `iScore_${form?.title || 'Responses'}_${new Date().toISOString().slice(0, 10)}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      alert(err.message || 'Failed to export responses');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading && !responsesData) {
    return <PageShell title="Loading Responses..." showLogout><p>Loading...</p></PageShell>;
  }

  if (error) {
    return <PageShell title="Error" showLogout><div className="form-alert">{error}</div></PageShell>;
  }

  return (
    <PageShell 
      title={`Responses: ${form?.title || 'Loading...'}`} 
      showLogout
    >
      <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Button variant="ghost" onClick={() => navigate('/')}>
          &larr; Back to My Forms
        </Button>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button 
            variant="primary"
            disabled={isExporting}
            onClick={handleExportExcel}
          >
            {isExporting ? 'Exporting...' : (t('formsList.exportExcel') || '📊 Export to Excel')}
          </Button>
          <Button 
            variant="secondary"
            onClick={async () => {
              try {
                const url = `/questionnaires/${id}/responses/files/download-all`;
                const res = await axiosClient.get(url, { responseType: 'blob' });
                const blobUrl = window.URL.createObjectURL(new Blob([res], { type: 'application/zip' }));
                const link = document.createElement('a');
                link.href = blobUrl;
                link.setAttribute('download', `all_responses_${id}.zip`);
                document.body.appendChild(link);
                link.click();
                link.parentNode.removeChild(link);
                window.URL.revokeObjectURL(blobUrl);
              } catch (err) {
                alert(err.message);
              }
            }}
          >
            Download All Files (ZIP)
          </Button>
        </div>
      </div>
      <div className="responses-filters" style={{ marginBottom: '2rem', padding: '1rem', background: '#f5f5f5', borderRadius: '8px' }}>
        <form onSubmit={handleFilter} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
          <TextField
            label="Filter by Employee ID"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          />
          <TextField
            label="Filter by File Name"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
          />
          <div style={{ paddingBottom: '0.5rem', display: 'flex', gap: '0.5rem' }}>
            <Button type="submit">Search</Button>
            <Button type="button" variant="ghost" onClick={clearFilters}>Clear Filters</Button>
          </div>
        </form>
      </div>

      <div className="responses-table-wrapper" style={{ overflowX: 'auto' }}>
        {responsesData?.items?.length === 0 ? (
          <p>No responses found.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #ddd' }}>
                <th style={{ padding: '0.75rem' }}>Date</th>
                <th style={{ padding: '0.75rem' }}>Employee ID</th>
                <th style={{ padding: '0.75rem' }}>First Name</th>
                <th style={{ padding: '0.75rem' }}>Last Name</th>
                <th style={{ padding: '0.75rem' }}>Answers</th>
              </tr>
            </thead>
            <tbody>
              {responsesData?.items?.map((response) => (
                <tr key={response._id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '0.75rem', verticalAlign: 'top' }}>
                    {new Date(response.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '0.75rem', verticalAlign: 'top' }}>{response.employeeId}</td>
                  <td style={{ padding: '0.75rem', verticalAlign: 'top' }}>{response.firstName || '—'}</td>
                  <td style={{ padding: '0.75rem', verticalAlign: 'top' }}>{response.lastName || '—'}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                      {response.responses.map((ans, i) => (
                        <li key={i} style={{ marginBottom: '0.5rem' }}>
                          <strong>{ans.question}:</strong>{' '}
                          {ans.type === 'file' && ans.answer ? (
                            <Button 
                              variant="ghost"
                              onClick={async () => {
                                try {
                                  const url = `/questionnaires/${id}/responses/${response._id}/files/${ans.answer.storedName}/download`;
                                  const res = await axiosClient.get(url, { responseType: 'blob' });
                                  const blobUrl = window.URL.createObjectURL(new Blob([res]));
                                  const link = document.createElement('a');
                                  link.href = blobUrl;
                                  link.setAttribute('download', ans.answer.storedName);
                                  document.body.appendChild(link);
                                  link.click();
                                  link.parentNode.removeChild(link);
                                } catch (err) {
                                  alert('Failed to download file: ' + err.message);
                                }
                              }}
                              style={{ padding: '0', color: '#0056b3', textDecoration: 'underline' }}
                            >
                              Download {ans.answer.storedName}
                            </Button>
                          ) : (
                            <span dir="auto">{String(ans.answer)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {responsesData && responsesData.totalPages > 1 && (
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginTop: '2rem' }}>
          <Button 
            disabled={page === 1} 
            onClick={() => setPage(p => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span>Page {responsesData.page} of {responsesData.totalPages || Math.ceil(responsesData.total / responsesData.limit)}</span>
          <Button 
            disabled={page >= Math.ceil(responsesData.total / responsesData.limit)} 
            onClick={() => setPage(p => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </PageShell>
  );
}

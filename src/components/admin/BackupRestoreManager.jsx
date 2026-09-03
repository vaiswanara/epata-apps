import React, { useState } from 'react';
import { DownloadCloud, UploadCloud, CheckCircle, AlertTriangle, FileText, Database, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

export function BackupRestoreManager({ chapters, masterData, onRefresh, showFeedback }) {
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsedBackup, setParsedBackup] = useState(null);
  const [parseError, setParseError] = useState('');

  // 1. Download Full System Backup
  const handleDownloadBackup = async () => {
    setDownloading(true);
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `epata_full_backup_${dateStr}.json`;

      // Method A: Direct server attachment download with Content-Disposition (guaranteed .json extension)
      const downloadUrl = api.getBackupDownloadUrl();
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = downloadUrl;
      a.setAttribute('download', filename);
      a.download = filename;
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        try {
          document.body.removeChild(a);
        } catch {}
        setDownloading(false);
      }, 1200);

      showFeedback('Full backup (.json) downloaded successfully!');
    } catch (err) {
      // Method B: Client-side Blob Fallback with 4000ms delayed revoke
      try {
        const backupData = await api.getFullBackup();
        const jsonString = JSON.stringify(backupData, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        const dateStr = new Date().toISOString().slice(0, 10);
        const filename = `epata_full_backup_${dateStr}.json`;
        a.setAttribute('download', filename);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
          try {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
          } catch {}
        }, 4000);

        showFeedback('Full backup (.json) downloaded successfully!');
      } catch (blobErr) {
        showFeedback(blobErr.message || 'Failed to download backup.', 'error');
      } finally {
        setDownloading(false);
      }
    }
  };

  // 2. Handle File Selection for Restore
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setParseError('');
    setParsedBackup(null);
    setSelectedFile(file || null);

    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (!json || typeof json !== 'object') {
          throw new Error('File does not contain valid JSON.');
        }

        const chapCount = Array.isArray(json.chapters) ? json.chapters.length : (Array.isArray(json) ? json.length : 0);
        const master = json.master_data || {};

        if (chapCount === 0 && !json.master_data) {
          throw new Error('Invalid E-Pata backup structure: No chapters or master data found.');
        }

        // Normalize payload if old flat array or new full backup
        const normalized = {
          chapters: Array.isArray(json.chapters) ? json.chapters : (Array.isArray(json) ? json : []),
          master_data: json.master_data || null,
          exported_at: json.exported_at || json.date || 'Unknown date',
          version: json.version || '1.0'
        };

        setParsedBackup(normalized);
      } catch (err) {
        setParseError(err.message || 'Invalid JSON backup file.');
        setParsedBackup(null);
      }
    };
    reader.readAsText(file);
  };

  // 3. Execute Restore
  const handleExecuteRestore = async () => {
    if (!parsedBackup) return;

    const chapCount = parsedBackup.chapters.length;
    const confirmMsg = `Are you sure you want to RESTORE ${chapCount} chapters and master metadata?\n\nThis will update your database. (A safety pre-restore backup will be created automatically).`;
    
    if (!window.confirm(confirmMsg)) return;

    setRestoring(true);
    try {
      const res = await api.restoreFullBackup({
        chapters: parsedBackup.chapters,
        master_data: parsedBackup.master_data
      });

      showFeedback(res.message || 'Backup restored successfully!');
      setSelectedFile(null);
      setParsedBackup(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to restore backup.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div style={{ padding: '1.75rem', maxWidth: 960, margin: '0 auto' }}>
      {/* Header Info */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Database size={22} color="#0284c7" />
          <span>One-Click Full Backup & Restore</span>
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0.35rem 0 0' }}>
          Securely export your entire database (Chapters, Languages, Subjects, Batches) or restore from an existing backup file.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {/* Section 1: Backup (Export) */}
        <div style={{
          background: 'var(--bg-surface)',
          borderRadius: '18px',
          border: '1px solid var(--border-color)',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(2, 132, 199, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <DownloadCloud size={22} color="#0284c7" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Export Backup</h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Save current database to JSON</span>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Downloads a unified snapshot containing all chapters, video links, external resources, languages, subjects, and batches.
            </p>

            {/* Current Stats Summary */}
            <div style={{
              background: 'var(--bg-app)',
              padding: '0.9rem',
              borderRadius: '12px',
              border: '1px solid var(--border-subtle)',
              marginBottom: '1.5rem',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.65rem',
              fontSize: '0.82rem'
            }}>
              <div><strong>Chapters:</strong> {chapters?.length || 0}</div>
              <div><strong>Languages:</strong> {masterData?.languages?.length || 0}</div>
              <div><strong>Subjects:</strong> {masterData?.subjects?.length || 0}</div>
              <div><strong>Batches:</strong> {masterData?.batches?.length || 0}</div>
            </div>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={handleDownloadBackup}
            disabled={downloading}
            style={{ width: '100%', padding: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            <DownloadCloud size={18} />
            <span>{downloading ? 'Preparing Backup...' : 'Download Full Backup (.json)'}</span>
          </button>
        </div>

        {/* Section 2: Restore (Import) */}
        <div style={{
          background: 'var(--bg-surface)',
          borderRadius: '18px',
          border: '1px solid var(--border-color)',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(22, 163, 74, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <UploadCloud size={22} color="#16a34a" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Restore Backup</h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Upload and restore JSON file</span>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1rem' }}>
              Select an <code>epata_full_backup_*.json</code> file to restore chapters and master settings.
            </p>

            {/* File Input */}
            <div style={{ marginBottom: '1rem' }}>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                style={{
                  width: '100%',
                  fontSize: '0.82rem',
                  padding: '0.65rem',
                  background: 'var(--bg-app)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: '10px'
                }}
              />
            </div>

            {/* Error Display */}
            {parseError && (
              <div style={{
                background: 'rgba(217, 48, 37, 0.08)',
                color: '#d93025',
                border: '1px solid rgba(217, 48, 37, 0.25)',
                padding: '0.75rem',
                borderRadius: '10px',
                fontSize: '0.82rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <AlertTriangle size={16} />
                <span>{parseError}</span>
              </div>
            )}

            {/* Preview Box */}
            {parsedBackup && (
              <div style={{
                background: 'rgba(22, 163, 74, 0.06)',
                border: '1px solid rgba(22, 163, 74, 0.25)',
                padding: '0.9rem',
                borderRadius: '12px',
                marginBottom: '1rem',
                fontSize: '0.82rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#16a34a', fontWeight: 700, marginBottom: '0.4rem' }}>
                  <CheckCircle size={16} />
                  <span>Valid Backup File Detected</span>
                </div>
                <div><strong>Exported:</strong> {parsedBackup.exported_at}</div>
                <div><strong>Chapters to Restore:</strong> {parsedBackup.chapters.length}</div>
                {parsedBackup.master_data && (
                  <div><strong>Master Data:</strong> Included (Languages, Subjects, Batches)</div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={handleExecuteRestore}
            disabled={!parsedBackup || restoring}
            style={{
              width: '100%',
              padding: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              background: parsedBackup ? '#16a34a' : undefined,
              borderColor: parsedBackup ? '#16a34a' : undefined
            }}
          >
            <RefreshCw size={18} className={restoring ? 'animate-spin' : ''} />
            <span>{restoring ? 'Restoring Database...' : 'Confirm & Restore Data'}</span>
          </button>
        </div>
      </div>

      {/* Section 3: Spreadsheet Tools (CSV Export & Import) */}
      <div style={{
        marginTop: '1.75rem',
        background: 'var(--bg-surface)',
        borderRadius: '18px',
        border: '1px solid var(--border-color)',
        padding: '1.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(30, 142, 62, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <FileText size={22} color="#16a34a" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Spreadsheet Tools (CSV Export & Import)</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Manage chapters and live class schedules via Excel/CSV spreadsheets</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
          {/* Chapters CSV Card */}
          <div style={{
            background: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '14px',
            padding: '1.15rem'
          }}>
            <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>Chapters Spreadsheet</h4>
            <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Export all {chapters?.length || 0} chapters to CSV, or batch import a spreadsheet of new study notes.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <a
                href={typeof api.getExportUrl === 'function' ? api.getExportUrl() : './api/export.php'}
                download="epata_chapters.csv"
                className="btn-secondary"
                style={{ flex: 1, minWidth: 120, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.75rem', textDecoration: 'none' }}
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>Export CSV</span>
              </a>
              <label className="btn-secondary" style={{ flex: 1, minWidth: 120, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.75rem', cursor: 'pointer', margin: 0 }}>
                <UploadCloud size={14} style={{ marginRight: 4 }} />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      showFeedback('Importing chapters CSV...');
                      const res = await api.importCsv(file);
                      showFeedback(res.message || 'Chapters imported successfully!');
                      if (onRefresh) await onRefresh();
                    } catch (err) {
                      showFeedback(err.message || 'Failed to import CSV.', 'error');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Live Classes CSV Card */}
          <div style={{
            background: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '14px',
            padding: '1.15rem'
          }}>
            <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>Live Classes Schedule CSV</h4>
            <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Export weekly live schedules or import a calendar of Google Meet & YouTube Live sessions.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <a
                href={typeof api.getLiveClassesExportUrl === 'function' ? api.getLiveClassesExportUrl() : './api/live.php?action=export_csv'}
                download="epata_live_classes.csv"
                className="btn-secondary"
                style={{ flex: 1, minWidth: 120, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.75rem', textDecoration: 'none' }}
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>Export CSV</span>
              </a>
              <label className="btn-secondary" style={{ flex: 1, minWidth: 120, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.75rem', cursor: 'pointer', margin: 0 }}>
                <UploadCloud size={14} style={{ marginRight: 4 }} />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      showFeedback('Importing live classes CSV...');
                      const res = await api.importLiveClassesCSV(file);
                      showFeedback(res.message || 'Live classes imported successfully!');
                      if (onRefresh) await onRefresh();
                    } catch (err) {
                      showFeedback(err.message || 'Failed to import live classes CSV.', 'error');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

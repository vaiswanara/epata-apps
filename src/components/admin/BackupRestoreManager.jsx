import React, { useState, useEffect, useMemo } from 'react';
import { DownloadCloud, UploadCloud, CheckCircle, AlertTriangle, FileText, Database, RefreshCw, HelpCircle, Tag, Trash2, ShieldAlert, Lock, X, Eye, ShieldCheck, Check, Search, ChevronDown, ChevronUp, Layers, ArrowRight, Users, GraduationCap } from 'lucide-react';
import { api } from '../../services/api';
import { exportFaqsToCsv, exportFaqsToJson, parseFaqsFile } from '../../utils/faqExportUtils';
import { exportStudentsToCsv, exportStudentsToJson, parseStudentsFile } from '../../utils/studentExportUtils';

function runConsistencyCheck(backup) {
  const issues = [];
  const checks = [];

  const chapters = Array.isArray(backup.chapters) ? backup.chapters : [];
  const master = backup.master_data || {};
  const faqs = Array.isArray(backup.faqs) ? backup.faqs : [];
  const live = Array.isArray(backup.live_classes) ? backup.live_classes : [];
  const messages = Array.isArray(backup.messages) ? backup.messages : [];
  const students = Array.isArray(backup.students) ? backup.students : [];

  // 1. Structure Check
  const summaryParts = [`${chapters.length} chapters`, `${faqs.length} FAQs`, `${live.length} live classes`];
  if (messages.length > 0) summaryParts.push(`${messages.length} messages`);
  if (students.length > 0) summaryParts.push(`${students.length} students`);

  checks.push({
    name: 'Backup Structure',
    status: chapters.length > 0 || faqs.length > 0 || messages.length > 0 || students.length > 0 ? 'pass' : 'warn',
    message: `${summaryParts.join(', ')} found.`
  });

  // 2. Duplicate Chapters Check
  const keySet = new Set();
  let duplicateCount = 0;
  chapters.forEach((c) => {
    const key = `${(c.chapter || '').trim().toLowerCase()}_${(c.language || '').trim().toLowerCase()}_${(c.subject || '').trim().toLowerCase()}_${(c.batch || '').trim().toLowerCase()}`;
    if (keySet.has(key)) {
      duplicateCount++;
    } else {
      keySet.add(key);
    }
  });

  if (duplicateCount > 0) {
    issues.push(`${duplicateCount} duplicate chapter entries in backup file.`);
    checks.push({
      name: 'Key Uniqueness',
      status: 'warn',
      message: `${duplicateCount} duplicates found (will be deduplicated safely).`
    });
  } else {
    checks.push({
      name: 'Key Uniqueness',
      status: 'pass',
      message: 'All chapters have unique scope keys.'
    });
  }

  // 3. Taxonomy Integrity Check
  const languagesInMaster = new Set((master.languages || []).map(l => (l.id || '').toLowerCase()));
  const subjectsInMaster = new Set((master.subjects || []).map(s => (s.id || '').toLowerCase()));
  const batchesInMaster = new Set((master.batches || []).map(b => (b.id || '').toLowerCase()));

  const missingLanguages = new Set();
  const missingSubjects = new Set();
  const missingBatches = new Set();

  chapters.forEach(c => {
    const lang = (c.language || '').trim().toLowerCase();
    const sub = (c.subject || '').trim().toLowerCase();
    const bat = (c.batch || '').trim().toLowerCase();
    if (lang && !languagesInMaster.has(lang)) missingLanguages.add(lang);
    if (sub && !subjectsInMaster.has(sub)) missingSubjects.add(sub);
    if (bat && !batchesInMaster.has(bat)) missingBatches.add(bat);
  });

  if (missingLanguages.size > 0 || missingSubjects.size > 0 || missingBatches.size > 0) {
    const detail = [];
    if (missingLanguages.size > 0) detail.push(`${missingLanguages.size} new languages`);
    if (missingSubjects.size > 0) detail.push(`${missingSubjects.size} new subjects (${Array.from(missingSubjects).join(', ')})`);
    if (missingBatches.size > 0) detail.push(`${missingBatches.size} new batches`);
    checks.push({
      name: 'Taxonomy Consistency',
      status: 'info',
      message: `Taxonomy will auto-sync with: ${detail.join(', ')}.`
    });
  } else {
    checks.push({
      name: 'Taxonomy Consistency',
      status: 'pass',
      message: 'All chapter subjects, batches, and languages match Master Taxonomy.'
    });
  }

  // 4. Missing required fields check
  let missingTitles = 0;
  chapters.forEach(c => {
    if (!c.title || !c.chapter) missingTitles++;
  });
  if (missingTitles > 0) {
    issues.push(`${missingTitles} chapters have missing title or chapter code.`);
    checks.push({
      name: 'Field Validation',
      status: 'warn',
      message: `${missingTitles} chapters have empty title or code.`
    });
  } else {
    checks.push({
      name: 'Field Validation',
      status: 'pass',
      message: 'All chapters have valid codes and titles.'
    });
  }

  return {
    status: issues.length === 0 ? 'passed' : 'warning',
    checks,
    issues
  };
}

export function BackupRestoreManager({ chapters, masterData, faqs = [], liveClasses = [], students = [], onRefresh, showFeedback }) {
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsedBackup, setParsedBackup] = useState(null);
  const [parseError, setParseError] = useState('');

  // Enrolled Students List & Count
  const [enrolledStudentsCount, setEnrolledStudentsCount] = useState(students?.length || 0);
  const [enrolledStudentsList, setEnrolledStudentsList] = useState(students || []);

  useEffect(() => {
    if (students && students.length > 0) {
      setEnrolledStudentsCount(students.length);
      setEnrolledStudentsList(students);
    } else {
      api.getStudents().then(data => {
        if (data?.students) {
          setEnrolledStudentsCount(data.students.length);
          setEnrolledStudentsList(data.students);
        }
      }).catch(() => {});
    }
  }, [students]);

  // Clear Database State
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearStep, setClearStep] = useState(1);
  const [clearPassword, setClearPassword] = useState('');
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState('');

  // Restore Mode & Consistency & Preview States
  const [restoreMode, setRestoreMode] = useState('update'); // 'update' | 'overwrite'
  const [consistencyReport, setConsistencyReport] = useState(null);
  const [showConsistencyDetails, setShowConsistencyDetails] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState('chapters'); // 'chapters' | 'faqs' | 'live' | 'students' | 'master'
  const [previewSearch, setPreviewSearch] = useState('');
  const [confirmRestoreModalOpen, setConfirmRestoreModalOpen] = useState(false);

  const openClearModal = () => {
    setClearStep(1);
    setClearPassword('');
    setClearError('');
    setClearModalOpen(true);
  };

  const closeClearModal = () => {
    if (clearing) return;
    setClearModalOpen(false);
    setClearStep(1);
    setClearPassword('');
    setClearError('');
  };

  const handleConfirmClear = async (e) => {
    e?.preventDefault();
    if (!clearPassword.trim()) {
      setClearError('Please enter your admin password.');
      return;
    }

    setClearing(true);
    setClearError('');
    try {
      const res = await api.clearDatabase(clearPassword);
      showFeedback(res.message || 'Database cleared successfully! All records have been wiped.');
      closeClearModal();
      if (onRefresh) await onRefresh();
    } catch (err) {
      setClearError(err.message || 'Failed to clear database. Please check your password.');
    } finally {
      setClearing(false);
    }
  };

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
        const faqList = Array.isArray(json.faqs) ? json.faqs : [];
        const liveList = Array.isArray(json.live_classes) ? json.live_classes : [];
        const msgList = Array.isArray(json.messages) ? json.messages : [];
        const studentList = Array.isArray(json.students) ? json.students : [];
        const regSettings = json.registration_settings || null;

        if (chapCount === 0 && !json.master_data && faqList.length === 0 && studentList.length === 0) {
          throw new Error('Invalid E-Pata backup structure: No chapters, FAQs, master data, or students found.');
        }

        // Normalize payload if old flat array or new full backup
        const normalized = {
          chapters: Array.isArray(json.chapters) ? json.chapters : (Array.isArray(json) ? json : []),
          master_data: json.master_data || null,
          faqs: faqList,
          live_classes: liveList,
          messages: msgList,
          students: studentList,
          registration_settings: regSettings,
          exported_at: json.exported_at || json.date || 'Unknown date',
          version: json.version || '2.1'
        };

        const report = runConsistencyCheck(normalized);
        setConsistencyReport(report);
        setParsedBackup(normalized);
      } catch (err) {
        setParseError(err.message || 'Invalid JSON backup file.');
        setParsedBackup(null);
        setConsistencyReport(null);
      }
    };
    reader.readAsText(file);
  };

  // 3. Execute Restore with confirmation modal
  const handleExecuteRestore = () => {
    if (!parsedBackup) return;
    setConfirmRestoreModalOpen(true);
  };

  const doExecuteRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    try {
      const res = await api.restoreFullBackup({
        mode: restoreMode,
        chapters: parsedBackup.chapters,
        master_data: parsedBackup.master_data,
        faqs: parsedBackup.faqs,
        live_classes: parsedBackup.live_classes,
        messages: parsedBackup.messages,
        students: parsedBackup.students,
        registration_settings: parsedBackup.registration_settings
      });

      showFeedback(res.message || 'Backup restored successfully!');
      setSelectedFile(null);
      setParsedBackup(null);
      setConsistencyReport(null);
      setConfirmRestoreModalOpen(false);
      setPreviewModalOpen(false);
      
      // Refresh students count
      api.getStudents().then(data => {
        if (data?.students) {
          setEnrolledStudentsCount(data.students.length);
          setEnrolledStudentsList(data.students);
        }
      }).catch(() => {});

      if (onRefresh) await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to restore backup.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  // Filtered preview data
  const filteredChapters = useMemo(() => {
    if (!parsedBackup?.chapters) return [];
    if (!previewSearch.trim()) return parsedBackup.chapters;
    const q = previewSearch.toLowerCase();
    return parsedBackup.chapters.filter(c =>
      (c.title || '').toLowerCase().includes(q) ||
      (c.chapter || '').toLowerCase().includes(q) ||
      (c.subject || '').toLowerCase().includes(q) ||
      (c.language || '').toLowerCase().includes(q) ||
      (c.batch || '').toLowerCase().includes(q)
    );
  }, [parsedBackup, previewSearch]);

  const filteredFaqs = useMemo(() => {
    if (!parsedBackup?.faqs) return [];
    if (!previewSearch.trim()) return parsedBackup.faqs;
    const q = previewSearch.toLowerCase();
    return parsedBackup.faqs.filter(f =>
      (f.question || '').toLowerCase().includes(q) ||
      (f.answer || '').toLowerCase().includes(q) ||
      (f.subject || '').toLowerCase().includes(q) ||
      (f.topic || '').toLowerCase().includes(q)
    );
  }, [parsedBackup, previewSearch]);

  const filteredLive = useMemo(() => {
    if (!parsedBackup?.live_classes) return [];
    if (!previewSearch.trim()) return parsedBackup.live_classes;
    const q = previewSearch.toLowerCase();
    return parsedBackup.live_classes.filter(l =>
      (l.title || '').toLowerCase().includes(q) ||
      (l.subject || '').toLowerCase().includes(q) ||
      (l.language || '').toLowerCase().includes(q) ||
      (l.instructor || '').toLowerCase().includes(q)
    );
  }, [parsedBackup, previewSearch]);

  const filteredStudents = useMemo(() => {
    if (!parsedBackup?.students) return [];
    if (!previewSearch.trim()) return parsedBackup.students;
    const q = previewSearch.toLowerCase();
    return parsedBackup.students.filter(s =>
      (s.first_name || '').toLowerCase().includes(q) ||
      (s.last_name || '').toLowerCase().includes(q) ||
      (s.whatsapp_number || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.batch || '').toLowerCase().includes(q) ||
      (s.batch_name || '').toLowerCase().includes(q) ||
      (s.city || '').toLowerCase().includes(q)
    );
  }, [parsedBackup, previewSearch]);

  return (
    <div style={{ padding: '1.75rem', maxWidth: 960, margin: '0 auto' }}>
      {/* Header Info */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Database size={22} color="#0284c7" />
          <span>One-Click Full Backup & Restore</span>
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0.35rem 0 0' }}>
          Securely export your entire database (Chapters, Questions & Answers, Enrolled Students, Live Classes, Topics, Sub-Topics, Languages, Subjects, Batches) or restore from an existing backup file.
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
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Export Full Backup</h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Save current database to JSON</span>
              </div>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Downloads a unified snapshot containing all chapters, questions & answers, enrolled students, live classes, topics, sub-topics, video links, external resources, and taxonomy.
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
              <div><strong>FAQs / Q&As:</strong> {faqs?.length || 0}</div>
              <div><strong>Students (Enrolled):</strong> {enrolledStudentsCount}</div>
              <div><strong>Live Classes:</strong> {liveClasses?.length || 0}</div>
              <div><strong>Topics:</strong> {masterData?.topics?.length || 0}</div>
              <div><strong>Sub-Topics:</strong> {masterData?.sub_topics?.length || 0}</div>
              <div><strong>Languages:</strong> {masterData?.languages?.length || 0}</div>
              <div><strong>Subjects:</strong> {masterData?.subjects?.length || 0}</div>
              <div><strong>Batches:</strong> {masterData?.batches?.length || 0}</div>
              <div><strong>In-App Msgs:</strong> Included</div>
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

            {/* Consistency & Preview Box */}
            {parsedBackup && (
              <div>
                {/* 1. Consistency Check Card */}
                <div style={{
                  background: consistencyReport?.status === 'passed' ? 'rgba(22, 163, 74, 0.08)' : 'rgba(234, 179, 8, 0.08)',
                  border: `1px solid ${consistencyReport?.status === 'passed' ? 'rgba(22, 163, 74, 0.25)' : 'rgba(234, 179, 8, 0.3)'}`,
                  borderRadius: '12px',
                  padding: '0.85rem',
                  marginBottom: '1rem',
                  fontSize: '0.82rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: consistencyReport?.status === 'passed' ? '#16a34a' : '#b45309' }}>
                      <ShieldCheck size={18} />
                      <span>Consistency Check: {consistencyReport?.status === 'passed' ? '100% Passed (Clean File)' : 'Auto-Sync Active'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowConsistencyDetails(!showConsistencyDetails)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.75rem', textDecoration: 'underline' }}
                    >
                      {showConsistencyDetails ? 'Hide checks' : 'View checks'}
                    </button>
                  </div>
                  {showConsistencyDetails && (
                    <div style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px dashed var(--border-subtle)' }}>
                      {consistencyReport?.checks.map((c, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0.25rem 0', fontSize: '0.78rem' }}>
                          <Check size={14} color="#16a34a" />
                          <strong>{c.name}:</strong> <span>{c.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Restore Mode Selector */}
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                    Restore Mode:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    <div
                      onClick={() => setRestoreMode('update')}
                      style={{
                        cursor: 'pointer',
                        borderRadius: '12px',
                        padding: '0.75rem',
                        border: `2px solid ${restoreMode === 'update' ? '#0284c7' : 'var(--border-color)'}`,
                        background: restoreMode === 'update' ? 'rgba(2, 132, 199, 0.08)' : 'var(--bg-app)',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.82rem', color: restoreMode === 'update' ? '#0284c7' : 'var(--text-primary)' }}>
                        <RefreshCw size={15} />
                        <span>Update & Merge</span>
                      </div>
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                        Preserves existing data. Updates matching items and adds new items.
                      </p>
                    </div>

                    <div
                      onClick={() => setRestoreMode('overwrite')}
                      style={{
                        cursor: 'pointer',
                        borderRadius: '12px',
                        padding: '0.75rem',
                        border: `2px solid ${restoreMode === 'overwrite' ? '#e11d48' : 'var(--border-color)'}`,
                        background: restoreMode === 'overwrite' ? 'rgba(225, 29, 72, 0.08)' : 'var(--bg-app)',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.82rem', color: restoreMode === 'overwrite' ? '#e11d48' : 'var(--text-primary)' }}>
                        <AlertTriangle size={15} />
                        <span>Overwrite All</span>
                      </div>
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                        Wipes existing database first, then restores this backup.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. Side-by-Side Comparison Box */}
                <div style={{
                  background: 'var(--bg-app)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '0.75rem',
                  marginBottom: '1rem',
                  fontSize: '0.8rem'
                }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span>Data Category</span>
                    <span>Current DB ➔ In Backup</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', fontSize: '0.78rem' }}>
                    <div>Chapters: <strong>{chapters?.length || 0}</strong> ➔ <strong>{parsedBackup.chapters?.length || 0}</strong></div>
                    <div>FAQs: <strong>{faqs?.length || 0}</strong> ➔ <strong>{parsedBackup.faqs?.length || 0}</strong></div>
                    <div>Students: <strong>{enrolledStudentsCount}</strong> ➔ <strong>{parsedBackup.students?.length || 0}</strong></div>
                    <div>Live Classes: <strong>{liveClasses?.length || 0}</strong> ➔ <strong>{parsedBackup.live_classes?.length || 0}</strong></div>
                    <div>Languages: <strong>{masterData?.languages?.length || 0}</strong> ➔ <strong>{parsedBackup.master_data?.languages?.length || 0}</strong></div>
                    <div>Subjects: <strong>{masterData?.subjects?.length || 0}</strong> ➔ <strong>{parsedBackup.master_data?.subjects?.length || 0}</strong></div>
                    <div>Batches: <strong>{masterData?.batches?.length || 0}</strong> ➔ <strong>{parsedBackup.master_data?.batches?.length || 0}</strong></div>
                    {Array.isArray(parsedBackup.messages) && (
                      <div>Messages: <strong>In-App</strong> ➔ <strong>{parsedBackup.messages.length}</strong></div>
                    )}
                  </div>
                </div>

                {/* 4. Preview Button */}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPreviewModalOpen(true)}
                  style={{ width: '100%', padding: '0.65rem', marginBottom: '0.75rem', justifyContent: 'center', fontSize: '0.84rem' }}
                >
                  <Eye size={16} style={{ marginRight: 6 }} />
                  <span>Preview Backup Content ({parsedBackup.chapters.length} chapters, {parsedBackup.students?.length || 0} students, {parsedBackup.faqs?.length || 0} FAQs)</span>
                </button>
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
              background: !parsedBackup ? undefined : (restoreMode === 'overwrite' ? '#e11d48' : '#16a34a'),
              borderColor: !parsedBackup ? undefined : (restoreMode === 'overwrite' ? '#e11d48' : '#16a34a')
            }}
          >
            <RefreshCw size={18} className={restoring ? 'animate-spin' : ''} />
            <span>{restoring ? 'Restoring Database...' : `Restore Data (${restoreMode === 'overwrite' ? 'Overwrite' : 'Update & Merge'})`}</span>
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
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Data Management & Spreadsheet Tools</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Manage chapters, questions & answers (FAQs), students registry, and live schedules via CSV / JSON spreadsheets</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
          {/* Students Registry Data Card */}
          <div style={{
            background: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '14px',
            padding: '1.15rem'
          }}>
            <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Users size={16} color="#0284c7" />
              <span>Students Registry Data</span>
            </h4>
            <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Export all {enrolledStudentsCount} registered students to CSV/JSON, or batch import student profiles with WhatsApp, batch & city info.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportStudentsToCsv(enrolledStudentsList)}
                style={{ flex: 1, minWidth: 95, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem' }}
                title="Download Enrolled Students as UTF-8 CSV with Excel & Telugu/Kannada font support"
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>CSV</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportStudentsToJson(enrolledStudentsList)}
                style={{ flex: 1, minWidth: 95, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem' }}
                title="Download Enrolled Students as structured JSON"
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>JSON</span>
              </button>

              <label className="btn-secondary" style={{ flex: 1, minWidth: 105, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem', cursor: 'pointer', margin: 0 }}>
                <UploadCloud size={14} style={{ marginRight: 4 }} />
                <span>Import</span>
                <input
                  type="file"
                  accept=".csv,.json"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      showFeedback('Reading students import file...');
                      const studentItems = await parseStudentsFile(file);
                      showFeedback(`Importing ${studentItems.length} student records...`);
                      const res = await api.importStudents(studentItems);
                      showFeedback(res.message || `Successfully imported ${studentItems.length} students!`);
                      // Refresh enrolled students state
                      api.getStudents().then(data => {
                        if (data?.students) {
                          setEnrolledStudentsCount(data.students.length);
                          setEnrolledStudentsList(data.students);
                        }
                      }).catch(() => {});
                      if (onRefresh) await onRefresh();
                    } catch (err) {
                      showFeedback(err.message || 'Failed to import students data.', 'error');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* FAQ & Q&A Tools Card */}
          <div style={{
            background: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '14px',
            padding: '1.15rem'
          }}>
            <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <HelpCircle size={16} color="#9333ea" />
              <span>Questions & Answers (FAQs) Data</span>
            </h4>
            <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Export all {faqs.length} questions to CSV/JSON, or batch import student queries with video clips & timestamps.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportFaqsToCsv(faqs)}
                style={{ flex: 1, minWidth: 95, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem' }}
                title="Download FAQs as UTF-8 CSV with Telugu/Kannada font support"
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>CSV</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportFaqsToJson(faqs)}
                style={{ flex: 1, minWidth: 95, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem' }}
                title="Download FAQs as structured JSON"
              >
                <DownloadCloud size={14} style={{ marginRight: 4 }} />
                <span>JSON</span>
              </button>

              <label className="btn-secondary" style={{ flex: 1, minWidth: 105, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.65rem', cursor: 'pointer', margin: 0 }}>
                <UploadCloud size={14} style={{ marginRight: 4 }} />
                <span>Import</span>
                <input
                  type="file"
                  accept=".csv,.json"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      showFeedback('Reading FAQ import file...');
                      const items = await parseFaqsFile(file);
                      let count = 0;
                      for (const item of items) {
                        if (!item.question && !item.id) continue;
                        await api.createFaq({
                          ...item,
                          id: item.id || `faq-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                          topic: item.topic || 'General',
                          sub_topic: item.sub_topic || 'General',
                          status: item.status || 'active'
                        });
                        count++;
                      }
                      showFeedback(`Successfully imported ${count} FAQs!`);
                      if (onRefresh) await onRefresh();
                    } catch (err) {
                      showFeedback(err.message || 'Failed to import FAQs.', 'error');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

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
                onClick={(e) => {
                  if (typeof api.getExportUrl === 'function') {
                    e.currentTarget.href = api.getExportUrl();
                  }
                }}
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

      {/* Section 4: Danger Zone - Clear Database */}
      <div style={{
        marginTop: '1.75rem',
        background: 'rgba(239, 68, 68, 0.03)',
        borderRadius: '18px',
        border: '1px solid rgba(239, 68, 68, 0.3)',
        padding: '1.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Trash2 size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#dc2626' }}>Danger Zone: Clear Database</h3>
                <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.45rem', borderRadius: 999, background: 'rgba(239, 68, 68, 0.15)', color: '#dc2626', fontWeight: 700 }}>
                  Destructive
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0' }}>
                Wipe all records from SQLite database to test clean imports, exports, and full JSON restores.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openClearModal}
            style={{
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              padding: '0.65rem 1.25rem',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              boxShadow: '0 2px 6px rgba(220, 38, 38, 0.3)'
            }}
          >
            <Trash2 size={16} />
            <span>Clear Database...</span>
          </button>
        </div>
      </div>

      {/* Clear Database Double-Confirmation Modal */}
      {clearModalOpen && (
        <div className="modal-overlay" onClick={closeClearModal} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, padding: '1.75rem', borderRadius: 16 }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(239, 68, 68, 0.12)',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {clearStep === 1 ? <AlertTriangle size={24} /> : <Lock size={24} />}
              </div>

              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {clearStep === 1 ? 'Wipe Database: Confirmation (Step 1/2)' : 'Admin Password Verification (Step 2/2)'}
                </h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {clearStep === 1 ? 'Please review the data to be deleted' : 'Authorize complete database wipe'}
                </span>
              </div>

              <button className="icon-btn" onClick={closeClearModal} disabled={clearing} style={{ padding: 4, width: 28, height: 28 }}>
                <X size={16} />
              </button>
            </div>

            {/* Modal Body Step 1: Warning & Data Counts */}
            {clearStep === 1 && (
              <div>
                <div style={{
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  borderRadius: 12,
                  padding: '1rem',
                  fontSize: '0.84rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.5,
                  marginBottom: '1rem'
                }}>
                  <strong style={{ color: '#dc2626', display: 'block', marginBottom: '0.4rem' }}>
                    ⚠️ WARNING: This will permanently delete ALL data!
                  </strong>
                  The following items in <code>epata.db</code> will be wiped:
                  <ul style={{ margin: '0.5rem 0 0 1.25rem', padding: 0, fontSize: '0.82rem' }}>
                    <li><strong>Chapters:</strong> {chapters?.length || 0}</li>
                    <li><strong>FAQs / Questions:</strong> {faqs?.length || 0}</li>
                    <li><strong>Topics:</strong> {masterData?.topics?.length || 0}</li>
                    <li><strong>Sub-Topics:</strong> {masterData?.sub_topics?.length || 0}</li>
                    <li><strong>Subjects:</strong> {masterData?.subjects?.length || 0}</li>
                    <li><strong>Batches:</strong> {masterData?.batches?.length || 0}</li>
                    <li><strong>Languages:</strong> {masterData?.languages?.length || 0}</li>
                    <li><strong>Live Classes:</strong> {liveClasses?.length || 0}</li>
                  </ul>
                </div>

                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                  A safety backup snapshot will be saved to <code>epata_db/backups/</code> automatically. Before proceeding, ensure you have clicked <strong>"Download Full Backup (.json)"</strong> if you want to restore this data later.
                </p>

                <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-secondary" onClick={closeClearModal}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearStep(2)}
                    style={{
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      padding: '0.65rem 1.25rem',
                      borderRadius: 8,
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: 'pointer'
                    }}
                  >
                    I Understand, Proceed to Password →
                  </button>
                </div>
              </div>
            )}

            {/* Modal Body Step 2: Password Verification */}
            {clearStep === 2 && (
              <form onSubmit={handleConfirmClear}>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '1rem' }}>
                  Please enter your <strong>Admin Password</strong> to authorize wiping the entire database.
                </p>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>
                    Admin Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="password"
                      autoFocus
                      value={clearPassword}
                      onChange={(e) => { setClearPassword(e.target.value); setClearError(''); }}
                      placeholder="Enter admin password"
                      disabled={clearing}
                      style={{
                        width: '100%',
                        padding: '0.7rem 0.75rem 0.7rem 2.4rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-app)',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem'
                      }}
                    />
                    <Lock size={16} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                  </div>
                </div>

                {clearError && (
                  <div style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    color: '#dc2626',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 8,
                    fontSize: '0.82rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <AlertTriangle size={15} />
                    <span>{clearError}</span>
                  </div>
                )}

                <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => { setClearStep(1); setClearError(''); }}
                    disabled={clearing}
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={!clearPassword.trim() || clearing}
                    style={{
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      padding: '0.65rem 1.25rem',
                      borderRadius: 8,
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: (!clearPassword.trim() || clearing) ? 'not-allowed' : 'pointer',
                      opacity: (!clearPassword.trim() || clearing) ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <Trash2 size={16} className={clearing ? 'animate-spin' : ''} />
                    <span>{clearing ? 'Wiping Database...' : 'Permanently Wipe Database'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Backup Data Preview Modal */}
      {previewModalOpen && parsedBackup && (
        <div className="modal-overlay" onClick={() => setPreviewModalOpen(false)} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 840, width: '92vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column', padding: '1.5rem', borderRadius: 16 }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Eye size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Backup Content Preview</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Exported: {parsedBackup.exported_at} • Mode: <strong style={{ color: restoreMode === 'overwrite' ? '#dc2626' : '#0284c7' }}>{restoreMode === 'overwrite' ? 'Overwrite' : 'Update & Merge'}</strong>
                  </span>
                </div>
              </div>
              <button className="icon-btn" onClick={() => setPreviewModalOpen(false)} style={{ padding: 4, width: 28, height: 28 }}>
                <X size={16} />
              </button>
            </div>

            {/* Modal Tabs & Search */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', padding: '0.85rem 0' }}>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('chapters'); setPreviewSearch(''); }}
                  className={previewTab === 'chapters' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                >
                  Chapters ({parsedBackup.chapters?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('students'); setPreviewSearch(''); }}
                  className={previewTab === 'students' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                >
                  Students ({parsedBackup.students?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('faqs'); setPreviewSearch(''); }}
                  className={previewTab === 'faqs' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                >
                  FAQs ({parsedBackup.faqs?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('live'); setPreviewSearch(''); }}
                  className={previewTab === 'live' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                >
                  Live Classes ({parsedBackup.live_classes?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => { setPreviewTab('master'); setPreviewSearch(''); }}
                  className={previewTab === 'master' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                >
                  Taxonomy
                </button>
              </div>

              {previewTab !== 'master' && (
                <div style={{ position: 'relative', width: 200 }}>
                  <input
                    type="text"
                    value={previewSearch}
                    onChange={(e) => setPreviewSearch(e.target.value)}
                    placeholder="Search in preview..."
                    style={{
                      width: '100%',
                      padding: '0.4rem 0.5rem 0.4rem 1.8rem',
                      borderRadius: 8,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-app)',
                      color: 'var(--text-primary)',
                      fontSize: '0.78rem'
                    }}
                  />
                  <Search size={14} style={{ position: 'absolute', left: '0.55rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                </div>
              )}
            </div>

            {/* Modal Body: Scrollable Table / Content */}
            <div style={{ flex: 1, overflowY: 'auto', minHeight: 240, maxHeight: 420, border: '1px solid var(--border-subtle)', borderRadius: 10, background: 'var(--bg-app)' }}>
              {/* Chapters Tab */}
              {previewTab === 'chapters' && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                      <th style={{ padding: '0.6rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Code</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Title</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Language</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Subject</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Batch</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChapters.length === 0 ? (
                      <tr><td colSpan={7} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No chapters found matching search.</td></tr>
                    ) : (
                      filteredChapters.slice(0, 50).map((c, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{c.chapter || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{c.title || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}><span style={{ padding: '0.15rem 0.4rem', borderRadius: 6, background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>{c.language}</span></td>
                          <td style={{ padding: '0.5rem 0.75rem' }}><span style={{ padding: '0.15rem 0.4rem', borderRadius: 6, background: 'rgba(147, 51, 234, 0.1)', color: '#9333ea' }}>{c.subject}</span></td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{c.batch}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}><span style={{ color: (c.status || 'ON').toUpperCase() === 'OFF' ? '#dc2626' : '#16a34a' }}>{c.status || 'ON'}</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* Students Tab */}
              {previewTab === 'students' && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                      <th style={{ padding: '0.6rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Name</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>WhatsApp / Phone</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Batch</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>City</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>DOB / Age</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length === 0 ? (
                      <tr><td colSpan={7} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No students found matching search.</td></tr>
                    ) : (
                      filteredStudents.slice(0, 50).map((st, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{st.first_name} {st.last_name}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <span style={{ fontFamily: 'monospace' }}>{st.whatsapp_number || st.phone || '-'}</span>
                          </td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <span style={{ padding: '0.15rem 0.4rem', borderRadius: 6, background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>
                              {st.batch_name || st.batch || '-'}
                            </span>
                          </td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{st.city || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{st.dob || '-'}{st.age ? ` (${st.age}y)` : ''}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <span style={{
                              padding: '0.15rem 0.45rem',
                              borderRadius: 6,
                              fontWeight: 600,
                              fontSize: '0.72rem',
                              textTransform: 'uppercase',
                              background: (st.status === 'active') ? 'rgba(22, 163, 74, 0.12)' : 'rgba(234, 179, 8, 0.15)',
                              color: (st.status === 'active') ? '#16a34a' : '#b45309'
                            }}>
                              {st.status || 'pending'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* FAQs Tab */}
              {previewTab === 'faqs' && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                      <th style={{ padding: '0.6rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Question</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Subject</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Topic</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Answer Preview</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFaqs.length === 0 ? (
                      <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No FAQs found.</td></tr>
                    ) : (
                      filteredFaqs.map((f, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{f.question || f.title || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{f.subject || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{f.topic || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.answer || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* Live Classes Tab */}
              {previewTab === 'live' && (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                      <th style={{ padding: '0.6rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Title</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Subject / Language</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Day & Time</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Instructor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLive.length === 0 ? (
                      <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No live classes found.</td></tr>
                    ) : (
                      filteredLive.map((l, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{l.title || '-'}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{l.subject} ({l.language})</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{l.day_of_week || l.date || ''} {l.time || ''}</td>
                          <td style={{ padding: '0.5rem 0.75rem' }}>{l.instructor || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* Taxonomy Tab */}
              {previewTab === 'master' && (
                <div style={{ padding: '1rem', fontSize: '0.82rem' }}>
                  <div style={{ marginBottom: '1rem' }}>
                    <strong style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>Languages ({parsedBackup.master_data?.languages?.length || 0}):</strong>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {(parsedBackup.master_data?.languages || []).map((l, i) => (
                        <span key={i} style={{ padding: '0.2rem 0.55rem', borderRadius: 6, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                          {l.name || l.id} ({l.id})
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <strong style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>Subjects ({parsedBackup.master_data?.subjects?.length || 0}):</strong>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {(parsedBackup.master_data?.subjects || []).map((s, i) => (
                        <span key={i} style={{ padding: '0.2rem 0.55rem', borderRadius: 6, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                          {s.name || s.id} ({s.id}, {s.language || s.language_id})
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <strong style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>Batches ({parsedBackup.master_data?.batches?.length || 0}):</strong>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {(parsedBackup.master_data?.batches || []).map((b, i) => (
                        <span key={i} style={{ padding: '0.2rem 0.55rem', borderRadius: 6, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                          {b.name || b.id} ({b.language || b.language_id} - {b.subject || b.subject_id})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Showing up to 50 items in preview. All items will be restored.
              </span>
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setPreviewModalOpen(false)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => { setPreviewModalOpen(false); setConfirmRestoreModalOpen(true); }}
                  style={{
                    background: restoreMode === 'overwrite' ? '#e11d48' : '#16a34a',
                    borderColor: restoreMode === 'overwrite' ? '#e11d48' : '#16a34a'
                  }}
                >
                  <span>Proceed to Restore ({restoreMode === 'overwrite' ? 'Overwrite' : 'Update & Merge'}) →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {confirmRestoreModalOpen && parsedBackup && (
        <div className="modal-overlay" onClick={() => { if (!restoring) setConfirmRestoreModalOpen(false); }} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460, padding: '1.75rem', borderRadius: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: restoreMode === 'overwrite' ? 'rgba(225, 29, 72, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                color: restoreMode === 'overwrite' ? '#e11d48' : '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {restoreMode === 'overwrite' ? <AlertTriangle size={24} /> : <RefreshCw size={22} />}
              </div>

              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Confirm Restore: {restoreMode === 'overwrite' ? 'Overwrite All' : 'Update & Merge'}
                </h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  A safety backup snapshot will be created automatically before restore.
                </span>
              </div>

              <button className="icon-btn" onClick={() => { if (!restoring) setConfirmRestoreModalOpen(false); }} disabled={restoring} style={{ padding: 4, width: 28, height: 28 }}>
                <X size={16} />
              </button>
            </div>

            <div style={{
              background: restoreMode === 'overwrite' ? 'rgba(225, 29, 72, 0.07)' : 'rgba(2, 132, 199, 0.07)',
              border: `1px solid ${restoreMode === 'overwrite' ? 'rgba(225, 29, 72, 0.25)' : 'rgba(2, 132, 199, 0.25)'}`,
              borderRadius: 12,
              padding: '0.9rem',
              fontSize: '0.84rem',
              color: 'var(--text-primary)',
              lineHeight: 1.5,
              marginBottom: '1.25rem'
            }}>
              {restoreMode === 'overwrite' ? (
                <>
                  <strong style={{ color: '#e11d48', display: 'block', marginBottom: '0.35rem' }}>
                    ⚠️ Overwrite Mode Warning:
                  </strong>
                  Existing database tables will be cleared first, then completely replaced with:
                </>
              ) : (
                <>
                  <strong style={{ color: '#0284c7', display: 'block', marginBottom: '0.35rem' }}>
                    🔄 Update & Merge Mode:
                  </strong>
                  Existing database records will be kept. Matching records will be updated and new records added for:
                </>
              )}
              <ul style={{ margin: '0.5rem 0 0 1.25rem', padding: 0, fontSize: '0.82rem' }}>
                <li><strong>Chapters:</strong> {parsedBackup.chapters?.length || 0}</li>
                <li><strong>Enrolled Students:</strong> {parsedBackup.students?.length || 0}</li>
                <li><strong>FAQs / Questions:</strong> {parsedBackup.faqs?.length || 0}</li>
                <li><strong>Live Classes:</strong> {parsedBackup.live_classes?.length || 0}</li>
                <li><strong>Subjects & Batches:</strong> {parsedBackup.master_data?.subjects?.length || 0} subjects, {parsedBackup.master_data?.batches?.length || 0} batches</li>
              </ul>
            </div>

            <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-secondary" onClick={() => setConfirmRestoreModalOpen(false)} disabled={restoring}>
                Cancel
              </button>
              <button
                type="button"
                onClick={doExecuteRestore}
                disabled={restoring}
                style={{
                  background: restoreMode === 'overwrite' ? '#e11d48' : '#16a34a',
                  color: '#fff',
                  border: 'none',
                  padding: '0.65rem 1.25rem',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: restoring ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <RefreshCw size={16} className={restoring ? 'animate-spin' : ''} />
                <span>{restoring ? 'Restoring Database...' : `Yes, Restore (${restoreMode === 'overwrite' ? 'Overwrite' : 'Update & Merge'})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

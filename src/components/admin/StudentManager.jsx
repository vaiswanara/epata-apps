import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Users, UserCheck, UserX, UserMinus, Search, Filter, 
  Download, RefreshCw, MessageCircle, Eye, EyeOff, Trash2, Edit2, 
  X, Check, AlertCircle, CheckCircle2, Phone, Calendar, 
  MapPin, Clock, ExternalLink, ChevronDown, Sliders, Settings,
  Copy, Layers, CheckSquare, Square, Smartphone, Activity, PowerOff, ShieldCheck
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../common/ConfirmModal';
import { getBatchDateStatus, formatBatchDuration } from '../../utils/batchUtils';

export function StudentManager({
  masterData = {},
  showFeedback = () => {},
  onMessageStudent,
  showLiveRegistration = true,
  onToggleRegistrationVisibility
}) {
  const [students, setStudents] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, active: 0, left: 0, inactive: 0, app_users: 0, active_7d: 0, active_30d: 0, inactive_90d: 0 });
  const [loading, setLoading] = useState(true);

  // Sub-Tab State ('registry' | 'app_activity')
  const [activeSubTab, setActiveSubTab] = useState('registry');

  // Filters
  const [selectedBatch, setSelectedBatch] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // App Users & Activity Sub-Tab Filters & Controls
  const [activitySearchQuery, setActivitySearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('all'); // 'all' | 'active_7d' | 'active_30d' | 'inactive_90d'
  const [confirmPauseInactiveOpen, setConfirmPauseInactiveOpen] = useState(false);
  const [pausingInactive, setPausingInactive] = useState(false);
  const [enforce90dRule, setEnforce90dRule] = useState(true);
  const [savingRule, setSavingRule] = useState(false);

  // Bulk Selection States
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Allowed Batches Configuration Modal
  const [allowedBatches, setAllowedBatches] = useState(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [tempAllowedBatches, setTempAllowedBatches] = useState([]);
  const [savingBatches, setSavingBatches] = useState(false);

  // Modals
  const [viewStudent, setViewStudent] = useState(null);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState(null);

  // Load students from API
  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getStudents({
        batch: selectedBatch === 'all' ? '' : selectedBatch,
        status: selectedStatus === 'all' ? '' : selectedStatus,
        search: searchQuery.trim()
      });
      if (data && data.success) {
        setStudents(data.students || []);
        if (data.stats) {
          setStats(data.stats);
        }
        if (data.allowed_batches !== undefined) {
          setAllowedBatches(data.allowed_batches);
        }
        if (data.enforce_90d_rule !== undefined && data.enforce_90d_rule !== null) {
          setEnforce90dRule(Boolean(data.enforce_90d_rule));
        }
      }
    } catch (err) {
      showFeedback(err.message || 'Failed to load students list.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, selectedStatus, searchQuery, showFeedback]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Unique batches for filter dropdown (from masterData + student records)
  const availableBatches = useMemo(() => {
    const list = [...(masterData?.batches || [])];
    const existing = new Set(list.map(b => (b.id || b.name || '').toLowerCase()));
    students.forEach(s => {
      const bId = (s.batch || '').toLowerCase();
      if (bId && !existing.has(bId)) {
        existing.add(bId);
        list.push({ id: s.batch, name: s.batch_name || s.batch });
      }
    });
    return list;
  }, [masterData, students]);

  // Quick Status change (Pending -> Active -> Left Group -> Inactive)
  const handleStatusChange = async (studentId, newStatus) => {
    try {
      await api.updateStudentStatus(studentId, newStatus);
      showFeedback(`Student status updated to "${newStatus}".`);
      // Update local state immediately for instant UI feedback
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: newStatus } : s));
      // Re-fetch stats in background
      api.getStudents().then(data => {
        if (data?.stats) setStats(data.stats);
      }).catch(() => {});
    } catch (err) {
      showFeedback(err.message || 'Failed to update status.', 'error');
    }
  };

  // Delete student
  const handleDeleteConfirm = async () => {
    if (!studentToDelete) return;
    try {
      await api.deleteStudent(studentToDelete.id);
      showFeedback(`Student "${studentToDelete.first_name} ${studentToDelete.last_name}" removed successfully.`);
      setStudents(prev => prev.filter(s => s.id !== studentToDelete.id));
      setStudentToDelete(null);
      // Refresh stats
      api.getStudents().then(data => {
        if (data?.stats) setStats(data.stats);
      }).catch(() => {});
    } catch (err) {
      showFeedback(err.message || 'Failed to delete student.', 'error');
    }
  };

  // Edit form submit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm) return;
    try {
      await api.updateStudent(editForm);
      showFeedback('Student details updated successfully.');
      setEditingStudent(null);
      setEditForm(null);
      await loadStudents();
    } catch (err) {
      showFeedback(err.message || 'Failed to update student.', 'error');
    }
  };

  // Open allowed batches modal
  const handleOpenBatchConfig = () => {
    // If allowedBatches is an array (even if empty []), respect it!
    // Only if allowedBatches is null (never configured yet), default all masterData batches checked
    const current = Array.isArray(allowedBatches)
      ? [...allowedBatches] 
      : (masterData?.batches || []).map(b => b.id || b.name);
    setTempAllowedBatches(current);
    setBatchModalOpen(true);
  };

  // Save allowed batches
  const handleSaveAllowedBatches = async () => {
    setSavingBatches(true);
    try {
      await api.saveAllowedBatches(tempAllowedBatches);
      setAllowedBatches(tempAllowedBatches);
      setBatchModalOpen(false);
      showFeedback('Registration batches updated successfully. Public form will only show selected batches.');
    } catch (err) {
      showFeedback(err.message || 'Failed to save batch settings.', 'error');
    } finally {
      setSavingBatches(false);
    }
  };

  const toggleBatchSelection = (batchId) => {
    setTempAllowedBatches(prev => {
      if (prev.includes(batchId)) {
        return prev.filter(id => id !== batchId);
      } else {
        return [...prev, batchId];
      }
    });
  };

  // Build WhatsApp direct chat URL
  const getWhatsAppLink = (student) => {
    const rawNumber = (student.whatsapp_number || '').replace(/[^0-9]/g, '');
    const greeting = `Hello ${student.first_name} ${student.last_name},\nGreetings from e-PATA!\n\nRegarding your enrollment in Batch *${student.batch_name || student.batch}*:\n`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(greeting)}`;
  };

  // Build Batch WhatsApp Group Invite URL
  const getWhatsAppGroupInviteLink = (student) => {
    const rawNumber = (student.whatsapp_number || '').replace(/[^0-9]/g, '');
    const batchObj = (masterData?.batches || []).find(
      b => (b.id || b.name || '').toLowerCase() === (student.batch || '').toLowerCase()
    );
    const groupUrl = batchObj?.whatsapp_url || student.batch_whatsapp_url || '';

    let msg = `Hello ${student.first_name} ${student.last_name},\n` +
      `Welcome to e-PATA Live Classes! 🙏\n\n` +
      `Your registration for Batch *${student.batch_name || student.batch}* has been confirmed.\n\n`;

    if (groupUrl) {
      msg += `Please click the link below to join our official Batch WhatsApp Group:\n` +
        `👉 ${groupUrl}\n\n` +
        `All live class links, lecture notes, and reminders will be posted in this group.\n\n` +
        `Happy Learning! 🌟`;
    } else {
      msg += `You are enrolled in Batch *${student.batch_name || student.batch}*. Class schedule and session details will be shared with you shortly.\n\n` +
        `Happy Learning! 🌟`;
    }

    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(msg)}`;
  };

  // Reset selection on filter changes
  useEffect(() => {
    setSelectedIds([]);
  }, [selectedBatch, selectedStatus, searchQuery]);

  // CSV Export URL
  const handleExportCsv = () => {
    const url = api.getStudentExportUrl({
      batch: selectedBatch === 'all' ? '' : selectedBatch,
      status: selectedStatus === 'all' ? '' : selectedStatus
    });
    window.open(url, '_blank');
    showFeedback('Exporting student registration list with IST timestamps and full WhatsApp numbers (CSV)...');
  };

  // VCF Contacts Export URL (1-Tap Mobile Contacts Import)
  const handleExportVcf = () => {
    const url = api.getStudentExportVcfUrl({
      batch: selectedBatch === 'all' ? '' : selectedBatch,
      status: selectedStatus === 'all' ? '' : selectedStatus
    });
    window.open(url, '_blank');
    showFeedback('Exporting VCF contacts file. Tap it on your phone to save all students into your contacts in 1-tap!');
  };

  // Copy WhatsApp Numbers to Clipboard (Batch Broadcast Helper)
  const handleCopyNumbers = async () => {
    const targetList = selectedIds.length > 0
      ? students.filter(s => selectedIds.includes(s.id))
      : students;

    if (!targetList || targetList.length === 0) {
      showFeedback('No students found to copy numbers from.', 'warning');
      return;
    }

    const numbers = targetList
      .map(s => (s.whatsapp_number || s.phone || '').trim())
      .filter(Boolean);

    if (numbers.length === 0) {
      showFeedback('No valid phone numbers found.', 'warning');
      return;
    }

    const text = numbers.join(', ');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-999999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showFeedback(`Copied ${numbers.length} WhatsApp numbers to clipboard!`);
    } catch {
      showFeedback('Could not copy numbers automatically. Please allow clipboard permissions.', 'error');
    }
  };

  // Bulk Selection Handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.length === students.length && students.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map(s => s.id));
    }
  };

  const handleToggleSelectOne = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleBulkStatusChange = async (newStatus) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await api.bulkUpdateStudentStatus(selectedIds, newStatus);
      showFeedback(`Updated ${selectedIds.length} student(s) to "${newStatus}".`);
      setSelectedIds([]);
      await loadStudents();
    } catch (err) {
      showFeedback(err.message || 'Failed to update selected students.', 'error');
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      await api.bulkDeleteStudents(selectedIds);
      showFeedback(`Permanently deleted ${selectedIds.length} student record(s).`);
      setSelectedIds([]);
      setConfirmBulkDeleteOpen(false);
      await loadStudents();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete selected students.', 'error');
    } finally {
      setBulkProcessing(false);
    }
  };

  const getStatusBadge = (status) => {
    const s = (status || 'pending').toLowerCase();
    if (s === 'pending') {
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '0.25rem 0.6rem',
          borderRadius: 12,
          background: 'rgba(245, 158, 11, 0.14)',
          color: '#b45309',
          fontSize: '0.78rem',
          fontWeight: 700
        }}>
          <Clock size={12} />
          Pending Review
        </span>
      );
    }
    if (s === 'active') {
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '0.25rem 0.6rem',
          borderRadius: 12,
          background: 'rgba(34, 197, 94, 0.12)',
          color: '#15803d',
          fontSize: '0.78rem',
          fontWeight: 700
        }}>
          <Check size={12} />
          Active Enrolled
        </span>
      );
    }
    if (s === 'left') {
      return (
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '0.25rem 0.6rem',
          borderRadius: 12,
          background: 'rgba(239, 68, 68, 0.12)',
          color: '#dc2626',
          fontSize: '0.78rem',
          fontWeight: 700
        }}>
          <UserMinus size={12} />
          Left Group
        </span>
      );
    }
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '0.25rem 0.6rem',
        borderRadius: 12,
        background: 'rgba(100, 116, 139, 0.12)',
        color: '#475569',
        fontSize: '0.78rem',
        fontWeight: 700
      }}>
        <UserX size={12} />
        Inactive
      </span>
    );
  };

  // Helper to display formatted IST date & time
  const formatISTDateTime = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const parts = dateStr.split(' ');
      const datePart = parts[0];
      const timePart = parts[1] || '';
      return `${datePart} ${timePart.slice(0, 5)}`;
    } catch {
      return dateStr;
    }
  };

  const handlePauseInactive = async () => {
    setPausingInactive(true);
    try {
      const res = await api.deactivateInactiveStudents(90);
      showFeedback(res.message || 'Successfully paused inactive student accounts.');
      setConfirmPauseInactiveOpen(false);
      await loadStudents();
    } catch (err) {
      showFeedback(err.message || 'Failed to pause inactive students.', 'error');
    } finally {
      setPausingInactive(false);
    }
  };

  const handleToggle90dRule = async () => {
    const nextVal = !enforce90dRule;
    setSavingRule(true);
    try {
      const res = await api.saveInactivityRule(nextVal);
      const updatedVal = (res && res.enabled !== undefined) ? Boolean(res.enabled) : nextVal;
      setEnforce90dRule(updatedVal);
      showFeedback(updatedVal 
        ? 'Current Status: Enabled (>90 Days Inactivity Rule Active).' 
        : 'Current Status: Disabled (Unlimited Lifetime Access).');
    } catch (err) {
      showFeedback(err.message || 'Failed to update rule setting.', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const formatRelativeActivity = (dateStr) => {
    if (!dateStr) return 'Never';
    try {
      const now = new Date();
      const past = new Date(dateStr.replace(' ', 'T'));
      const diffMs = now - past;
      if (diffMs < 0) return 'Just now';
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffSec < 60) return 'Active just now';
      if (diffMin < 60) return `${diffMin}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 30) return `${diffDays}d ago`;
      if (diffDays < 90) return `${Math.floor(diffDays / 30)}mo ago`;
      return `${diffDays}d ago (>90d)`;
    } catch {
      return dateStr;
    }
  };

  // Filtered App Users for 'app_activity' sub-tab
  const appUsersList = useMemo(() => {
    return students.filter(s => Number(s.login_count || 0) > 0 || !!s.last_login_at || !!s.last_active_at);
  }, [students]);

  const filteredAppUsers = useMemo(() => {
    return appUsersList.filter(s => {
      // Search term filter
      if (activitySearchQuery.trim()) {
        const term = activitySearchQuery.toLowerCase().trim();
        const fullName = `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase();
        const phone = (s.whatsapp_number || s.phone || '').toLowerCase();
        const batch = (s.batch_name || s.batch || '').toLowerCase();
        if (!fullName.includes(term) && !phone.includes(term) && !batch.includes(term)) {
          return false;
        }
      }

      // Activity timeframe filter
      if (activityFilter === 'active_7d') {
        if (!s.last_active_at) return false;
        const diffDays = (new Date() - new Date(s.last_active_at.replace(' ', 'T'))) / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
      }
      if (activityFilter === 'active_30d') {
        if (!s.last_active_at) return false;
        const diffDays = (new Date() - new Date(s.last_active_at.replace(' ', 'T'))) / (1000 * 60 * 60 * 24);
        return diffDays <= 30;
      }
      if (activityFilter === 'inactive_90d') {
        const refDate = s.last_active_at || s.last_login_at || s.registered_at;
        if (!refDate) return false;
        const diffDays = (new Date() - new Date(refDate.replace(' ', 'T'))) / (1000 * 60 * 60 * 24);
        return diffDays > 90;
      }

      return true;
    });
  }, [appUsersList, activitySearchQuery, activityFilter]);

  return (
    <div className="student-manager-container">
      {/* Top Sub-Tab Navigation */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        marginBottom: '1.5rem',
        borderBottom: '1px solid var(--border-color, #e2e8f0)',
        paddingBottom: '0.75rem',
        flexWrap: 'wrap'
      }}>
        <button
          type="button"
          onClick={() => setActiveSubTab('registry')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '0.65rem 1.15rem',
            borderRadius: 10,
            fontSize: '0.88rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: activeSubTab === 'registry' ? '1.5px solid #4f46e5' : '1px solid var(--border-color, #cbd5e1)',
            background: activeSubTab === 'registry' ? '#4f46e5' : 'var(--bg-card, #ffffff)',
            color: activeSubTab === 'registry' ? '#ffffff' : 'var(--text-main, #334155)',
            boxShadow: activeSubTab === 'registry' ? '0 2px 6px rgba(79, 70, 229, 0.22)' : 'none',
            transition: 'all 0.16s ease'
          }}
        >
          <Users size={17} />
          <span>All Enrolled Students</span>
          <span style={{
            background: activeSubTab === 'registry' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.06)',
            padding: '0.12rem 0.5rem',
            borderRadius: 12,
            fontSize: '0.74rem',
            fontWeight: 700
          }}>
            {stats.total || 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('app_activity')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '0.65rem 1.15rem',
            borderRadius: 10,
            fontSize: '0.88rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: activeSubTab === 'app_activity' ? '1.5px solid #10b981' : '1px solid var(--border-color, #cbd5e1)',
            background: activeSubTab === 'app_activity' ? '#10b981' : 'var(--bg-card, #ffffff)',
            color: activeSubTab === 'app_activity' ? '#ffffff' : 'var(--text-main, #334155)',
            boxShadow: activeSubTab === 'app_activity' ? '0 2px 6px rgba(16, 185, 129, 0.22)' : 'none',
            transition: 'all 0.16s ease'
          }}
        >
          <Smartphone size={17} />
          <span>App Users & Activity</span>
          <span style={{
            background: activeSubTab === 'app_activity' ? 'rgba(255,255,255,0.25)' : 'rgba(16, 185, 129, 0.12)',
            color: activeSubTab === 'app_activity' ? '#ffffff' : '#059669',
            padding: '0.12rem 0.5rem',
            borderRadius: 12,
            fontSize: '0.74rem',
            fontWeight: 700
          }}>
            {stats.app_users || 0}
          </span>
        </button>
      </div>

      {/* SUB-TAB 1: Enrolled Students Registry */}
      {activeSubTab === 'registry' && (
        <>
          {/* 1. KPI Statistic Cards */}
          <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem'
      }}>
        {/* Total */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: 14,
          padding: '1.15rem 1.25rem',
          border: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(99, 102, 241, 0.12)',
            color: '#6366f1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Users size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
              Total Students
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main, #0f172a)' }}>
              {stats.total}
            </div>
          </div>
        </div>

        {/* Pending Review */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: 14,
          padding: '1.15rem 1.25rem',
          border: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(245, 158, 11, 0.12)',
            color: '#d97706',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Clock size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
              Pending Review
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#d97706' }}>
              {stats.pending || 0}
            </div>
          </div>
        </div>

        {/* Active Enrolled */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: 14,
          padding: '1.15rem 1.25rem',
          border: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(34, 197, 94, 0.12)',
            color: '#16a34a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <UserCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
              Active Enrolled
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#16a34a' }}>
              {stats.active}
            </div>
          </div>
        </div>

        {/* Left WA Group */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: 14,
          padding: '1.15rem 1.25rem',
          border: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <UserMinus size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
              Left WA Group
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#dc2626' }}>
              {stats.left}
            </div>
          </div>
        </div>

        {/* Deactivated */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: 14,
          padding: '1.15rem 1.25rem',
          border: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(100, 116, 139, 0.12)',
            color: '#64748b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <UserX size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
              Deactivated
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#64748b' }}>
              {stats.inactive}
            </div>
          </div>
        </div>
      </div>

      {/* Batch-wise Enrollment Summary Pills */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        overflowX: 'auto',
        paddingBottom: '0.5rem',
        marginBottom: '0.85rem'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: '0.8rem',
          fontWeight: 700,
          color: 'var(--text-muted, #64748b)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          paddingRight: '0.25rem',
          whiteSpace: 'nowrap'
        }}>
          <Layers size={14} />
          <span>Batches:</span>
        </div>

        {/* 'All Batches' pill */}
        <button
          type="button"
          onClick={() => setSelectedBatch('all')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '0.35rem 0.75rem',
            borderRadius: 20,
            fontSize: '0.8rem',
            fontWeight: selectedBatch === 'all' ? 700 : 500,
            border: selectedBatch === 'all' ? '1.5px solid #4f46e5' : '1px solid var(--border-color, #cbd5e1)',
            background: selectedBatch === 'all' ? '#4f46e5' : 'var(--bg-card, #ffffff)',
            color: selectedBatch === 'all' ? '#ffffff' : 'var(--text-main, #334155)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all 0.15s ease'
          }}
        >
          <span>All Batches</span>
          <span style={{
            background: selectedBatch === 'all' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.06)',
            padding: '0.1rem 0.45rem',
            borderRadius: 12,
            fontSize: '0.72rem',
            fontWeight: 700
          }}>
            {stats.total || 0}
          </span>
        </button>

        {/* Individual batch pills */}
        {availableBatches.map(b => {
          const bId = b.id || b.name;
          const bName = b.name || b.id;
          const isSelected = selectedBatch.toLowerCase() === bId.toLowerCase() || selectedBatch.toLowerCase() === bName.toLowerCase();
          const count = stats.batch_counts?.[bId] || stats.batch_counts?.[bName] || 0;

          return (
            <button
              key={bId}
              type="button"
              onClick={() => setSelectedBatch(isSelected ? 'all' : bId)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.35rem 0.75rem',
                borderRadius: 20,
                fontSize: '0.8rem',
                fontWeight: isSelected ? 700 : 500,
                border: isSelected ? '1.5px solid #4f46e5' : '1px solid var(--border-color, #cbd5e1)',
                background: isSelected ? '#4f46e5' : 'var(--bg-card, #ffffff)',
                color: isSelected ? '#ffffff' : 'var(--text-main, #334155)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease'
              }}
            >
              <span>{bName}</span>
              <span style={{
                background: isSelected ? 'rgba(255,255,255,0.25)' : (count > 0 ? 'rgba(79, 70, 229, 0.1)' : 'rgba(0,0,0,0.06)'),
                color: isSelected ? '#ffffff' : (count > 0 ? '#4f46e5' : 'inherit'),
                padding: '0.1rem 0.45rem',
                borderRadius: 12,
                fontSize: '0.72rem',
                fontWeight: 700
              }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Controls / Filter Bar */}
      <div style={{
        background: 'var(--bg-card, #ffffff)',
        borderRadius: 14,
        padding: '1rem 1.25rem',
        border: '1px solid var(--border-color, #e2e8f0)',
        marginBottom: '1.25rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem'
      }}>
        {/* Left side: Search & Dropdowns */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
          {/* Search */}
          <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px' }}>
            <input
              type="text"
              placeholder="Search by name, phone, city..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem 0.55rem 2.2rem',
                borderRadius: 8,
                border: '1px solid var(--border-color, #cbd5e1)',
                background: 'var(--bg-input, #ffffff)',
                color: 'var(--text-main, #0f172a)',
                fontSize: '0.86rem',
                boxSizing: 'border-box'
              }}
            />
            <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
          </div>

          {/* Batch Filter */}
          <div style={{ minWidth: 160 }}>
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                border: '1px solid var(--border-color, #cbd5e1)',
                background: 'var(--bg-input, #ffffff)',
                color: 'var(--text-main, #0f172a)',
                fontSize: '0.86rem',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Batches</option>
              {availableBatches.map(b => (
                <option key={b.id || b.name} value={b.id || b.name}>
                  {b.name || b.id}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter with Pending Review */}
          <div style={{ minWidth: 160 }}>
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: 8,
                border: '1px solid var(--border-color, #cbd5e1)',
                background: 'var(--bg-input, #ffffff)',
                color: 'var(--text-main, #0f172a)',
                fontSize: '0.86rem',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review ({stats.pending || 0})</option>
              <option value="active">Active Enrolled ({stats.active})</option>
              <option value="left">Left Group Only ({stats.left})</option>
              <option value="inactive">Inactive Only ({stats.inactive})</option>
            </select>
          </div>
        </div>

        {/* Right side: Batch Config, Export & Refresh Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {/* Registration Batches Settings Button */}
          <button
            type="button"
            className="btn-secondary"
            onClick={handleOpenBatchConfig}
            title="Configure which batches appear on registration page"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.55rem 0.85rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              color: '#4f46e5',
              borderColor: 'rgba(79, 70, 229, 0.3)',
              background: 'rgba(79, 70, 229, 0.04)'
            }}
          >
            <Sliders size={15} />
            <span>Open Batches {Array.isArray(allowedBatches) ? `(${allowedBatches.length})` : ''}</span>
          </button>

          {/* Copy Phone Numbers Button */}
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopyNumbers}
            title={selectedIds.length > 0 ? `Copy WhatsApp numbers of ${selectedIds.length} selected student(s)` : `Copy WhatsApp numbers of all ${students.length} filtered student(s)`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.55rem 0.85rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              color: '#4f46e5',
              borderColor: 'rgba(79, 70, 229, 0.3)',
              background: 'rgba(79, 70, 229, 0.04)'
            }}
          >
            <Copy size={15} />
            <span>Copy Numbers {selectedIds.length > 0 ? `(${selectedIds.length})` : students.length > 0 ? `(${students.length})` : ''}</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={loadStudents}
            disabled={loading}
            title="Refresh list"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.55rem 0.85rem',
              borderRadius: 8,
              fontSize: '0.85rem'
            }}
          >
            <RefreshCw size={15} className={loading ? 'spin-animate' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleExportCsv}
            title="Download CSV for Excel (IST Time & Full Phone)"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.55rem 0.95rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              color: '#059669',
              borderColor: 'rgba(5, 150, 105, 0.3)'
            }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          {/* Export VCF (1-Tap Mobile Contacts) */}
          <button
            type="button"
            className="btn-secondary"
            onClick={handleExportVcf}
            title="Download VCF contacts file: Tap on phone to save all students into contacts with 1-tap"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '0.55rem 0.95rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              color: '#d97706',
              borderColor: 'rgba(217, 119, 6, 0.3)',
              background: 'rgba(217, 119, 6, 0.04)'
            }}
          >
            <Download size={15} />
            <span>Export VCF (Contacts)</span>
          </button>
        </div>
      </div>

      {/* 3. Students Table */}
      <div style={{
        background: 'var(--bg-card, #ffffff)',
        borderRadius: 14,
        border: '1px solid var(--border-color, #e2e8f0)',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: 'var(--bg-card-hover, #f8fafc)', borderBottom: '1px solid var(--border-color, #e2e8f0)', color: 'var(--text-muted, #64748b)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <th style={{ padding: '0.75rem 0.5rem', width: 36, textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={students.length > 0 && selectedIds.length === students.length}
                    onChange={handleToggleSelectAll}
                    style={{ cursor: 'pointer', width: 16, height: 16, accentColor: '#4f46e5' }}
                    title="Select All Students"
                  />
                </th>
                <th style={{ padding: '0.75rem 0.75rem', width: 40 }}>#</th>
                <th style={{ padding: '0.75rem 1rem' }}>Student Name</th>
                <th style={{ padding: '0.75rem 1rem' }}>WhatsApp Number</th>
                <th style={{ padding: '0.75rem 1rem' }}>Batch</th>
                <th style={{ padding: '0.75rem 1rem' }}>Location</th>
                <th style={{ padding: '0.75rem 1rem' }}>Age / DOB</th>
                <th style={{ padding: '0.75rem 1rem' }}>Status Control</th>
                <th style={{ padding: '0.75rem 1rem' }}>Enrolled On (IST)</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
                    <RefreshCw size={24} className="spin-animate" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#6366f1' }} />
                    <span>Loading student records...</span>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
                    <Users size={32} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.4 }} />
                    <strong style={{ display: 'block', color: 'var(--text-main, #1e293b)', marginBottom: '0.25rem' }}>
                      No Students Found
                    </strong>
                    <span>No students match the current filters or no registrations yet.</span>
                  </td>
                </tr>
              ) : (
                students.map((student, idx) => (
                  <tr 
                    key={student.id} 
                    style={{ 
                      borderBottom: '1px solid var(--border-color, #e2e8f0)',
                      background: selectedIds.includes(student.id) ? 'rgba(79, 70, 229, 0.05)' : undefined,
                      transition: 'background 0.15s ease'
                    }}
                    className="admin-table-row"
                  >
                    {/* Checkbox */}
                    <td style={{ padding: '0.85rem 0.5rem', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(student.id)}
                        onChange={() => handleToggleSelectOne(student.id)}
                        style={{ cursor: 'pointer', width: 16, height: 16, accentColor: '#4f46e5' }}
                      />
                    </td>

                    {/* Index */}
                    <td style={{ padding: '0.85rem 0.75rem', color: 'var(--text-muted, #94a3b8)', fontWeight: 500 }}>
                      {idx + 1}
                    </td>

                    {/* Name & App User Highlight */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                          {student.first_name} {student.last_name}
                        </span>
                        {/* Highlight active app users (only for active enrolled students, not inactive/disabled) */}
                        {student.status === 'active' && (Number(student.login_count || 0) > 0 || !!student.last_login_at) && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              padding: '0.12rem 0.45rem',
                              borderRadius: 10,
                              background: 'rgba(16, 185, 129, 0.12)',
                              color: '#059669',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              border: '1px solid rgba(16, 185, 129, 0.28)'
                            }}
                            title={`Active App User • ${student.login_count || 1} logins • Last active: ${formatRelativeActivity(student.last_active_at || student.last_login_at)}`}
                          >
                            <Smartphone size={10} />
                            <span>App User</span>
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.74rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>
                        {student.address && (
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 160 }}>
                            {student.address}
                          </span>
                        )}
                        {student.status === 'active' && (student.last_active_at || student.last_login_at) && (
                          <span style={{ color: '#059669', fontWeight: 600, fontSize: '0.71rem' }}>
                            • {formatRelativeActivity(student.last_active_at || student.last_login_at)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* WhatsApp */}
                    <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (onMessageStudent) {
                            onMessageStudent(student);
                          } else {
                            window.open(getWhatsAppLink(student), '_blank');
                          }
                        }}
                        title="Open WhatsApp Hub (Individual Destination) with templates"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          color: '#16a34a',
                          fontWeight: 600,
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                          font: 'inherit'
                        }}
                      >
                        <MessageCircle size={15} color="#25D366" />
                        <span style={{ textDecoration: 'underline dotted' }}>{student.whatsapp_number}</span>
                      </button>
                    </td>

                    {/* Batch */}
                    <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.2rem 0.55rem',
                        borderRadius: 6,
                        background: 'rgba(99, 102, 241, 0.1)',
                        color: '#4f46e5',
                        fontWeight: 600,
                        fontSize: '0.8rem'
                      }}>
                        {student.batch_name || student.batch}
                      </span>
                    </td>

                    {/* City */}
                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-main, #334155)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={13} style={{ color: 'var(--text-muted, #94a3b8)' }} />
                        <span>{student.city}</span>
                      </div>
                    </td>

                    {/* Age / DOB */}
                    <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-main, #0f172a)' }}>
                        {student.age ? `${student.age} Yrs` : '-'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)' }}>
                        {student.dob || ''}
                      </div>
                    </td>

                    {/* Status with Inline Dropdown Selector */}
                    <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                      <select
                        value={student.status || 'pending'}
                        onChange={e => handleStatusChange(student.id, e.target.value)}
                        style={{
                          padding: '0.3rem 0.5rem',
                          borderRadius: 8,
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: '1px solid var(--border-color, #cbd5e1)',
                          background: student.status === 'active'
                            ? 'rgba(34, 197, 94, 0.12)'
                            : student.status === 'left'
                            ? 'rgba(239, 68, 68, 0.12)'
                            : student.status === 'inactive'
                            ? 'rgba(100, 116, 139, 0.12)'
                            : 'rgba(245, 158, 11, 0.14)',
                          color: student.status === 'active'
                            ? '#15803d'
                            : student.status === 'left'
                            ? '#dc2626'
                            : student.status === 'inactive'
                            ? '#475569'
                            : '#b45309'
                        }}
                      >
                        <option value="pending">⏳ Pending Review</option>
                        <option value="active">✅ Active Enrolled</option>
                        <option value="left">🚪 Left WA Group</option>
                        <option value="inactive">⛔ Inactive / Disabled</option>
                      </select>
                    </td>

                    {/* Enrolled On (IST) */}
                    <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted, #64748b)' }}>
                      {formatISTDateTime(student.registered_at)}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {/* WhatsApp Direct Chat / Template Message Button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (onMessageStudent) {
                              onMessageStudent(student);
                            } else {
                              window.open(getWhatsAppLink(student), '_blank');
                            }
                          }}
                          className="icon-btn"
                          title="Message student in WhatsApp Hub (Individual Destination with templates)"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: 'rgba(37, 211, 102, 0.12)',
                            color: '#15803d',
                            border: 'none',
                            cursor: 'pointer'
                          }}
                        >
                          <MessageCircle size={16} />
                        </button>

                        {/* Send Batch WhatsApp Group Invite Button */}
                        <a
                          href={getWhatsAppGroupInviteLink(student)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="icon-btn"
                          title="Send Batch WhatsApp Group Invite Link"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: 'rgba(99, 102, 241, 0.1)',
                            color: '#4f46e5'
                          }}
                        >
                          <Users size={15} />
                        </a>

                        {/* View Details */}
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setViewStudent(student)}
                          title="View Full Details"
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Eye size={16} />
                        </button>

                        {/* Edit Record */}
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setEditingStudent(student);
                            setEditForm({ ...student });
                          }}
                          title="Edit Student Info"
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Edit2 size={15} />
                        </button>

                        {/* Delete Record */}
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setStudentToDelete(student)}
                          title="Delete Student"
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--danger-color, #ef4444)'
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div style={{
          padding: '0.75rem 1.25rem',
          background: 'var(--bg-card-hover, #f8fafc)',
          borderTop: '1px solid var(--border-color, #e2e8f0)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.8rem',
          color: 'var(--text-muted, #64748b)'
        }}>
          <span>Showing {students.length} student record(s)</span>
          <span style={{ fontSize: '0.75rem' }}>Timezone: <strong>IST (UTC+5:30)</strong> • Database: <code>epata_db/students.db</code></span>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 100,
          background: 'var(--bg-card, #ffffff)',
          border: '1.5px solid #4f46e5',
          borderRadius: 14,
          padding: '0.75rem 1.25rem',
          boxShadow: '0 10px 30px rgba(79, 70, 229, 0.25), 0 4px 6px -2px rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{
              background: '#4f46e5',
              color: '#ffffff',
              borderRadius: '50%',
              width: 24,
              height: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.75rem',
              fontWeight: 800
            }}>
              {selectedIds.length}
            </span>
            <strong style={{ fontSize: '0.88rem', color: 'var(--text-main, #0f172a)' }}>
              Selected
            </strong>
          </div>

          <div style={{ height: 20, width: 1, background: 'var(--border-color, #cbd5e1)' }} />

          {/* Bulk Status Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={bulkProcessing}
              onClick={() => handleBulkStatusChange('active')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '0.4rem 0.75rem',
                borderRadius: 8,
                border: '1px solid #86efac',
                background: '#f0fdf4',
                color: '#15803d',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: bulkProcessing ? 'not-allowed' : 'pointer'
              }}
            >
              <Check size={14} />
              <span>Mark Active</span>
            </button>

            <button
              type="button"
              disabled={bulkProcessing}
              onClick={() => handleBulkStatusChange('pending')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '0.4rem 0.75rem',
                borderRadius: 8,
                border: '1px solid #fde68a',
                background: '#fffbeb',
                color: '#b45309',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: bulkProcessing ? 'not-allowed' : 'pointer'
              }}
            >
              <Clock size={14} />
              <span>Mark Pending</span>
            </button>

            <button
              type="button"
              disabled={bulkProcessing}
              onClick={() => handleBulkStatusChange('left')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '0.4rem 0.75rem',
                borderRadius: 8,
                border: '1px solid #fca5a5',
                background: '#fef2f2',
                color: '#dc2626',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: bulkProcessing ? 'not-allowed' : 'pointer'
              }}
            >
              <UserMinus size={14} />
              <span>Left Group</span>
            </button>

            <button
              type="button"
              disabled={bulkProcessing}
              onClick={() => handleBulkStatusChange('inactive')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '0.4rem 0.75rem',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#475569',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: bulkProcessing ? 'not-allowed' : 'pointer'
              }}
            >
              <UserX size={14} />
              <span>Deactivate</span>
            </button>

            <button
              type="button"
              disabled={bulkProcessing}
              onClick={() => setConfirmBulkDeleteOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '0.4rem 0.75rem',
                borderRadius: 8,
                border: '1px solid #fca5a5',
                background: '#dc2626',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: bulkProcessing ? 'not-allowed' : 'pointer'
              }}
            >
              <Trash2 size={14} />
              <span>Delete Selected</span>
            </button>
          </div>

          <div style={{ height: 20, width: 1, background: 'var(--border-color, #cbd5e1)' }} />

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted, #64748b)',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
              padding: '0.25rem 0.5rem'
            }}
          >
            Deselect All
          </button>
        </div>
      )}
        </>
      )}

      {/* SUB-TAB 2: App Users & Active Sessions */}
      {activeSubTab === 'app_activity' && (
        <div className="app-activity-container">
          {/* 90-Day Inactivity Rule Policy & Toggle Switch */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1.25rem',
            padding: '1.1rem 1.35rem',
            borderRadius: 14,
            border: enforce90dRule ? '1.5px solid rgba(16, 185, 129, 0.35)' : '1.5px solid rgba(245, 158, 11, 0.4)',
            background: enforce90dRule ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.06)',
            marginBottom: '1.5rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 280, flex: '1 1 320px' }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: enforce90dRule ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                color: enforce90dRule ? '#059669' : '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.96rem', color: 'var(--text-main, #0f172a)' }}>
                    &gt;90 Days Inactivity Rule
                  </strong>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted, #64748b)' }}>
                      Current Status:
                    </span>
                    <span style={{
                      padding: '0.22rem 0.75rem',
                      borderRadius: 999,
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: enforce90dRule ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.14)',
                      border: enforce90dRule ? '1px solid #10b981' : '1px solid #ef4444',
                      color: enforce90dRule ? '#059669' : '#dc2626'
                    }}>
                      <span style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: enforce90dRule ? '#10b981' : '#ef4444'
                      }} />
                      {enforce90dRule ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted, #64748b)', lineHeight: 1.45 }}>
                  {enforce90dRule
                    ? 'Students inactive for >90 days will be gently paused upon login and guided to contact the teacher/admin.'
                    : 'Rule is disabled. All students can log in and use the app freely with unlimited lifetime access.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={savingRule}
              onClick={handleToggle90dRule}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '0.6rem 1.25rem',
                borderRadius: 10,
                fontSize: '0.86rem',
                fontWeight: 700,
                cursor: savingRule ? 'wait' : 'pointer',
                border: enforce90dRule ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #10b981',
                background: enforce90dRule ? 'var(--bg-card, #ffffff)' : '#10b981',
                color: enforce90dRule ? '#dc2626' : '#ffffff',
                boxShadow: enforce90dRule ? 'none' : '0 2px 8px rgba(16, 185, 129, 0.28)',
                transition: 'all 0.18s ease'
              }}
            >
              {savingRule ? (
                <span>Updating Rule...</span>
              ) : enforce90dRule ? (
                <>
                  <PowerOff size={15} />
                  <span>Disable &gt;90 Rule (Allow Unlimited)</span>
                </>
              ) : (
                <>
                  <Check size={15} />
                  <span>Enable &gt;90 Rule (90-Day Bound)</span>
                </>
              )}
            </button>
          </div>

          {/* 1. App Activity KPI Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem'
          }}>
            {/* Total App Users */}
            <div style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: 14,
              padding: '1.15rem 1.25rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Smartphone size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
                  Total App Users
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#10b981' }}>
                  {stats.app_users || appUsersList.length}
                </div>
              </div>
            </div>

            {/* Active This Week */}
            <div style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: 14,
              padding: '1.15rem 1.25rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(59, 130, 246, 0.12)',
                color: '#3b82f6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Activity size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
                  Active (≤ 7 Days)
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#3b82f6' }}>
                  {stats.active_7d || 0}
                </div>
              </div>
            </div>

            {/* Active This Month */}
            <div style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: 14,
              padding: '1.15rem 1.25rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(99, 102, 241, 0.12)',
                color: '#6366f1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Calendar size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
                  Active (≤ 30 Days)
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#6366f1' }}>
                  {stats.active_30d || 0}
                </div>
              </div>
            </div>

            {/* Inactive (>90 Days) */}
            <div style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: 14,
              padding: '1.15rem 1.25rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: (stats.inactive_90d || 0) > 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(100, 116, 139, 0.12)',
                color: (stats.inactive_90d || 0) > 0 ? '#d97706' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <PowerOff size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted, #64748b)', textTransform: 'uppercase' }}>
                  Inactive (&gt; 90 Days)
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: (stats.inactive_90d || 0) > 0 ? '#d97706' : '#64748b' }}>
                  {stats.inactive_90d || 0}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Activity Filter & Maintenance Toolbar */}
          <div style={{
            background: 'var(--bg-card, #ffffff)',
            borderRadius: 14,
            padding: '1rem 1.25rem',
            border: '1px solid var(--border-color, #e2e8f0)',
            marginBottom: '1.25rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem'
          }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
              {/* Search App Users */}
              <div style={{ position: 'relative', minWidth: 240, flex: '1 1 240px' }}>
                <input
                  type="text"
                  placeholder="Search app users by name, phone, batch..."
                  value={activitySearchQuery}
                  onChange={e => setActivitySearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem 0.55rem 2.2rem',
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-input, #ffffff)',
                    color: 'var(--text-main, #0f172a)',
                    fontSize: '0.86rem',
                    boxSizing: 'border-box'
                  }}
                />
                <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
              </div>

              {/* Timeframe Filter Dropdown */}
              <div style={{ minWidth: 190 }}>
                <select
                  value={activityFilter}
                  onChange={e => setActivityFilter(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: 8,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-input, #ffffff)',
                    color: 'var(--text-main, #0f172a)',
                    fontSize: '0.86rem',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">All App Users ({appUsersList.length})</option>
                  <option value="active_7d">Active Recently (≤ 7 Days)</option>
                  <option value="active_30d">Active This Month (≤ 30 Days)</option>
                  <option value="inactive_90d">Inactive (&gt; 90 Days)</option>
                </select>
              </div>
            </div>

            {/* Maintenance: Gently Pause Inactive (>90d) Accounts */}
            <div>
              <button
                type="button"
                onClick={() => setConfirmPauseInactiveOpen(true)}
                title="Gently pause accounts inactive for over 90 days"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0.55rem 1rem',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  background: 'rgba(245, 158, 11, 0.1)',
                  color: '#b45309',
                  transition: 'all 0.15s ease'
                }}
              >
                <PowerOff size={15} />
                <span>Pause Inactive (&gt;90 Days)</span>
                {(stats.inactive_90d || 0) > 0 && (
                  <span style={{
                    background: '#d97706',
                    color: '#fff',
                    padding: '0.1rem 0.45rem',
                    borderRadius: 10,
                    fontSize: '0.72rem',
                    fontWeight: 700
                  }}>
                    {stats.inactive_90d}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* 3. App Users & Activity Table */}
          <div style={{
            background: 'var(--bg-card, #ffffff)',
            borderRadius: 14,
            border: '1px solid var(--border-color, #e2e8f0)',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
          }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-card-hover, #f8fafc)', borderBottom: '1px solid var(--border-color, #e2e8f0)', color: 'var(--text-muted, #64748b)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    <th style={{ padding: '0.75rem 0.75rem', width: 40 }}>#</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Student Name</th>
                    <th style={{ padding: '0.75rem 1rem' }}>WhatsApp Number</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Batch</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Total Logins</th>
                    <th style={{ padding: '0.75rem 1rem' }}>First Enrolled</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Last Active in App</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Activity Status</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
                        <RefreshCw size={24} className="spin-animate" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#10b981' }} />
                        <span>Loading active app users...</span>
                      </td>
                    </tr>
                  ) : filteredAppUsers.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
                        <Smartphone size={32} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.4 }} />
                        <strong style={{ display: 'block', color: 'var(--text-main, #1e293b)', marginBottom: '0.25rem' }}>
                          No App Users Found
                        </strong>
                        <span>
                          {activitySearchQuery || activityFilter !== 'all' 
                            ? 'No students match your search or activity filter.' 
                            : 'Students who log into protected pages on their devices will appear here automatically.'}
                        </span>
                      </td>
                    </tr>
                  ) : (
                    filteredAppUsers.map((student, idx) => {
                      // Calculate inactivity age
                      const refTime = student.last_active_at || student.last_login_at || student.registered_at;
                      const diffDays = refTime 
                        ? Math.floor((new Date() - new Date(refTime.replace(' ', 'T'))) / (1000 * 60 * 60 * 24))
                        : 999;
                      
                      let activityBadge = null;
                      if (student.status === 'inactive') {
                        activityBadge = (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '0.2rem 0.55rem',
                            borderRadius: 12,
                            background: 'rgba(100, 116, 139, 0.12)',
                            color: '#64748b',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}>
                            Paused / Inactive
                          </span>
                        );
                      } else if (diffDays <= 7) {
                        activityBadge = (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '0.2rem 0.55rem',
                            borderRadius: 12,
                            background: 'rgba(34, 197, 94, 0.12)',
                            color: '#15803d',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}>
                            ● Active Recently
                          </span>
                        );
                      } else if (diffDays <= 30) {
                        activityBadge = (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '0.2rem 0.55rem',
                            borderRadius: 12,
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: '#1d4ed8',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}>
                            ● Within 30 Days
                          </span>
                        );
                      } else if (diffDays <= 90) {
                        activityBadge = (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '0.2rem 0.55rem',
                            borderRadius: 12,
                            background: 'rgba(245, 158, 11, 0.12)',
                            color: '#b45309',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}>
                            ● 30-90 Days Away
                          </span>
                        );
                      } else {
                        activityBadge = (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '0.2rem 0.55rem',
                            borderRadius: 12,
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#dc2626',
                            fontSize: '0.74rem',
                            fontWeight: 700
                          }}>
                            ● &gt; 90 Days Inactive
                          </span>
                        );
                      }

                      return (
                        <tr 
                          key={student.id} 
                          style={{ borderBottom: '1px solid var(--border-color, #e2e8f0)' }}
                          className="admin-table-row"
                        >
                          <td style={{ padding: '0.85rem 0.75rem', color: 'var(--text-muted, #94a3b8)', fontWeight: 500 }}>
                            {idx + 1}
                          </td>

                          {/* Student Name */}
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                              {student.first_name} {student.last_name}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>
                              {student.city || 'Student'} • {student.status === 'active' ? 'Active Enrolled' : student.status}
                            </div>
                          </td>

                          {/* WhatsApp */}
                          <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (onMessageStudent) {
                                  onMessageStudent(student);
                                } else {
                                  window.open(getWhatsAppLink(student), '_blank');
                                }
                              }}
                              title="Chat on WhatsApp"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                color: '#16a34a',
                                fontWeight: 600,
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                padding: 0,
                                font: 'inherit'
                              }}
                            >
                              <MessageCircle size={15} color="#25D366" />
                              <span style={{ textDecoration: 'underline dotted' }}>{student.whatsapp_number}</span>
                            </button>
                          </td>

                          {/* Batch */}
                          <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.55rem',
                              borderRadius: 6,
                              background: 'rgba(99, 102, 241, 0.1)',
                              color: '#4f46e5',
                              fontWeight: 600,
                              fontSize: '0.8rem'
                            }}>
                              {student.batch_name || student.batch}
                            </span>
                          </td>

                          {/* Total Logins */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: 28,
                              padding: '0.18rem 0.5rem',
                              borderRadius: 12,
                              background: 'rgba(16, 185, 129, 0.12)',
                              color: '#059669',
                              fontSize: '0.78rem',
                              fontWeight: 800
                            }}>
                              {student.login_count || 1}
                            </span>
                          </td>

                          {/* First Enrolled */}
                          <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', fontSize: '0.82rem', color: 'var(--text-muted, #64748b)' }}>
                            {formatISTDateTime(student.registered_at)}
                          </td>

                          {/* Last Active */}
                          <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                            <div 
                              style={{ fontWeight: 600, color: 'var(--text-main, #0f172a)' }}
                              title={student.last_active_at || student.last_login_at || 'Never'}
                            >
                              {formatRelativeActivity(student.last_active_at || student.last_login_at)}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)' }}>
                              {formatISTDateTime(student.last_active_at || student.last_login_at)}
                            </div>
                          </td>

                          {/* Activity Badge */}
                          <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                            {activityBadge}
                          </td>

                          {/* Actions */}
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              {/* Direct WhatsApp */}
                              <a
                                href={getWhatsAppLink(student)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open WhatsApp Chat"
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 8,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background: 'rgba(37, 211, 102, 0.12)',
                                  color: '#16a34a',
                                  textDecoration: 'none'
                                }}
                              >
                                <MessageCircle size={15} />
                              </a>

                              {/* View Details */}
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => setViewStudent(student)}
                                title="View Full Profile"
                                style={{ width: 32, height: 32, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <Eye size={16} />
                              </button>

                              {/* Quick Pause / Reactivate */}
                              <button
                                type="button"
                                onClick={() => handleStatusChange(student.id, student.status === 'active' ? 'inactive' : 'active')}
                                title={student.status === 'active' ? 'Pause / Deactivate Account' : 'Reactivate Account'}
                                style={{
                                  padding: '0.25rem 0.55rem',
                                  borderRadius: 8,
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  border: student.status === 'active' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                                  background: student.status === 'active' ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                                  color: student.status === 'active' ? '#dc2626' : '#059669',
                                  cursor: 'pointer'
                                }}
                              >
                                {student.status === 'active' ? 'Pause' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div style={{
              padding: '0.75rem 1.25rem',
              background: 'var(--bg-card-hover, #f8fafc)',
              borderTop: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.8rem',
              color: 'var(--text-muted, #64748b)'
            }}>
              <span>Showing {filteredAppUsers.length} of {appUsersList.length} app user(s)</span>
              <span style={{ fontSize: '0.75rem' }}>Auto-synced from device logins and activity heartbeats</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. Allowed Batches Configuration Modal */}
      {batchModalOpen && (
        <div className="modal-overlay" onClick={() => setBatchModalOpen(false)} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 480, padding: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                  Registration Open Batches
                </h3>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted, #64748b)' }}>
                  Check the batches that should appear in the public registration form dropdown.
                </p>
              </div>
              <button className="icon-btn" onClick={() => setBatchModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Live Registration Sidebar Drawer Visibility Setting Card */}
            <div style={{
              margin: '0.75rem 0 1rem',
              padding: '0.85rem 1rem',
              borderRadius: 10,
              background: isMenuVisible ? 'rgba(22, 163, 74, 0.06)' : 'rgba(239, 68, 68, 0.06)',
              border: `1px solid ${isMenuVisible ? 'rgba(22, 163, 74, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                  Sidebar "Live Registration" Menu Item
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>
                  {isMenuVisible
                    ? 'Students & users currently see Live Registration in sidebar drawer.'
                    : 'Menu is currently hidden from sidebar drawer.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleToggleMenuVisibility()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0.45rem 0.8rem',
                  borderRadius: 8,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: 'none',
                  background: isMenuVisible ? '#16a34a' : '#dc2626',
                  color: '#ffffff',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                }}
              >
                {isMenuVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                <span>{isMenuVisible ? 'ON (Visible)' : 'OFF (Hidden)'}</span>
              </button>
            </div>

            {/* Select All / Deselect All Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0.6rem 0' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted, #64748b)' }}>
                {tempAllowedBatches.length} of {(masterData?.batches || []).length} batches open
              </span>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => setTempAllowedBatches((masterData?.batches || []).map(b => b.id || b.name))}
                  style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: 6,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-card, #ffffff)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: '#4f46e5'
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setTempAllowedBatches([])}
                  style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: 6,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-card, #ffffff)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: '#dc2626'
                  }}
                >
                  Deselect All (Close All)
                </button>
              </div>
            </div>

            <div style={{ maxHeight: 280, overflowY: 'auto', margin: '0.5rem 0 1rem', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 10, padding: '0.75rem' }}>
              {(masterData?.batches || []).length === 0 ? (
                <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
                  No batches configured in Master Data.
                </div>
              ) : (
                (masterData?.batches || []).map(b => {
                  const bId = b.id || b.name;
                  const isChecked = tempAllowedBatches.includes(bId);
                  const dateStatus = getBatchDateStatus(b);
                  const hasDates = Boolean((b.start_date || '').trim() || (b.end_date || '').trim());
                  const durationText = formatBatchDuration(b.start_date, b.end_date);
                  return (
                    <label
                      key={bId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.65rem 0.75rem',
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: isChecked ? 'rgba(99, 102, 241, 0.08)' : 'transparent',
                        marginBottom: 4,
                        transition: 'background 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleBatchSelection(bId)}
                          style={{ width: 16, height: 16, cursor: 'pointer' }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ fontSize: '0.9rem', color: 'var(--text-main, #0f172a)' }}>{b.name || b.id}</strong>
                            <span className={`status-badge ${dateStatus.badgeClass}`} style={{ fontSize: '0.7rem', padding: '1px 6px', pointerEvents: 'none' }}>
                              {dateStatus.label}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>
                            <span>{b.language_id || b.language || 'Language'} • {b.subject_id || b.subject || 'Subject'}</span>
                            {hasDates && (
                              <span style={{ marginLeft: 8, color: dateStatus.isLive ? 'var(--accent-color, #4f46e5)' : 'inherit', fontWeight: 500 }}>
                                📅 {durationText}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {isChecked && <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#4f46e5' }}>Open</span>}
                    </label>
                  );
                })
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid var(--border-color, #e2e8f0)' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setBatchModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleSaveAllowedBatches}
                disabled={savingBatches}
                style={{ padding: '0.6rem 1.25rem' }}
              >
                {savingBatches ? 'Saving...' : 'Save Open Batches'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. View Student Details Modal */}
      {viewStudent && (
        <div className="modal-overlay" onClick={() => setViewStudent(null)} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 520, padding: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6366f1', textTransform: 'uppercase' }}>
                  Student Profile
                </span>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                  {viewStudent.first_name} {viewStudent.last_name}
                </h3>
              </div>
              <button className="icon-btn" onClick={() => setViewStudent(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '1rem',
              background: 'var(--bg-card-hover, #f8fafc)',
              borderRadius: 12,
              padding: '1.25rem',
              marginBottom: '1.25rem',
              fontSize: '0.875rem'
            }}>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>WhatsApp Phone</span>
                <strong style={{ color: '#15803d' }}>{viewStudent.whatsapp_number}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>Batch</span>
                <strong>{viewStudent.batch_name || viewStudent.batch}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>Status</span>
                <div style={{ marginTop: 2 }}>{getStatusBadge(viewStudent.status)}</div>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>Age / Date of Birth</span>
                <strong>{viewStudent.age ? `${viewStudent.age} Years` : '-'} ({viewStudent.dob})</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>City</span>
                <strong>{viewStudent.city}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem' }}>Enrolled On (IST)</span>
                <strong>{formatISTDateTime(viewStudent.registered_at)}</strong>
              </div>
            </div>

            {viewStudent.address && (
              <div style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem', marginBottom: 2 }}>Address:</span>
                <p style={{ margin: 0, color: 'var(--text-main, #334155)', background: 'var(--bg-card-hover, #f8fafc)', padding: '0.65rem 0.85rem', borderRadius: 8 }}>
                  {viewStudent.address}
                </p>
              </div>
            )}

            {viewStudent.additional_info && (
              <div style={{ marginBottom: '1.25rem', fontSize: '0.875rem' }}>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block', fontSize: '0.75rem', marginBottom: 2 }}>Additional Information / Queries:</span>
                <p style={{ margin: 0, color: 'var(--text-main, #334155)', background: 'var(--bg-card-hover, #f8fafc)', padding: '0.65rem 0.85rem', borderRadius: 8 }}>
                  {viewStudent.additional_info}
                </p>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid var(--border-color, #e2e8f0)', flexWrap: 'wrap' }}>
              <a
                href={getWhatsAppGroupInviteLink(viewStudent)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0.6rem 1rem',
                  borderRadius: 8,
                  background: '#4f46e5',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  textDecoration: 'none'
                }}
              >
                <Users size={16} />
                <span>Send Group Invite Link</span>
              </a>

              <a
                href={getWhatsAppLink(viewStudent)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0.6rem 1rem',
                  borderRadius: 8,
                  background: '#25D366',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  textDecoration: 'none'
                }}
              >
                <MessageCircle size={16} />
                <span>Direct WhatsApp Chat</span>
              </a>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setViewStudent(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Edit Student Modal */}
      {editingStudent && editForm && (
        <div className="modal-overlay" onClick={() => setEditingStudent(null)} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 540, padding: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
                Edit Student Details
              </h3>
              <button className="icon-btn" onClick={() => setEditingStudent(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>First Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.first_name || ''}
                    onChange={e => setEditForm(prev => ({ ...prev, first_name: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Last Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.last_name || ''}
                    onChange={e => setEditForm(prev => ({ ...prev, last_name: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Country Code</label>
                  <input
                    type="text"
                    value={editForm.country_code || '+91'}
                    onChange={e => setEditForm(prev => ({ ...prev, country_code: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Phone</label>
                  <input
                    type="text"
                    required
                    value={editForm.phone || ''}
                    onChange={e => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Date of Birth</label>
                  <input
                    type="date"
                    required
                    value={editForm.dob || ''}
                    onChange={e => setEditForm(prev => ({ ...prev, dob: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Status</label>
                  <select
                    value={editForm.status || 'pending'}
                    onChange={e => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  >
                    <option value="pending">⏳ Pending Review</option>
                    <option value="active">✅ Active Enrolled</option>
                    <option value="left">🚪 Left WA Group</option>
                    <option value="inactive">⛔ Inactive / Disabled</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Batch</label>
                  <select
                    value={editForm.batch || ''}
                    onChange={e => {
                      const selected = availableBatches.find(b => (b.id || b.name) === e.target.value);
                      setEditForm(prev => ({
                        ...prev,
                        batch: e.target.value,
                        batch_name: selected?.name || e.target.value
                      }));
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  >
                    {availableBatches.map(b => (
                      <option key={b.id || b.name} value={b.id || b.name}>{b.name || b.id}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>City</label>
                  <input
                    type="text"
                    required
                    value={editForm.city || ''}
                    onChange={e => setEditForm(prev => ({ ...prev, city: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '0.75rem' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Address</label>
                <input
                  type="text"
                  value={editForm.address || ''}
                  onChange={e => setEditForm(prev => ({ ...prev, address: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 4 }}>Additional Information</label>
                <textarea
                  rows={2}
                  value={editForm.additional_info || ''}
                  onChange={e => setEditForm(prev => ({ ...prev, additional_info: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid var(--border-color, #cbd5e1)', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color, #e2e8f0)', paddingTop: '1rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setEditingStudent(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!studentToDelete}
        title="Remove Student Record"
        message={`Are you sure you want to delete ${studentToDelete?.first_name} ${studentToDelete?.last_name} (${studentToDelete?.whatsapp_number}) from the database? This action cannot be undone.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setStudentToDelete(null)}
        confirmText="Yes, Delete Student"
      />

      {/* 8. Bulk Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmBulkDeleteOpen}
        title={`Delete ${selectedIds.length} Student Record(s)?`}
        message={`Are you sure you want to permanently delete the ${selectedIds.length} selected student registration(s) from the database? This action cannot be undone.`}
        onConfirm={handleBulkDeleteConfirm}
        onCancel={() => setConfirmBulkDeleteOpen(false)}
        confirmText={bulkProcessing ? 'Deleting...' : 'Yes, Delete Selected'}
      />

      {/* 9. Gently Pause Inactive Accounts (>90 Days) Modal */}
      <ConfirmModal
        isOpen={confirmPauseInactiveOpen}
        title="Gently Pause Inactive Student Accounts (>90 Days)"
        message={`Are you sure you want to gently pause student accounts that haven't used the app in over 90 days? Currently ${stats.inactive_90d || 0} student(s) qualify. If they return and log in, they will be greeted with a warm, polite message advising them to contact the admin to reactivate.`}
        onConfirm={handlePauseInactive}
        onCancel={() => setConfirmPauseInactiveOpen(false)}
        confirmText={pausingInactive ? 'Pausing Inactive Accounts...' : 'Yes, Pause Inactive Accounts'}
      />
    </div>
  );
}

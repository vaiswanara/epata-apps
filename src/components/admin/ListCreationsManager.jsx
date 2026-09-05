import React, { useState, useMemo } from 'react';
import { 
  Plus, Edit2, Trash2, ArrowUp, ArrowDown, X, Tag, FolderTree, 
  Layers, Search, Filter, CheckCircle2, AlertCircle, Eye
} from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { api } from '../../services/api';
import { isSubjectMatch } from '../../utils/resourceUtils';

export function ListCreationsManager({
  topics = [],
  subTopics = [],
  languages = [],
  subjects = [],
  onRefresh,
  showFeedback
}) {
  const [activeSubView, setActiveSubView] = useState('topics'); // 'topics' | 'sub_topics'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLang, setFilterLang] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterParentTopic, setFilterParentTopic] = useState('all');

  // Topic Modal State
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [topicForm, setTopicForm] = useState({
    id: '',
    name: '',
    language: 'all',
    subject: 'all',
    sort_order: 0,
    status: 'active'
  });

  // Sub-Topic Modal State
  const [subTopicModalOpen, setSubTopicModalOpen] = useState(false);
  const [editingSubTopic, setEditingSubTopic] = useState(null);
  const [subTopicForm, setSubTopicForm] = useState({
    id: '',
    topic_id: 'General',
    name: '',
    language: 'all',
    subject: 'all',
    sort_order: 0,
    status: 'active'
  });

  const [saving, setSaving] = useState(false);

  // Delete Modals
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteType, setDeleteType] = useState(null); // 'topic' | 'sub_topic'
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const capitalize = (str) => str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

  // Get user-friendly display name for subjects
  const getSubjectDisplayName = (sub) => {
    if (!sub || sub.toLowerCase() === 'all') return 'All Subjects';
    if (sub.toLowerCase() === 'general') return 'General';
    const found = (subjects || []).find(s => (s.id || '').toLowerCase() === sub.toLowerCase());
    if (found) return found.name;
    if (sub.toLowerCase() === 'astrology' || sub.toLowerCase().startsWith('ast-')) return 'Astrology';
    if (sub.toLowerCase() === 'psychology' || sub.toLowerCase().startsWith('ms-')) return 'Psychology';
    return capitalize(sub);
  };

  const normalizeSubjectForSelect = (sub) => {
    if (!sub || sub.toLowerCase() === 'all') return 'all';
    if (sub.toLowerCase() === 'general') return 'General';
    if (sub.toLowerCase() === 'astrology' || sub.toLowerCase().startsWith('ast-')) return 'astrology';
    if (sub.toLowerCase() === 'psychology' || sub.toLowerCase().startsWith('ms-')) return 'psychology';
    return sub.toLowerCase();
  };

  // Count subtopics for each topic
  const topicCounts = useMemo(() => {
    const counts = {};
    (subTopics || []).forEach(st => {
      const p = (st.topic_id || '').trim();
      if (p) counts[p] = (counts[p] || 0) + 1;
    });
    return counts;
  }, [subTopics]);

  // Unique Subjects for filters & forms (canonical names so 'Astrology' applies universally across all languages)
  const uniqueSubjectsList = useMemo(() => {
    const seen = new Set();
    const list = [{ id: 'all', name: 'All Subjects' }, { id: 'General', name: 'General' }];
    seen.add('all');
    seen.add('general');
    (subjects || []).forEach(s => {
      const rawName = (s.name || '').trim();
      if (rawName && !seen.has(rawName.toLowerCase())) {
        seen.add(rawName.toLowerCase());
        list.push({ id: rawName.toLowerCase(), name: rawName });
      }
    });
    return list;
  }, [subjects]);

  // Filtered Topics
  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (topics || []).filter(t => {
      const matchLang = filterLang === 'all' || !t.language || t.language === 'all' || (t.language || '').toLowerCase() === filterLang.toLowerCase();
      const matchSub = filterSubject === 'all' || !t.subject || t.subject === 'all' || isSubjectMatch(t.subject, filterSubject);
      const matchQuery = !q || (t.name || '').toLowerCase().includes(q) || (t.id || '').toLowerCase().includes(q);
      return matchLang && matchSub && matchQuery;
    });
  }, [topics, filterLang, filterSubject, searchQuery]);

  // Filtered Sub-Topics (inheriting language & subject from parent topic)
  const filteredSubTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (subTopics || []).filter(st => {
      const parentTopic = (topics || []).find(t => (t.id || '').toLowerCase() === (st.topic_id || '').toLowerCase());
      const effectiveLang = (st.language && st.language !== 'all') ? st.language : (parentTopic?.language || 'all');
      const effectiveSub = (st.subject && st.subject !== 'all') ? st.subject : (parentTopic?.subject || 'all');

      const matchParent = filterParentTopic === 'all' || (st.topic_id || '').toLowerCase() === filterParentTopic.toLowerCase();
      const matchLang = filterLang === 'all' || effectiveLang === 'all' || effectiveLang.toLowerCase() === filterLang.toLowerCase();
      const matchSub = filterSubject === 'all' || effectiveSub === 'all' || isSubjectMatch(effectiveSub, filterSubject);
      const matchQuery = !q || (st.name || '').toLowerCase().includes(q) || (st.id || '').toLowerCase().includes(q) || (st.topic_id || '').toLowerCase().includes(q);
      return matchParent && matchLang && matchSub && matchQuery;
    });
  }, [subTopics, topics, filterParentTopic, filterLang, filterSubject, searchQuery]);

  // ----------------------------------------------------
  // TOPIC HANDLERS
  // ----------------------------------------------------
  const openAddTopic = () => {
    setEditingTopic(null);
    setTopicForm({
      id: '',
      name: '',
      language: filterLang !== 'all' ? filterLang : 'all',
      subject: filterSubject !== 'all' ? normalizeSubjectForSelect(filterSubject) : 'all',
      sort_order: topics.length,
      status: 'active'
    });
    setTopicModalOpen(true);
  };

  const openEditTopic = (t) => {
    setEditingTopic(t);
    setTopicForm({
      id: t.id,
      name: t.name,
      language: t.language || 'all',
      subject: normalizeSubjectForSelect(t.subject || 'all'),
      sort_order: t.sort_order ?? 0,
      status: t.status || 'active'
    });
    setTopicModalOpen(true);
  };

  const handleSaveTopic = async (e) => {
    e.preventDefault();
    const name = topicForm.name.trim();
    if (!name) return;

    const id = topicForm.id.trim() || name;
    const sort_order = parseInt(topicForm.sort_order, 10) || 0;

    setSaving(true);
    try {
      await api.saveMasterItem(
        'topics',
        { ...topicForm, id, name, sort_order },
        editingTopic ? editingTopic.id : null,
        editingTopic ? { language: editingTopic.language, subject: editingTopic.subject } : null
      );
      showFeedback(`Topic "${name}" saved successfully.`);
      setTopicModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save topic.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTopic = async (t) => {
    try {
      await api.toggleMasterStatus('topics', t.id);
      showFeedback(`Status for topic "${t.name}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle topic status.', 'error');
    }
  };

  const handleMoveTopic = async (topicItem, direction) => {
    const curIdx = filteredTopics.findIndex(t => t.id === topicItem.id);
    const targetIdx = direction === 'up' ? curIdx - 1 : curIdx + 1;
    if (targetIdx < 0 || targetIdx >= filteredTopics.length) return;

    const targetItem = filteredTopics[targetIdx];
    const newItems = [...topics];
    const idxA = newItems.findIndex(t => t.id === topicItem.id);
    const idxB = newItems.findIndex(t => t.id === targetItem.id);
    if (idxA === -1 || idxB === -1) return;

    const temp = newItems[idxA];
    newItems[idxA] = newItems[idxB];
    newItems[idxB] = temp;

    newItems.forEach((it, i) => {
      it.sort_order = i;
    });

    try {
      await api.reorderMasterItems('topics', newItems);
      showFeedback('Topic sequence updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder topics.', 'error');
    }
  };

  // ----------------------------------------------------
  // SUB-TOPIC HANDLERS
  // ----------------------------------------------------
  const openAddSubTopic = (parentTopicId = null) => {
    setEditingSubTopic(null);
    const defaultParent = parentTopicId || (filterParentTopic !== 'all' ? filterParentTopic : (topics[0]?.id || 'General'));
    const parentObj = topics.find(t => t.id === defaultParent);
    const existingCount = subTopics.filter(st => st.topic_id === defaultParent).length;
    setSubTopicForm({
      id: '',
      topic_id: defaultParent,
      name: '',
      language: parentObj?.language || 'all',
      subject: parentObj?.subject || 'all',
      sort_order: existingCount,
      status: 'active'
    });
    setSubTopicModalOpen(true);
  };

  const openEditSubTopic = (st) => {
    setEditingSubTopic(st);
    const parentObj = topics.find(t => t.id === st.topic_id);
    setSubTopicForm({
      id: st.id,
      topic_id: st.topic_id || 'General',
      name: st.name,
      language: parentObj?.language || st.language || 'all',
      subject: parentObj?.subject || st.subject || 'all',
      sort_order: st.sort_order ?? 0,
      status: st.status || 'active'
    });
    setSubTopicModalOpen(true);
  };

  const handleSaveSubTopic = async (e) => {
    e.preventDefault();
    const name = subTopicForm.name.trim();
    if (!name) return;

    const id = subTopicForm.id.trim() || name;
    const parentObj = topics.find(t => t.id === subTopicForm.topic_id);
    const inheritedLanguage = parentObj?.language || subTopicForm.language || 'all';
    const inheritedSubject = parentObj?.subject || subTopicForm.subject || 'all';
    const sort_order = parseInt(subTopicForm.sort_order, 10) || 0;

    setSaving(true);
    try {
      await api.saveMasterItem(
        'sub_topics',
        { 
          ...subTopicForm, 
          id, 
          name,
          language: inheritedLanguage,
          subject: inheritedSubject,
          sort_order
        },
        editingSubTopic ? editingSubTopic.id : null,
        editingSubTopic ? { topic_id: editingSubTopic.topic_id } : null
      );
      showFeedback(`Sub-Topic "${name}" saved successfully.`);
      setSubTopicModalOpen(false);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to save sub-topic.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSubTopic = async (st) => {
    try {
      await api.toggleMasterStatus('sub_topics', { id: st.id, topic_id: st.topic_id });
      showFeedback(`Status for sub-topic "${st.name}" updated.`);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to toggle sub-topic status.', 'error');
    }
  };

  const handleMoveSubTopic = async (stItem, direction) => {
    const curIdx = filteredSubTopics.findIndex(st => st.id === stItem.id && st.topic_id === stItem.topic_id);
    const targetIdx = direction === 'up' ? curIdx - 1 : curIdx + 1;
    if (targetIdx < 0 || targetIdx >= filteredSubTopics.length) return;

    const targetItem = filteredSubTopics[targetIdx];
    const newItems = [...subTopics];
    const idxA = newItems.findIndex(st => st.id === stItem.id && st.topic_id === stItem.topic_id);
    const idxB = newItems.findIndex(st => st.id === targetItem.id && st.topic_id === targetItem.topic_id);
    if (idxA === -1 || idxB === -1) return;

    const temp = newItems[idxA];
    newItems[idxA] = newItems[idxB];
    newItems[idxB] = temp;

    // Normalize sort_order sequentially for this parent topic
    const parentTopicSubs = newItems.filter(st => st.topic_id === stItem.topic_id);
    parentTopicSubs.forEach((it, i) => {
      it.sort_order = i;
    });

    try {
      await api.reorderMasterItems('sub_topics', newItems);
      showFeedback('Sub-Topic sequence updated.');
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to reorder sub-topics.', 'error');
    }
  };

  // ----------------------------------------------------
  // DELETION HANDLERS
  // ----------------------------------------------------
  const confirmDelete = (item, type) => {
    setItemToDelete(item);
    setDeleteType(type);
    setDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    if (!itemToDelete) return;
    try {
      if (deleteType === 'topic') {
        await api.deleteMasterItem('topics', itemToDelete.id);
        showFeedback(`Topic "${itemToDelete.name}" and its sub-topics deleted.`);
      } else {
        await api.deleteMasterItem('sub_topics', { id: itemToDelete.id, topic_id: itemToDelete.topic_id });
        showFeedback(`Sub-Topic "${itemToDelete.name}" deleted.`);
      }
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await onRefresh();
    } catch (err) {
      showFeedback(err.message || 'Failed to delete item.', 'error');
    }
  };

  return (
    <div className="list-creations-manager-container">
      {/* Top Controls & View Switcher */}
      <div className="admin-controls-bar" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        {/* Toggle between Topics and Sub-Topics */}
        <div className="list-creations-view-toggle">
          <button
            type="button"
            className={`btn-view-toggle ${activeSubView === 'topics' ? 'active' : ''}`}
            onClick={() => setActiveSubView('topics')}
          >
            <Tag size={15} />
            <span>Topics ({topics.length})</span>
          </button>

          <button
            type="button"
            className={`btn-view-toggle ${activeSubView === 'sub_topics' ? 'active' : ''}`}
            onClick={() => setActiveSubView('sub_topics')}
          >
            <FolderTree size={15} />
            <span>Sub-Topics ({subTopics.length})</span>
          </button>
        </div>

        {/* Search */}
        <div className="search-input-box" style={{ minWidth: 200, flex: 1 }}>
          <Search size={16} />
          <input
            type="text"
            placeholder={activeSubView === 'topics' ? "Search topics..." : "Search sub-topics or parent topic..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="admin-filter-selects" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {activeSubView === 'sub_topics' && (
            <select
              className="form-select"
              value={filterParentTopic}
              onChange={(e) => setFilterParentTopic(e.target.value)}
              title="Filter by Parent Topic"
            >
              <option value="all">All Parent Topics</option>
              {topics.map((t, idx) => (
                <option key={idx} value={t.id}>{t.name || t.id}</option>
              ))}
            </select>
          )}

          <select
            className="form-select"
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value)}
          >
            <option value="all">All Languages</option>
            {languages.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          <select
            className="form-select"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
          >
            {uniqueSubjectsList.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          {/* Add Buttons */}
          {activeSubView === 'topics' ? (
            <button className="btn-primary" onClick={openAddTopic}>
              <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
              <span>Add Topic</span>
            </button>
          ) : (
            <button className="btn-primary" onClick={() => openAddSubTopic()}>
              <Plus size={16} style={{ display: 'inline', marginRight: 4 }} />
              <span>Add Sub-Topic</span>
            </button>
          )}
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* 1. TOPICS TABLE VIEW                                  */}
      {/* ---------------------------------------------------- */}
      {activeSubView === 'topics' && (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>Order</th>
                <th>Topic Name</th>
                <th>Language Scope</th>
                <th>Subject Scope</th>
                <th>Sub-Topics</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTopics.length > 0 ? (
                filteredTopics.map((t, idx) => {
                  const count = topicCounts[t.id] || topicCounts[t.name] || 0;
                  const isActive = (t.status || 'active').toLowerCase() === 'active';
                  return (
                    <tr key={t.id || idx}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <button
                              className="table-action-btn"
                              style={{ padding: '1px 3px' }}
                              disabled={idx === 0}
                              onClick={() => handleMoveTopic(t, 'up')}
                              title="Move Up"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              className="table-action-btn"
                              style={{ padding: '1px 3px' }}
                              disabled={idx === filteredTopics.length - 1}
                              onClick={() => handleMoveTopic(t, 'down')}
                              title="Move Down"
                            >
                              <ArrowDown size={13} />
                            </button>
                          </div>
                          <span style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: 'var(--text-secondary)',
                            background: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            padding: '2px 5px',
                            borderRadius: 4,
                            minWidth: 22,
                            textAlign: 'center'
                          }}>
                            #{t.sort_order !== undefined && t.sort_order !== null ? t.sort_order + 1 : idx + 1}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                          <Tag size={15} style={{ color: 'var(--accent-gold)' }} />
                          <span>{t.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-scope">
                          {!t.language || t.language === 'all' ? 'All Languages' : capitalize(t.language)}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-scope">
                          {getSubjectDisplayName(t.subject)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn-text-link"
                            style={{ fontSize: '0.82rem', fontWeight: 600 }}
                            onClick={() => {
                              setFilterParentTopic(t.id);
                              setActiveSubView('sub_topics');
                            }}
                            title={`View sub-topics for ${t.name}`}
                          >
                            {count} {count === 1 ? 'Sub-Topic' : 'Sub-Topics'}
                          </button>
                          <button
                            type="button"
                            className="table-action-btn"
                            style={{ padding: '2px 5px', color: 'var(--accent-gold)' }}
                            onClick={() => openAddSubTopic(t.id)}
                            title={`Add Sub-Topic under ${t.name}`}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`status-pill ${isActive ? 'active' : 'inactive'}`}
                          onClick={() => handleToggleTopic(t)}
                          title="Click to toggle active status"
                          style={{ cursor: 'pointer', border: 'none' }}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions-cell" style={{ justifyContent: 'flex-end', gap: '0.4rem' }}>
                          <button
                            className="table-action-btn"
                            onClick={() => openEditTopic(t)}
                            title="Edit Topic"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="table-action-btn btn-danger"
                            onClick={() => confirmDelete(t, 'topic')}
                            title="Delete Topic"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                    No topics found matching your criteria. Click <strong>"+ Add Topic"</strong> to create a new topic.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* 2. SUB-TOPICS TABLE VIEW                              */}
      {/* ---------------------------------------------------- */}
      {activeSubView === 'sub_topics' && (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>Order</th>
                <th>Sub-Topic Name</th>
                <th>Parent Topic</th>
                <th>Language Scope</th>
                <th>Subject Scope</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubTopics.length > 0 ? (
                filteredSubTopics.map((st, idx) => {
                  const isActive = (st.status || 'active').toLowerCase() === 'active';
                  return (
                    <tr key={`${st.topic_id}-${st.id}-${idx}`}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <button
                              className="table-action-btn"
                              style={{ padding: '1px 3px' }}
                              disabled={idx === 0}
                              onClick={() => handleMoveSubTopic(st, 'up')}
                              title="Move Up"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              className="table-action-btn"
                              style={{ padding: '1px 3px' }}
                              disabled={idx === filteredSubTopics.length - 1}
                              onClick={() => handleMoveSubTopic(st, 'down')}
                              title="Move Down"
                            >
                              <ArrowDown size={13} />
                            </button>
                          </div>
                          <span style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: 'var(--text-secondary)',
                            background: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            padding: '2px 5px',
                            borderRadius: 4,
                            minWidth: 22,
                            textAlign: 'center'
                          }}>
                            #{st.sort_order !== undefined && st.sort_order !== null ? st.sort_order + 1 : idx + 1}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                          <FolderTree size={15} style={{ color: '#38bdf8' }} />
                          <span>{st.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-parent-topic">
                          <Tag size={12} style={{ marginRight: 4 }} />
                          {st.topic_id || 'General'}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-scope">
                          {(() => {
                            const pTopic = topics.find(t => (t.id || '').toLowerCase() === (st.topic_id || '').toLowerCase());
                            const effLang = st.language && st.language !== 'all' ? st.language : (pTopic?.language || 'all');
                            return !effLang || effLang === 'all' ? 'All Languages' : capitalize(effLang);
                          })()}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-scope">
                          {(() => {
                            const pTopic = topics.find(t => (t.id || '').toLowerCase() === (st.topic_id || '').toLowerCase());
                            const effSub = st.subject && st.subject !== 'all' ? st.subject : (pTopic?.subject || 'all');
                            return getSubjectDisplayName(effSub);
                          })()}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`status-pill ${isActive ? 'active' : 'inactive'}`}
                          onClick={() => handleToggleSubTopic(st)}
                          title="Click to toggle active status"
                          style={{ cursor: 'pointer', border: 'none' }}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions-cell" style={{ justifyContent: 'flex-end', gap: '0.4rem' }}>
                          <button
                            className="table-action-btn"
                            onClick={() => openEditSubTopic(st)}
                            title="Edit Sub-Topic"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="table-action-btn btn-danger"
                            onClick={() => confirmDelete(st, 'sub_topic')}
                            title="Delete Sub-Topic"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
                    No sub-topics found matching your criteria. Click <strong>"+ Add Sub-Topic"</strong> to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* TOPIC ADD / EDIT MODAL                                */}
      {/* ---------------------------------------------------- */}
      {topicModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingTopic ? `Edit Topic: ${editingTopic.name}` : 'Add New Topic'}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setTopicModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveTopic} className="modal-form">
              <div className="form-group">
                <label className="form-label">Topic Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. లగ్న భావము, Graha Basics, General"
                  value={topicForm.name}
                  onChange={(e) => setTopicForm({ ...topicForm, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Language Scope</label>
                  <select
                    className="form-input"
                    value={topicForm.language}
                    onChange={(e) => setTopicForm({ ...topicForm, language: e.target.value })}
                  >
                    <option value="all">All Languages</option>
                    {languages.map(l => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Subject Scope</label>
                  <select
                    className="form-input"
                    value={topicForm.subject}
                    onChange={(e) => setTopicForm({ ...topicForm, subject: e.target.value })}
                  >
                    {uniqueSubjectsList.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sort Order (Sequence #)</label>
                <input
                  type="number"
                  className="form-input"
                  min="0"
                  value={topicForm.sort_order ?? 0}
                  onChange={(e) => setTopicForm({ ...topicForm, sort_order: parseInt(e.target.value, 10) || 0 })}
                  placeholder="e.g. 0, 1, 2..."
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'block' }}>
                  Lower numbers appear first in the syllabus (e.g. 0 is first, then 1, 2...).
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-input"
                  value={topicForm.status}
                  onChange={(e) => setTopicForm({ ...topicForm, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setTopicModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : editingTopic ? 'Save Changes' : 'Create Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* SUB-TOPIC ADD / EDIT MODAL                            */}
      {/* ---------------------------------------------------- */}
      {subTopicModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingSubTopic ? `Edit Sub-Topic: ${editingSubTopic.name}` : 'Add New Sub-Topic'}
              </h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSubTopicModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSubTopic} className="modal-form">
              <div className="form-group">
                <label className="form-label">Parent Topic *</label>
                <select
                  className="form-input"
                  value={subTopicForm.topic_id}
                  onChange={(e) => {
                    const newParentId = e.target.value;
                    const pObj = topics.find(t => t.id === newParentId);
                    setSubTopicForm({
                      ...subTopicForm,
                      topic_id: newParentId,
                      language: pObj?.language || 'all',
                      subject: pObj?.subject || 'all'
                    });
                  }}
                  required
                >
                  {topics.map((t, idx) => (
                    <option key={idx} value={t.id}>{t.name || t.id}</option>
                  ))}
                </select>

                {/* Visual indicator of auto-mapped Language and Subject from Parent Topic */}
                {(() => {
                  const selectedParentTopic = topics.find(t => (t.id || '').toLowerCase() === (subTopicForm.topic_id || '').toLowerCase());
                  if (!selectedParentTopic) return null;
                  return (
                    <div style={{
                      marginTop: '0.5rem',
                      padding: '0.45rem 0.75rem',
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      flexWrap: 'wrap'
                    }}>
                      <span>Auto-mapped Language: <strong style={{ color: 'var(--text-primary)' }}>{!selectedParentTopic.language || selectedParentTopic.language === 'all' ? 'All Languages' : capitalize(selectedParentTopic.language)}</strong></span>
                      <span>•</span>
                      <span>Auto-mapped Subject: <strong style={{ color: 'var(--text-primary)' }}>{!selectedParentTopic.subject || selectedParentTopic.subject === 'all' ? 'All Subjects' : capitalize(selectedParentTopic.subject)}</strong></span>
                    </div>
                  );
                })()}
              </div>

              <div className="form-group">
                <label className="form-label">Sub-Topic Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. మేష లగ్నం, General, Planetary Strengths"
                  value={subTopicForm.name}
                  onChange={(e) => setSubTopicForm({ ...subTopicForm, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label">Sort Order (Sequence #)</label>
                <input
                  type="number"
                  className="form-input"
                  min="0"
                  value={subTopicForm.sort_order ?? 0}
                  onChange={(e) => setSubTopicForm({ ...subTopicForm, sort_order: parseInt(e.target.value, 10) || 0 })}
                  placeholder="e.g. 0, 1, 2..."
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'block' }}>
                  Lower numbers appear first in the syllabus (e.g. 0 is first, then 1, 2...).
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-input"
                  value={subTopicForm.status}
                  onChange={(e) => setSubTopicForm({ ...subTopicForm, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSubTopicModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : editingSubTopic ? 'Save Changes' : 'Create Sub-Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && itemToDelete && (
        <ConfirmModal
          isOpen={deleteModalOpen}
          title={deleteType === 'topic' ? 'Delete Topic' : 'Delete Sub-Topic'}
          message={
            deleteType === 'topic'
              ? `Are you sure you want to delete the Topic "${itemToDelete.name}"? Any sub-topics associated with this topic will also be deleted.`
              : `Are you sure you want to delete the Sub-Topic "${itemToDelete.name}"?`
          }
          confirmLabel="Delete Permanently"
          confirmVariant="danger"
          onConfirm={executeDelete}
          onCancel={() => { setDeleteModalOpen(false); setItemToDelete(null); }}
        />
      )}
    </div>
  );
}

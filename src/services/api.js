import { sha256 } from './crypto';

const API_BASE = './api';
const TOKEN_KEY = 'epata_admin_jwt';

export const api = {
  getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
  },

  setToken(token, remember = false) {
    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
    }
  },

  clearToken() {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  },

  getAuthHeaders() {
    const token = this.getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Auth-Token'] = token;
      headers['X-Authorization'] = `Bearer ${token}`;
    }
    return headers;
  },

  async login(plainPassword, remember = true) {
    const passwordHash = await sha256(plainPassword.trim());
    const res = await fetch(`${API_BASE}/auth.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passwordHash })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Login failed.');
    }

    if (data.token) {
      this.setToken(data.token, remember);
    }
    return data;
  },

  async verifyAuth() {
    const token = this.getToken();
    if (!token) return false;

    try {
      const res = await fetch(`${API_BASE}/auth.php${token ? `?token=${encodeURIComponent(token)}` : ''}`, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });
      if (!res.ok) {
        this.clearToken();
        return false;
      }
      const data = await res.json();
      if (data && data.success && data.authenticated) {
        return true;
      }
      this.clearToken();
      return false;
    } catch {
      return false;
    }
  },

  /**
   * Fetch all chapters (with direct JSON fallback if PHP is not available)
   */
  async getChapters(params = {}) {
    const queryObj = { ...params, _t: Date.now() };
    const query = new URLSearchParams(queryObj).toString();
    try {
      const res = await fetch(`${API_BASE}/chapters.php?${query}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const data = JSON.parse(text);
          if (data.success && Array.isArray(data.data)) {
            return data.data;
          }
        }
      }
    } catch (err) {
      console.warn('PHP API not reachable, attempting direct JSON fallback:', err);
    }

    // Fallback directly to chapters.json
    try {
      const res = await fetch(`${API_BASE}/data/chapters.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback directly to epata_db/chapters.json
    try {
      const res = await fetch(`./epata_db/chapters.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback directly to CSV if needed
    try {
      return await this.fetchCsvDirectly();
    } catch {
      return [];
    }
  },

  async fetchCsvDirectly() {
    const res = await fetch(`${API_BASE}/data/chapters.csv?_t=${Date.now()}`, {
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const text = await res.text();
    return this.parseCsv(text);
  },

  parseCsv(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('#'));
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const results = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim());
      const row = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });
      if (!row.status) row.status = 'published';
      results.push(row);
    }
    return results;
  },

  getExportUrl() {
    const token = this.getToken();
    return `${API_BASE}/export.php${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  async importCsv(csvInput) {
    const token = this.getToken();
    let csvContent = csvInput;
    if (csvInput instanceof File || (typeof Blob !== 'undefined' && csvInput instanceof Blob)) {
      csvContent = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error('Failed to read CSV file'));
        reader.readAsText(csvInput);
      });
    }

    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ action: 'import_csv', csvContent, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to import CSV.');
    }
    return data;
  },

  async createChapter(chapterData) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ...chapterData, token })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to create chapter.');
    }
    return data;
  },

  async updateChapter(original, updated) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ original, updated, token })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update chapter.');
    }
    return data;
  },

  async toggleStatus(identifiers, newStatus) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ...identifiers, status: newStatus, token })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to toggle status.');
    }
    return data;
  },

  async deleteChapter(identifiers) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ...identifiers, token })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete chapter.');
    }
    return data;
  },

  async reorderChapters(chapters) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/chapters.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ action: 'reorder', chapters, token })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to reorder chapters.');
    }
    return data;
  },

  // ==========================================
  // MASTER DATA: LANGUAGES, SUBJECTS, BATCHES
  // ==========================================
  async getMasterData() {
    try {
      const res = await fetch(`${API_BASE}/master.php?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const data = JSON.parse(text);
          if (data.success && data.data) {
            return data.data;
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch master data from PHP API, using fallback:', err);
    }

    // Direct JSON fallback
    try {
      const res = await fetch(`${API_BASE}/data/master_data.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) return await res.json();
    } catch {}

    // Direct epata_db JSON fallback
    try {
      const res = await fetch(`./epata_db/master_data.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) return await res.json();
    } catch {}

    return {
      languages: [
        { id: 'kannada', name: 'Kannada', status: 'active' },
        { id: 'telugu', name: 'Telugu', status: 'active' },
        { id: 'english', name: 'English', status: 'active' }
      ],
      subjects: [
        { id: 'ast-kn', name: 'Astrology', language: 'kannada', status: 'active' },
        { id: 'ast-te', name: 'Astrology', language: 'telugu', status: 'active' },
        { id: 'ms-kn', name: 'Psychology', language: 'kannada', status: 'active' },
        { id: 'ms-te', name: 'Psychology', language: 'telugu', status: 'active' }
      ],
      batches: [
        { id: '2025', name: '2025', language: 'telugu', subject: 'ast-te', status: 'active' },
        { id: '2025', name: '2025', language: 'kannada', subject: 'ast-kn', status: 'active' },
        { id: '2023', name: '2023', language: 'kannada', subject: 'ms-kn', status: 'active' },
        { id: '2025', name: '2025', language: 'telugu', subject: 'ms-te', status: 'active' }
      ]
    };
  },

  async saveMasterItem(entity, itemData, originalId = null, originalContext = {}) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        entity,
        action: 'save',
        data: itemData,
        originalId,
        originalLanguage: originalContext?.language,
        originalSubject: originalContext?.subject,
        token
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || `Failed to save ${entity} item.`);
    }
    return data;
  },

  async saveMenuVisibility(visibility) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        entity: 'menu_visibility',
        data: visibility,
        token
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save menu visibility.');
    }
    return data;
  },

  async savePageAccessSettings(accessSettings) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        entity: 'page_access',
        data: accessSettings,
        token
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save page access settings.');
    }
    return data;
  },

  async toggleMasterStatus(entity, identifier) {
    const token = this.getToken();
    const payload = typeof identifier === 'object' && identifier !== null
      ? { entity, action: 'toggle_status', ...identifier, token }
      : { entity, action: 'toggle_status', id: identifier, token };

    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || `Failed to toggle status.`);
    }
    return data;
  },

  async deleteMasterItem(entity, identifier) {
    const token = this.getToken();
    const payload = typeof identifier === 'object' && identifier !== null
      ? { entity, action: 'delete', ...identifier, token }
      : { entity, action: 'delete', id: identifier, token };

    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || `Failed to delete item.`);
    }
    return data;
  },

  async reorderMasterItems(entity, items) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/master.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        entity,
        action: 'reorder',
        items,
        token
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || `Failed to reorder ${entity}.`);
    }
    return data;
  },

  async getFullBackup() {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/backup.php${token ? `?token=${encodeURIComponent(token)}` : ''}`, {
      method: 'GET',
      headers: this.getAuthHeaders()
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to export backup.');
    }
    return data.data;
  },

  getBackupDownloadUrl() {
    const token = this.getToken();
    return `${API_BASE}/backup.php?download=true${token ? `&token=${encodeURIComponent(token)}` : ''}`;
  },

  async restoreFullBackup(payload) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/backup.php${token ? `?token=${encodeURIComponent(token)}` : ''}`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to restore backup.');
    }
    return data;
  },

  async clearDatabase(password) {
    const token = this.getToken();
    const passwordHash = await sha256(password.trim());
    const res = await fetch(`${API_BASE}/backup.php${token ? `?token=${encodeURIComponent(token)}` : ''}`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'clear_database',
        passwordHash,
        token
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to clear database.');
    }
    return data;
  },

  // Live Classes Methods
  async getLiveClasses() {
    try {
      const res = await fetch(`${API_BASE}/live.php?_t=${Date.now()}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const data = JSON.parse(text);
          if (data.success && Array.isArray(data.data)) {
            return data.data;
          }
        }
      }
    } catch (err) {
      console.warn('PHP API not reachable for live classes, attempting direct JSON fallback:', err);
    }

    // Fallback 1: Direct JSON from api/data/live_classes.json
    try {
      const res = await fetch(`${API_BASE}/data/live_classes.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback 2: Direct from epata_db/live_classes.json
    try {
      const res = await fetch(`./epata_db/live_classes.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback 3: Cached data from localStorage
    try {
      const cached = localStorage.getItem('epata_cache_live');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}

    return [];
  },

  async saveLiveClass(item, origId = null) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/live.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'save',
        item,
        origId,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save live class.');
    }
    return data;
  },

  async deleteLiveClass(id) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/live.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'delete',
        id,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete live class.');
    }
    return data;
  },

  async reorderLiveClasses(items) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/live.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'reorder',
        items,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to reorder live classes.');
    }
    return data;
  },

  async importLiveClassesCSV(file) {
    const token = this.getToken();
    const formData = new FormData();
    formData.append('csv_file', file);
    if (token) formData.append('token', token);

    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}/live.php`, {
      method: 'POST',
      headers,
      body: formData
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to import live classes CSV.');
    }
    return data;
  },

  getLiveClassesExportUrl() {
    const token = this.getToken();
    return `${API_BASE}/live.php?action=export_csv${token ? `&token=${encodeURIComponent(token)}` : ''}`;
  },

  /**
   * Fetch all FAQs (with direct JSON fallback if PHP backend is unavailable)
   */
  async getFaqs(params = {}) {
    const queryObj = { ...params, _t: Date.now() };
    const query = new URLSearchParams(queryObj).toString();
    try {
      const res = await fetch(`${API_BASE}/faq.php?${query}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const data = JSON.parse(text);
          if (data.success && Array.isArray(data.data)) {
            return data.data;
          }
        }
      }
    } catch (err) {
      console.warn('PHP API not reachable for FAQs, attempting direct JSON fallback:', err);
    }

    // Direct JSON fallback
    try {
      const res = await fetch(`${API_BASE}/data/faqs.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (err) {
      console.warn('faqs.json direct fetch failed:', err);
    }

    return [];
  },

  async createFaq(faqData) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/faq.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'create',
        ...faqData,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to create question.');
    }
    return data;
  },

  async updateFaq(id, faqData) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/faq.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'update',
        id,
        ...faqData,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update question.');
    }
    return data;
  },

  async deleteFaq(id) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/faq.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'delete',
        id,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete question.');
    }
    return data;
  },

  async toggleFaqStatus(id, status) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/faq.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        action: 'toggle_status',
        id,
        status,
        token
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update question status.');
    }
    return data;
  },

  /* -------------------------------------------------------------
   * Student Registration & Management APIs
   * ----------------------------------------------------------- */
  async getPublicBatches() {
    try {
      const res = await fetch(`${API_BASE}/students.php?action=public_batches`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data && data.success && Array.isArray(data.batches)) ? data.batches : [];
    } catch (err) {
      console.warn('Failed to fetch public batches:', err);
      return [];
    }
  },

  async getPublicRegistrationInfo() {
    try {
      const res = await fetch(`${API_BASE}/students.php?action=public_batches`);
      if (!res.ok) return { batches: [], admin_whatsapp: '', show_live_registration: true };
      const data = await res.json();
      return {
        batches: (data && data.success && Array.isArray(data.batches)) ? data.batches : [],
        all_batches: data?.all_batches || [],
        admin_whatsapp: data?.admin_whatsapp || '',
        show_live_registration: data?.show_live_registration !== undefined ? Boolean(data.show_live_registration) : true
      };
    } catch (err) {
      console.warn('Failed to fetch public registration info:', err);
      return { batches: [], admin_whatsapp: '', show_live_registration: true };
    }
  },

  async saveAdminWhatsApp(adminPhone) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=save_admin_whatsapp`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ admin_phone: adminPhone, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save admin WhatsApp.');
    }
    return data;
  },

  async checkStudentPhone(phone, countryCode = '+91') {
    try {
      const q = new URLSearchParams({
        action: 'check_phone',
        phone: phone.trim(),
        country_code: countryCode
      });
      const res = await fetch(`${API_BASE}/students.php?${q.toString()}`);
      if (!res.ok) return { exists: false };
      return await res.json();
    } catch (err) {
      console.warn('Phone check failed:', err);
      return { exists: false };
    }
  },

  async saveAllowedBatches(batches) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=save_allowed_batches`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ batches, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save allowed batches.');
    }
    return data;
  },

  async saveRegistrationVisibility(showLiveRegistration) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=save_registration_visibility`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ show_live_registration: Boolean(showLiveRegistration), token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save registration visibility.');
    }
    return data;
  },

  async studentLogin({ phone, countryCode = '+91', dob }) {
    const res = await fetch(`${API_BASE}/students.php?action=login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: (phone || '').trim(),
        country_code: countryCode,
        dob: (dob || '').trim()
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Student login failed. Please check your credentials.');
    }
    return data;
  },

  async registerStudent(studentData) {
    const res = await fetch(`${API_BASE}/students.php?action=register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentData)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Registration failed. Please check your details and try again.');
    }
    return data;
  },

  async getStudents(params = {}) {
    const query = new URLSearchParams();
    query.set('action', 'list');
    if (params.batch) query.set('batch', params.batch);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);

    const token = this.getToken();
    if (token) query.set('token', token);

    const res = await fetch(`${API_BASE}/students.php?${query.toString()}`, {
      method: 'GET',
      headers: this.getAuthHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to load students list.');
    }
    return data;
  },

  async updateStudentStatus(id, status) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=update_status`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ id, status, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update student status.');
    }
    return data;
  },

  async bulkUpdateStudentStatus(ids, status) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=bulk_update_status`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ids, status, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update selected students status.');
    }
    return data;
  },

  async updateStudent(studentData) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=update`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ...studentData, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update student record.');
    }
    return data;
  },

  async deleteStudent(id) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=delete`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ id, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete student.');
    }
    return data;
  },

  async bulkDeleteStudents(ids) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=bulk_delete`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ ids, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete selected students.');
    }
    return data;
  },

  async pingStudentActivity(studentId, phone = '') {
    try {
      await fetch(`${API_BASE}/students.php?action=activity_ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: studentId, phone })
      });
    } catch {
      // Background heartbeat ping failures can fail silently
    }
  },

  async deactivateInactiveStudents(days = 90) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=deactivate_inactive`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ days, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to deactivate inactive students.');
    }
    return data;
  },

  async saveInactivityRule(enabled) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=save_inactivity_rule`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ enabled, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update inactivity rule setting.');
    }
    return data;
  },

  getStudentExportUrl(params = {}) {
    const query = new URLSearchParams();
    query.set('action', 'export_csv');
    if (params.batch) query.set('batch', params.batch);
    if (params.status) query.set('status', params.status);
    const token = this.getToken();
    if (token) query.set('token', token);
    return `${API_BASE}/students.php?${query.toString()}`;
  },

  getStudentExportVcfUrl(params = {}) {
    const query = new URLSearchParams();
    query.set('action', 'export_vcf');
    if (params.batch) query.set('batch', params.batch);
    if (params.status) query.set('status', params.status);
    const token = this.getToken();
    if (token) query.set('token', token);
    return `${API_BASE}/students.php?${query.toString()}`;
  },

  getStudentExportJsonUrl(params = {}) {
    const query = new URLSearchParams();
    query.set('action', 'export_json');
    if (params.batch) query.set('batch', params.batch);
    if (params.status) query.set('status', params.status);
    const token = this.getToken();
    if (token) query.set('token', token);
    return `${API_BASE}/students.php?${query.toString()}`;
  },

  async importStudents(studentsList) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/students.php?action=import_students${token ? `&token=${encodeURIComponent(token)}` : ''}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ students: studentsList })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to import student records.');
    }
    return data;
  },

  // In-App Messages Management Methods
  async getMessages(params = {}) {
    const queryObj = { ...params, _t: Date.now() };
    const query = new URLSearchParams(queryObj).toString();

    try {
      const res = await fetch(`${API_BASE}/messages.php?${query}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const data = JSON.parse(text);
          if (data.success && Array.isArray(data.data)) {
            try {
              localStorage.setItem('epata_cache_messages', JSON.stringify(data.data));
            } catch {}
            return data.data;
          }
        }
      }
    } catch (err) {
      console.warn('PHP API not reachable for messages, attempting direct JSON fallback:', err);
    }

    // Fallback 1: Direct JSON from api/data/messages.json
    try {
      const res = await fetch(`${API_BASE}/data/messages.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback 2: Direct from epata_db/messages.json
    try {
      const res = await fetch(`./epata_db/messages.json?_t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {}

    // Fallback 3: Cached in localStorage
    try {
      const cached = localStorage.getItem('epata_cache_messages');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}

    return [];
  },

  async saveMessage(messageData) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/messages.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ action: 'save', message: messageData, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to save in-app message.');
    }
    return data;
  },

  async deleteMessage(id) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/messages.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ action: 'delete', id, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to delete in-app message.');
    }
    return data;
  },

  async toggleMessageStatus(id, status) {
    const token = this.getToken();
    const res = await fetch(`${API_BASE}/messages.php`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ action: 'toggle_status', id, status, token })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update message status.');
    }
    return data;
  },

  async recordMessageView(id) {
    if (!id) return;
    try {
      await fetch(`${API_BASE}/messages.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'record_view', id })
      });
    } catch {}
  }
};



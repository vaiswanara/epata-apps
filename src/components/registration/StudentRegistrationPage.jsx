import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap, MessageCircle, CheckCircle2, AlertCircle,
  ArrowLeft, Calendar, User, Phone, MapPin, FileText,
  Send, ExternalLink, Sparkles, ShieldCheck, HeartHandshake, Loader2,
  Share2, QrCode
} from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../../services/api';
import { isBatchActive } from '../../utils/batchUtils';

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'USA / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+966', label: 'Saudi Arabia (+966)' },
  { code: '+974', label: 'Qatar (+974)' },
  { code: '+968', label: 'Oman (+968)' },
  { code: '+965', label: 'Kuwait (+965)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+33', label: 'France (+33)' },
  { code: '+64', label: 'New Zealand (+64)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+82', label: 'South Korea (+82)' },
  { code: 'custom', label: 'Other / Custom (+...)' }
];

export function StudentRegistrationPage({
  masterData = {},
  onGoHome,
  onOpenMenu,
  showLiveRegistration = true
}) {
  const [batches, setBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  // Form inputs
  const [formData, setFormData] = useState({
    countryCode: '+91',
    phone: '',
    firstName: '',
    lastName: '',
    dob: '',
    batch: '',
    city: '',
    address: '',
    additionalInfo: ''
  });
  const [confirmPhone, setConfirmPhone] = useState('');
  const [isCustomCountryCode, setIsCustomCountryCode] = useState(false);
  const [customCountryCodeInput, setCustomCountryCodeInput] = useState('');

  // Admin WhatsApp contact (loaded from server settings / localStorage / masterData)
  const [adminWhatsApp, setAdminWhatsApp] = useState(() => {
    try {
      return localStorage.getItem('epata_admin_whatsapp') || masterData?.admin_whatsapp || '';
    } catch {
      return '';
    }
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');

  // Generate QR code for batch WhatsApp group when successData contains batchWhatsAppUrl
  useEffect(() => {
    if (successData?.batchWhatsAppUrl) {
      QRCode.toDataURL(successData.batchWhatsAppUrl, {
        width: 180,
        margin: 1,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      })
        .then(url => setQrCodeDataUrl(url))
        .catch(err => console.error('QR code generation failed:', err));
    } else {
      setQrCodeDataUrl('');
    }
  }, [successData]);

  // Live WhatsApp Number lookup states
  const [existingRecord, setExistingRecord] = useState(null);
  const [isPhoneChecking, setIsPhoneChecking] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState(null);

  // Load available batches and admin WhatsApp contact dynamically from public API
  useEffect(() => {
    let isMounted = true;
    const fetchInfo = async () => {
      setLoadingBatches(true);
      try {
        const info = await api.getPublicRegistrationInfo();
        if (isMounted) {
          if (info && Array.isArray(info.batches)) {
            // Respect server allowed batches (including empty [] when admin unchecks all)
            setBatches(info.batches);
            setFormData(prev => ({
              ...prev,
              batch: info.batches.length > 0
                ? (info.batches.some(b => (b.id || b.name) === prev.batch) ? prev.batch : (info.batches[0].id || info.batches[0].name))
                : ''
            }));
          } else {
            // Network fallback only
            const fallback = (masterData?.batches || []).filter(isBatchActive);
            setBatches(fallback);
            setFormData(prev => ({
              ...prev,
              batch: fallback[0]?.id || fallback[0]?.name || ''
            }));
          }
          if (info?.admin_whatsapp) {
            setAdminWhatsApp(info.admin_whatsapp);
            try {
              localStorage.setItem('epata_admin_whatsapp', info.admin_whatsapp);
            } catch { }
          }
        }
      } catch (e) {
        console.warn('Public registration info fetch failed, using fallback:', e);
        if (isMounted) {
          const fallback = (masterData?.batches || []).filter(isBatchActive);
          setBatches(fallback);
          setFormData(prev => ({
            ...prev,
            batch: fallback[0]?.id || fallback[0]?.name || ''
          }));
        }
      } finally {
        if (isMounted) {
          setLoadingBatches(false);
        }
      }
    };

    fetchInfo();
    return () => { isMounted = false; };
  }, [masterData]);

  // Clean digits helper
  const cleanPhone = useMemo(() => formData.phone.replace(/[^0-9]/g, ''), [formData.phone]);
  const cleanConfirmPhone = useMemo(() => confirmPhone.replace(/[^0-9]/g, ''), [confirmPhone]);

  // Consistency checks for phone
  const isPhoneValid = useMemo(() => {
    if (!cleanPhone) return false;
    if (formData.countryCode === '+91') {
      return cleanPhone.length === 10;
    }
    return cleanPhone.length >= 7 && cleanPhone.length <= 12;
  }, [formData.countryCode, cleanPhone]);

  const phonesMatch = useMemo(() => {
    if (!cleanConfirmPhone) return null;
    return cleanPhone === cleanConfirmPhone;
  }, [cleanPhone, cleanConfirmPhone]);

  // Clean admin phone for WhatsApp link
  const adminWhatsAppClean = useMemo(() => {
    const raw = adminWhatsApp || localStorage.getItem('epata_admin_whatsapp') || masterData?.admin_whatsapp || '';
    const digits = (raw || '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.length === 10) return `91${digits}`;
    return digits;
  }, [adminWhatsApp, masterData]);

  // Compute real-time age from Date of Birth
  const computedAge = useMemo(() => {
    if (!formData.dob) return null;
    try {
      const birth = new Date(formData.dob);
      if (isNaN(birth.getTime())) return null;
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      return age >= 0 && age < 120 ? age : null;
    } catch {
      return null;
    }
  }, [formData.dob]);

  // Dynamic Contact Admin on WhatsApp URL with ONLY modified fields
  const adminWhatsAppUrl = useMemo(() => {
    const studentPhoneStr = `${formData.countryCode} ${formData.phone}`.trim();
    const originalFirstName = (existingRecord?.first_name || '').trim();
    const originalLastName = (existingRecord?.last_name || '').trim();
    const originalName = `${originalFirstName} ${originalLastName}`.trim();

    const currentFirstName = formData.firstName.trim();
    const currentLastName = formData.lastName.trim();
    const currentName = `${currentFirstName} ${currentLastName}`.trim();

    const statusText = phoneNotice?.type === 'active' ? 'Active Enrolled' : (phoneNotice?.type || 'Active');

    // List of changed fields
    const changes = [];

    // 1. Name changed?
    if (existingRecord && (currentFirstName !== originalFirstName || currentLastName !== originalLastName)) {
      changes.push(`- Name: *${currentName}*${originalName ? ` (previously: ${originalName})` : ''}`);
    }

    // 2. Batch changed?
    const currentBatch = formData.batch || '';
    const originalBatch = existingRecord?.batch || '';
    if (existingRecord && currentBatch && currentBatch.toLowerCase() !== originalBatch.toLowerCase()) {
      const currentBatchObj = batches.find(b => (b.id === currentBatch || b.name === currentBatch));
      const origBatchObj = batches.find(b => (b.id === originalBatch || b.name === originalBatch));
      const currentBatchLabel = currentBatchObj ? (currentBatchObj.name || currentBatchObj.id) : currentBatch;
      const origBatchLabel = origBatchObj ? (origBatchObj.name || origBatchObj.id) : originalBatch;
      changes.push(`- Batch: *${currentBatchLabel}*${origBatchLabel ? ` (previously: ${origBatchLabel})` : ''}`);
    }

    // 3. Date of Birth changed?
    const currentDob = formData.dob || '';
    const originalDob = existingRecord?.dob || '';
    if (existingRecord && currentDob && currentDob !== originalDob) {
      changes.push(`- Date of Birth: *${currentDob}*${computedAge ? ` (${computedAge} Yrs)` : ''}${originalDob ? ` (previously: ${originalDob})` : ''}`);
    }

    // 4. City changed?
    const currentCity = formData.city.trim();
    const originalCity = (existingRecord?.city || '').trim();
    if (existingRecord && currentCity && currentCity.toLowerCase() !== originalCity.toLowerCase()) {
      changes.push(`- City / Location: *${currentCity}*${originalCity ? ` (previously: ${originalCity})` : ''}`);
    }

    // 5. Address changed?
    const currentAddress = formData.address.trim();
    const originalAddress = (existingRecord?.address || '').trim();
    if (existingRecord && currentAddress !== originalAddress) {
      changes.push(`- Address: *${currentAddress}*${originalAddress ? ` (previously: ${originalAddress})` : ''}`);
    }

    // 6. Additional Info / Notes?
    const currentNotes = formData.additionalInfo.trim();
    const originalNotes = (existingRecord?.additional_info || '').trim();
    if (currentNotes && currentNotes !== originalNotes) {
      changes.push(`- Notes / Change Request: *${currentNotes}*`);
    }

    let msg = `*e-PATA Student Update Request*\n\n` +
      `Hello Admin, I am an existing registered student in e-PATA (${statusText}).\n` +
      `Student Name: *${originalName || currentName || 'Student'}*\n` +
      `WhatsApp: *${studentPhoneStr}*\n\n`;

    if (changes.length > 0) {
      msg += `Kindly update the following modified detail(s) in the admin panel:\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        changes.join('\n') + '\n' +
        `━━━━━━━━━━━━━━━━━━━━\n`;
    } else {
      msg += `I would like to request changes to my registration details. Please advise.\n` +
        `━━━━━━━━━━━━━━━━━━━━\n`;
    }

    msg += `Thank you! 🙏`;

    if (adminWhatsAppClean) {
      return `https://wa.me/${adminWhatsAppClean}?text=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [
    adminWhatsAppClean,
    existingRecord,
    formData.countryCode,
    formData.phone,
    formData.firstName,
    formData.lastName,
    formData.batch,
    formData.dob,
    computedAge,
    formData.city,
    formData.address,
    formData.additionalInfo,
    batches,
    phoneNotice
  ]);

  // Live Phone Check function (triggers auto-fill when pending or active record exists)
  const checkPhoneNumber = async (cleanDigits, code) => {
    const minDigits = code === '+91' ? 10 : 7;
    if (!cleanDigits || cleanDigits.length < minDigits) {
      setExistingRecord(null);
      setPhoneNotice(null);
      return;
    }

    setIsPhoneChecking(true);
    try {
      const res = await api.checkStudentPhone(cleanDigits, code);
      if (res && res.exists) {
        setExistingRecord(res.student);
        if (res.can_edit) {
          // Status is Pending: Auto-fill fields so student can review and fix mistakes
          setPhoneNotice({
            type: 'pending',
            canEdit: true,
            message: 'This WhatsApp number is already registered and is currently Pending Review. Your existing details have been loaded below. You can update any mistakes and re-save.'
          });
        } else {
          // Status is Active, Left or Inactive: Online self-editing locked!
          setPhoneNotice({
            type: res.status || 'active',
            canEdit: false,
            message: 'Your registration is verified as Active. Direct saving is locked, but you can edit any fields above with your updated details and click "Send Updated Details to Admin on WhatsApp" to notify the admin.'
          });
        }

        // Auto-fill all existing details into form so student can view or edit them
        if (res.student) {
          const sCode = res.student.country_code || '+91';
          const isStandard = COUNTRY_CODES.some(c => c.code === sCode && c.code !== 'custom');
          if (!isStandard) {
            setIsCustomCountryCode(true);
            setCustomCountryCodeInput(sCode);
          } else {
            setIsCustomCountryCode(false);
          }
          setFormData(prev => ({
            ...prev,
            countryCode: sCode,
            firstName: res.student.first_name || prev.firstName,
            lastName: res.student.last_name || prev.lastName,
            dob: res.student.dob || prev.dob,
            batch: res.student.batch || prev.batch,
            city: res.student.city || prev.city,
            address: res.student.address || prev.address,
            additionalInfo: res.student.additional_info || prev.additionalInfo
          }));
          setConfirmPhone(cleanDigits);
        }
      } else {
        setExistingRecord(null);
        setPhoneNotice(null);
      }
    } catch (e) {
      console.warn('Phone check error:', e);
    } finally {
      setIsPhoneChecking(false);
    }
  };

  const handleChange = (field, value) => {
    setErrorMsg('');
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = (val) => {
    setErrorMsg('');
    const clean = val.replace(/[^0-9]/g, '');
    const maxLen = formData.countryCode === '+91' ? 10 : 14;
    const finalClean = clean.slice(0, maxLen);

    setFormData(prev => ({ ...prev, phone: finalClean }));

    // Real-time lookup as soon as complete valid digits are entered
    if (formData.countryCode === '+91') {
      if (finalClean.length === 10) {
        checkPhoneNumber(finalClean, formData.countryCode);
      } else {
        setExistingRecord(null);
        setPhoneNotice(null);
      }
    } else {
      if (finalClean.length >= 7) {
        checkPhoneNumber(finalClean, formData.countryCode);
      } else {
        setExistingRecord(null);
        setPhoneNotice(null);
      }
    }
  };

  const handleConfirmPhoneChange = (val) => {
    setErrorMsg('');
    const clean = val.replace(/[^0-9]/g, '');
    const maxLen = formData.countryCode === '+91' ? 10 : 14;
    setConfirmPhone(clean.slice(0, maxLen));
  };

  const handleCountryCodeChange = (newCode) => {
    setErrorMsg('');
    if (newCode === 'custom') {
      setIsCustomCountryCode(true);
      const customCode = customCountryCodeInput || '+';
      setFormData(prev => ({ ...prev, countryCode: customCode, phone: '' }));
    } else {
      setIsCustomCountryCode(false);
      setFormData(prev => ({ ...prev, countryCode: newCode, phone: '' }));
    }
    setConfirmPhone('');
    setExistingRecord(null);
    setPhoneNotice(null);
  };

  const handleCustomCodeChange = (val) => {
    setErrorMsg('');
    let cleaned = val.replace(/[^0-9+]/g, '');
    if (!cleaned.startsWith('+')) {
      cleaned = '+' + cleaned.replace(/\+/g, '');
    } else {
      cleaned = '+' + cleaned.slice(1).replace(/\+/g, '');
    }
    const finalCode = cleaned.slice(0, 5);
    setCustomCountryCodeInput(finalCode);
    setFormData(prev => ({ ...prev, countryCode: finalCode }));
  };

  const handlePhoneBlur = () => {
    if (isPhoneValid) {
      checkPhoneNumber(cleanPhone, formData.countryCode);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Strict WhatsApp consistency checks
    if (isCustomCountryCode) {
      const codeTrimmed = (formData.countryCode || '').trim();
      if (!codeTrimmed || codeTrimmed === '+' || !/^\+[0-9]{1,4}$/.test(codeTrimmed)) {
        setErrorMsg('Please enter a valid Custom Country Code starting with + (e.g. +94, +353, +41).');
        return;
      }
    }
    if (!cleanPhone) {
      setErrorMsg('Please enter your WhatsApp Mobile Number.');
      return;
    }
    if (formData.countryCode === '+91' && cleanPhone.length !== 10) {
      setErrorMsg('WhatsApp Mobile Number must be exactly 10 digits for India (+91). Fewer or extra digits are not accepted.');
      return;
    }
    if (formData.countryCode !== '+91' && (cleanPhone.length < 7 || cleanPhone.length > 12)) {
      setErrorMsg('Please enter a valid WhatsApp Mobile Number (7 to 12 digits).');
      return;
    }
    if (!cleanConfirmPhone) {
      setErrorMsg('Please re-enter your WhatsApp Mobile Number in the confirmation field.');
      return;
    }
    if (cleanPhone !== cleanConfirmPhone) {
      setErrorMsg('WhatsApp Mobile Number and Confirmation Number do not match. Please verify both fields.');
      return;
    }

    // Name validations
    if (!formData.firstName.trim()) {
      setErrorMsg('Please enter your First Name.');
      return;
    }
    if (!formData.lastName.trim()) {
      setErrorMsg('Please enter your Last Name.');
      return;
    }
    if (!formData.dob) {
      setErrorMsg('Please select your Date of Birth.');
      return;
    }
    if (computedAge === null || computedAge < 5) {
      setErrorMsg('Please enter a valid Date of Birth.');
      return;
    }
    if (!formData.batch) {
      if (batches.length === 0) {
        setErrorMsg('There are currently no open batches accepting registrations. Registration cannot proceed.');
      } else {
        setErrorMsg('Please select an Enrolling Batch from the dropdown before proceeding.');
      }
      return;
    }
    if (!formData.city.trim()) {
      setErrorMsg('Please enter your City / Location.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        country_code: formData.countryCode,
        phone: cleanPhone,
        dob: formData.dob,
        batch: formData.batch,
        city: formData.city.trim(),
        address: formData.address.trim(),
        additional_info: formData.additionalInfo.trim()
      };

      const res = await api.registerStudent(payload);
      setSuccessData({
        ...payload,
        isUpdate: res.is_update,
        message: res.message || 'Registration completed successfully!',
        batchName: res.batch_name || formData.batch,
        batchWhatsAppUrl: res.batch_whatsapp_url || ''
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Please check your network and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSuccessData(null);
    setQrCodeDataUrl('');
    setConfirmPhone('');
    setIsCustomCountryCode(false);
    setCustomCountryCodeInput('');
    setExistingRecord(null);
    setPhoneNotice(null);
    setFormData({
      countryCode: '+91',
      phone: '',
      firstName: '',
      lastName: '',
      dob: '',
      batch: batches[0]?.id || batches[0]?.name || '',
      city: '',
      address: '',
      additionalInfo: ''
    });
    setErrorMsg('');
  };

  return (
    <div
      className="registration-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        background: 'var(--bg-main, #f8fafc)',
        paddingBottom: '8rem'
      }}
    >
      {/* Top Header Bar */}
      <div style={{
        background: 'var(--bg-card, #ffffff)',
        borderBottom: '1px solid var(--border-color, #e2e8f0)',
        padding: '0.875rem 1.25rem',
        position: 'sticky',
        top: 0,
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={onGoHome}
            title="Back to Home"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--bg-card-hover, #f1f5f9)',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-main, #1e293b)'
            }}
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6366f1' }}>
              e-PATA Live Portal
            </div>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main, #0f172a)' }}>
              Live Class Student Registration
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoHome}
          style={{
            padding: '0.45rem 0.85rem',
            borderRadius: 8,
            border: '1px solid var(--border-color, #cbd5e1)',
            background: 'transparent',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
            color: 'var(--text-main, #334155)'
          }}
        >
          Home
        </button>
      </div>

      <div style={{ maxWidth: 680, margin: '1.5rem auto 0', padding: '0 1rem' }}>
        {/* Registration Paused Notice Banner (if admin turned it off) */}
        {!showLiveRegistration && (
          <div style={{
            marginBottom: '1.5rem',
            padding: '1.15rem 1.35rem',
            borderRadius: 14,
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(245, 158, 11, 0.08) 100%)',
            border: '1.5px solid rgba(239, 68, 68, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
          }}>
            <AlertCircle size={26} color="#dc2626" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#b91c1c' }}>
                Online Registration is Currently Paused
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>
                New online registrations are currently closed by the administrator. If you wish to join an upcoming batch, please contact the class admin directly via WhatsApp.
              </div>
            </div>
          </div>
        )}

        {/* SUCCESS VIEW */}
        {successData ? (
          <div style={{
            background: 'var(--bg-card, #ffffff)',
            borderRadius: 16,
            border: '1px solid #10b981',
            boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.1), 0 8px 10px -6px rgba(16, 185, 129, 0.1)',
            padding: '2rem',
            textAlign: 'center',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <div style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem'
            }}>
              <CheckCircle2 size={44} />
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main, #0f172a)', margin: '0 0 0.5rem' }}>
              {successData.isUpdate ? 'Registration Details Updated!' : 'Registration Successful!'}
            </h2>
            <p style={{ color: 'var(--text-muted, #64748b)', fontSize: '0.95rem', margin: '0 0 1.5rem', lineHeight: 1.5 }}>
              Thank you, <strong style={{ color: 'var(--text-main, #0f172a)' }}>{successData.first_name} {successData.last_name}</strong>.
              Your registration for batch <strong style={{ color: '#6366f1' }}>{successData.batchName}</strong> has been confirmed.
            </p>

            {/* WhatsApp Group Invitation (if available) */}
            {successData.batchWhatsAppUrl ? (
              <div style={{
                background: 'rgba(37, 211, 102, 0.08)',
                border: '1px solid rgba(37, 211, 102, 0.3)',
                borderRadius: 12,
                padding: '1.25rem',
                margin: '1.5rem 0',
                textAlign: 'left'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <MessageCircle size={20} color="#25D366" />
                  <strong style={{ fontSize: '0.95rem', color: '#15803d' }}>
                    Join Your Official Batch WhatsApp Group
                  </strong>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted, #475569)', margin: '0 0 1rem', lineHeight: 1.4 }}>
                  Connect with instructor and fellow students. All live class meeting links, lecture notes, and reminders are shared in this group.
                </p>
                <a
                  href={successData.batchWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    background: '#25D366',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    padding: '0.75rem 1.25rem',
                    borderRadius: 10,
                    textDecoration: 'none',
                    width: '100%',
                    boxShadow: '0 2px 8px rgba(37, 211, 102, 0.25)'
                  }}
                >
                  <MessageCircle size={18} />
                  <span>Join {successData.batchName} WhatsApp Group</span>
                  <ExternalLink size={16} />
                </a>

                {/* QR Code for PC / Laptop Users */}
                {qrCodeDataUrl && (
                  <div style={{
                    marginTop: '1rem',
                    padding: '0.85rem 1rem',
                    background: '#ffffff',
                    borderRadius: 10,
                    border: '1px solid rgba(37, 211, 102, 0.3)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center'
                  }}>
                    <div style={{
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: '#15803d',
                      marginBottom: '0.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}>
                      <QrCode size={16} />
                      <span>Joining from Laptop / Desktop? Scan with Mobile Camera</span>
                    </div>
                    <img
                      src={qrCodeDataUrl}
                      alt="WhatsApp Group QR Code"
                      style={{
                        width: 150,
                        height: 150,
                        borderRadius: 8,
                        border: '1px solid #e2e8f0',
                        padding: 4,
                        background: '#fff'
                      }}
                    />
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)', marginTop: '0.4rem' }}>
                      Open camera on your phone to instantly join the group
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div style={{
                background: 'rgba(99, 102, 241, 0.06)',
                border: '1px solid rgba(99, 102, 241, 0.2)',
                borderRadius: 12,
                padding: '1rem',
                margin: '1.5rem 0',
                fontSize: '0.875rem',
                color: 'var(--text-muted, #475569)'
              }}>
                Our team will reach out to you on WhatsApp (<strong style={{ color: 'var(--text-main, #0f172a)' }}>{successData.country_code} {successData.phone}</strong>) with the live class access details before the first session.
              </div>
            )}

            {/* Share Registration with Friends on WhatsApp */}
            <div style={{
              margin: '0 0 1.5rem',
              textAlign: 'center'
            }}>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Namaste! Join me in registering for e-PATA Live Vedic & Classical Study Classes.\n\n` +
                  `Register here: ${window.location.origin}${window.location.pathname}?view=register\n\n` +
                  `Batch: ${successData.batchName || 'e-PATA Classes'}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  background: '#f0fdf4',
                  color: '#15803d',
                  border: '1.5px solid #86efac',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  padding: '0.7rem 1.25rem',
                  borderRadius: 10,
                  textDecoration: 'none',
                  width: '100%',
                  boxSizing: 'border-box',
                  transition: 'all 0.2s',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                }}
              >
                <Share2 size={16} />
                <span>Share Registration Link with Friends on WhatsApp</span>
              </a>
            </div>

            {/* Registration Summary Card */}
            <div style={{
              background: 'var(--bg-card-hover, #f8fafc)',
              borderRadius: 10,
              padding: '1rem',
              textAlign: 'left',
              fontSize: '0.85rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.5rem',
              border: '1px solid var(--border-color, #e2e8f0)'
            }}>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block' }}>Registered Phone:</span>
                <strong>{successData.country_code} {successData.phone}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block' }}>Batch:</span>
                <strong>{successData.batchName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block' }}>City:</span>
                <strong>{successData.city}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted, #64748b)', display: 'block' }}>Age / DOB:</span>
                <strong>{computedAge ? `${computedAge} Years` : ''} ({successData.dob})</strong>
              </div>
            </div>

            {/* Save Admin Contact Tip for Broadcast Messages */}
            {adminWhatsApp && (
              <div style={{
                background: 'rgba(99, 102, 241, 0.05)',
                border: '1px dashed rgba(99, 102, 241, 0.35)',
                borderRadius: 10,
                padding: '0.75rem 1rem',
                fontSize: '0.82rem',
                color: 'var(--text-main, #334155)',
                marginBottom: '1.5rem',
                textAlign: 'center',
                lineHeight: 1.45
              }}>
                📌 <strong>Helpful Tip:</strong> Please save our Admin WhatsApp Number (<strong>{adminWhatsApp}</strong>) in your phone contacts so you receive all live class links, meeting schedules, and broadcast announcements without missing them!
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={onGoHome}
                style={{
                  padding: '0.7rem 1.25rem',
                  borderRadius: 10,
                  background: 'var(--primary-color, #4f46e5)',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                Go to e-PATA Home
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                style={{
                  padding: '0.7rem 1.25rem',
                  borderRadius: 10,
                  background: 'transparent',
                  color: 'var(--text-main, #334155)',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                Register Another Student
              </button>
            </div>
          </div>
        ) : (
          /* FORM VIEW */
          <div style={{
            background: 'var(--bg-card, #ffffff)',
            borderRadius: 16,
            border: '1px solid var(--border-color, #e2e8f0)',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
            overflow: 'hidden'
          }}>
            {/* Form Header Banner */}
            <div style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              padding: '1.75rem 1.5rem',
              color: '#ffffff'
            }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255,255,255,0.18)', padding: '0.25rem 0.65rem', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                <Sparkles size={14} />
                <span>Live Interactive Sessions</span>
              </div>
              <h1 style={{ margin: '0 0 0.4rem', fontSize: '1.35rem', fontWeight: 700, color: '#ffffff' }}>
                e-PATA Student Enrollment Form
              </h1>
              <p style={{ margin: 0, fontSize: '0.875rem', opacity: 0.9, lineHeight: 1.4 }}>
                Please fill in your basic details to participate in upcoming LIVE class sessions.
              </p>
            </div>

            {/* No open batches warning banner */}
            {batches.length === 0 && !loadingBatches && (
              <div style={{
                margin: '1.25rem 1.5rem 0',
                padding: '0.85rem 1.1rem',
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1.5px solid rgba(239, 68, 68, 0.35)',
                color: '#b91c1c',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>
                  No batches are currently open for registration. You cannot register until an open batch is selected by the admin.
                </span>
              </div>
            )}

            {/* Error banner */}
            {errorMsg && (
              <div style={{
                margin: '1.25rem 1.5rem 0',
                padding: '0.75rem 1rem',
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#b91c1c',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
              {/* Row 1: WhatsApp Mobile Number & Confirm WhatsApp Number (Side-by-side) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1rem',
                marginBottom: '1.25rem'
              }}>
                {/* Primary WhatsApp Number */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                    WhatsApp Mobile Number <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                    <select
                      value={isCustomCountryCode ? 'custom' : formData.countryCode}
                      onChange={e => handleCountryCodeChange(e.target.value)}
                      style={{
                        width: isCustomCountryCode ? 135 : 130,
                        padding: '0.65rem 0.4rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        background: 'var(--bg-input, #ffffff)',
                        color: 'var(--text-main, #0f172a)',
                        fontSize: '0.82rem',
                        fontWeight: 500,
                        boxSizing: 'border-box',
                        flexShrink: 0
                      }}
                    >
                      {COUNTRY_CODES.map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>

                    {isCustomCountryCode && (
                      <input
                        type="text"
                        required
                        placeholder="+..."
                        maxLength={5}
                        value={customCountryCodeInput}
                        onChange={e => handleCustomCodeChange(e.target.value)}
                        onBlur={() => {
                          if (isPhoneValid && cleanPhone) {
                            checkPhoneNumber(cleanPhone, formData.countryCode);
                          }
                        }}
                        style={{
                          width: 68,
                          textAlign: 'center',
                          padding: '0.65rem 0.35rem',
                          borderRadius: 10,
                          border: `1px solid ${!formData.countryCode || formData.countryCode === '+' ? '#f87171' : 'var(--border-color, #cbd5e1)'}`,
                          background: 'var(--bg-input, #ffffff)',
                          color: 'var(--text-main, #0f172a)',
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          boxSizing: 'border-box',
                          flexShrink: 0
                        }}
                        title="Enter Country Code (e.g. +94, +353, +41)"
                      />
                    )}

                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        maxLength={formData.countryCode === '+91' ? 10 : 14}
                        placeholder={formData.countryCode === '+91' ? '10-digit mobile number' : 'Mobile number'}
                        value={formData.phone}
                        onChange={e => handlePhoneChange(e.target.value)}
                        onBlur={handlePhoneBlur}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                          borderRadius: 10,
                          border: `1px solid ${cleanPhone && !isPhoneValid ? '#f87171' : 'var(--border-color, #cbd5e1)'}`,
                          background: 'var(--bg-input, #ffffff)',
                          color: 'var(--text-main, #0f172a)',
                          fontSize: '0.9rem',
                          boxSizing: 'border-box'
                        }}
                      />
                      <Phone size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#22c55e' }} />
                    </div>
                  </div>

                  {/* WhatsApp Consistency Indicator */}
                  <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: formData.countryCode === '+91' && cleanPhone.length > 0 && cleanPhone.length < 10 ? '#ea580c' : 'var(--text-muted, #64748b)' }}>
                    {formData.countryCode === '+91' ? (
                      cleanPhone.length > 0 && cleanPhone.length < 10 ? (
                        <span>⚠️ Exactly 10 digits required ({cleanPhone.length}/10 entered)</span>
                      ) : (
                        <span>Used for sending class links & announcements</span>
                      )
                    ) : (
                      <span>Enter 7 to 12 digits mobile number {formData.countryCode ? `(${formData.countryCode})` : ''}</span>
                    )}
                  </div>
                </div>

                {/* Confirm WhatsApp Number */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                    Confirm WhatsApp Number <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={formData.countryCode === '+91' ? 10 : 14}
                      placeholder={formData.countryCode === '+91' ? 'Re-enter 10-digit number' : 'Re-enter mobile number'}
                      value={confirmPhone}
                      onChange={e => handleConfirmPhoneChange(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                        borderRadius: 10,
                        border: `1px solid ${confirmPhone ? (phonesMatch ? '#22c55e' : '#ef4444') : 'var(--border-color, #cbd5e1)'}`,
                        background: 'var(--bg-input, #ffffff)',
                        color: 'var(--text-main, #0f172a)',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box'
                      }}
                    />
                    {confirmPhone && phonesMatch ? (
                      <CheckCircle2 size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#22c55e' }} />
                    ) : (
                      <Phone size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
                    )}
                  </div>

                  {/* Confirmation Verification Feedback */}
                  <div style={{ marginTop: '0.35rem', fontSize: '0.75rem' }}>
                    {confirmPhone ? (
                      phonesMatch ? (
                        <span style={{ color: '#16a34a', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <CheckCircle2 size={13} /> Numbers match and verified
                        </span>
                      ) : (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>
                          ⚠️ WhatsApp numbers do not match
                        </span>
                      )
                    ) : (
                      <span style={{ color: 'var(--text-muted, #64748b)' }}>Re-enter the same number for confirmation</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Live Phone Checking Spinner */}
              {isPhoneChecking && (
                <div style={{ marginBottom: '1.25rem', padding: '0.6rem 0.85rem', borderRadius: 8, background: 'rgba(99, 102, 241, 0.08)', fontSize: '0.8rem', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Loader2 size={14} className="spin-animate" />
                  <span>Checking registration status for {formData.countryCode} {formData.phone}...</span>
                </div>
              )}

              {/* Auto-fill or Status Notice Banner */}
              {phoneNotice && (
                <div style={{
                  marginBottom: '1.25rem',
                  padding: '0.75rem 1rem',
                  borderRadius: 10,
                  fontSize: '0.85rem',
                  lineHeight: 1.4,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  background: phoneNotice.canEdit
                    ? 'rgba(99, 102, 241, 0.08)'
                    : 'rgba(239, 68, 68, 0.08)',
                  border: `1px solid ${phoneNotice.canEdit ? 'rgba(99, 102, 241, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                  color: phoneNotice.canEdit ? '#4338ca' : '#b91c1c'
                }}>
                  {phoneNotice.canEdit ? <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2, color: '#4f46e5' }} /> : <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2, color: '#ef4444' }} />}
                  <div style={{ flex: 1 }}>
                    <strong>{phoneNotice.canEdit ? 'Existing Registration Found (Pending Review):' : 'Registration Verified & Active (Locked):'}</strong>
                    <div style={{ marginTop: 3 }}>{phoneNotice.message}</div>
                  </div>
                </div>
              )}

              {/* Row 2: First Name & Last Name */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                    First Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sri Krishna"
                      value={formData.firstName}
                      onChange={e => handleChange('firstName', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        background: 'var(--bg-input, #ffffff)',
                        color: 'var(--text-main, #0f172a)',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box'
                      }}
                    />
                    <User size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                    Last Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dharmavaram"
                      value={formData.lastName}
                      onChange={e => handleChange('lastName', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        background: 'var(--bg-input, #ffffff)',
                        color: 'var(--text-main, #0f172a)',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box'
                      }}
                    />
                    <User size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
                  </div>
                </div>
              </div>

              {/* Row 3: Date of Birth & Dynamic Age Display */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)' }}>
                      Date of Birth <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    {computedAge !== null && (
                      <span style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
                        borderRadius: 12,
                        background: 'rgba(99, 102, 241, 0.12)',
                        color: '#4f46e5'
                      }}>
                        Age: {computedAge} years
                      </span>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="date"
                      required
                      max={new Date().toISOString().split('T')[0]}
                      value={formData.dob}
                      onChange={e => handleChange('dob', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        background: 'var(--bg-input, #ffffff)',
                        color: 'var(--text-main, #0f172a)',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Calendar size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
                  </div>
                </div>

                {/* Enrolling Batch Dropdown */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                    Enrolling Batch <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <select
                      required
                      value={formData.batch}
                      onChange={e => handleChange('batch', e.target.value)}
                      disabled={loadingBatches || batches.length === 0}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                        borderRadius: 10,
                        border: '1px solid var(--border-color, #cbd5e1)',
                        background: batches.length === 0 ? 'var(--bg-muted, #f1f5f9)' : 'var(--bg-input, #ffffff)',
                        color: batches.length === 0 ? 'var(--text-muted, #94a3b8)' : 'var(--text-main, #0f172a)',
                        fontSize: '0.9rem',
                        boxSizing: 'border-box',
                        cursor: batches.length === 0 ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {batches.length === 0 ? (
                        <option value="">{loadingBatches ? 'Loading batches...' : 'No open batches available'}</option>
                      ) : (
                        <>
                          <option value="">— Select an Open Batch —</option>
                          {batches.map(b => (
                            <option key={b.id || b.name} value={b.id || b.name}>
                              {b.name || b.id} {b.language_id ? `(${b.language_id})` : ''}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                    <GraduationCap size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6366f1' }} />
                  </div>
                </div>
              </div>

              {/* Row 4: City */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                  City / Location <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hyderabad, Bengaluru, Visakhapatnam, London..."
                    value={formData.city}
                    onChange={e => handleChange('city', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                      borderRadius: 10,
                      border: '1px solid var(--border-color, #cbd5e1)',
                      background: 'var(--bg-input, #ffffff)',
                      color: 'var(--text-main, #0f172a)',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box'
                    }}
                  />
                  <MapPin size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #94a3b8)' }} />
                </div>
              </div>

              {/* Row 5: Address (Optional) */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                  Residential Address <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted, #64748b)' }}>(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Street / Area / District"
                  value={formData.address}
                  onChange={e => handleChange('address', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 10,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-input, #ffffff)',
                    color: 'var(--text-main, #0f172a)',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Row 6: Additional Info (Optional) */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main, #1e293b)', marginBottom: '0.4rem' }}>
                  Additional Information / Prior Learning Background <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted, #64748b)' }}>(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Any prior knowledge, questions, or specific requirements..."
                  value={formData.additionalInfo}
                  onChange={e => handleChange('additionalInfo', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 10,
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-input, #ffffff)',
                    color: 'var(--text-main, #0f172a)',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
              </div>

              {/* Privacy Notice */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: 'rgba(99, 102, 241, 0.05)',
                padding: '0.75rem',
                borderRadius: 10,
                fontSize: '0.8rem',
                color: 'var(--text-muted, #64748b)',
                marginBottom: '1.5rem'
              }}>
                <ShieldCheck size={18} color="#6366f1" style={{ flexShrink: 0 }} />
                <span>
                  Privacy Guarantee: Your phone number is strictly used for official live class announcements and direct course communications. No spam.
                </span>
              </div>

              {/* Submit Button or Admin Contact */}
              {phoneNotice && !phoneNotice.canEdit ? (
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    padding: '0.9rem 1.1rem',
                    borderRadius: 12,
                    background: 'rgba(239, 68, 68, 0.08)',
                    color: '#991b1b',
                    fontSize: '0.86rem',
                    marginBottom: '0.85rem',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    textAlign: 'left',
                    lineHeight: 1.45
                  }}>
                    <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertCircle size={17} style={{ color: '#dc2626' }} />
                      <span>Registration Status: {phoneNotice.type === 'active' ? 'Active Enrolled (Locked)' : phoneNotice.type}</span>
                    </div>
                    <div>
                      Direct online saving is locked because your enrollment is already verified.
                      <strong> You can modify any fields above</strong> (e.g. Batch, City, Address, Name) and click the button below. Your updated details will be automatically included in the WhatsApp message to the Admin for approval and update in the admin panel!
                    </div>
                  </div>
                  <a
                    href={adminWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      width: '100%',
                      padding: '0.85rem',
                      borderRadius: 12,
                      background: '#25D366',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      textDecoration: 'none',
                      boxShadow: '0 4px 14px rgba(37, 211, 102, 0.3)'
                    }}
                  >
                    <MessageCircle size={18} />
                    <span>Send Updated Details to Admin on WhatsApp {adminWhatsAppClean ? `(+${adminWhatsAppClean})` : ''}</span>
                  </a>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || batches.length === 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: 12,
                    background: batches.length === 0 ? '#94a3b8' : 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '1rem',
                    border: 'none',
                    cursor: (submitting || batches.length === 0) ? 'not-allowed' : 'pointer',
                    boxShadow: batches.length === 0 ? 'none' : '0 4px 14px rgba(79, 70, 229, 0.3)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="spin-slow" />
                      <span>Submitting Registration...</span>
                    </>
                  ) : batches.length === 0 ? (
                    <span>Registrations Closed (No Open Batches)</span>
                  ) : (
                    <>
                      <Send size={18} />
                      <span>{existingRecord ? 'Update My Registration Details' : 'Complete Live Class Registration'}</span>
                    </>
                  )}
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

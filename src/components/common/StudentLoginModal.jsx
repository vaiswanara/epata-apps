import React, { useState, useEffect } from 'react';
import { UserCheck, LogIn, X, AlertCircle, MessageCircle } from 'lucide-react';
import { api } from '../../services/api';
import { setStudentUser } from '../../utils/studentAuthUtils';
import '../../styles/studentLoginModal.css';

const COUNTRY_CODES = [
  { code: '+91', label: '+91 (India)' },
  { code: '+1', label: '+1 (USA/Canada)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+65', label: '+65 (Singapore)' },
  { code: '+61', label: '+61 (Australia)' },
  { code: '+49', label: '+49 (Germany)' },
  { code: '+966', label: '+966 (Saudi Arabia)' },
  { code: '+974', label: '+974 (Qatar)' }
];

export function StudentLoginModal({
  isOpen,
  onClose,
  onSuccess,
  targetView = 'dashboard',
  onOpenRegister = null
}) {
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setError('');
      setLoading(false);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      setError('Please enter a valid WhatsApp phone number (at least 7 digits).');
      return;
    }

    if (!dob) {
      setError('Please select your Date of Birth as registered during enrollment.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.studentLogin({
        phone: cleanPhone,
        countryCode,
        dob
      });

      if (res && res.success && res.student) {
        // Save session in localStorage & notify app
        const studentProfile = setStudentUser(res.student);
        if (onSuccess) {
          onSuccess(studentProfile || res.student);
        }
      } else {
        throw new Error(res?.message || 'Login failed. Please verify your WhatsApp number and Date of Birth.');
      }
    } catch (err) {
      setError(err.message || 'Unable to log in. Please check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterClick = () => {
    onClose();
    if (onOpenRegister) {
      onOpenRegister();
    }
  };

  const handleContactAdmin = async () => {
    let adminPhone = localStorage.getItem('epata_admin_whatsapp') || '';
    if (!adminPhone) {
      try {
        const info = await api.getPublicRegistrationInfo();
        if (info?.admin_whatsapp) {
          adminPhone = info.admin_whatsapp;
          localStorage.setItem('epata_admin_whatsapp', info.admin_whatsapp);
        }
      } catch {}
    }

    const cleanDigits = (adminPhone || '').replace(/[^0-9]/g, '');
    const finalPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
    const message = encodeURIComponent('Hello Admin, I need assistance with e-PATA Student Login.');

    if (finalPhone) {
      window.open(`https://wa.me/${finalPhone}?text=${message}`, '_blank', 'noopener,noreferrer');
    } else {
      window.open(`https://wa.me/?text=${message}`, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="student-login-overlay" onClick={() => !loading && onClose()}>
      <div className="student-login-card" onClick={(e) => e.stopPropagation()}>
        {/* Centered Header */}
        <div className="student-login-header">
          <button
            type="button"
            className="student-login-close-btn"
            onClick={onClose}
            title="Close and return to Home"
            disabled={loading}
            aria-label="Close"
          >
            <X size={18} />
          </button>

          <div className="student-login-header-center">
            <div className="student-login-icon-wrap">
              <UserCheck size={26} />
            </div>
            <h3 className="student-login-title">Student Login</h3>
            <p className="student-login-subtitle">
              Enter your enrolled WhatsApp number and Date of Birth to unlock this page on your device.
            </p>
          </div>
        </div>

        {/* Form Body */}
        <form className="student-login-body" onSubmit={handleSubmit}>
          {error && (
            <div className="student-login-alert error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>{error}</div>
            </div>
          )}

          {/* WhatsApp Phone Input */}
          <div className="student-form-group">
            <label className="student-form-label" htmlFor="st-phone">
              <span>WhatsApp Number</span>
              <span className="student-form-label-hint">Enrolled number</span>
            </label>
            <div className="student-phone-input-row">
              <select
                className="student-country-select"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                disabled={loading}
                aria-label="Country Code"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
              <input
                id="st-phone"
                type="tel"
                inputMode="numeric"
                className="student-input"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={loading}
                autoFocus
                required
              />
            </div>
          </div>

          {/* Date of Birth Input */}
          <div className="student-form-group">
            <label className="student-form-label" htmlFor="st-dob">
              <span>Date of Birth (DOB)</span>
              <span className="student-form-label-hint">As in registration</span>
            </label>
            <input
              id="st-dob"
              type="date"
              className="student-input"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              disabled={loading}
              max={new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          {/* Actions */}
          <div className="student-login-actions">
            <button
              type="submit"
              className="student-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spin-anim" style={{ display: 'inline-block' }}>⏳</span>
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <LogIn size={17} />
                  <span>Login & Continue</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="student-cancel-btn"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        </form>

        {/* Footer Actions: Registration & Contact Admin */}
        <div className="student-login-footer">
          <div className="student-footer-links">
            <button
              type="button"
              className="student-footer-link-btn"
              onClick={handleRegisterClick}
              disabled={loading}
            >
              Enroll as a New Student
            </button>
            <span className="student-footer-divider">•</span>
            <button
              type="button"
              className="student-footer-link-btn contact-admin"
              onClick={handleContactAdmin}
              disabled={loading}
              title="Chat with Admin on WhatsApp"
            >
              <MessageCircle size={13} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 3 }} />
              Contact Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

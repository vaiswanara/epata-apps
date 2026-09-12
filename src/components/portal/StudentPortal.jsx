import React from 'react';
import {
  User, Phone, Calendar, Clock, MapPin, Award,
  CheckCircle2, AlertCircle, LayoutDashboard, Mail,
  BookOpen, Video, Radio, LogOut, ArrowRight, ShieldCheck,
  Sparkles, ExternalLink, RefreshCw
} from 'lucide-react';

export function StudentPortal({
  studentUser = null,
  onNavigate = () => { },
  onLogout = () => { },
  onLoginRequired = () => { }
}) {
  // If not logged in, show an inviting login prompt card
  if (!studentUser) {
    return (
      <div style={{
        maxWidth: 720,
        margin: '2rem auto',
        padding: '1.5rem',
        minHeight: '65vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: 20,
          padding: '2.5rem 2rem',
          textAlign: 'center',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02)',
          width: '100%'
        }}>
          <div style={{
            width: 72,
            height: 72,
            margin: '0 auto 1.25rem',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(26, 115, 232, 0.12), rgba(99, 102, 241, 0.18))',
            color: '#1a73e8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ShieldCheck size={36} />
          </div>

          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main, #0f172a)', margin: '0 0 0.5rem' }}>
            Student Portal Access
          </h2>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-muted, #64748b)', margin: '0 0 1.75rem', lineHeight: 1.6 }}>
            Please log in with your enrolled WhatsApp number and Date of Birth to view your profile details, batch enrollment status, and personalized study records.
          </p>

          <button
            type="button"
            onClick={onLoginRequired}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'linear-gradient(135deg, #1a73e8, #4338ca)',
              color: '#ffffff',
              border: 'none',
              padding: '0.75rem 2rem',
              borderRadius: 12,
              fontSize: '0.95rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(26, 115, 232, 0.35)',
              transition: 'all 0.2s ease'
            }}
          >
            <span>Student Login</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  // Format Display Data
  const fullName = studentUser.full_name || `${studentUser.first_name || ''} ${studentUser.last_name || ''}`.trim() || 'Enrolled Student';
  const initial = (studentUser.first_name || fullName || 'S')[0].toUpperCase();
  const phone = studentUser.whatsapp_number || studentUser.phone || 'N/A';
  const batchCode = studentUser.batch || 'General';
  const batchName = studentUser.batch_name || studentUser.batch || 'General Study Batch';
  const status = (studentUser.status || 'active').toLowerCase();
  const isActive = status === 'active';
  const dobFormatted = studentUser.dob || 'Not Provided';
  const ageDisplay = studentUser.age ? `${studentUser.age} Years` : 'N/A';
  const city = studentUser.city || 'Not Specified';
  const address = studentUser.address || '';
  const registeredAt = studentUser.registered_at ? studentUser.registered_at.replace('T', ' ') : 'Enrolled';
  const lastLogin = studentUser.last_login_at ? studentUser.last_login_at.replace('T', ' ') : 'Active Now';
  const loginCount = studentUser.login_count || 1;

  return (
    <div className="student-portal-screen" style={{ width: '100%', minHeight: '100vh', overflowY: 'auto' }}>
      <div style={{
        maxWidth: 960,
        margin: '0 auto',
        padding: '1.5rem 1rem 3rem'
      }}>
      {/* 1. Header Profile Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
        borderRadius: 20,
        padding: '2rem',
        color: '#ffffff',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
        position: 'relative',
        overflow: 'hidden',
        marginBottom: '1.5rem'
      }}>
        {/* Decorative glowing background elements */}
        <div style={{
          position: 'absolute',
          top: -40,
          right: -40,
          width: 220,
          height: 220,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99, 102, 241, 0.28) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />

        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1.25rem',
          position: 'relative',
          zIndex: 1
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', minWidth: 260 }}>
            <div style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
              fontWeight: 800,
              boxShadow: '0 4px 15px rgba(245, 158, 11, 0.4)',
              border: '3px solid rgba(255, 255, 255, 0.2)'
            }}>
              {initial}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.01em', color: '#ffffff' }}>
                  {fullName}
                </h1>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '2px 10px',
                  borderRadius: 999,
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: isActive ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)',
                  color: isActive ? '#34d399' : '#f87171',
                  border: isActive ? '1px solid rgba(52, 211, 153, 0.4)' : '1px solid rgba(248, 113, 113, 0.4)'
                }}>
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isActive ? '#34d399' : '#f87171'
                  }} />
                  {isActive ? 'Active Student' : 'Inactive / Paused'}
                </span>
              </div>

              <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={15} color="#f59e0b" />
                <span>{batchName}</span>
                <span style={{ opacity: 0.6 }}>•</span>
                <span>ID #{studentUser.id}</span>
              </p>
            </div>
          </div>

          {/* Top Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                padding: '0.55rem 1.1rem',
                borderRadius: 10,
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <LayoutDashboard size={15} color="#38bdf8" />
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Logout from this device"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                padding: '0.55rem 1rem',
                borderRadius: 10,
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Grid with Details Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '1.25rem',
        marginBottom: '1.5rem'
      }}>
        {/* Card 1: Personal Profile */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: 16,
          padding: '1.35rem 1.25rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
        }}>
          <h3 style={{
            margin: '0 0 1rem',
            fontSize: '0.98rem',
            fontWeight: 700,
            color: 'var(--text-main, #0f172a)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            paddingBottom: '0.65rem'
          }}>
            <User size={17} color="#1a73e8" />
            <span>Personal Details</span>
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Full Name:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{fullName}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>WhatsApp / Phone:</span>
              <strong style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Phone size={13} />
                <span>{phone}</span>
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Date of Birth:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{dobFormatted}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Age:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{ageDisplay}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Location:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)', textAlign: 'right', maxWidth: '60%' }}>
                {city}{address ? `, ${address}` : ''}
              </strong>
            </div>
          </div>
        </div>

        {/* Card 2: Batch & Enrollment Info */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: 16,
          padding: '1.35rem 1.25rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
        }}>
          <h3 style={{
            margin: '0 0 1rem',
            fontSize: '0.98rem',
            fontWeight: 700,
            color: 'var(--text-main, #0f172a)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            paddingBottom: '0.65rem'
          }}>
            <Award size={17} color="#f59e0b" />
            <span>Enrollment & Batch</span>
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Batch Name:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{batchName}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Batch Code:</span>
              <span style={{
                background: 'rgba(99, 102, 241, 0.1)',
                color: '#4f46e5',
                padding: '2px 8px',
                borderRadius: 6,
                fontWeight: 700,
                fontSize: '0.8rem'
              }}>
                {batchCode}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Registration Date:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{registeredAt}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Account Status:</span>
              <span style={{
                color: isActive ? '#059669' : '#dc2626',
                fontWeight: 700
              }}>
                {isActive ? '● Enrolled & Active' : '○ Suspended / Inactive'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Student ID:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>#{studentUser.id}</strong>
            </div>
          </div>
        </div>

        {/* Card 3: App Usage & Session Statistics */}
        <div style={{
          background: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: 16,
          padding: '1.35rem 1.25rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
        }}>
          <h3 style={{
            margin: '0 0 1rem',
            fontSize: '0.98rem',
            fontWeight: 700,
            color: 'var(--text-main, #0f172a)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            paddingBottom: '0.65rem'
          }}>
            <Clock size={17} color="#10b981" />
            <span>Activity & Usage</span>
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Total App Logins:</span>
              <strong style={{ color: '#1a73e8' }}>{loginCount} Sessions</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Last Login Time:</span>
              <strong style={{ color: 'var(--text-main, #0f172a)' }}>{lastLogin}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Device Session:</span>
              <span style={{
                color: '#059669',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}>
                <CheckCircle2 size={13} />
                <span>Authenticated</span>
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted, #64748b)' }}>Inactivity Rule:</span>
              <span style={{ color: 'var(--text-main, #0f172a)', fontSize: '0.82rem' }}>
                Managed by Teacher
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Quick Learning Hub Shortcuts */}
      <div style={{
        background: 'var(--bg-card, #ffffff)',
        border: '1px solid var(--border-color, #e2e8f0)',
        borderRadius: 16,
        padding: '1.35rem 1.25rem',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
      }}>
        <h3 style={{
          margin: '0 0 1rem',
          fontSize: '0.98rem',
          fontWeight: 700,
          color: 'var(--text-main, #0f172a)',
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }}>
          <Sparkles size={17} color="#6366f1" />
          <span>Quick Learning Hub</span>
        </h3>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '0.85rem'
        }}>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0.85rem 1rem',
              borderRadius: 12,
              border: '1px solid var(--border-color, #e2e8f0)',
              background: 'var(--bg-primary, #f8fafc)',
              color: 'var(--text-main, #0f172a)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.18s ease'
            }}
          >
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'rgba(14, 165, 233, 0.12)',
              color: '#0ea5e9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <LayoutDashboard size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Dashboard</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Track chapter progress</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('messages')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0.85rem 1rem',
              borderRadius: 12,
              border: '1px solid var(--border-color, #e2e8f0)',
              background: 'var(--bg-primary, #f8fafc)',
              color: 'var(--text-main, #0f172a)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.18s ease'
            }}
          >
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'rgba(59, 130, 246, 0.12)',
              color: '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Mail size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Messages</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Teacher announcements</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('library')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0.85rem 1rem',
              borderRadius: 12,
              border: '1px solid var(--border-color, #e2e8f0)',
              background: 'var(--bg-primary, #f8fafc)',
              color: 'var(--text-main, #0f172a)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.18s ease'
            }}
          >
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'rgba(99, 102, 241, 0.12)',
              color: '#6366f1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <BookOpen size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Study Notes</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Read DOCX chapters</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('videos')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0.85rem 1rem',
              borderRadius: 12,
              border: '1px solid var(--border-color, #e2e8f0)',
              background: 'var(--bg-primary, #f8fafc)',
              color: 'var(--text-main, #0f172a)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.18s ease'
            }}
          >
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Video size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Video Lectures</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Watch class clips</div>
            </div>
          </button>
        </div>
      </div>
    </div>
    </div>
  );
}

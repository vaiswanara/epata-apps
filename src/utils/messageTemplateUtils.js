/**
 * e-PATA Message Templates Management Utility
 * Provides pre-built and custom templates for in-app broadcasts & notifications.
 */

const TEMPLATES_STORAGE_KEY = 'epata_message_templates_v1';
export const TEMPLATES_UPDATED_EVENT = 'epata_templates_updated';

export const DEFAULT_MESSAGE_TEMPLATES = [
  {
    id: 'tpl_welcome',
    title: 'Welcome to e-PATA Live Study Portal!',
    category: 'announcement',
    subject: 'all',
    content: `Dear Students,

Welcome to **e-PATA Study Reader & Learning Hub**! 🙏
We are delighted to welcome you to our digital Vedic learning sanctuary.

* **Study Notes**: Read interactive chapter notes with 3D flip reader
* **Live Lectures**: Attend weekend classes and review archived videos
* **FAQ / Q&A**: Get your questions answered with video clips

Wish you great success and spiritual wisdom! ✨`,
    action_label: 'Explore Notes',
    action_url: '?view=library'
  },
  {
    id: 'tpl_live_reminder',
    title: 'Live Class Starting Soon - Join Online',
    category: 'live',
    subject: 'all',
    content: `Dear Students,

⏰ Our scheduled **Live Class Session** is starting shortly!

* **Time**: 07:30 AM IST
* **Requirements**: Keep your notebook and questions ready
* **Interactive Q&A**: Session ends with open student Q&A

Please join on time. See you in class! 🙏`,
    action_label: 'Join Live Class',
    action_url: '?view=live'
  },
  {
    id: 'tpl_notes_update',
    title: 'New Chapter Study Notes & Materials Published',
    category: 'material',
    subject: 'all',
    content: `Dear Students,

📚 Comprehensive new study notes and reference materials have been published in our library!

* **Interactive Format**: Read in online reader or download as PDF
* **Audio Transcripts**: Search keywords across lessons
* **Summary Points**: Review key sutras and explanations

Happy Learning! 🌟`,
    action_label: 'Open Notes Library',
    action_url: '?view=library'
  },
  {
    id: 'tpl_urgent_notice',
    title: 'Important Notice: Class Schedule Rescheduled',
    category: 'urgent',
    subject: 'all',
    content: `🚨 **IMPORTANT NOTICE**:

Please note that the upcoming class schedule has been revised:

* **New Date & Time**: Check the Live schedule page
* **Topic Covered**: Continuation of previous lesson
* If you have queries, please check the FAQ section.

Regards,
__e-PATA Administration__`,
    action_label: 'Check Schedule',
    action_url: '?view=live'
  },
  {
    id: 'tpl_exam_announcement',
    title: 'Module Self-Assessment & Test Announcement',
    category: 'announcement',
    subject: 'all',
    content: `Dear Students,

✍️ The module assessment and practice quiz is now available.

1. **Review Notes**: Go through the chapter concepts first
2. **Attempt Questions**: Test your retention and understanding
3. **Doubts Clearance**: Ask doubts in the next live session

Best wishes! 🎯`,
    action_label: 'Open Chapter',
    action_url: '?view=library'
  },
  {
    id: 'tpl_festival_greeting',
    title: 'Festive Greetings & Special Blessings',
    category: 'greeting',
    subject: 'all',
    content: `✨ **Auspicious Festive Greetings** ✨

Warmest greetings and spiritual blessings to all students and your families on this auspicious occasion!

May divine wisdom, peace, and prosperity illuminate your study path.

🙏 **Happy Learning & Celebrations!**`,
    action_label: 'Visit Home',
    action_url: '?view=home'
  }
];

function notifyTemplatesUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TEMPLATES_UPDATED_EVENT));
  }
}

export function getMessageTemplates() {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(DEFAULT_MESSAGE_TEMPLATES));
      return DEFAULT_MESSAGE_TEMPLATES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MESSAGE_TEMPLATES;
  } catch {
    return DEFAULT_MESSAGE_TEMPLATES;
  }
}

export function saveMessageTemplates(templates) {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    notifyTemplatesUpdate();
  } catch (err) {
    console.error('Failed to save message templates:', err);
  }
}

export function addMessageTemplate(template) {
  const current = getMessageTemplates();
  const id = template.id || (`tpl_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
  const updated = [
    { ...template, id, created_at: new Date().toISOString() },
    ...current
  ];
  saveMessageTemplates(updated);
  return id;
}

export function updateMessageTemplate(idOrTemplate, data) {
  const id = typeof idOrTemplate === 'object' ? idOrTemplate.id : idOrTemplate;
  const updates = typeof idOrTemplate === 'object' ? idOrTemplate : data;
  const current = getMessageTemplates();
  const updated = current.map(t => {
    if (String(t.id) === String(id)) {
      return { ...t, ...updates, updated_at: new Date().toISOString() };
    }
    return t;
  });
  saveMessageTemplates(updated);
}

export function deleteMessageTemplate(id) {
  const current = getMessageTemplates();
  const updated = current.filter(t => String(t.id) !== String(id));
  saveMessageTemplates(updated);
}

export function resetToDefaultTemplates() {
  saveMessageTemplates(DEFAULT_MESSAGE_TEMPLATES);
  return DEFAULT_MESSAGE_TEMPLATES;
}

export const resetMessageTemplatesToDefaults = resetToDefaultTemplates;

/* ==========================================================================
   WhatsApp Message Templates Management
   ========================================================================== */

export const DEFAULT_WA_TEMPLATES = [
  {
    id: 'video_release',
    label: '🎥 New Video Lecture Released',
    template: `📢 *New Class Lecture Released - e-PATA* 📢\n\nDear Students,\nNew class lecture *[{chapter}] {title}* is now available in our portal!\n\n▶️ *Watch Video:* {video_url}\n📖 *Read Study Notes:* {notes_url}\n\nBatch: *{batch}*\nHappy Learning! 🙏`
  },
  {
    id: 'full_resources',
    label: '🌐 Full Study Package (Video, Notes & External Links)',
    template: `🌟 *e-PATA Chapter Study Resources* 🌟\n\nDear Batch *{batch}* Students,\nComplete learning resources for *[{chapter}] {title}* are published:\n\n🎥 *Video Class:* {video_url}\n📖 *Interactive Notes:* {notes_url}\n📄 *Document / PDF:* {pdf_url}\n🔗 *External Resource Link:* {external_url}\n\nPlease review all study materials before the next session!\nHappy Learning! 🙏`
  },
  {
    id: 'notes_available',
    label: '📘 Study Notes & PDF Available',
    template: `📚 *e-PATA Study Notes & PDF Update* 📚\n\nClass notes for *[{chapter}] {title}* have been published!\nStudents can read online with 3D flip-book viewer or download notes.\n\n📖 *Access Notes:* {notes_url}\n📄 *PDF / Document:* {pdf_url}\n🔗 *External Resources:* {external_url}\n\nBatch: *{batch}*\nWish you great success! ✨`
  },
  {
    id: 'live_class',
    label: '⏰ Live Class Reminder',
    template: `⏰ *Live Class Starting Soon - e-PATA* ⏰\n\nDear Batch *{batch}* Students,\nOur scheduled live class session will begin shortly. Please join on time with your notes ready!\n\n📌 Topic: *{title}*\n🔗 Join Class: {notes_url}\n\nSee you in class! 🙏`
  },
  {
    id: 'announcement',
    label: '🔔 Batch Announcement',
    template: `🔔 *Important Announcement - e-PATA* 🔔\n\nDear Batch *{batch}* Students,\n\n[Write your announcement or notice here]\n\nRegards,\ne-PATA Administration`
  },
  {
    id: 'student_welcome',
    label: '🎓 Student Enrollment Confirmation',
    template: `Dear {student_name},\n\nWelcome to e-PATA Live Study Classes! 🙏\n\nYour enrollment for Batch *{batch}* has been confirmed.\n\nAll live session links and study materials are available at:\n🔗 {notes_url}\n\nHappy Learning! 🌟\ne-PATA Administration`
  },
  {
    id: 'student_direct',
    label: '💬 Direct Student Message',
    template: `Dear {student_name},\n\nGreetings from e-PATA! Regarding your enrollment in Batch *{batch}*:\n\n[Type your message here]\n\nRegards,\ne-PATA Administration`
  },
  {
    id: 'custom',
    label: '✍️ Custom Message',
    template: `Dear Students,\n\n[Type your custom message here]\n\nRegards,\ne-PATA`
  }
];

export const WA_TEMPLATES_STORAGE_KEY = 'epata_wa_templates';
export const WA_TEMPLATES_UPDATED_EVENT = 'epata_wa_templates_updated';

export function getWhatsAppTemplates() {
  try {
    const raw = localStorage.getItem(WA_TEMPLATES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to load WhatsApp templates:', e);
  }
  return DEFAULT_WA_TEMPLATES;
}

export function saveWhatsAppTemplates(templates) {
  try {
    localStorage.setItem(WA_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    window.dispatchEvent(new CustomEvent(WA_TEMPLATES_UPDATED_EVENT, { detail: templates }));
  } catch (e) {
    console.error('Failed to save WhatsApp templates:', e);
  }
}

export function addWhatsAppTemplate(tpl) {
  const list = getWhatsAppTemplates();
  const newTpl = {
    id: 'wa_tpl_' + Date.now(),
    label: tpl.label || 'New Template',
    template: tpl.template || ''
  };
  const updated = [...list, newTpl];
  saveWhatsAppTemplates(updated);
  return newTpl;
}

export function updateWhatsAppTemplate(idOrTemplate, data) {
  const id = typeof idOrTemplate === 'object' ? idOrTemplate.id : idOrTemplate;
  const updates = typeof idOrTemplate === 'object' ? idOrTemplate : data;
  const list = getWhatsAppTemplates();
  const updated = list.map(t => {
    if (String(t.id) === String(id)) {
      return { ...t, ...updates };
    }
    return t;
  });
  saveWhatsAppTemplates(updated);
}

export function deleteWhatsAppTemplate(id) {
  const list = getWhatsAppTemplates();
  const updated = list.filter(t => String(t.id) !== String(id));
  saveWhatsAppTemplates(updated);
}

export function resetWhatsAppTemplatesToDefaults() {
  saveWhatsAppTemplates(DEFAULT_WA_TEMPLATES);
  return DEFAULT_WA_TEMPLATES;
}


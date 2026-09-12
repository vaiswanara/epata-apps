/**
 * e-PATA Study Reader - Student Registration Data Export & Import Utilities
 * Supports UTF-8 BOM CSV (Excel & Sheets compatible) and structured JSON format.
 */

export function exportStudentsToCsv(students = []) {
  const headers = [
    'ID',
    'First Name',
    'Last Name',
    'WhatsApp Number',
    'Phone',
    'Country Code',
    'Enrolling Batch',
    'Batch Name',
    'City',
    'Date of Birth',
    'Age',
    'Status',
    'Registered At',
    'Updated At',
    'Address',
    'Additional Info'
  ];

  const rows = students.map(s => {
    const wa = (s.whatsapp_number || s.phone || '').replace(/[^0-9+]/g, '');
    const phone = (s.phone || '').replace(/[^0-9]/g, '');
    const cCode = s.country_code || '+91';

    return [
      `"${(s.id ?? '').toString().replace(/"/g, '""')}"`,
      `"${(s.first_name || '').replace(/"/g, '""')}"`,
      `"${(s.last_name || '').replace(/"/g, '""')}"`,
      `"${wa.replace(/"/g, '""')}"`,
      `"${phone.replace(/"/g, '""')}"`,
      `"${cCode.replace(/"/g, '""')}"`,
      `"${(s.batch || '').replace(/"/g, '""')}"`,
      `"${(s.batch_name || '').replace(/"/g, '""')}"`,
      `"${(s.city || '').replace(/"/g, '""')}"`,
      `"${(s.dob || '').replace(/"/g, '""')}"`,
      `"${(s.age ?? '').toString().replace(/"/g, '""')}"`,
      `"${(s.status || 'pending').toUpperCase().replace(/"/g, '""')}"`,
      `"${(s.registered_at || '').replace(/"/g, '""')}"`,
      `"${(s.updated_at || '').replace(/"/g, '""')}"`,
      `"${(s.address || '').replace(/"/g, '""')}"`,
      `"${(s.additional_info || '').replace(/"/g, '""')}"`
    ].join(',');
  });

  // UTF-8 BOM (\uFEFF) ensures Telugu, Kannada, Hindi Unicode names open cleanly in Microsoft Excel
  const csvContent = "\uFEFF" + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.setAttribute('download', `epata_students_${dateStr}.csv`);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    try {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {}
  }, 500);
}

export function exportStudentsToJson(students = []) {
  const jsonStr = JSON.stringify(students, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.setAttribute('download', `epata_students_${dateStr}.json`);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    try {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {}
  }, 500);
}

export async function parseStudentsFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    const isCsv = file.name.toLowerCase().endsWith('.csv');
    const isJson = file.name.toLowerCase().endsWith('.json');

    if (!isCsv && !isJson) {
      return reject(new Error('Unsupported file format. Please upload a .csv or .json file.'));
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        let items = [];

        if (isJson) {
          const parsed = JSON.parse(text);
          items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.students) ? parsed.students : []);
        } else if (isCsv) {
          // Parse CSV
          const lines = text.split(/\r\n|\n/).filter(l => l.trim());
          if (lines.length > 1) {
            const cleanHeaderLine = lines[0].replace(/^\uFEFF/, '');
            const headers = parseCsvRow(cleanHeaderLine);
            for (let i = 1; i < lines.length; i++) {
              const rowValues = parseCsvRow(lines[i]);
              const obj = {};
              headers.forEach((h, idx) => {
                const key = h.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                if (rowValues[idx] !== undefined) {
                  obj[key] = rowValues[idx];
                }
              });

              // Normalize common alternate CSV header names
              const normalizedStudent = {
                id: obj.id || undefined,
                first_name: obj.first_name || obj.firstname || obj.name || '',
                last_name: obj.last_name || obj.lastname || obj.surname || '',
                phone: obj.phone || obj.mobile || obj.contact || obj.whatsapp_number || obj.whatsapp || '',
                whatsapp_number: obj.whatsapp_number || obj.whatsapp || obj.phone || '',
                country_code: obj.country_code || obj.countrycode || '+91',
                dob: obj.date_of_birth || obj.dob || obj.birth_date || '',
                age: obj.age ? parseInt(obj.age, 10) : undefined,
                batch: obj.enrolling_batch || obj.batch || obj.batch_id || '',
                batch_name: obj.batch_name || obj.batchname || '',
                city: obj.city || obj.town || obj.location || '',
                address: obj.address || '',
                additional_info: obj.additional_info || obj.additionalinfo || obj.notes || obj.remarks || '',
                status: (obj.status || 'active').toLowerCase(),
                registered_at: obj.registered_at || obj.registration_date || undefined
              };

              if (normalizedStudent.first_name || normalizedStudent.phone || normalizedStudent.whatsapp_number) {
                items.push(normalizedStudent);
              }
            }
          }
        }

        if (!items || items.length === 0) {
          return reject(new Error('No valid student records found in the uploaded file.'));
        }

        resolve(items);
      } catch (err) {
        reject(new Error('Failed to parse student data file: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('Error reading file.'));
    reader.readAsText(file);
  });
}

function parseCsvRow(rowText) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < rowText.length; i++) {
    const char = rowText[i];
    if (char === '"') {
      if (inQuotes && rowText[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

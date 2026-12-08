const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REQUIRED_FORM_FIELDS = [
  { key: 'studentName', label: 'Student Name' },
  { key: 'email', label: 'Email Address' },
  { key: 'studentId', label: 'Student ID' },
  { key: 'department', label: 'Department' },
  { key: 'yearOfStudy', label: 'Year of Study' },
  { key: 'registrationType', label: 'Registration Type' },
  { key: 'experienceRating', label: 'Experience Rating' },
  { key: 'studentFeedback', label: 'Student Feedback' },
];

/**
 * Normalizes incoming form response payload into a canonical response object.
 */
export function normalizeResponseInput(raw = {}) {
  const ratingRaw = raw.experienceRating ?? raw.rating ?? '';
  const parsedRating = ratingRaw === '' || ratingRaw === null || ratingRaw === undefined ? null : Number(ratingRaw);

  return {
    responseId: raw.responseId ? String(raw.responseId).trim() : '',
    source: raw.source || 'manual_entry',
    timestamp: raw.timestamp ? new Date(raw.timestamp).toISOString() : new Date().toISOString(),
    studentName: String(raw.studentName ?? raw['Student Name'] ?? '').trim(),
    email: String(raw.email ?? raw.emailAddress ?? raw['Email Address'] ?? '').trim().toLowerCase(),
    studentId: String(raw.studentId ?? raw['Student ID'] ?? '').trim().toUpperCase(),
    department: String(raw.department ?? raw['Department'] ?? '').trim(),
    yearOfStudy: String(raw.yearOfStudy ?? raw['Year of Study'] ?? '').trim(),
    registrationType: String(raw.registrationType ?? raw['Registration Type'] ?? '').trim(),
    experienceRating: Number.isNaN(parsedRating) ? ratingRaw : parsedRating,
    studentFeedback: String(raw.studentFeedback ?? raw['Student Feedback'] ?? '').trim(),
    suggestions: String(raw.suggestions ?? raw.suggestionsForImprovement ?? raw['Suggestions for Improvement'] ?? '').trim(),
  };
}

/**
 * Validates a response for completeness, format validity, and duplication against existing records.
 */
export function validateResponse(candidateInput, existingResponses = []) {
  const normalized = normalizeResponseInput(candidateInput);
  const incompleteIssues = [];
  const invalidIssues = [];
  const duplicateIssues = [];

  // 1. Check required fields (Incomplete detection)
  for (const field of REQUIRED_FORM_FIELDS) {
    const val = normalized[field.key];
    if (val === null || val === undefined || String(val).trim() === '') {
      incompleteIssues.push(`Missing required field: ${field.label}`);
    }
  }

  // 2. Check data validity (Invalid data detection)
  if (normalized.studentName && (normalized.studentName.length < 2 || /^\d+$/.test(normalized.studentName))) {
    invalidIssues.push('Invalid Student Name: must be at least 2 alphabetic characters');
  }

  if (normalized.email && !EMAIL_REGEX.test(normalized.email)) {
    invalidIssues.push(`Invalid Email Address format: "${normalized.email}"`);
  }

  if (normalized.studentId && !/^[A-Z0-9-]{4,20}$/i.test(normalized.studentId)) {
    invalidIssues.push(`Invalid Student ID format: "${normalized.studentId}" (expected 4-20 alphanumeric characters)`);
  }

  if (normalized.experienceRating !== null && normalized.experienceRating !== '') {
    const num = Number(normalized.experienceRating);
    if (!Number.isFinite(num) || num < 1 || num > 5) {
      invalidIssues.push(`Invalid Experience Rating: "${normalized.experienceRating}" (must be between 1 and 5)`);
    }
  }

  if (normalized.studentFeedback && normalized.studentFeedback.length > 0 && normalized.studentFeedback.length < 5) {
    invalidIssues.push('Invalid Student Feedback: feedback text is too short (minimum 5 characters)');
  }

  if (normalized.studentFeedback && /^[^a-zA-Z0-9]+$/.test(normalized.studentFeedback)) {
    invalidIssues.push('Invalid Student Feedback: contains only symbols/punctuation');
  }

  // 3. Duplicate detection against existing records (excluding self if updating)
  const matchingDuplicate = existingResponses.find((item) => {
    if (normalized.responseId && item.responseId === normalized.responseId) {
      return false;
    }
    const sameIdentity =
      (normalized.email && item.email && item.email.toLowerCase() === normalized.email.toLowerCase()) ||
      (normalized.studentId && item.studentId && item.studentId.toUpperCase() === normalized.studentId.toUpperCase());

    if (!sameIdentity) return false;

    const sameRegType =
      (normalized.registrationType || '').toLowerCase() === (item.registrationType || '').toLowerCase();
    const sameFeedback =
      normalized.studentFeedback &&
      item.studentFeedback &&
      normalized.studentFeedback.toLowerCase() === item.studentFeedback.toLowerCase();

    return sameRegType && (sameFeedback || !normalized.studentFeedback);
  });

  if (matchingDuplicate) {
    duplicateIssues.push(
      `Duplicate submission detected matching ${matchingDuplicate.responseId} (same Student Identity and Registration Type/Feedback)`
    );
  }

  const isIncomplete = incompleteIssues.length > 0;
  const isInvalid = invalidIssues.length > 0;
  const isDuplicate = duplicateIssues.length > 0;
  const validationIssues = [...incompleteIssues, ...invalidIssues, ...duplicateIssues];

  let validationStatus = 'Valid';
  if (isInvalid) validationStatus = 'Invalid';
  else if (isIncomplete) validationStatus = 'Incomplete';
  else if (isDuplicate) validationStatus = 'Duplicate';

  return {
    normalized,
    isValid: !isIncomplete && !isInvalid && !isDuplicate,
    isIncomplete,
    isInvalid,
    isDuplicate,
    validationStatus,
    validationIssues,
    duplicateOf: matchingDuplicate ? matchingDuplicate.responseId : null,
  };
}

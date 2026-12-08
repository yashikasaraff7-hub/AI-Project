import { processNewSubmission, removeResponseEverywhere } from './automationService.js';
import { getAllLocalResponses } from './storageService.js';
import { getGeminiStatus } from './geminiService.js';

export const TEST_DEFINITIONS = [
  {
    id: 'TC-01',
    scenario: 'Valid Submission',
    description: 'Submit a complete, valid student feedback record and verify acceptance, storage, and AI processing.',
    expectedResult: 'Response is validated as Valid, persisted in storage, and processed by Gemini AI with structured JSON output.',
    sampleInput: {
      studentName: 'Test Student Valid',
      email: 'valid.test.tc01@university.edu',
      studentId: 'TC2026001',
      department: 'Computer Science',
      yearOfStudy: '3rd Year',
      registrationType: 'Course Registration',
      experienceRating: 5,
      studentFeedback: 'Cloud computing lab exercises were super clear and the deployment guide worked smoothly.',
      suggestions: 'Add one extra session on Kubernetes autoscaling.',
    },
  },
  {
    id: 'TC-02',
    scenario: 'Incomplete Submission',
    description: 'Submit a record missing required fields (Student ID and Student Feedback).',
    expectedResult: 'Missing required fields are detected, validationStatus is flagged as Incomplete, and record is not sent to AI.',
    sampleInput: {
      studentName: 'Test Incomplete User',
      email: 'incomplete.tc02@university.edu',
      studentId: '',
      department: 'Data Science',
      yearOfStudy: '2nd Year',
      registrationType: 'Workshop Registration',
      experienceRating: 4,
      studentFeedback: '',
      suggestions: '',
    },
  },
  {
    id: 'TC-03',
    scenario: 'Duplicate Submission',
    description: 'Submit two identical responses from the same student for the same registration type.',
    expectedResult: 'Second submission is detected as a duplicate matching the first record and flagged as Duplicate.',
    sampleInput: {
      studentName: 'Test Duplicate User',
      email: 'duplicate.tc03@university.edu',
      studentId: 'TC2026003',
      department: 'Electrical Engineering',
      yearOfStudy: '4th Year',
      registrationType: 'Lab Access',
      experienceRating: 4,
      studentFeedback: 'High voltage lab safety briefing was thorough and practical.',
      suggestions: 'Provide digital safety checklists.',
    },
  },
  {
    id: 'TC-04',
    scenario: 'Invalid Response',
    description: 'Submit malformed email, out-of-range rating (99), and symbol-only feedback.',
    expectedResult: 'Validation detects invalid email, out-of-range rating, and invalid feedback, flagging status as Invalid.',
    sampleInput: {
      studentName: '12345',
      email: 'invalid-email-format',
      studentId: '!!',
      department: 'Mechanical Engineering',
      yearOfStudy: '1st Year',
      registrationType: 'Event Participation',
      experienceRating: 99,
      studentFeedback: '???',
      suggestions: '',
    },
  },
  {
    id: 'TC-05',
    scenario: 'AI Processing Failure',
    description: 'Simulate a Gemini API failure during valid response processing to verify resilience and data preservation.',
    expectedResult: 'API error is caught gracefully, original response remains stored intact, and status is marked AI Failed with error details.',
    sampleInput: {
      studentName: 'Test Resilience User',
      email: 'resilience.tc05@university.edu',
      studentId: 'TC2026005',
      department: 'Business Administration',
      yearOfStudy: '2nd Year',
      registrationType: 'Seminar Registration',
      experienceRating: 3,
      studentFeedback: 'The finance seminar had helpful case studies but seating in Hall B was cramped.',
      suggestions: 'Book a larger auditorium for finance seminars.',
    },
  },
];

export async function runSingleTestCase(testId) {
  const def = TEST_DEFINITIONS.find((t) => t.id === testId);
  if (!def) {
    const err = new Error(`Unknown test case ID: ${testId}`);
    err.statusCode = 404;
    throw err;
  }

  const createdIds = [];
  const startedAt = Date.now();

  try {
    if (testId === 'TC-01') {
      const uniqueInput = {
        ...def.sampleInput,
        email: `valid.tc01.${Date.now()}@university.edu`,
        studentId: `TC${Date.now().toString().slice(-6)}`,
      };
      const geminiStatus = getGeminiStatus();
      const res = await processNewSubmission(uniqueInput, {
        source: 'test_runner',
        autoProcessAI: true,
      });
      createdIds.push(res.record.responseId);

      const stored = getAllLocalResponses('live').some((r) => r.responseId === res.record.responseId);
      const validPassed = res.record.validationStatus === 'Valid';
      const aiPassed = res.aiProcessed && res.record.processingStatus === 'Processed' && Boolean(res.record.aiAnalysis?.category);

      const passed = validPassed && stored && aiPassed;
      const actualResult = !geminiStatus.configured
        ? `Validation=${res.record.validationStatus}, Stored=${stored}, AI Processing FAILED: GEMINI_API_KEY is not configured.`
        : passed
          ? `Accepted (Valid), Stored (${res.record.responseId}), Processed via Gemini AI -> Category: "${res.record.aiAnalysis.category}", Sentiment: "${res.record.aiAnalysis.sentiment}".`
          : `Validation=${res.record.validationStatus}, Stored=${stored}, AI Error=${res.aiError?.message || 'Not processed'}`;

      return {
        id: def.id,
        scenario: def.scenario,
        input: uniqueInput,
        expectedResult: def.expectedResult,
        actualResult,
        status: passed ? 'Passed' : 'Failed',
        durationMs: Date.now() - startedAt,
        executedAt: new Date().toISOString(),
      };
    }

    if (testId === 'TC-02') {
      const res = await processNewSubmission(def.sampleInput, {
        source: 'test_runner',
        autoProcessAI: true,
      });
      createdIds.push(res.record.responseId);

      const passed =
        res.record.isIncomplete === true &&
        res.record.validationStatus === 'Incomplete' &&
        res.record.processingStatus === 'Flagged' &&
        res.aiProcessed === false;

      return {
        id: def.id,
        scenario: def.scenario,
        input: def.sampleInput,
        expectedResult: def.expectedResult,
        actualResult: `ValidationStatus=${res.record.validationStatus}, ProcessingStatus=${res.record.processingStatus}, Issues=[${res.record.validationIssues.join('; ')}]`,
        status: passed ? 'Passed' : 'Failed',
        durationMs: Date.now() - startedAt,
        executedAt: new Date().toISOString(),
      };
    }

    if (testId === 'TC-03') {
      const uniqueInput = {
        ...def.sampleInput,
        email: `dup.tc03.${Date.now()}@university.edu`,
        studentId: `DUP${Date.now().toString().slice(-5)}`,
      };
      const first = await processNewSubmission(uniqueInput, {
        source: 'test_runner',
        autoProcessAI: false,
      });
      createdIds.push(first.record.responseId);

      const second = await processNewSubmission(uniqueInput, {
        source: 'test_runner',
        autoProcessAI: false,
      });
      createdIds.push(second.record.responseId);

      const passed =
        first.record.validationStatus === 'Valid' &&
        second.record.isDuplicate === true &&
        second.record.validationStatus === 'Duplicate' &&
        second.record.duplicateOf === first.record.responseId;

      return {
        id: def.id,
        scenario: def.scenario,
        input: uniqueInput,
        expectedResult: def.expectedResult,
        actualResult: `1st record (${first.record.responseId})=${first.record.validationStatus}; 2nd record (${second.record.responseId})=${second.record.validationStatus}, duplicateOf=${second.record.duplicateOf}`,
        status: passed ? 'Passed' : 'Failed',
        durationMs: Date.now() - startedAt,
        executedAt: new Date().toISOString(),
      };
    }

    if (testId === 'TC-04') {
      const res = await processNewSubmission(def.sampleInput, {
        source: 'test_runner',
        autoProcessAI: true,
      });
      createdIds.push(res.record.responseId);

      const passed =
        res.record.isInvalid === true &&
        res.record.validationStatus === 'Invalid' &&
        res.record.validationIssues.length >= 3 &&
        res.aiProcessed === false;

      return {
        id: def.id,
        scenario: def.scenario,
        input: def.sampleInput,
        expectedResult: def.expectedResult,
        actualResult: `ValidationStatus=${res.record.validationStatus}, Issues(${res.record.validationIssues.length})=[${res.record.validationIssues.join('; ')}]`,
        status: passed ? 'Passed' : 'Failed',
        durationMs: Date.now() - startedAt,
        executedAt: new Date().toISOString(),
      };
    }

    if (testId === 'TC-05') {
      const uniqueInput = {
        ...def.sampleInput,
        email: `fail.tc05.${Date.now()}@university.edu`,
        studentId: `FL${Date.now().toString().slice(-6)}`,
      };
      const res = await processNewSubmission(uniqueInput, {
        source: 'test_runner',
        autoProcessAI: true,
        simulateAiFailure: true,
      });
      createdIds.push(res.record.responseId);

      const persistedRecord = getAllLocalResponses('live').find((r) => r.responseId === res.record.responseId);
      const dataPreserved =
        Boolean(persistedRecord) && persistedRecord.studentFeedback === uniqueInput.studentFeedback;
      const passed =
        res.aiProcessed === false &&
        res.record.processingStatus === 'AI Failed' &&
        Boolean(res.record.lastError) &&
        dataPreserved;

      return {
        id: def.id,
        scenario: def.scenario,
        input: uniqueInput,
        expectedResult: def.expectedResult,
        actualResult: `AI Error Caught: "${res.record.lastError}". Status=${res.record.processingStatus}. Original Feedback Preserved=${dataPreserved}.`,
        status: passed ? 'Passed' : 'Failed',
        durationMs: Date.now() - startedAt,
        executedAt: new Date().toISOString(),
      };
    }
  } finally {
    // Clean up temporary test runner records so real data stays clean
    for (const id of createdIds) {
      await removeResponseEverywhere(id);
    }
  }
}

export async function runAllTestCases() {
  const results = [];
  for (const def of TEST_DEFINITIONS) {
    const res = await runSingleTestCase(def.id);
    results.push(res);
  }
  const passedCount = results.filter((r) => r.status === 'Passed').length;
  const failedCount = results.filter((r) => r.status === 'Failed').length;

  return {
    total: results.length,
    passed: passedCount,
    failed: failedCount,
    passRate: results.length ? Math.round((passedCount / results.length) * 100) : 0,
    results,
    executedAt: new Date().toISOString(),
  };
}

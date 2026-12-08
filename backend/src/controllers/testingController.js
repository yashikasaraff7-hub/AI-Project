import {
  TEST_DEFINITIONS,
  runSingleTestCase,
  runAllTestCases,
} from '../services/testingService.js';

export function listTests(req, res) {
  res.json({
    success: true,
    tests: TEST_DEFINITIONS,
  });
}

export async function executeTest(req, res, next) {
  try {
    const { testId } = req.params;
    if (testId === 'ALL') {
      const summary = await runAllTestCases();
      return res.json({ success: true, mode: 'all', ...summary });
    }
    const result = await runSingleTestCase(testId);
    res.json({ success: true, mode: 'single', result });
  } catch (err) {
    next(err);
  }
}

import { getResponsesDataset } from '../services/automationService.js';
import { filterResponses, computeAnalytics } from '../services/analyticsService.js';

export async function getAnalytics(req, res, next) {
  try {
    const { startDate, endDate, department, category, sentiment, source = 'all', sync = 'false' } = req.query;
    const dataset = await getResponsesDataset({
      source,
      syncFromSheets: sync === 'true',
    });

    const filtered = filterResponses(dataset.responses, {
      startDate,
      endDate,
      department,
      category,
      sentiment,
      source,
    });

    const analytics = computeAnalytics(filtered);

    res.json({
      success: true,
      counts: dataset.counts,
      sheetsSynced: dataset.sheetsSynced,
      ...analytics,
    });
  } catch (err) {
    next(err);
  }
}

import { ALLOWED_CATEGORIES } from './geminiService.js';

export function filterResponses(responses, filters = {}) {
  const { search, department, category, sentiment, startDate, endDate, status, source } = filters;

  return responses.filter((item) => {
    if (source && source !== 'all') {
      if (source === 'sample' && item.source !== 'sample') return false;
      if (source === 'live' && item.source === 'sample') return false;
    }

    if (department && department !== 'all' && item.department !== department) {
      return false;
    }

    if (category && category !== 'all') {
      const itemCat = item.aiAnalysis?.category || 'Uncategorised';
      if (itemCat !== category) return false;
    }

    if (sentiment && sentiment !== 'all') {
      const itemSent = item.aiAnalysis?.sentiment || 'Unanalysed';
      if (itemSent !== sentiment) return false;
    }

    if (status && status !== 'all') {
      if (status === 'Incomplete' && !item.isIncomplete) return false;
      else if (status === 'Duplicate' && !item.isDuplicate) return false;
      else if (status === 'Invalid' && !item.isInvalid) return false;
      else if (['Processed', 'Pending', 'Flagged', 'AI Failed'].includes(status) && item.processingStatus !== status) {
        return false;
      }
    }

    if (startDate) {
      const itemTime = new Date(item.timestamp).getTime();
      const startTime = new Date(startDate).getTime();
      if (!Number.isNaN(startTime) && itemTime < startTime) return false;
    }

    if (endDate) {
      const itemTime = new Date(item.timestamp).getTime();
      const endObj = new Date(endDate);
      endObj.setHours(23, 59, 59, 999);
      if (!Number.isNaN(endObj.getTime()) && itemTime > endObj.getTime()) return false;
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const haystack = [
        item.responseId,
        item.studentName,
        item.email,
        item.studentId,
        item.department,
        item.registrationType,
        item.studentFeedback,
        item.suggestions,
        item.aiAnalysis?.category,
        item.aiAnalysis?.summary,
        ...(item.aiAnalysis?.keywords || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function computeAnalytics(responses) {
  const totalResponses = responses.length;
  const processedResponses = responses.filter((r) => r.processingStatus === 'Processed').length;
  const pendingResponses = responses.filter(
    (r) => r.processingStatus === 'Pending' || r.processingStatus === 'AI Failed'
  ).length;
  const incompleteResponses = responses.filter((r) => r.isIncomplete || r.validationStatus === 'Incomplete').length;
  const duplicateResponses = responses.filter((r) => r.isDuplicate || r.validationStatus === 'Duplicate').length;
  const invalidResponses = responses.filter((r) => r.isInvalid || r.validationStatus === 'Invalid').length;

  let positiveFeedback = 0;
  let negativeFeedback = 0;
  let neutralFeedback = 0;

  const categoryCounts = {};
  for (const cat of ALLOWED_CATEGORIES) categoryCounts[cat] = 0;

  const departmentMap = {};
  const registrationMap = {};
  const monthlyMap = {};
  const keywordCounts = {};
  const statusCounts = {
    Processed: 0,
    Pending: 0,
    Flagged: 0,
    'AI Failed': 0,
  };

  let ratingSum = 0;
  let ratingCount = 0;

  for (const r of responses) {
    // Status counts
    const st = r.processingStatus || 'Pending';
    statusCounts[st] = (statusCounts[st] || 0) + 1;

    // Rating
    const rating = Number(r.experienceRating);
    if (Number.isFinite(rating) && rating >= 1 && rating <= 5) {
      ratingSum += rating;
      ratingCount += 1;
    }

    // Sentiment & Category
    if (r.aiAnalysis) {
      const sent = r.aiAnalysis.sentiment;
      if (sent === 'Positive') positiveFeedback += 1;
      else if (sent === 'Negative') negativeFeedback += 1;
      else if (sent === 'Neutral') neutralFeedback += 1;

      const cat = r.aiAnalysis.category || 'Other';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;

      for (const kw of r.aiAnalysis.keywords || []) {
        const cleanKw = kw.trim().toLowerCase();
        if (cleanKw) {
          keywordCounts[cleanKw] = (keywordCounts[cleanKw] || 0) + 1;
        }
      }
    }

    // Department
    const dept = r.department || 'Unspecified';
    if (!departmentMap[dept]) {
      departmentMap[dept] = { department: dept, total: 0, positive: 0, negative: 0, neutral: 0, avgRatingSum: 0, ratingCount: 0 };
    }
    departmentMap[dept].total += 1;
    if (r.aiAnalysis?.sentiment === 'Positive') departmentMap[dept].positive += 1;
    if (r.aiAnalysis?.sentiment === 'Negative') departmentMap[dept].negative += 1;
    if (r.aiAnalysis?.sentiment === 'Neutral') departmentMap[dept].neutral += 1;
    if (Number.isFinite(rating) && rating >= 1 && rating <= 5) {
      departmentMap[dept].avgRatingSum += rating;
      departmentMap[dept].ratingCount += 1;
    }

    // Registration type
    const reg = r.registrationType || 'Unspecified';
    registrationMap[reg] = (registrationMap[reg] || 0) + 1;

    // Monthly trends
    const d = new Date(r.timestamp);
    if (!Number.isNaN(d.getTime())) {
      const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { monthKey, month: label, total: 0, processed: 0, positive: 0, negative: 0 };
      }
      monthlyMap[monthKey].total += 1;
      if (r.processingStatus === 'Processed') monthlyMap[monthKey].processed += 1;
      if (r.aiAnalysis?.sentiment === 'Positive') monthlyMap[monthKey].positive += 1;
      if (r.aiAnalysis?.sentiment === 'Negative') monthlyMap[monthKey].negative += 1;
    }
  }

  const analyzedTotal = positiveFeedback + negativeFeedback + neutralFeedback;

  const categoryDistribution = Object.entries(categoryCounts)
    .map(([name, value]) => ({ name, value }))
    .filter((item) => item.value > 0);

  const sentimentDistribution = [
    {
      name: 'Positive',
      value: positiveFeedback,
      percentage: analyzedTotal ? Math.round((positiveFeedback / analyzedTotal) * 100) : 0,
    },
    {
      name: 'Negative',
      value: negativeFeedback,
      percentage: analyzedTotal ? Math.round((negativeFeedback / analyzedTotal) * 100) : 0,
    },
    {
      name: 'Neutral',
      value: neutralFeedback,
      percentage: analyzedTotal ? Math.round((neutralFeedback / analyzedTotal) * 100) : 0,
    },
  ];

  const monthlyTrends = Object.values(monthlyMap).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

  const departmentWise = Object.values(departmentMap)
    .map((d) => ({
      department: d.department,
      count: d.total,
      positive: d.positive,
      negative: d.negative,
      neutral: d.neutral,
      avgRating: d.ratingCount ? Number((d.avgRatingSum / d.ratingCount).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const registrationStats = Object.entries(registrationMap)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  const topKeywords = Object.entries(keywordCounts)
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 18);

  const sortedByDate = [...responses].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const recentSubmissions = sortedByDate.slice(0, 6);
  const latestAiInsights = sortedByDate
    .filter((r) => r.aiAnalysis && r.aiAnalysis.summary)
    .slice(0, 5)
    .map((r) => ({
      responseId: r.responseId,
      studentName: r.studentName,
      department: r.department,
      category: r.aiAnalysis.category,
      sentiment: r.aiAnalysis.sentiment,
      summary: r.aiAnalysis.summary,
      recommendations: r.aiAnalysis.recommendations || [],
      aiSource: r.aiAnalysis.aiSource || 'unknown',
      processedAt: r.processedAt || r.timestamp,
    }));

  return {
    stats: {
      totalResponses,
      processedResponses,
      pendingResponses,
      incompleteResponses,
      duplicateResponses,
      invalidResponses,
      positiveFeedback,
      negativeFeedback,
      neutralFeedback,
      averageRating: ratingCount ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
      analyzedTotal,
    },
    charts: {
      categoryDistribution,
      sentimentDistribution,
      monthlyTrends,
      departmentWise,
      registrationStats,
    },
    topKeywords,
    statusCounts,
    recentSubmissions,
    latestAiInsights,
    departments: [...new Set(responses.map((r) => r.department).filter(Boolean))].sort(),
  };
}

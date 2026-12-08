export const DEFAULT_PROMPTS = [
  {
    id: 'prompt_classification',
    name: 'PROMPT 1: RESPONSE CLASSIFICATION',
    title: 'Response Classification & Keyword Extraction',
    description:
      'Classifies a student response into one of the 7 predefined categories, determines sentiment, and extracts key topics in structured JSON.',
    variable: '{{response}}',
    template: `Analyse the following student response.

Identify its category, sentiment, and important keywords.

Allowed categories: Student Registration, Academic Feedback, General Feedback, Technical Issues, Event Feedback, Suggestions, Other.
Allowed sentiments: Positive, Negative, Neutral.

Return the output in structured JSON with keys: "category", "sentiment", "keywords" (array of strings), "confidenceNote" (string).

Response:
{{response}}`,
  },
  {
    id: 'prompt_summarisation',
    name: 'PROMPT 2: RESPONSE SUMMARISATION',
    title: 'Structured Feedback Summarisation',
    description:
      'Generates a structured breakdown covering the main issue, positive/negative observations, suggestions, and key findings.',
    variable: '{{response}}',
    template: `Analyse the following student feedback.

Generate a meaningful summary containing:

* Main issue.
* Positive observations.
* Negative observations.
* Important suggestions.
* Key findings.

Return the output as structured JSON with keys: "mainIssue", "positiveObservations" (array), "negativeObservations" (array), "importantSuggestions" (array), "keyFindings" (array), "conciseSummary" (string).

Response:
{{response}}`,
  },
  {
    id: 'prompt_report',
    name: 'PROMPT 3: REPORT GENERATION',
    title: 'Aggregate Cohort Report Generation',
    description:
      'Synthesizes multiple collected student responses into distribution metrics, recurring themes, findings, and actionable recommendations.',
    variable: '{{responses}}',
    template: `Analyse the collected student responses.

Generate:

* Total responses.
* Category distribution.
* Sentiment distribution.
* Common issues.
* Important keywords.
* Major findings.
* Recommendations.

Return the output as structured JSON with keys: "totalResponses" (number), "categoryDistribution" (object), "sentimentDistribution" (object), "commonIssues" (array), "importantKeywords" (array), "majorFindings" (array), "recommendations" (array), "executiveSummary" (string).

Responses:
{{responses}}`,
  },
];

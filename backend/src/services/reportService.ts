import { getComparisonById, getComparisonFiles, getComparisonStats } from './databaseService.js';
import { ComparisonFile, ComparisonStats } from '../types/index.js';

export interface ReportData {
  title: string;
  date: string;
  stats: ComparisonStats;
  technicalSummary: string;
  simpleSummary: string;
  overallImpact: string;
  files: Array<{
    path: string;
    changeType: string;
    classification: string;
    importance: string;
    reason: string;
  }>;
}

export async function generateReportData(comparisonId: string): Promise<ReportData | null> {
  const comparison = await getComparisonById(comparisonId);
  if (!comparison) {
    return null;
  }

  const { files } = await getComparisonFiles(comparisonId, { limit: 1000 });
  const stats = await getComparisonStats(comparisonId);

  const importantFiles = files
    .filter(f => f.isImportant || f.importance === 'high' || f.importance === 'medium')
    .map(f => ({
      path: f.filePath,
      changeType: f.changeType,
      classification: f.classification,
      importance: f.importance,
      reason: f.reason,
    }));

  return {
    title: comparison.title,
    date: comparison.createdAt.toISOString(),
    stats,
    technicalSummary: comparison.technicalSummary || 'No summary available',
    simpleSummary: comparison.simpleSummary || 'No summary available',
    overallImpact: comparison.overallImpact || 'Unknown',
    files: importantFiles,
  };
}

export function generateHtmlReport(data: ReportData): string {
  const impactColors: Record<string, string> = {
    major: '#ef4444',
    significant: '#f97316',
    moderate: '#eab308',
    minor: '#22c55e',
    trivial: '#6b7280',
  };

  const changeTypeIcons: Record<string, string> = {
    added: '+',
    removed: '-',
    modified: '~',
  };

  const changeTypeColors: Record<string, string> = {
    added: '#22c55e',
    removed: '#ef4444',
    modified: '#f97316',
  };

  const classificationColors: Record<string, string> = {
    'UI/UX': '#8b5cf6',
    'Functionality': '#3b82f6',
    'Architecture': '#06b6d4',
    'Config': '#f59e0b',
    'Documentation': '#10b981',
    'Other': '#6b7280',
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.title} - Comparison Report</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #f9fafb; }
    .container { max-width: 1000px; margin: 0 auto; padding: 2rem; }
    .header { text-align: center; margin-bottom: 2rem; padding: 2rem; background: white; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .header h1 { font-size: 1.875rem; color: #111827; margin-bottom: 0.5rem; }
    .header .date { color: #6b7280; font-size: 0.875rem; }
    .stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1rem; margin-bottom: 2rem; }
    .stat-card { background: white; padding: 1.5rem; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); text-align: center; }
    .stat-card .value { font-size: 2rem; font-weight: 700; color: #111827; }
    .stat-card .label { color: #6b7280; font-size: 0.875rem; margin-top: 0.25rem; }
    .stat-card.added .value { color: #22c55e; }
    .stat-card.removed .value { color: #ef4444; }
    .stat-card.modified .value { color: #f97316; }
    .summary-section { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 2rem; }
    .summary-section h2 { font-size: 1.25rem; margin-bottom: 1rem; color: #111827; }
    .summary-section p { color: #4b5563; margin-bottom: 1rem; }
    .impact-badge { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.875rem; font-weight: 600; color: white; }
    .files-section { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .files-section h2 { font-size: 1.25rem; margin-bottom: 1rem; color: #111827; }
    .file-item { padding: 1rem; border-bottom: 1px solid #e5e7eb; }
    .file-item:last-child { border-bottom: none; }
    .file-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem; }
    .file-path { font-family: monospace; font-size: 0.875rem; color: #111827; }
    .change-badge { display: inline-flex; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; border-radius: 4px; font-size: 0.875rem; font-weight: 700; color: white; }
    .classification-badge { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 4px; font-size: 0.75rem; color: white; }
    .file-reason { font-size: 0.875rem; color: #6b7280; margin-top: 0.25rem; }
    .footer { text-align: center; padding: 2rem; color: #6b7280; font-size: 0.875rem; }
    @media print { body { background: white; } .container { padding: 1rem; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${data.title}</h1>
      <p class="date">Generated on ${new Date(data.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
    </div>

    <div class="stats">
      <div class="stat-card">
        <div class="value">${data.stats.total}</div>
        <div class="label">Total Files</div>
      </div>
      <div class="stat-card added">
        <div class="value">${data.stats.added}</div>
        <div class="label">Added</div>
      </div>
      <div class="stat-card removed">
        <div class="value">${data.stats.removed}</div>
        <div class="label">Removed</div>
      </div>
      <div class="stat-card modified">
        <div class="value">${data.stats.modified}</div>
        <div class="label">Modified</div>
      </div>
      <div class="stat-card">
        <div class="impact-badge" style="background-color: ${impactColors[data.overallImpact] || '#6b7280'}">${data.overallImpact}</div>
        <div class="label">Impact</div>
      </div>
    </div>

    <div class="summary-section">
      <h2>Technical Summary</h2>
      <p>${data.technicalSummary}</p>
    </div>

    <div class="summary-section">
      <h2>Simple Summary</h2>
      <p>${data.simpleSummary}</p>
    </div>

    ${data.files.length > 0 ? `
    <div class="files-section">
      <h2>Important Changes (${data.files.length} files)</h2>
      ${data.files.map(file => `
        <div class="file-item">
          <div class="file-header">
            <span class="change-badge" style="background-color: ${changeTypeColors[file.changeType] || '#6b7280'}">${changeTypeIcons[file.changeType] || '?'}</span>
            <span class="file-path">${file.path}</span>
            <span class="classification-badge" style="background-color: ${classificationColors[file.classification] || '#6b7280'}">${file.classification}</span>
          </div>
          <p class="file-reason">${file.reason}</p>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <div class="footer">
      <p>Generated by CodeCompare AI</p>
    </div>
  </div>
</body>
</html>`;
}

export function generateTextReport(data: ReportData): string {
  let report = `
================================================================================
                        CODECOMPARE AI - COMPARISON REPORT
================================================================================

TITLE: ${data.title}
DATE: ${new Date(data.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
OVERALL IMPACT: ${data.overallImpact.toUpperCase()}

--------------------------------------------------------------------------------
                              STATISTICS
--------------------------------------------------------------------------------
Total Files:     ${data.stats.total.toString().padStart(5)}
  - Added:       ${data.stats.added.toString().padStart(5)}
  - Removed:     ${data.stats.removed.toString().padStart(5)}
  - Modified:    ${data.stats.modified.toString().padStart(5)}

--------------------------------------------------------------------------------
                           TECHNICAL SUMMARY
--------------------------------------------------------------------------------
${data.technicalSummary}

--------------------------------------------------------------------------------
                            SIMPLE SUMMARY
--------------------------------------------------------------------------------
${data.simpleSummary}

`;

  if (data.files.length > 0) {
    report += `
--------------------------------------------------------------------------------
                         IMPORTANT CHANGES (${data.files.length} files)
--------------------------------------------------------------------------------
`;

    for (const file of data.files) {
      report += `
[${file.changeType.toUpperCase()}] ${file.path}
  Classification: ${file.classification}
  Importance: ${file.importance}
  Reason: ${file.reason}
`;
    }
  }

  report += `
================================================================================
                      Generated by CodeCompare AI
================================================================================
`;

  return report;
}

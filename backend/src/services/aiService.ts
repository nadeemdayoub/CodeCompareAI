import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { config } from '../config/index.js';
import { 
  ComparisonFile, 
  FileAnalysisResult, 
  AIAnalysisResult,
  Classification,
  Importance,
  ChangeType
} from '../types/index.js';

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

const safetySettings = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
];

const CLASSIFICATION_PROMPT = `You are an expert code analyst. Analyze the following code change and classify it.

File: {filePath}
Extension: {extension}
Change Type: {changeType}

Old Content (first 300 lines):
{oldContent}

New Content (first 300 lines):
{newContent}

Respond ONLY with valid JSON in this exact format:
{
  "classification": "UI/UX | Functionality | Architecture | Config | Documentation | Other",
  "reason": "A brief explanation (1-2 sentences) of what changed and why it matters",
  "importance": "high | medium | low",
  "technicalNotes": "Technical details about the change"
}`;

const SUMMARY_PROMPT = `You are an expert code analyst. Analyze these code changes and provide a comprehensive summary.

Comparison Title: {title}
Total Files Changed: {totalFiles}
Added: {added}, Removed: {removed}, Modified: {modified}

Important Changes (high/medium importance files):
{importantChanges}

Provide a comprehensive analysis in JSON format:
{
  "technicalSummary": "A detailed technical summary of all changes (2-3 paragraphs)",
  "simpleSummary": "A simple non-technical explanation of what changed (1-2 sentences)",
  "overallImpact": "Assessment of the project's overall impact: 'major', 'significant', 'moderate', 'minor', or 'trivial'"
}`;

function truncateForPrompt(content: string | undefined, maxLines: number = 300): string {
  if (!content) return '(empty or not available)';
  const lines = content.split('\n');
  if (lines.length <= maxLines) return content;
  return lines.slice(0, maxLines).join('\n') + '\n... (truncated)';
}

function validateClassification(value: string): Classification {
  const validClassifications: Classification[] = [
    'UI/UX', 'Functionality', 'Architecture', 'Config', 'Documentation', 'Other'
  ];
  if (validClassifications.includes(value as Classification)) {
    return value as Classification;
  }
  return 'Other';
}

function validateImportance(value: string): Importance {
  const validImportances: Importance[] = ['high', 'medium', 'low'];
  if (validImportances.includes(value as Importance)) {
    return value as Importance;
  }
  return 'low';
}

function parseAIResponse<T>(text: string, fallback: T): T {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return fallback;
    }
    return JSON.parse(jsonMatch[0]);
  } catch {
    return fallback;
  }
}

export async function classifyFile(
  filePath: string,
  extension: string,
  changeType: string,
  oldContent?: string,
  newContent?: string
): Promise<FileAnalysisResult> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      safetySettings,
    });
    
    const prompt = CLASSIFICATION_PROMPT
      .replace('{filePath}', filePath)
      .replace('{extension}', extension)
      .replace('{changeType}', changeType)
      .replace('{oldContent}', truncateForPrompt(oldContent))
      .replace('{newContent}', truncateForPrompt(newContent));

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();
    
    const parsed = parseAIResponse<{
      classification?: string;
      reason?: string;
      importance?: string;
      technicalNotes?: string;
    }>(text, null);

    if (!parsed || !parsed.classification) {
      return getDefaultAnalysis();
    }
    
    return {
      classification: validateClassification(parsed.classification),
      reason: parsed.reason || 'Unable to determine reason',
      importance: validateImportance(parsed.importance || 'low'),
      technicalNotes: parsed.technicalNotes || '',
    };
  } catch (error) {
    console.error(`Error classifying file ${filePath}:`, error);
    return getDefaultAnalysis();
  }
}

export async function generateSummary(
  title: string,
  files: ComparisonFile[],
  stats: { added: number; removed: number; modified: number; total: number }
): Promise<AIAnalysisResult> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      safetySettings,
    });
    
    const importantFiles = files
      .filter(f => f.importance === 'high' || f.importance === 'medium')
      .slice(0, 20)
      .map(f => `- ${f.filePath} (${f.changeType}): ${f.reason}`)
      .join('\n');

    const prompt = SUMMARY_PROMPT
      .replace('{title}', title)
      .replace('{totalFiles}', stats.total.toString())
      .replace('{added}', stats.added.toString())
      .replace('{removed}', stats.removed.toString())
      .replace('{modified}', stats.modified.toString())
      .replace('{importantChanges}', importantFiles || 'No high/medium importance files found');

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();
    
    const parsed = parseAIResponse<{
      technicalSummary?: string;
      simpleSummary?: string;
      overallImpact?: string;
    }>(text, null);

    if (!parsed) {
      return getDefaultSummary();
    }
    
    return {
      technicalSummary: parsed.technicalSummary || 'Unable to generate technical summary',
      simpleSummary: parsed.simpleSummary || 'Changes were made to the codebase',
      overallImpact: parsed.overallImpact || 'moderate',
      files: [],
    };
  } catch (error) {
    console.error('Error generating summary:', error);
    return getDefaultSummary();
  }
}

async function processBatch<T, R>(
  items: T[],
  processor: (item: T) => Promise<R>,
  concurrency: number = 5
): Promise<R[]> {
  const results: R[] = [];
  const queue = [...items];
  const executing: Promise<void>[] = [];

  while (queue.length > 0 || executing.length > 0) {
    while (queue.length > 0 && executing.length < concurrency) {
      const item = queue.shift()!;
      const promise = processor(item).then(result => {
        results.push(result);
      }).catch(() => {
        results.push(getDefaultAnalysis() as unknown as R);
      }).finally(() => {
        executing.splice(executing.indexOf(promise), 1);
      });
      executing.push(promise);
    }

    if (executing.length > 0) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

export async function analyzeComparison(
  title: string,
  files: Array<{
    filePath: string;
    extension: string;
    changeType: ChangeType;
    oldContent?: string;
    newContent?: string;
  }>
): Promise<AIAnalysisResult> {
  const priorityOrder: Record<ChangeType, number> = {
    modified: 0,
    added: 1,
    removed: 2,
    unchanged: 3,
  };

  const sortedFiles = [...files].sort((a, b) => {
    const aIndex = priorityOrder[a.changeType] ?? 4;
    const bIndex = priorityOrder[b.changeType] ?? 4;
    if (aIndex !== bIndex) return aIndex - bIndex;
    return a.filePath.localeCompare(b.filePath);
  });

  const importantFiles = sortedFiles.filter(f => {
    const importantExtensions = ['json', 'js', 'ts', 'jsx', 'tsx', 'py', 'java', 'go', 'rs', 'vue', 'svelte'];
    return importantExtensions.includes(f.extension) || f.changeType !== 'removed';
  }).slice(0, 50);

  const fileAnalyses = await processBatch(
    importantFiles,
    (file) => classifyFile(
      file.filePath,
      file.extension,
      file.changeType,
      file.oldContent,
      file.newContent
    ),
    5
  );

  const fileAnalysisMap = new Map<string, FileAnalysisResult>();
  for (let i = 0; i < importantFiles.length; i++) {
    fileAnalysisMap.set(importantFiles[i].filePath, fileAnalyses[i]);
  }

  const allFileAnalyses: FileAnalysisResult[] = sortedFiles.map(f => {
    return fileAnalysisMap.get(f.filePath) || getDefaultAnalysis();
  });

  const filesWithAnalysis = sortedFiles.map((f, i) => ({
    ...f,
    classification: allFileAnalyses[i].classification,
    importance: allFileAnalyses[i].importance,
    reason: allFileAnalyses[i].reason,
  }));

  const summaryResult = await generateSummary(
    title,
    filesWithAnalysis,
    {
      added: files.filter(f => f.changeType === 'added').length,
      removed: files.filter(f => f.changeType === 'removed').length,
      modified: files.filter(f => f.changeType === 'modified').length,
      total: files.length,
    }
  );

  return {
    ...summaryResult,
    files: allFileAnalyses,
  };
}

function getDefaultAnalysis(): FileAnalysisResult {
  return {
    classification: 'Other',
    reason: 'Unable to analyze file automatically',
    importance: 'low',
    technicalNotes: '',
  };
}

function getDefaultSummary(): AIAnalysisResult {
  return {
    technicalSummary: 'The comparison analysis encountered issues. Please review the individual file changes manually.',
    simpleSummary: 'Some changes were made to the codebase.',
    overallImpact: 'moderate',
    files: [],
  };
}

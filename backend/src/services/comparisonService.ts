import { 
  extractZipFromBuffer
} from '../utils/zipUtils.js';
import { 
  compareFiles, 
  generateLineDiff, 
  generateTextDiff 
} from '../utils/diffUtils.js';
import { 
  createComparison,
  updateComparison,
  updateComparisonStatus,
  getComparisonById,
  createComparisonFiles,
  getComparisonFiles,
  getComparisonStats,
  deleteComparison as dbDeleteComparison,
  deleteComparisonFiles,
  batchUpdateFiles
} from './databaseService.js';
import { 
  uploadFile, 
  downloadFile, 
  deleteProjectFiles,
  validateFileType,
  validateFileSize 
} from './storageService.js';
import { analyzeComparison } from './aiService.js';
import { ComparisonFile, ChangeType } from '../types/index.js';
import { config } from '../config/index.js';

export interface ProcessComparisonResult {
  comparisonId: string;
  stats: {
    total: number;
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
  };
  technicalSummary: string;
  simpleSummary: string;
  overallImpact: string;
}

export async function createNewComparison(
  userId: string,
  title: string
): Promise<{ id: string }> {
  const comparison = await createComparison(userId, title);
  return { id: comparison.id };
}

export async function uploadComparisonFiles(
  comparisonId: string,
  oldFile: Express.Multer.File,
  newFile: Express.Multer.File,
  userId: string
): Promise<{
  oldProject: { filename: string; path: string; fileCount: number; size: number };
  newProject: { filename: string; path: string; fileCount: number; size: number };
}> {
  if (!validateFileType(oldFile)) {
    throw new Error('Invalid old project file type. Only ZIP files are allowed.');
  }
  
  if (!validateFileType(newFile)) {
    throw new Error('Invalid new project file type. Only ZIP files are allowed.');
  }
  
  if (!validateFileSize(oldFile, config.maxFileSize)) {
    throw new Error(`Old project file exceeds maximum size of ${config.maxFileSize / 1024 / 1024}MB`);
  }
  
  if (!validateFileSize(newFile, config.maxFileSize)) {
    throw new Error(`New project file exceeds maximum size of ${config.maxFileSize / 1024 / 1024}MB`);
  }

  await updateComparisonStatus(comparisonId, 'uploading');
  
  const [oldUpload, newUpload] = await Promise.all([
    uploadFile(userId, comparisonId, oldFile, 'old'),
    uploadFile(userId, comparisonId, newFile, 'new'),
  ]);

  const oldMeta = {
    filename: oldFile.originalname,
    path: oldUpload.path,
    fileCount: 0,
    size: oldUpload.size,
  };

  const newMeta = {
    filename: newFile.originalname,
    path: newUpload.path,
    fileCount: 0,
    size: newUpload.size,
  };

  await updateComparison(comparisonId, {
    oldProject: oldMeta,
    newProject: newMeta,
  });

  return {
    oldProject: oldMeta,
    newProject: newMeta,
  };
}

export async function processComparison(comparisonId: string): Promise<ProcessComparisonResult> {
  let comparison;
  
  try {
    await updateComparisonStatus(comparisonId, 'processing');
    
    comparison = await getComparisonById(comparisonId);
    if (!comparison) {
      throw new Error('Comparison not found');
    }
    
    if (!comparison.oldProject?.path || !comparison.newProject?.path) {
      throw new Error('Project files not uploaded');
    }

    const [oldBuffer, newBuffer] = await Promise.all([
      downloadFile(comparison.oldProject.path),
      downloadFile(comparison.newProject.path),
    ]);

    const [oldExtraction, newExtraction] = await Promise.all([
      extractZipFromBuffer(oldBuffer),
      extractZipFromBuffer(newBuffer),
    ]);

    await updateComparison(comparisonId, {
      oldProject: {
        ...comparison.oldProject,
        fileCount: oldExtraction.fileCount,
      },
      newProject: {
        ...comparison.newProject,
        fileCount: newExtraction.fileCount,
      },
    });

    const oldFilesMap = new Map<string, string>();
    for (const file of oldExtraction.files) {
      oldFilesMap.set(file.path, file.content);
    }

    const newFilesMap = new Map<string, string>();
    for (const file of newExtraction.files) {
      newFilesMap.set(file.path, file.content);
    }

    const comparisonResult = compareFiles(oldFilesMap, newFilesMap);

    const filesToAnalyze: Array<{
      filePath: string;
      extension: string;
      changeType: ChangeType;
      oldContent?: string;
      newContent?: string;
    }> = [];

    const filesToStore: Array<Omit<ComparisonFile, 'id' | 'createdAt' | 'updatedAt'>> = [];

    for (const [filePath, result] of comparisonResult) {
      const extension = filePath.includes('.') ? filePath.split('.').pop() || '' : '';
      const diffResult = result.changeType === 'modified' 
        ? generateLineDiff(result.oldContent || '', result.newContent || '')
        : null;

      const fileData: Omit<ComparisonFile, 'id' | 'createdAt' | 'updatedAt'> = {
        comparisonId,
        filePath,
        extension,
        changeType: result.changeType,
        classification: 'Other',
        importance: 'low',
        reason: '',
        oldContent: result.changeType !== 'added' ? result.oldContent : undefined,
        newContent: result.changeType !== 'removed' ? result.newContent : undefined,
        diffText: diffResult?.diffText,
        isImportant: false,
      };

      filesToStore.push(fileData);

      if (result.changeType !== 'unchanged') {
        filesToAnalyze.push({
          filePath,
          extension,
          changeType: result.changeType,
          oldContent: fileData.oldContent,
          newContent: fileData.newContent,
        });
      }
    }

    await createComparisonFiles(filesToStore);

    await updateComparisonStatus(comparisonId, 'analyzing');

    const aiResults = await analyzeComparison(comparison.title, filesToAnalyze);

    const fileUpdates: Array<{ fileId: string; updates: Partial<ComparisonFile> }> = [];
    
    for (let i = 0; i < filesToAnalyze.length; i++) {
      const analysis = aiResults.files[i];
      if (!analysis) continue;

      const fileData = filesToStore.find(
        f => f.filePath === filesToAnalyze[i].filePath && f.changeType === filesToAnalyze[i].changeType
      );
      
      if (!fileData) continue;

      const fileIndex = filesToStore.indexOf(fileData);
      const fileId = `${comparisonId}_file_${fileIndex}`;
      
      const isImportant = analysis.importance === 'high' || analysis.importance === 'medium';

      fileUpdates.push({
        fileId,
        updates: {
          classification: analysis.classification,
          importance: analysis.importance,
          reason: analysis.reason,
          isImportant,
        },
      });
    }

    if (fileUpdates.length > 0) {
      try {
        await batchUpdateFiles(fileUpdates);
      } catch (batchError) {
        console.warn('Batch update partially failed:', batchError);
      }
    }

    const stats = await getComparisonStats(comparisonId);

    await updateComparison(comparisonId, {
      status: 'completed',
      stats,
      technicalSummary: aiResults.technicalSummary,
      simpleSummary: aiResults.simpleSummary,
      overallImpact: aiResults.overallImpact,
    });

    return {
      comparisonId,
      stats,
      technicalSummary: aiResults.technicalSummary,
      simpleSummary: aiResults.simpleSummary,
      overallImpact: aiResults.overallImpact,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('Comparison processing failed:', error);
    
    try {
      await updateComparisonStatus(comparisonId, 'failed', { error: errorMessage });
    } catch (updateError) {
      console.error('Failed to update comparison status:', updateError);
    }
    
    throw error;
  }
}

export async function getComparisonDetails(
  comparisonId: string,
  userId: string
): Promise<{
  comparison: Awaited<ReturnType<typeof getComparisonById>>;
  files: ComparisonFile[];
  stats: Awaited<ReturnType<typeof getComparisonStats>>;
} | null> {
  const comparison = await getComparisonById(comparisonId);
  if (!comparison || comparison.userId !== userId) {
    return null;
  }

  const [files, stats] = await Promise.all([
    getComparisonFiles(comparisonId),
    getComparisonStats(comparisonId),
  ]);

  return {
    comparison,
    files: files.files,
    stats,
  };
}

export async function deleteComparison(
  comparisonId: string,
  userId: string
): Promise<boolean> {
  const comparison = await getComparisonById(comparisonId);
  if (!comparison || comparison.userId !== userId) {
    return false;
  }

  await Promise.all([
    deleteComparisonFiles(comparisonId),
    deleteProjectFiles(userId, comparisonId),
  ]);
  await dbDeleteComparison(comparisonId);

  return true;
}

export async function getFileDiff(
  comparisonId: string,
  fileId: string
): Promise<{
  file: ComparisonFile;
  diff: {
    oldContent: string;
    newContent: string;
    diffText: string;
  } | null;
} | null> {
  const { files } = await getComparisonFiles(comparisonId);
  const file = files.find(f => f.id === fileId);
  
  if (!file) {
    return null;
  }

  let diff = null;
  if (file.changeType === 'modified' && file.oldContent && file.newContent) {
    diff = {
      oldContent: file.oldContent,
      newContent: file.newContent,
      diffText: generateTextDiff(file.oldContent, file.newContent),
    };
  }

  return { file, diff };
}

export interface User {
  uid: string;
  email: string;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectMetadata {
  filename: string;
  path: string;
  fileCount: number;
  size: number;
}

export interface ComparisonStats {
  total: number;
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

export type ComparisonStatus = 
  | 'pending' 
  | 'uploading' 
  | 'processing' 
  | 'analyzing' 
  | 'completed' 
  | 'failed';

export type ChangeType = 'added' | 'removed' | 'modified' | 'unchanged';

export type Classification = 
  | 'UI/UX' 
  | 'Functionality' 
  | 'Architecture' 
  | 'Config' 
  | 'Documentation' 
  | 'Other';

export type Importance = 'high' | 'medium' | 'low';

export interface Comparison {
  id: string;
  userId: string;
  title: string;
  status: ComparisonStatus;
  oldProject?: ProjectMetadata;
  newProject?: ProjectMetadata;
  stats?: ComparisonStats;
  technicalSummary?: string;
  simpleSummary?: string;
  overallImpact?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComparisonFile {
  id: string;
  comparisonId: string;
  filePath: string;
  extension: string;
  changeType: ChangeType;
  classification: Classification;
  importance: Importance;
  reason: string;
  oldContent?: string;
  newContent?: string;
  diffText?: string;
  isImportant: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface FileEntry {
  path: string;
  name: string;
  extension: string;
  size: number;
  content: string;
  hash: string;
}

export interface FileAnalysisResult {
  classification: Classification;
  reason: string;
  importance: Importance;
  technicalNotes: string;
}

export interface AIAnalysisResult {
  technicalSummary: string;
  simpleSummary: string;
  overallImpact: string;
  files: FileAnalysisResult[];
}

export interface DiffResult {
  oldContent: string;
  newContent: string;
  diffText: string;
  hunks: DiffHunk[];
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffLine {
  type: 'add' | 'remove' | 'normal';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

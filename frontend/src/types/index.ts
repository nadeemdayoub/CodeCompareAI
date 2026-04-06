export interface User {
  uid: string;
  email: string;
  displayName: string;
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
  createdAt: string;
  updatedAt: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

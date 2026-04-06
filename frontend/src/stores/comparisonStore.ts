import { create } from 'zustand';
import { api } from '@/services/api';
import { Comparison, ComparisonFile, ComparisonStats, ChangeType, Classification } from '@/types';

interface ComparisonState {
  comparisons: Comparison[];
  currentComparison: Comparison | null;
  currentFiles: ComparisonFile[];
  currentStats: ComparisonStats | null;
  isLoading: boolean;
  isUploading: boolean;
  isAnalyzing: boolean;
  isExporting: boolean;
  isDeleting: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  filesLoading: boolean;
  selectedFileId: string | null;
  diffLoading: boolean;

  fetchComparisons: (page?: number, limit?: number) => Promise<void>;
  fetchComparison: (id: string) => Promise<void>;
  createComparison: (title: string) => Promise<string>;
  deleteComparison: (id: string) => Promise<void>;
  uploadFiles: (id: string, oldProject: File, newProject: File) => Promise<void>;
  analyzeComparison: (id: string) => Promise<void>;
  fetchFiles: (
    comparisonId: string,
    options?: {
      changeType?: ChangeType;
      classification?: Classification;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) => Promise<void>;
  fetchFileDiff: (comparisonId: string, fileId: string) => Promise<{
    file: ComparisonFile;
    diff: {
      oldContent: string;
      newContent: string;
      diffText: string;
    } | null;
  }>;
  exportReport: (id: string, format: 'html' | 'text') => Promise<void>;
  clearError: () => void;
  setCurrentComparison: (comparison: Comparison | null) => void;
  reset: () => void;
}

const initialState = {
  comparisons: [],
  currentComparison: null,
  currentFiles: [],
  currentStats: null,
  isLoading: false,
  isUploading: false,
  isAnalyzing: false,
  isExporting: false,
  isDeleting: false,
  error: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  },
  filesLoading: false,
  selectedFileId: null,
  diffLoading: false,
};

export const useComparisonStore = create<ComparisonState>((set, get) => ({
  ...initialState,

  fetchComparisons: async (page = 1, limit = 20) => {
    set({ isLoading: true, error: null });
    try {
      const { comparisons, pagination } = await api.comparisons.list(page, limit);
      set({ comparisons, pagination, isLoading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch comparisons';
      set({ error: message, isLoading: false });
    }
  },

  fetchComparison: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const { comparison, stats } = await api.comparisons.get(id);
      set({ currentComparison: comparison, currentStats: stats, isLoading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch comparison';
      set({ error: message, isLoading: false });
    }
  },

  createComparison: async (title: string) => {
    set({ isLoading: true, error: null });
    try {
      const { comparison } = await api.comparisons.create(title);
      set({ isLoading: false });
      return comparison.id;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create comparison';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  deleteComparison: async (id: string) => {
    set({ isDeleting: true, error: null });
    try {
      await api.comparisons.delete(id);
      const { comparisons } = get();
      set({
        comparisons: comparisons.filter((c) => c.id !== id),
        isDeleting: false,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete comparison';
      set({ error: message, isDeleting: false });
      throw error;
    }
  },

  uploadFiles: async (id: string, oldProject: File, newProject: File) => {
    set({ isUploading: true, error: null });
    try {
      await api.comparisons.upload(id, oldProject, newProject);
      set({ isUploading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to upload files';
      set({ error: message, isUploading: false });
      throw error;
    }
  },

  analyzeComparison: async (id: string) => {
    set({ isAnalyzing: true, error: null });
    try {
      const result = await api.comparisons.analyze(id);
      const { currentComparison } = get();
      
      set({
        currentComparison: currentComparison ? {
          ...currentComparison,
          status: 'completed',
          stats: result.stats,
          technicalSummary: result.technicalSummary,
          simpleSummary: result.simpleSummary,
          overallImpact: result.overallImpact,
        } : null,
        isAnalyzing: false,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Analysis failed';
      set({ error: message, isAnalyzing: false });
      throw error;
    }
  },

  fetchFiles: async (
    comparisonId: string,
    options = {}
  ) => {
    set({ filesLoading: true, error: null });
    try {
      const { files } = await api.comparisons.getFiles(comparisonId, options);
      set({ currentFiles: files, filesLoading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch files';
      set({ error: message, filesLoading: false });
    }
  },

  fetchFileDiff: async (comparisonId: string, fileId: string) => {
    set({ diffLoading: true, selectedFileId: fileId, error: null });
    try {
      const result = await api.comparisons.getFileDiff(comparisonId, fileId);
      set({ diffLoading: false });
      return result;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch diff';
      set({ error: message, diffLoading: false, selectedFileId: null });
      throw error;
    }
  },

  exportReport: async (id: string, format: 'html' | 'text') => {
    set({ isExporting: true, error: null });
    try {
      const blob = await api.comparisons.export(id, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `comparison_report.${format === 'html' ? 'html' : 'txt'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      set({ isExporting: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Export failed';
      set({ error: message, isExporting: false });
      throw error;
    }
  },

  clearError: () => set({ error: null }),

  setCurrentComparison: (comparison) => set({ currentComparison: comparison }),

  reset: () => set(initialState),
}));

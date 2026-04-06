import { auth } from '@/lib/firebase';
import { 
  User, 
  Comparison, 
  ComparisonFile,
  ComparisonStats,
  ChangeType,
  Classification 
} from '@/types';

const API_URL = import.meta.env.VITE_API_URL || '/api';

class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function getAuthToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(true);
  } catch {
    return null;
  }
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAuthToken();
  
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let data;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError(
        `Server error: ${response.status}`,
        'PARSE_ERROR',
        response.status
      );
    }
    return {} as T;
  }

  if (!response.ok) {
    throw new ApiError(
      data.error?.message || 'An error occurred',
      data.error?.code || 'UNKNOWN_ERROR',
      response.status
    );
  }

  if (!data.success) {
    throw new ApiError(
      data.error?.message || 'Request failed',
      data.error?.code || 'REQUEST_FAILED',
      response.status
    );
  }

  return data;
}

export const api = {
  auth: {
    register: async (email: string, password: string, displayName: string) => {
      return fetchApi<{
        user: User;
        token: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName }),
      });
    },

    login: async (idToken: string) => {
      return fetchApi<{
        user: User;
        token: string;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
    },

    getCurrentUser: async () => {
      return fetchApi<{ user: User }>('/auth/me');
    },
  },

  comparisons: {
    create: async (title: string) => {
      return fetchApi<{ comparison: { id: string } }>('/comparisons', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
    },

    list: async (page = 1, limit = 20) => {
      return fetchApi<{
        comparisons: Comparison[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>(`/comparisons?page=${page}&limit=${limit}`);
    },

    get: async (id: string) => {
      return fetchApi<{
        comparison: Comparison;
        stats: ComparisonStats;
      }>(`/comparisons/${id}`);
    },

    delete: async (id: string) => {
      return fetchApi<{ message: string }>(`/comparisons/${id}`, {
        method: 'DELETE',
      });
    },

    upload: async (id: string, oldProject: File, newProject: File) => {
      const token = await getAuthToken();
      if (!token) throw new ApiError('Not authenticated', 'UNAUTHORIZED', 401);

      const formData = new FormData();
      formData.append('oldProject', oldProject);
      formData.append('newProject', newProject);

      const response = await fetch(`${API_URL}/comparisons/${id}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new ApiError('Server error', 'PARSE_ERROR', response.status);
      }

      if (!response.ok) {
        throw new ApiError(
          data.error?.message || 'Upload failed',
          data.error?.code || 'UPLOAD_ERROR',
          response.status
        );
      }

      return data;
    },

    analyze: async (id: string) => {
      return fetchApi<{
        comparisonId: string;
        stats: ComparisonStats;
        technicalSummary: string;
        simpleSummary: string;
        overallImpact: string;
      }>(`/comparisons/${id}/analyze`, {
        method: 'POST',
      });
    },

    getStatus: async (id: string) => {
      return fetchApi<{
        status: string;
        progress: number;
      }>(`/comparisons/${id}/status`);
    },

    getFiles: async (
      id: string,
      options?: {
        changeType?: ChangeType;
        classification?: Classification;
        search?: string;
        page?: number;
        limit?: number;
      }
    ) => {
      const params = new URLSearchParams();
      if (options?.changeType) params.append('changeType', options.changeType);
      if (options?.classification) params.append('classification', options.classification);
      if (options?.search) params.append('search', options.search);
      if (options?.page) params.append('page', options.page.toString());
      if (options?.limit) params.append('limit', options.limit.toString());

      return fetchApi<{
        files: ComparisonFile[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>(`/comparisons/${id}/files?${params.toString()}`);
    },

    getFile: async (comparisonId: string, fileId: string) => {
      return fetchApi<{ file: ComparisonFile }>(
        `/comparisons/${comparisonId}/files/${fileId}`
      );
    },

    getFileDiff: async (comparisonId: string, fileId: string) => {
      return fetchApi<{
        file: ComparisonFile;
        diff: {
          oldContent: string;
          newContent: string;
          diffText: string;
        } | null;
      }>(`/comparisons/${comparisonId}/files/${fileId}/diff`);
    },

    export: async (id: string, format: 'html' | 'text' = 'html') => {
      const token = await getAuthToken();
      if (!token) throw new ApiError('Not authenticated', 'UNAUTHORIZED', 401);

      const response = await fetch(`${API_URL}/comparisons/${id}/export`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ format }),
      });

      if (!response.ok) {
        let message = 'Export failed';
        try {
          const data = await response.json();
          message = data.error?.message || message;
        } catch {}
        throw new ApiError(message, 'EXPORT_ERROR', response.status);
      }

      const contentType = response.headers.get('Content-Type') || '';
      return new Blob([await response.arrayBuffer()], { type: contentType });
    },
  },
};

export { ApiError };

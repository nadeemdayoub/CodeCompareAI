import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { ChangeType, Classification, ComparisonStatus } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return 'Invalid date';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(d);
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + '...';
}

export function getFileName(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export function getFileExtension(path: string): string {
  const parts = path.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}

export function getLanguageFromExtension(extension: string): string {
  const languageMap: Record<string, string> = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'rb': 'ruby',
    'java': 'java',
    'go': 'go',
    'rs': 'rust',
    'cpp': 'cpp',
    'c': 'c',
    'cs': 'csharp',
    'php': 'php',
    'swift': 'swift',
    'kt': 'kotlin',
    'vue': 'vue',
    'svelte': 'svelte',
    'html': 'html',
    'css': 'css',
    'scss': 'scss',
    'json': 'json',
    'xml': 'xml',
    'yaml': 'yaml',
    'yml': 'yaml',
    'md': 'markdown',
    'sql': 'sql',
    'sh': 'shell',
  };
  return languageMap[extension.toLowerCase()] || 'plaintext';
}

export function getChangeTypeColor(type: ChangeType): string {
  const colors: Record<ChangeType, string> = {
    added: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    removed: 'bg-red-100 text-red-800 border-red-200',
    modified: 'bg-amber-100 text-amber-800 border-amber-200',
    unchanged: 'bg-gray-100 text-gray-800 border-gray-200',
  };
  return colors[type] || colors.unchanged;
}

export function getChangeTypeIcon(type: ChangeType): 'plus' | 'minus' | 'edit' | 'file' {
  const icons: Record<ChangeType, 'plus' | 'minus' | 'edit' | 'file'> = {
    added: 'plus',
    removed: 'minus',
    modified: 'edit',
    unchanged: 'file',
  };
  return icons[type] || 'file';
}

export function getClassificationColor(classification: Classification): string {
  const colors: Record<Classification, string> = {
    'UI/UX': 'bg-purple-100 text-purple-800 border-purple-200',
    'Functionality': 'bg-blue-100 text-blue-800 border-blue-200',
    'Architecture': 'bg-cyan-100 text-cyan-800 border-cyan-200',
    'Config': 'bg-yellow-100 text-yellow-800 border-yellow-200',
    'Documentation': 'bg-green-100 text-green-800 border-green-200',
    'Other': 'bg-gray-100 text-gray-800 border-gray-200',
  };
  return colors[classification] || colors['Other'];
}

export function getImportanceColor(importance: 'high' | 'medium' | 'low'): string {
  const colors = {
    high: 'bg-red-100 text-red-800 border-red-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    low: 'bg-gray-100 text-gray-800 border-gray-200',
  };
  return colors[importance] || colors.low;
}

export function getStatusColor(status: ComparisonStatus): string {
  const colors: Record<ComparisonStatus, string> = {
    pending: 'bg-gray-100 text-gray-800',
    uploading: 'bg-blue-100 text-blue-800',
    processing: 'bg-yellow-100 text-yellow-800',
    analyzing: 'bg-purple-100 text-purple-800',
    completed: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
  };
  return colors[status] || colors.pending;
}

export function getImpactColor(impact: string): string {
  const colors: Record<string, string> = {
    major: 'bg-red-100 text-red-800',
    significant: 'bg-orange-100 text-orange-800',
    moderate: 'bg-yellow-100 text-yellow-800',
    minor: 'bg-green-100 text-green-800',
    trivial: 'bg-gray-100 text-gray-800',
  };
  return colors[impact.toLowerCase()] || colors.moderate;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural || `${singular}s`);
}

export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
}

export function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };
    
    if (timeout !== null) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

export function classNames(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export const IGNORED_PATTERNS = [
  '**/node_modules/**',
  '**/.git/**',
  '**/dist/**',
  '**/build/**',
  '**/.next/**',
  '**/coverage/**',
  '**/.DS_Store',
  '**/package-lock.json',
  '**/yarn.lock',
  '**/*.log',
  '**/.env',
  '**/.env.*',
  '**/__pycache__/**',
  '**/*.pyc',
  '**/.idea/**',
  '**/.vscode/**',
  '**/*.swp',
  '**/*.swo',
  '**/Thumbs.db',
  '**/yarn-error.log',
  '**/npm-debug.log*',
  '**/.cache/**',
  '**/.parcel-cache/**',
  '**/.turbo/**',
];

const IGNORED_EXTENSIONS = [
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg',
  '.mp3', '.mp4', '.wav', '.webm',
  '.pdf', '.zip', '.tar', '.gz', '.rar',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
];

function matchesPattern(path: string, pattern: string): boolean {
  const regexPattern = pattern
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.');

  const regex = new RegExp(`^${regexPattern}$|${regexPattern}$`);
  return regex.test(path) || path.includes(pattern.replace(/\*\*/g, '').replace(/\*\*/g, ''));
}

export function shouldIgnore(path: string): boolean {
  const normalizedPath = path.replace(/\\/g, '/');

  for (const pattern of IGNORED_PATTERNS) {
    if (matchesPattern(normalizedPath, pattern)) {
      return true;
    }
  }

  for (const ext of IGNORED_EXTENSIONS) {
    if (normalizedPath.toLowerCase().endsWith(ext.toLowerCase())) {
      return true;
    }
  }

  return false;
}

export function getExtension(path: string): string {
  const lastDot = path.lastIndexOf('.');
  const lastSlash = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  
  if (lastDot > lastSlash && lastDot < path.length - 1) {
    return path.slice(lastDot + 1).toLowerCase();
  }
  
  return '';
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
    'h': 'c',
    'hpp': 'cpp',
    'cs': 'csharp',
    'php': 'php',
    'swift': 'swift',
    'kt': 'kotlin',
    'scala': 'scala',
    'vue': 'vue',
    'svelte': 'svelte',
    'html': 'html',
    'css': 'css',
    'scss': 'scss',
    'less': 'less',
    'json': 'json',
    'xml': 'xml',
    'yaml': 'yaml',
    'yml': 'yaml',
    'md': 'markdown',
    'sql': 'sql',
    'sh': 'shell',
    'bash': 'shell',
    'zsh': 'shell',
    'ps1': 'powershell',
    'dockerfile': 'dockerfile',
    'makefile': 'makefile',
  };

  return languageMap[extension.toLowerCase()] || 'plaintext';
}

export function isTextFile(extension: string): boolean {
  const textExtensions = [
    'js', 'jsx', 'ts', 'tsx', 'py', 'rb', 'java', 'go', 'rs', 'cpp', 'c', 'h',
    'hpp', 'cs', 'php', 'swift', 'kt', 'scala', 'vue', 'svelte', 'html', 'css',
    'scss', 'less', 'json', 'xml', 'yaml', 'yml', 'md', 'sql', 'sh', 'bash',
    'zsh', 'ps1', 'dockerfile', 'makefile', 'txt', 'env', 'gitignore',
    'eslintrc', 'prettierrc', 'babelrc', 'editorconfig', 'htaccess', 'conf',
  ];
  
  return textExtensions.includes(extension.toLowerCase());
}

export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.slice(0, maxLength - 3) + '...';
}

export function generateFileHash(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function sanitizePath(path: string): string {
  return path
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/^\//, '');
}

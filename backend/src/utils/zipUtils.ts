import AdmZip from 'adm-zip';
import { FileEntry } from '../types/index.js';
import { shouldIgnore, getExtension, generateFileHash, sanitizePath } from './fileUtils.js';

export interface ExtractionResult {
  files: FileEntry[];
  totalSize: number;
  fileCount: number;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 500 * 1024 * 1024;

function isBinaryContent(buffer: Buffer): boolean {
  let nullCount = 0;
  let sampleSize = Math.min(buffer.length, 8192);
  
  for (let i = 0; i < sampleSize; i++) {
    if (buffer[i] === 0) {
      nullCount++;
    }
    if (nullCount > sampleSize * 0.1) {
      return true;
    }
  }
  
  return false;
}

function tryDecodeAsUtf8(buffer: Buffer): string | null {
  try {
    const textDecoder = new TextDecoder('utf-8', { fatal: false });
    const decoded = textDecoder.decode(buffer);
    if (isBinaryContent(buffer)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function extractZipFromBuffer(buffer: Buffer): Promise<ExtractionResult> {
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();
  const files: FileEntry[] = [];
  let totalSize = 0;

  for (const entry of entries) {
    if (entry.isDirectory) {
      continue;
    }

    if (entry.header.size > MAX_FILE_SIZE) {
      console.warn(`Skipping large file: ${entry.entryName} (${entry.header.size} bytes)`);
      continue;
    }

    const entryPath = entry.entryName.replace(/\\/g, '/');
    const path = sanitizePath(entryPath);

    if (shouldIgnore(path)) {
      continue;
    }

    const entryData = entry.getData();
    
    if (totalSize + entryData.length > MAX_TOTAL_SIZE) {
      throw new Error(`Project exceeds maximum total size of ${MAX_TOTAL_SIZE / 1024 / 1024}MB`);
    }

    const content = tryDecodeAsUtf8(entryData);
    
    if (!content) {
      console.warn(`Skipping binary file: ${path}`);
      continue;
    }
    
    const extension = getExtension(path);
    
    files.push({
      path,
      name: entry.name,
      extension,
      size: entry.header.size,
      content,
      hash: generateFileHash(content),
    });

    totalSize += entry.header.size;
  }

  return {
    files,
    totalSize,
    fileCount: files.length,
  };
}

export function calculateDirectoryStats(files: FileEntry[]): {
  byExtension: Record<string, number>;
  totalSize: number;
  largestFiles: FileEntry[];
} {
  const byExtension: Record<string, number> = {};
  let totalSize = 0;
  
  for (const file of files) {
    const ext = file.extension || 'no-extension';
    byExtension[ext] = (byExtension[ext] || 0) + 1;
    totalSize += file.size;
  }
  
  const largestFiles = [...files]
    .sort((a, b) => b.size - a.size)
    .slice(0, 10);
  
  return { byExtension, totalSize, largestFiles };
}

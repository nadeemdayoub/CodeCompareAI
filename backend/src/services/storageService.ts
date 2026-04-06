import { getStorage, Bucket } from 'firebase-admin/storage';

let bucketInstance: Bucket | null = null;

function getBucket(): Bucket {
  if (!bucketInstance) {
    bucketInstance = getStorage().bucket();
  }
  return bucketInstance;
}

export interface UploadResult {
  path: string;
  url: string;
  size: number;
}

export async function uploadFile(
  userId: string,
  comparisonId: string,
  file: Express.Multer.File,
  type: 'old' | 'new'
): Promise<UploadResult> {
  const bucket = getBucket();
  const filename = `${userId}/${comparisonId}/${type}_${file.originalname}`;
  const filePath = `projects/${filename}`;
  
  const gcsFile = bucket.file(filePath);
  
  await gcsFile.save(file.buffer, {
    metadata: {
      contentType: file.mimetype,
      metadata: {
        userId,
        comparisonId,
        type,
        originalName: file.originalname,
      },
    },
  });

  await gcsFile.makePublic();
  
  const [metadata] = await gcsFile.getMetadata();
  
  return {
    path: filePath,
    url: `https://storage.googleapis.com/${bucket.name}/${filePath}`,
    size: parseInt(metadata.size || '0', 10) || file.size,
  };
}

export async function downloadFile(filePath: string): Promise<Buffer> {
  const bucket = getBucket();
  const gcsFile = bucket.file(filePath);
  
  const [exists] = await gcsFile.exists();
  if (!exists) {
    throw new Error(`File not found: ${filePath}`);
  }
  
  const [buffer] = await gcsFile.download();
  return buffer;
}

export async function deleteProjectFiles(
  userId: string,
  comparisonId: string
): Promise<void> {
  try {
    const bucket = getBucket();
    const prefix = `projects/${userId}/${comparisonId}/`;
    
    const [files] = await bucket.getFiles({ prefix });
    
    if (files.length > 0) {
      await Promise.all(files.map(file => file.delete().catch(() => {})));
    }
  } catch (error) {
    console.warn('Error deleting project files:', error);
  }
}

export async function getFileUrl(filePath: string): Promise<string> {
  const bucket = getBucket();
  const gcsFile = bucket.file(filePath);
  
  const [exists] = await gcsFile.exists();
  if (!exists) {
    throw new Error(`File not found: ${filePath}`);
  }
  
  await gcsFile.makePublic();
  return `https://storage.googleapis.com/${bucket.name}/${filePath}`;
}

export async function listProjectFiles(
  userId: string,
  comparisonId: string
): Promise<string[]> {
  try {
    const bucket = getBucket();
    const prefix = `projects/${userId}/${comparisonId}/`;
    
    const [files] = await bucket.getFiles({ prefix });
    return files.map(file => file.name);
  } catch {
    return [];
  }
}

export function validateFileType(file: Express.Multer.File): boolean {
  const allowedMimeTypes = [
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
  ];
  
  const allowedExtensions = ['.zip'];
  const ext = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf('.'));
  
  return allowedMimeTypes.includes(file.mimetype) || allowedExtensions.includes(ext);
}

export function validateFileSize(file: Express.Multer.File, maxSize: number): boolean {
  return file.size <= maxSize;
}

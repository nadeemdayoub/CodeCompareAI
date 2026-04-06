import { getFirestore, FieldValue, AggregateField } from 'firebase-admin/firestore';
import { 
  Comparison, 
  ComparisonFile, 
  ComparisonStatus,
  ChangeType,
  Classification,
  ComparisonStats
} from '../types/index.js';

const COLLECTIONS = {
  COMPARISONS: 'comparisons',
  FILES: 'comparison_files',
};

export async function createComparison(
  userId: string,
  title: string
): Promise<Comparison> {
  const db = getFirestore();
  const docRef = db.collection(COLLECTIONS.COMPARISONS).doc();
  
  const sanitizedTitle = title.trim().slice(0, 500);
  
  const comparison: Comparison = {
    id: docRef.id,
    userId,
    title: sanitizedTitle,
    status: 'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await docRef.set(comparison);
  return comparison;
}

export async function getComparison(
  comparisonId: string,
  userId: string
): Promise<Comparison | null> {
  const db = getFirestore();
  const doc = await db
    .collection(COLLECTIONS.COMPARISONS)
    .doc(comparisonId)
    .get();

  if (!doc.exists) {
    return null;
  }

  const data = doc.data()!;
  if (data.userId !== userId) {
    return null;
  }

  return deserializeComparison(doc.id, data);
}

export async function getComparisonById(comparisonId: string): Promise<Comparison | null> {
  const db = getFirestore();
  const doc = await db
    .collection(COLLECTIONS.COMPARISONS)
    .doc(comparisonId)
    .get();

  if (!doc.exists) {
    return null;
  }

  return deserializeComparison(doc.id, doc.data()!);
}

function deserializeComparison(id: string, data: Record<string, unknown>): Comparison {
  return {
    id,
    ...data,
    createdAt: data.createdAt instanceof Date ? data.createdAt : (data.createdAt?.toDate?.() || new Date()),
    updatedAt: data.updatedAt instanceof Date ? data.updatedAt : (data.updatedAt?.toDate?.() || new Date()),
  } as Comparison;
}

export async function updateComparison(
  comparisonId: string,
  updates: Partial<Comparison>
): Promise<void> {
  const db = getFirestore();
  
  const cleanUpdates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (key !== 'id' && key !== 'createdAt') {
      cleanUpdates[key] = value;
    }
  }
  
  await db
    .collection(COLLECTIONS.COMPARISONS)
    .doc(comparisonId)
    .update({
      ...cleanUpdates,
      updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function updateComparisonStatus(
  comparisonId: string,
  status: ComparisonStatus,
  additionalData?: Partial<Comparison>
): Promise<void> {
  const db = getFirestore();
  
  const cleanUpdates: Record<string, unknown> = { status };
  
  if (additionalData) {
    for (const [key, value] of Object.entries(additionalData)) {
      if (key !== 'id' && key !== 'createdAt') {
        cleanUpdates[key] = value;
      }
    }
  }
  
  await db
    .collection(COLLECTIONS.COMPARISONS)
    .doc(comparisonId)
    .update({
      ...cleanUpdates,
      updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function deleteComparison(comparisonId: string): Promise<void> {
  const db = getFirestore();
  const batch = db.batch();
  
  const filesSnapshot = await db
    .collection(COLLECTIONS.FILES)
    .where('comparisonId', '==', comparisonId)
    .select()
    .get();
  
  for (const doc of filesSnapshot.docs) {
    batch.delete(doc.ref);
  }
  
  batch.delete(
    db.collection(COLLECTIONS.COMPARISONS).doc(comparisonId)
  );
  
  await batch.commit();
}

export async function listComparisons(
  userId: string,
  options?: { limit?: number; offset?: number }
): Promise<{ comparisons: Comparison[]; total: number }> {
  const db = getFirestore();
  const limit = Math.min(Math.max(1, options?.limit || 20), 100);
  const offset = Math.max(0, options?.offset || 0);

  const querySnapshot = await db
    .collection(COLLECTIONS.COMPARISONS)
    .where('userId', '==', userId)
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .offset(offset)
    .get();

  const countSnapshot = await db
    .collection(COLLECTIONS.COMPARISONS)
    .where('userId', '==', userId)
    .count()
    .get();

  const comparisons = querySnapshot.docs.map(doc => 
    deserializeComparison(doc.id, doc.data())
  );

  return {
    comparisons,
    total: countSnapshot.data().count,
  };
}

export async function createComparisonFiles(
  files: Array<Omit<ComparisonFile, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<ComparisonFile[]> {
  if (files.length === 0) return [];
  
  const db = getFirestore();
  const batch = db.batch();
  const createdFiles: ComparisonFile[] = [];
  const BATCH_LIMIT = 500;

  const chunks: typeof files[] = [];
  for (let i = 0; i < files.length; i += BATCH_LIMIT) {
    chunks.push(files.slice(i, i + BATCH_LIMIT));
  }

  for (const chunk of chunks) {
    for (const file of chunk) {
      const docRef = db.collection(COLLECTIONS.FILES).doc();
      const comparisonFile: ComparisonFile = {
        id: docRef.id,
        ...file,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      batch.set(docRef, comparisonFile);
      createdFiles.push(comparisonFile);
    }
    await batch.commit();
  }

  return createdFiles;
}

export async function getComparisonFiles(
  comparisonId: string,
  options?: {
    changeType?: ChangeType;
    classification?: Classification;
    search?: string;
    page?: number;
    limit?: number;
  }
): Promise<{ files: ComparisonFile[]; total: number }> {
  const db = getFirestore();
  
  const limit = Math.min(Math.max(1, options?.limit || 50), 100);
  const page = Math.max(1, options?.page || 1);
  const offset = (page - 1) * limit;

  let baseQuery = db
    .collection(COLLECTIONS.FILES)
    .where('comparisonId', '==', comparisonId);

  if (options?.changeType) {
    baseQuery = baseQuery.where('changeType', '==', options.changeType);
  }

  if (options?.classification) {
    baseQuery = baseQuery.where('classification', '==', options.classification);
  }

  const [querySnapshot, countSnapshot] = await Promise.all([
    baseQuery.orderBy('filePath').limit(limit).offset(offset).get(),
    baseQuery.count().get(),
  ]);

  let files = querySnapshot.docs.map(doc => deserializeFile(doc.id, doc.data()));

  if (options?.search) {
    const searchLower = options.search.toLowerCase();
    files = files.filter(f => f.filePath.toLowerCase().includes(searchLower));
  }

  return {
    files,
    total: countSnapshot.data().count,
  };
}

function deserializeFile(id: string, data: Record<string, unknown>): ComparisonFile {
  return {
    id,
    ...data,
    createdAt: data.createdAt instanceof Date ? data.createdAt : (data.createdAt?.toDate?.() || new Date()),
    updatedAt: data.updatedAt instanceof Date ? data.updatedAt : (data.updatedAt?.toDate?.() || new Date()),
  } as ComparisonFile;
}

export async function getComparisonFile(
  fileId: string,
  comparisonId: string
): Promise<ComparisonFile | null> {
  const db = getFirestore();
  const doc = await db
    .collection(COLLECTIONS.FILES)
    .doc(fileId)
    .get();

  if (!doc.exists) {
    return null;
  }

  const data = doc.data()!;
  if (data.comparisonId !== comparisonId) {
    return null;
  }

  return deserializeFile(doc.id, data);
}

export async function updateComparisonFile(
  fileId: string,
  updates: Partial<ComparisonFile>
): Promise<void> {
  const db = getFirestore();
  
  const cleanUpdates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (key !== 'id' && key !== 'comparisonId' && key !== 'createdAt') {
      cleanUpdates[key] = value;
    }
  }
  
  await db
    .collection(COLLECTIONS.FILES)
    .doc(fileId)
    .update({
      ...cleanUpdates,
      updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function deleteComparisonFiles(comparisonId: string): Promise<void> {
  const db = getFirestore();
  
  const snapshot = await db
    .collection(COLLECTIONS.FILES)
    .where('comparisonId', '==', comparisonId)
    .select()
    .get();

  if (snapshot.empty) return;

  const batch = db.batch();
  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
  }

  await batch.commit();
}

export async function getComparisonStats(comparisonId: string): Promise<ComparisonStats> {
  const db = getFirestore();
  
  const snapshot = await db
    .collection(COLLECTIONS.FILES)
    .where('comparisonId', '==', comparisonId)
    .select('changeType')
    .get();

  const counts: Record<string, number> = {
    added: 0,
    removed: 0,
    modified: 0,
    unchanged: 0,
  };

  for (const doc of snapshot.docs) {
    const changeType = doc.data().changeType as string;
    if (changeType in counts) {
      counts[changeType]++;
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return {
    ...counts,
    total,
  };
}

export async function batchUpdateFiles(
  updates: Array<{ fileId: string; updates: Partial<ComparisonFile> }>
): Promise<void> {
  if (updates.length === 0) return;
  
  const db = getFirestore();
  const BATCH_LIMIT = 500;

  const chunks: typeof updates[] = [];
  for (let i = 0; i < updates.length; i += BATCH_LIMIT) {
    chunks.push(updates.slice(i, i + BATCH_LIMIT));
  }

  for (const chunk of chunks) {
    const batch = db.batch();
    for (const { fileId, updates: fileUpdates } of chunk) {
      const cleanUpdates: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(fileUpdates)) {
        if (key !== 'id' && key !== 'comparisonId' && key !== 'createdAt') {
          cleanUpdates[key] = value;
        }
      }
      batch.update(
        db.collection(COLLECTIONS.FILES).doc(fileId),
        { ...cleanUpdates, updatedAt: FieldValue.serverTimestamp() }
      );
    }
    await batch.commit();
  }
}

import { Router, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';
import {
  createNewComparison,
  uploadComparisonFiles,
  processComparison,
  getComparisonDetails,
  deleteComparison,
  getFileDiff,
} from '../services/comparisonService.js';
import {
  listComparisons,
  getComparisonFiles,
  getComparisonFile,
} from '../services/databaseService.js';
import { ChangeType, Classification } from '../types/index.js';

const router = Router();

function sanitizeString(str: string, maxLength: number = 500): string {
  return str.trim().slice(0, maxLength).replace(/[<>]/g, '');
}

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validatePagination(page?: unknown, limit?: unknown): { page: number; limit: number } {
  const parsedPage = typeof page === 'string' ? parseInt(page, 10) : 1;
  const parsedLimit = typeof limit === 'string' ? parseInt(limit, 10) : 20;
  
  return {
    page: isNaN(parsedPage) || parsedPage < 1 ? 1 : Math.min(parsedPage, 100),
    limit: isNaN(parsedLimit) || parsedLimit < 1 ? 20 : Math.min(parsedLimit, 100),
  };
}

router.post('/', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { title } = req.body;
    const userId = req.user!.uid;

    if (!title || typeof title !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_TITLE', message: 'Title is required' },
      });
      return;
    }

    const sanitizedTitle = sanitizeString(title);
    if (sanitizedTitle.length === 0) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_TITLE', message: 'Title cannot be empty' },
      });
      return;
    }

    const result = await createNewComparison(userId, sanitizedTitle);

    res.status(201).json({
      success: true,
      comparison: result,
    });
  } catch (error) {
    console.error('Create comparison error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'CREATE_ERROR', message: 'Failed to create comparison' },
    });
  }
});

router.get('/', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const { page, limit } = validatePagination(req.query.page, req.query.limit);

    const { comparisons, total } = await listComparisons(userId, {
      limit,
      offset: (page - 1) * limit,
    });

    res.json({
      success: true,
      comparisons,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('List comparisons error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'LIST_ERROR', message: 'Failed to list comparisons' },
    });
  }
});

router.get('/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.uid;

    if (!id || typeof id !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid comparison ID' },
      });
      return;
    }

    const result = await getComparisonDetails(id, userId);

    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    res.json({
      success: true,
      comparison: result.comparison,
      stats: result.stats,
    });
  } catch (error) {
    console.error('Get comparison error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: 'Failed to fetch comparison' },
    });
  }
});

router.delete('/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.uid;

    if (!id || typeof id !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid comparison ID' },
      });
      return;
    }

    const deleted = await deleteComparison(id, userId);

    if (!deleted) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    res.json({
      success: true,
      message: 'Comparison deleted successfully',
    });
  } catch (error) {
    console.error('Delete comparison error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'DELETE_ERROR', message: 'Failed to delete comparison' },
    });
  }
});

router.post(
  '/:id/upload',
  authMiddleware,
  (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_CONTENT_TYPE', message: 'Content-Type must be multipart/form-data' },
      });
      return;
    }
    next();
  },
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user!.uid;
      const files = req.files as {
        oldProject?: Express.Multer.File[];
        newProject?: Express.Multer.File[];
      };

      if (!files.oldProject?.[0] || !files.newProject?.[0]) {
        res.status(400).json({
          success: false,
          error: { code: 'MISSING_FILES', message: 'Both old and new project files are required' },
        });
        return;
      }

      const result = await uploadComparisonFiles(
        id,
        files.oldProject[0],
        files.newProject[0],
        userId
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      console.error('Upload error:', error);
      const message = error instanceof Error ? error.message : 'Failed to upload files';
      res.status(500).json({
        success: false,
        error: { code: 'UPLOAD_ERROR', message },
      });
    }
  }
);

router.post('/:id/analyze', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!id || typeof id !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid comparison ID' },
      });
      return;
    }

    const result = await processComparison(id);

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Analysis error:', error);
    const message = error instanceof Error ? error.message : 'Failed to analyze comparison';
    res.status(500).json({
      success: false,
      error: { code: 'ANALYSIS_ERROR', message },
    });
  }
});

router.get('/:id/status', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.uid;

    if (!id || typeof id !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid comparison ID' },
      });
      return;
    }

    const result = await getComparisonDetails(id, userId);

    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    const progress = result.comparison.status === 'completed' ? 100 : 
                     result.comparison.status === 'analyzing' ? 75 :
                     result.comparison.status === 'processing' ? 50 :
                     result.comparison.status === 'uploading' ? 25 : 0;

    res.json({
      success: true,
      status: result.comparison.status,
      progress,
    });
  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'STATUS_ERROR', message: 'Failed to get status' },
    });
  }
});

router.get('/:id/files', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.uid;
    const { page, limit } = validatePagination(req.query.page, req.query.limit);
    
    const changeType = req.query.changeType as ChangeType | undefined;
    const classification = req.query.classification as Classification | undefined;
    const search = typeof req.query.search === 'string' ? sanitizeString(req.query.search, 200) : undefined;

    const result = await getComparisonDetails(id, userId);
    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    const { files, total } = await getComparisonFiles(id, {
      changeType,
      classification,
      search,
      page,
      limit,
    });

    res.json({
      success: true,
      files,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: 'Failed to fetch files' },
    });
  }
});

router.get('/:id/files/:fileId', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, fileId } = req.params;
    const userId = req.user!.uid;

    const result = await getComparisonDetails(id, userId);
    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    const file = await getComparisonFile(fileId, id);
    if (!file) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'File not found' },
      });
      return;
    }

    res.json({
      success: true,
      file,
    });
  } catch (error) {
    console.error('Get file error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: 'Failed to fetch file' },
    });
  }
});

router.get('/:id/files/:fileId/diff', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, fileId } = req.params;
    const userId = req.user!.uid;

    const result = await getComparisonDetails(id, userId);
    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comparison not found' },
      });
      return;
    }

    const diffResult = await getFileDiff(id, fileId);
    if (!diffResult) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'File not found' },
      });
      return;
    }

    res.json({
      success: true,
      ...diffResult,
    });
  } catch (error) {
    console.error('Get diff error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: 'Failed to fetch diff' },
    });
  }
});

export default router;

import { Router, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

function sanitizeString(str: string, maxLength: number = 100): string {
  return str.trim().slice(0, maxLength).replace(/[<>]/g, '');
}

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validatePassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters' };
  }
  if (password.length > 4096) {
    return { valid: false, message: 'Password is too long' };
  }
  return { valid: true };
}

router.post('/register', async (req: res, res: Response) => {
  try {
    const { email, password, displayName } = req.body;

    if (!email || typeof email !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_EMAIL', message: 'Valid email is required' },
      });
      return;
    }

    if (!validateEmail(email)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_EMAIL', message: 'Invalid email format' },
      });
      return;
    }

    if (!password || typeof password !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'Password is required' },
      });
      return;
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: passwordValidation.message },
      });
      return;
    }

    const sanitizedEmail = email.toLowerCase().trim();
    const sanitizedDisplayName = displayName 
      ? sanitizeString(displayName, 100) 
      : sanitizedEmail.split('@')[0];

    let userRecord;
    try {
      userRecord = await getAuth().createUser({
        email: sanitizedEmail,
        password,
        displayName: sanitizedDisplayName,
      });
    } catch (authError: unknown) {
      const error = authError as { code?: string };
      if (error.code === 'auth/email-already-exists') {
        res.status(400).json({
          success: false,
          error: { code: 'EMAIL_EXISTS', message: 'Email already in use' },
        });
        return;
      }
      if (error.code === 'auth/weak-password') {
        res.status(400).json({
          success: false,
          error: { code: 'WEAK_PASSWORD', message: 'Password is too weak' },
        });
        return;
      }
      throw authError;
    }

    res.status(201).json({
      success: true,
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: userRecord.displayName,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'REGISTRATION_FAILED', message: 'Failed to register user' },
    });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { idToken } = req.body;

    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'MISSING_TOKEN', message: 'ID token is required' },
      });
      return;
    }

    if (idToken.length > 10000) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Token is too long' },
      });
      return;
    }

    let decodedToken;
    try {
      decodedToken = await getAuth().verifyIdToken(idToken);
    } catch (verifyError) {
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' },
      });
      return;
    }

    res.json({
      success: true,
      user: {
        uid: decodedToken.uid,
        email: decodedToken.email || '',
        displayName: decodedToken.name || decodedToken.email?.split('@')[0] || 'User',
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'LOGIN_ERROR', message: 'Login failed' },
    });
  }
});

router.post('/logout', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

router.get('/me', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    
    res.json({
      success: true,
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: 'Failed to fetch user' },
    });
  }
});

export default router;

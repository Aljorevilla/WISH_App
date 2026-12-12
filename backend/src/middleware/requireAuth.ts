import type { NextFunction, Request, Response } from 'express';
import type { AuthProvider } from '../storage/repository.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
  };
}

export function createRequireAuth(authProvider: AuthProvider) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Invalid authorization header.' });
      return;
    }

    try {
      const decoded = await authProvider.verifyIdToken(token);
      req.user = { uid: decoded.uid, email: decoded.email };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  };
}

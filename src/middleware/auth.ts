import { Response, NextFunction } from 'express';
import config from '../config/config';
import { AuthenticatedRequest } from '../types';

/**
 * Validate API key and project ID
 */
export function validateApiKey(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const apiKey = req.headers['x-api-key'] as string;
  const projectId = req.headers['x-project-id'] as string;

  if (!apiKey || !projectId) {
    res.status(401).json({
      success: false,
      message: 'Missing X-API-Key or X-Project-Id header',
      data: null,
    });
    return;
  }

  // Validate API key for the project
  const validApiKey = config.apiKeys[projectId];

  if (!validApiKey || validApiKey !== apiKey) {
    res.status(401).json({
      success: false,
      message: `Invalid API key for project: ${projectId}`,
      data: null,
    });
    return;
  }

  // Add projectId to request for use in controllers
  req.projectId = projectId;

  next();
}


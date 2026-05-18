import { ROLES } from '../config/constants.js';

/**
 * Authorize by roles — must come AFTER authenticate middleware
 * Usage: authorize(ROLES.ADMIN, ROLES.INSTRUCTOR)
 */
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
};

/**
 * Verify user is admin
 */
export const isAdmin = authorize(ROLES.ADMIN);

/**
 * Verify user is instructor or admin
 */
export const isInstructor = authorize(ROLES.INSTRUCTOR, ROLES.ADMIN);

/**
 * Verify user owns the resource or is an admin
 */
export const isOwnerOrAdmin = (getOwnerId) => {
  return async (req, res, next) => {
    try {
      const ownerId = await getOwnerId(req);
      const isOwner = ownerId?.toString() === req.userId;
      const isAdmin = req.user?.role === ROLES.ADMIN;

      if (!isOwner && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You do not own this resource.',
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

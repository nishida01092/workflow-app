import type { Context, Next } from 'hono';

export interface User {
  id: string;
  email: string;
  role?: string;
}

export function createAuthMiddleware() {
  return async (c: Context, next: Next) => {
    // For development: Extract user from header or use default
    const authHeader = c.req.header('Authorization');
    
    // Basic auth validation (can be extended for JWT, OAuth, etc.)
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      
      // TODO: Implement proper token validation
      // For now, using mock user
      const user: User = {
        id: token || 'default-user',
        email: 'user@example.com',
        role: 'user',
      };
      
      c.set('user', user);
    } else {
      // Default user for development
      const user: User = {
        id: 'default-user',
        email: 'user@example.com',
        role: 'user',
      };
      
      c.set('user', user);
    }
    
    await next();
  };
}
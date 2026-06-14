import { CSRFRequest } from "../../middleware/csrf.middleware";

export const csrfResolvers = {
  Query: {
    // Get CSRF token for client-side usage
    getCSRFToken: async (_: any, __: any, { req }: { req: CSRFRequest }) => {
      const isProduction = process.env.NODE_ENV === 'production';
      
      // In development, return dummy token
      if (!isProduction) {
        return {
          token: 'dev-csrf-token',
          environment: process.env.NODE_ENV || 'development',
          enabled: false
        };
      }

      // In production, return actual CSRF token
      if (req.csrfToken) {
        const token = req.csrfToken();
        return {
          token,
          environment: 'production',
          enabled: true
        };
      }

      throw new Error('CSRF token generation failed');
    },

    // Get CSRF protection status
    getCSRFStatus: () => {
      const isProduction = process.env.NODE_ENV === 'production';
      
      return {
        enabled: isProduction,
        environment: process.env.NODE_ENV || 'development',
        message: isProduction 
          ? 'CSRF protection is enabled' 
          : 'CSRF protection is disabled in non-production environment'
      };
    }
  }
};

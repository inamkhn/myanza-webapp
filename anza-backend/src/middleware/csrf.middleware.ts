import { Request, Response, NextFunction } from 'express';
import Tokens from 'csrf';

const csrfTokens = new Tokens();

export interface CSRFRequest extends Request {
    csrfToken?: () => string;
    csrfSecret?: string;
}

export const csrfMiddleware = (req: CSRFRequest, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV !== 'production') {
        console.log('CSRF protection disabled - not in production environment');
        return next();
    }

    try {
        let secret = req.cookies['csrf-secret'];

        if (!secret) {
            secret = csrfTokens.secretSync();
            res.cookie('csrf-secret', secret, {
                httpOnly: true,
                secure: true,
                sameSite: 'strict',
                maxAge: 24 * 60 * 60 * 1000,
                path: '/'
            });
        }

        req.csrfSecret = secret;

        req.csrfToken = () => {
            return csrfTokens.create(secret);
        };

        if (req.method === 'POST' && req.path.includes('/graphql')) {
            const query = req.body?.query;
            const isCSRFQuery = query && (
                query.includes('getCSRFToken') ||
                query.includes('getCSRFStatus') ||
                query.includes('__schema') ||
                query.trim().startsWith('query') && !query.includes('mutation')
            );

            if (!isCSRFQuery || (query && query.includes('mutation'))) {
                const token = req.headers['x-csrf-token'] as string ||
                    req.headers['x-xsrf-token'] as string ||
                    req.body?._csrf;

                if (!token) {
                    return res.status(403).json({
                        errors: [{
                            message: 'CSRF token missing',
                            extensions: {
                                code: 'CSRF_TOKEN_MISSING',
                                http: { status: 403 }
                            }
                        }]
                    });
                }

                const isValid = csrfTokens.verify(secret, token);

                if (!isValid) {
                    return res.status(403).json({
                        errors: [{
                            message: 'Invalid CSRF token',
                            extensions: {
                                code: 'CSRF_TOKEN_INVALID',
                                http: { status: 403 }
                            }
                        }]
                    });
                }
            }
        }

        next();
    } catch (error) {
        console.error('CSRF middleware error:', error);
        return res.status(500).json({
            errors: [{
                message: 'CSRF protection error',
                extensions: {
                    code: 'CSRF_ERROR',
                    http: { status: 500 }
                }
            }]
        });
    }
};
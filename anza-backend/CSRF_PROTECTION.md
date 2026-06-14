# CSRF Protection for GraphQL API

This application implements CSRF (Cross-Site Request Forgery) protection that is automatically enabled in production environments and disabled in development.

## How it Works

- **Development**: CSRF protection is disabled for easier development
- **Production**: CSRF protection is enabled and requires valid tokens for all GraphQL mutations

## GraphQL Queries Available

### Get CSRF Token
```graphql
query GetCSRFToken {
  getCSRFToken {
    token
    environment
    enabled
  }
}
```

### Get CSRF Status
```graphql
query GetCSRFStatus {
  getCSRFStatus {
    enabled
    environment
    message
  }
}
```

## Client Usage

### 1. Get CSRF Token
Before making any GraphQL mutations in production, your client should fetch a CSRF token:

```javascript
const getCSRFToken = async () => {
  const response = await fetch('/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      query: `
        query GetCSRFToken {
          getCSRFToken {
            token
            enabled
          }
        }
      `
    })
  });
  
  const data = await response.json();
  return data.data.getCSRFToken.token;
};
```

### 2. Use CSRF Token in Mutations
Include the CSRF token in the headers of your GraphQL requests:

```javascript
const makeGraphQLRequest = async (query, variables = {}) => {
  const csrfToken = await getCSRFToken();
  
  const response = await fetch('/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    credentials: 'include',
    body: JSON.stringify({
      query,
      variables
    })
  });
  
  return response.json();
};
```

### Alternative Header Names
The middleware accepts CSRF tokens in these headers:
- `X-CSRF-Token` (recommended)
- `X-XSRF-Token`

## Environment Variables

Set `NODE_ENV=production` to enable CSRF protection.

## Security Notes

1. CSRF tokens are stored in secure, HTTP-only cookies
2. Tokens are valid for 24 hours
3. All GraphQL mutations require valid CSRF tokens in production
4. Queries (like `getCSRFToken`) don't require CSRF tokens
5. HTTPS is enforced for cookie security in production

## Error Responses

If CSRF validation fails, you'll receive:

```json
{
  "errors": [{
    "message": "CSRF token missing" | "Invalid CSRF token",
    "extensions": {
      "code": "CSRF_TOKEN_MISSING" | "CSRF_TOKEN_INVALID",
      "http": { "status": 403 }
    }
  }]
}
```

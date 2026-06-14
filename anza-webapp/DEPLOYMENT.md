# Webapp Deployment Guide

## Production Deployment

This webapp uses GitHub Actions for automated deployment to Azure VM.

### Prerequisites

1. **Azure VM Setup**
   - Ubuntu server with Node.js 20+
   - Nginx installed
   - PM2 installed globally (`sudo npm install -g pm2`)
   - SSH access configured

2. **GitHub Secrets Required**
   ```
   HOST=your-azure-vm-ip
   SSH_PRIVATE_KEY=your-private-ssh-key
   NEXT_PUBLIC_API_URL=https://your-api-domain.com/graphql
   NEXT_PUBLIC_WS_URL=wss://your-api-domain.com/graphql
   ```

3. **Environment Variables**
   Create `.env.dev` file with:
   ```bash
   NEXT_PUBLIC_API_URL=https://your-api-domain.com/graphql
   NEXT_PUBLIC_WS_URL=wss://your-api-domain.com/graphql
   NEXT_PUBLIC_APP_NAME=Anza
   NEXT_PUBLIC_APP_URL=https://your-webapp-domain.com
   ```

### Deployment Flow

1. **Trigger**: Push to `main` branch or manual dispatch
2. **Build**: Install dependencies, lint, and build Next.js app
3. **Archive**: Create compressed tarball with build artifacts
4. **Upload**: Secure transfer to Azure VM via SCP
5. **Deploy**: Extract, configure environment, and restart services
6. **Health Check**: Verify deployment success

### Services Started

- **Next.js App**: Runs on port 3000 via PM2
- **Nginx**: Reverse proxy on port 80
- **SSL**: Configure Let's Encrypt for HTTPS

### Monitoring

- PM2 process monitoring
- Nginx access/error logs
- Health check endpoint: `/health`

### Troubleshooting

**App not starting:**
```bash
pm2 logs webapp
pm2 restart webapp
```

**Nginx issues:**
```bash
sudo nginx -t
sudo systemctl reload nginx
sudo tail -f /var/log/nginx/error.log
```

**Build failures:**
- Check GitHub Actions logs
- Verify environment variables
- Ensure Node.js version compatibility

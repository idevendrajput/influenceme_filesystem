# 🚀 Filesystem Microservice - Deployment Guide

## Quick Start (Development)

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Start development server with auto-reload
npm run dev

# Or build and start production
npm run build && npm start
```

The service will start on `http://localhost:8081`

---

## Production Deployment with PM2

### 1. Build the project

```bash
npm run build
```

### 2. Configure environment

Update `.env` for production:

```env
NODE_ENV=production
PORT=8081
BASE_URL=https://files.influence-me.in
UPLOAD_DIR=/opt/uploads
API_KEYS=pahalfincorp:your_secure_key,influenceme:your_secure_key
```

### 3. Start with PM2

```bash
# Install PM2 globally if not installed
npm install -g pm2

# Start the service
pm2 start dist/server.js --name filesystem

# Save PM2 process list
pm2 save

# Setup PM2 to start on system boot
pm2 startup

# Monitor the service
pm2 logs filesystem
pm2 monit
```

### PM2 Commands

```bash
# Restart
pm2 restart filesystem

# Stop
pm2 stop filesystem

# Delete
pm2 delete filesystem

# View logs
pm2 logs filesystem --lines 100

# Monitor
pm2 monit
```

---

## Nginx Configuration

Create `/etc/nginx/sites-available/filesystem`:

```nginx
server {
    listen 80;
    server_name files.influence-me.in;

    # Maximum upload size
    client_max_body_size 500M;
    client_body_timeout 300s;
    proxy_connect_timeout 300s;
    proxy_send_timeout 300s;
    proxy_read_timeout 300s;

    location / {
        proxy_pass http://localhost:8081;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Optional: Serve static files directly (better performance)
    location /uploads/ {
        alias /opt/uploads/;
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header Access-Control-Allow-Origin "*";
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/filesystem /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## SSL with Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d files.influence-me.in

# Auto-renewal is configured automatically
# Test renewal
sudo certbot renew --dry-run
```

---

## File Structure

```
filesystem_microservice/
├── src/                    # TypeScript source files
│   ├── config/
│   │   └── config.ts      # Configuration
│   ├── middleware/
│   │   ├── auth.ts        # API key validation
│   │   └── errorHandler.ts
│   ├── services/
│   │   ├── fileStorage.ts
│   │   ├── fileValidation.ts
│   │   └── imageOptimization.ts
│   ├── controllers/
│   │   └── fileController.ts
│   ├── routes/
│   │   └── fileRoutes.ts
│   ├── types/
│   │   └── index.ts       # TypeScript types
│   └── server.ts          # Main entry point
├── dist/                   # Compiled JavaScript (generated)
├── uploads/                # File storage directory
├── .env                    # Environment variables
├── package.json
├── tsconfig.json
└── README.md
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 8081 |
| `NODE_ENV` | Environment (development/production) | development |
| `UPLOAD_DIR` | Upload directory path | uploads |
| `BASE_URL` | Base URL for file access | http://localhost:8081 |
| `MAX_IMAGE_SIZE` | Max image size (bytes) | 10485760 (10MB) |
| `MAX_DOCUMENT_SIZE` | Max document size (bytes) | 20971520 (20MB) |
| `MAX_VIDEO_SIZE` | Max video size (bytes) | 524288000 (500MB) |
| `IMAGE_OPTIMIZATION_ENABLED` | Enable image optimization | true |
| `IMAGE_OPTIMIZATION_QUALITY` | Image quality (1-100) | 85 |
| `API_KEYS` | Project API keys (comma-separated) | - |
| `CORS_ORIGINS` | Allowed CORS origins | * |

---

## Monitoring & Logs

### PM2 Monitoring

```bash
# Real-time monitoring
pm2 monit

# Logs
pm2 logs filesystem --lines 200

# Status
pm2 status
```

### Disk Usage

```bash
# Check upload directory size
du -sh /opt/uploads

# Check by project
du -sh /opt/uploads/*
```

---

## Backup Strategy

### Automated Backup Script

Create `/opt/scripts/backup-files.sh`:

```bash
#!/bin/bash
BACKUP_DIR="/opt/backups/filesystem"
UPLOAD_DIR="/opt/uploads"
DATE=$(date +%Y-%m-%d)

mkdir -p $BACKUP_DIR
tar -czf $BACKUP_DIR/uploads-$DATE.tar.gz $UPLOAD_DIR

# Keep only last 7 days
find $BACKUP_DIR -name "uploads-*.tar.gz" -mtime +7 -delete
```

Add to crontab:

```bash
# Backup daily at 2 AM
0 2 * * * /opt/scripts/backup-files.sh
```

---

## Troubleshooting

### Service won't start

```bash
# Check logs
pm2 logs filesystem --lines 50

# Check if port is in use
sudo lsof -i :8081

# Rebuild
npm run build
```

### Upload fails

1. Check disk space: `df -h`
2. Check upload directory permissions: `ls -la /opt/uploads`
3. Check file size limits in `.env`
4. Check Nginx client_max_body_size

### Image optimization fails

```bash
# Reinstall sharp
npm uninstall sharp
npm install sharp --force
```

---

## Security Checklist

- ✅ Use strong API keys
- ✅ Enable HTTPS (SSL)
- ✅ Keep Node.js updated
- ✅ Regular dependency updates (`npm audit`)
- ✅ Limit upload file sizes
- ✅ Restrict CORS origins in production
- ✅ Regular backups
- ✅ Monitor disk usage
- ✅ Use firewall (UFW)

---

## Performance Tips

1. **Enable Nginx static file serving** - Serve uploads directly from Nginx
2. **Use CDN** - Put CloudFlare or similar in front
3. **Optimize images** - Keep IMAGE_OPTIMIZATION_ENABLED=true
4. **Monitor PM2** - Use PM2 Plus for advanced monitoring
5. **Log rotation** - Configure PM2 log rotation

---

## Health Check Endpoint

```bash
curl http://localhost:8081/api/health
```

Expected response:
```json
{
  "status": "UP",
  "service": "file-storage-service",
  "timestamp": 1706178600000
}
```

---

## Upgrading

```bash
# Stop service
pm2 stop filesystem

# Pull latest code
git pull origin main

# Install dependencies
npm install

# Rebuild
npm run build

# Restart
pm2 restart filesystem
```

---

## Support

For issues, check:
1. PM2 logs: `pm2 logs filesystem`
2. Nginx logs: `/var/log/nginx/error.log`
3. System logs: `journalctl -u pm2-*`


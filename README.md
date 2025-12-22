# 📦 Filesystem Microservice (Node.js/TypeScript)

A standalone, reusable file storage service for all your applications. Built with Node.js, TypeScript, Express, and Sharp for image optimization.

## 🚀 Features

- ✅ **Upload files** with automatic optimization (images)
- ✅ **Download files** via public URLs (no authentication)
- ✅ **Delete files** with API key authentication
- ✅ **Replace files** maintaining the same URL
- ✅ **List files** by project and folder
- ✅ **Auto-compress images** (saves 50-70% storage)
- ✅ **Project-based organization** with custom folders
- ✅ **API key authentication** for write operations
- ✅ **No database dependency** (stateless, lightweight)
- ✅ **Configurable via environment variables**
- ✅ **File size validation** (Image: 10MB, Document: 20MB, Video: 500MB)
- ✅ **Built with Express & Sharp**
- ✅ **Wasabi S3 integration** for cloud storage
- ✅ **Memory-efficient streaming** for large files
- ✅ **Presigned URL support** for direct S3 access

---

## 📁 File Organization

Files are stored in Wasabi S3 with the following structure:

```
bucket/
├── projectId/
│   ├── folder/
│   │   ├── fileId.extension
│   │   └── ...
│   └── ...
└── ...
```

Example:
```
jivbook-files/
├── jivbook/
│   ├── profile_images/
│   │   ├── abc-123-def-456.jpg
│   │   └── def-456-ghi-789.png
│   ├── documents/
│   │   └── doc-123-456.pdf
│   └── videos/
│       └── vid-789-012.mp4
└── ...
```

---

## 🔧 Installation

```bash
# Navigate to the project directory
cd /Users/devendrasingh/WebstormProjects/influenceme-new/file-storage-service-nodejs

# Install dependencies
npm install

# Copy and configure environment variables
cp .env.example .env
# Edit .env and set your configuration

# Start the server
npm start

# Or use nodemon for development
npm run dev
```

---

## ⚙️ Configuration (.env)

```env
# Server Configuration
PORT=8081
NODE_ENV=development

# Storage Configuration
UPLOAD_DIR=uploads  # Not used with S3, kept for compatibility
BASE_URL=http://localhost:8081

# Wasabi S3 Configuration
WASABI_ACCESS_KEY=R0TR041FP6FI37KT76P8
WASABI_SECRET_KEY=cCKETIgvzZ6CGRvARmJ7BsqOtrCcWNbTAbgevTwz
WASABI_BUCKET=jivbook-files
WASABI_REGION=us-east-1
WASABI_ENDPOINT=https://s3.wasabisys.com
WASABI_USE_PRESIGNED_URLS=false  # Set to true for direct S3 downloads (more efficient)

# File Size Limits (in bytes)
MAX_IMAGE_SIZE=10485760        # 10 MB
MAX_DOCUMENT_SIZE=20971520     # 20 MB
MAX_VIDEO_SIZE=524288000       # 500 MB

# Image Optimization
IMAGE_OPTIMIZATION_ENABLED=true
IMAGE_OPTIMIZATION_QUALITY=85
IMAGE_MAX_WIDTH=1920
IMAGE_MAX_HEIGHT=1920

# Security - API Keys (comma-separated)
# Format: projectId:apiKey
API_KEYS=influenceme:influence_key

# Allowed File Types
ALLOWED_IMAGE_TYPES=jpg,jpeg,png,webp,gif
ALLOWED_DOCUMENT_TYPES=pdf,doc,docx,xls,xlsx
ALLOWED_VIDEO_TYPES=mp4,avi,mov,mkv

# CORS Configuration
CORS_ORIGINS=*
```

---

## 🌐 API Endpoints

### 1. **Upload Single File**

**Endpoint:** `POST /api/upload`

**Headers:**
```
X-API-Key: your_api_key
X-Project-Id: your_project_id
Content-Type: multipart/form-data
```

**Parameters:**
- `file` (file) - The file to upload
- `folder` (string) - Folder name (e.g., "profile_images", "documents")

**Example (cURL):**
```bash
curl -X POST http://localhost:8081/api/upload \
  -H "X-API-Key: jivbook_key" \
  -H "X-Project-Id: influenceme" \
  -F "file=@/path/to/image.jpg" \
  -F "folder=profile_images"
```

**Response:**
```json
{
  "success": true,
  "message": "File uploaded successfully",
  "data": {
    "fileId": "abc-123-def-456",
    "url": "http://localhost:8081/api/file/influenceme/profile_images/abc-123-def-456.jpg",
    "directUrl": "http://localhost:8081/uploads/influenceme/profile_images/abc-123-def-456.jpg",
    "fileName": "abc-123-def-456.jpg",
    "originalFileName": "image.jpg",
    "fileSize": 245678,
    "mimeType": "image/jpeg",
    "fileType": "IMAGE",
    "projectId": "influenceme",
    "folder": "profile_images",
    "uploadedAt": "2025-01-25T10:30:00.000Z",
    "optimized": true
  }
}
```

---

### 2. **Upload Multiple Files**

**Endpoint:** `POST /api/upload/multiple`

**Headers:**
```
X-API-Key: your_api_key
X-Project-Id: your_project_id
Content-Type: multipart/form-data
```

**Parameters:**
- `files` (file[]) - Array of files
- `folder` (string) - Folder name

**Example (cURL):**
```bash
curl -X POST http://localhost:8081/api/upload/multiple \
  -H "X-API-Key: jivbook_key" \
  -H "X-Project-Id: influenceme" \
  -F "files=@/path/to/image1.jpg" \
  -F "files=@/path/to/image2.jpg" \
  -F "folder=documents"
```

---

### 3. **Download File (Public - No Auth)**

**Endpoint:** `GET /api/file/{projectId}/{folder}/{fileName}`

**Example:**
```
http://localhost:8081/api/file/influenceme/profile_images/abc-123-def-456.jpg
```

**Note:** This is a **public URL**. Anyone with the URL can access the file.

---

### 4. **Delete File**

**Endpoint:** `DELETE /api/file/delete`

**Headers:**
```
X-API-Key: your_api_key
X-Project-Id: your_project_id
```

**Parameters:**
- `folder` (string) - Folder name
- `fileName` (string) - File name to delete

**Example (cURL):**
```bash
curl -X DELETE "http://localhost:8081/api/file/delete?folder=profile_images&fileName=abc-123-def-456.jpg" \
  -H "X-API-Key: jivbook_key" \
  -H "X-Project-Id: influenceme"
```

---

### 5. **Replace File**

**Endpoint:** `PUT /api/file/replace`

**Headers:**
```
X-API-Key: your_api_key
X-Project-Id: your_project_id
Content-Type: multipart/form-data
```

**Parameters:**
- `file` (file) - New file
- `folder` (string) - Folder name
- `oldFileName` (string) - Existing file name to replace

**Example (cURL):**
```bash
curl -X PUT http://localhost:8081/api/file/replace \
  -H "X-API-Key: jivbook_key" \
  -H "X-Project-Id: influenceme" \
  -F "file=@/path/to/new_image.jpg" \
  -F "folder=profile_images" \
  -F "oldFileName=abc-123-def-456.jpg"
```

---

### 6. **List Files**

**Endpoint:** `GET /api/files`

**Headers:**
```
X-API-Key: your_api_key
X-Project-Id: your_project_id
```

**Parameters (Optional):**
- `folder` (string) - Filter by folder

**Example (cURL):**
```bash
curl -X GET "http://localhost:8081/api/files?folder=profile_images" \
  -H "X-API-Key: jivbook_key" \
  -H "X-Project-Id: influenceme"
```

**Response:**
```json
{
  "success": true,
  "message": "Files retrieved successfully",
  "data": {
    "files": [
      {
        "fileName": "abc-123-def-456.jpg",
        "fileSize": 245678,
        "mimeType": "image/jpeg",
        "url": "http://localhost:8081/api/file/influenceme/profile_images/abc-123-def-456.jpg",
        "projectId": "influenceme",
        "folder": "profile_images",
        "lastModified": "2025-01-25T10:30:00.000Z"
      }
    ],
    "totalFiles": 1,
    "totalSize": 245678
  }
}
```

---

### 7. **Health Check**

**Endpoint:** `GET /api/health`

**Response:**
```json
{
  "status": "UP",
  "service": "file-storage-service",
  "timestamp": 1706178600000
}
```

---

## 🖼️ Image Optimization

Images are automatically optimized on upload when `IMAGE_OPTIMIZATION_ENABLED=true`:

- **Resize:** Max 1920x1920px (maintains aspect ratio)
- **Compress:** 85% quality (configurable)
- **Savings:** 50-70% reduction in file size
- **Format support:** JPEG, PNG, WebP

**Before:**
```
original_image.jpg → 2.5 MB
```

**After:**
```
optimized_image.jpg → 400 KB (saved 84%)
```

---

## 🔐 Security

### API Key Format

In `.env`:
```env
API_KEYS=project1:key1,project2:key2,project3:key3
```

### Adding New Projects

Just add to the comma-separated list:
```env
API_KEYS=influenceme:influence_key,mynewproject:mynew_key
```

---

## 📊 File Size Limits

| File Type | Max Size | Allowed Extensions |
|-----------|----------|-------------------|
| **Images** | 10 MB | jpg, jpeg, png, webp, gif |
| **Documents** | 20 MB | pdf, doc, docx, xls, xlsx |
| **Videos** | 500 MB | mp4, avi, mov, mkv |

---

## 🚀 Deployment

### Production Configuration

1. Update `.env`:
```env
NODE_ENV=production
BASE_URL=https://files.your domain.com
API_KEYS=your_project:your_secure_key
```

2. Run with PM2:
```bash
pm2 start src/server.js --name filesystem
pm2 save
pm2 startup
```

### Nginx Configuration

```nginx
server {
    listen 80;
    server_name files.yourdomain.com;

    client_max_body_size 500M;

    location / {
        proxy_pass http://localhost:8081;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Optional: Serve static files directly
    location /uploads/ {
        alias /path/to/uploads/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### SSL (Let's Encrypt)

```bash
sudo certbot --nginx -d files.yourdomain.com
```

---

## 📝 Dependencies

- **express** - Web framework
- **multer** - File upload handling
- **sharp** - Image optimization
- **uuid** - Generate unique file IDs
- **cors** - CORS middleware
- **dotenv** - Environment variables
- **morgan** - HTTP request logger
- **mime-types** - MIME type detection

---

## ⚙️ Troubleshooting

### Issue: "File size exceeds limit"

**Solution:** Increase limits in `.env`:
```env
MAX_IMAGE_SIZE=20971520  # 20MB
MAX_VIDEO_SIZE=1048576000  # 1GB
```

### Issue: "Unauthorized" error

**Solution:** Check API key and project ID in `.env`:
```env
API_KEYS=your_project:your_actual_key
```

And make sure headers match:
```
X-API-Key: your_actual_key
X-Project-Id: your_project
```

### Issue: Sharp installation fails

**Solution:** Install build tools:
```bash
# macOS
xcode-select --install

# Ubuntu/Debian
sudo apt-get install build-essential

# Then reinstall sharp
npm install sharp --force
```

---

## 📝 License

MIT License - Use freely in your projects!

---

## 🤝 Support

For issues or questions, create an issue on GitHub.

---

**Happy file storing! 📦🚀**


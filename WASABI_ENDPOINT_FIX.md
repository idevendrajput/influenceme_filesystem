# Wasabi S3 Endpoint Configuration Fix

## Problem
Error: "The bucket you are attempting to access must be addressed using the specified endpoint. Please send all future requests to this endpoint."

## Solution

Wasabi requires **region-specific endpoints**. The generic endpoint `https://s3.wasabisys.com` will not work.

### Fixed Configuration

The endpoint has been updated to use region-specific format:
- **Format:** `https://s3.{region}.wasabisys.com`
- **Default:** `https://s3.ap-southeast-1.wasabisys.com` (for `ap-southeast-1` region)

### How to Find Your Bucket's Region

1. **Log in to Wasabi Console:** https://console.wasabi.com
2. **Navigate to:** Buckets → Your Bucket Name
3. **Check the region** where the bucket was created
4. **Use the corresponding endpoint:**

| Region | Endpoint |
|--------|-----------|
| `us-east-1` | `https://s3.us-east-1.wasabisys.com` |
| `us-east-2` | `https://s3.us-east-2.wasabisys.com` |
| `us-west-1` | `https://s3.us-west-1.wasabisys.com` |
| `eu-central-1` | `https://s3.eu-central-1.wasabisys.com` |
| `eu-west-1` | `https://s3.eu-west-1.wasabisys.com` |
| `ap-southeast-1` | `https://s3.ap-southeast-1.wasabisys.com` |
| `ap-northeast-1` | `https://s3.ap-northeast-1.wasabisys.com` |

### Environment Variables

Update your `.env` file or environment variables:

```env
# Wasabi S3 Configuration
WASABI_ACCESS_KEY=R0TR041FP6FI37KT76P8
WASABI_SECRET_KEY=cCKETIgvzZ6CGRvARmJ7BsqOtrCcWNbTAbgevTwz
WASABI_BUCKET=jivbook-files
WASABI_REGION=ap-southeast-1  # Change this to match your bucket's region
WASABI_ENDPOINT=https://s3.ap-southeast-1.wasabisys.com  # Change this to match your region
```

### Important Notes

1. **Region and Endpoint Must Match:** The `WASABI_REGION` and `WASABI_ENDPOINT` must correspond to the same region where your bucket was created.

2. **Bucket Name:** Make sure `WASABI_BUCKET` matches the exact name of your bucket in Wasabi.

3. **If Endpoint Not Provided:** The system will automatically construct the endpoint from the region:
   - If `WASABI_REGION=ap-southeast-1`, endpoint becomes `https://s3.ap-southeast-1.wasabisys.com`

### Testing

After updating the configuration:

1. **Restart the filesystem service:**
   ```bash
   pm2 restart filesystem
   # or
   npm run dev
   ```

2. **Check the logs** - You should see:
   ```
   ☁️  Wasabi S3 Configuration:
      Region: ap-southeast-1
      Endpoint: https://s3.ap-southeast-1.wasabisys.com
      Bucket: jivbook-files
   ```

3. **Test upload** - Try uploading a file and verify it works.

### Common Issues

#### Issue: Still getting endpoint error
**Solution:** 
- Verify the bucket exists in the specified region
- Check the bucket name is correct (case-sensitive)
- Ensure credentials have access to the bucket

#### Issue: Bucket in different region
**Solution:**
- Either update `WASABI_REGION` and `WASABI_ENDPOINT` to match the bucket's region
- Or create a new bucket in the desired region

#### Issue: Access denied
**Solution:**
- Verify access key and secret key are correct
- Check bucket permissions in Wasabi console
- Ensure the IAM user has `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` permissions

### Verification

To verify your configuration is correct:

1. Check Wasabi console → Your bucket → Properties → Region
2. Match that region with the endpoint format above
3. Update environment variables accordingly
4. Restart the service

---

**Last Updated:** December 21, 2025


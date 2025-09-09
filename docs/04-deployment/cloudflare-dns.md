# Cloudflare DNS with GCP Load Balancer Setup

## Overview

This guide explains how to use Cloudflare DNS (where the domain is registered) with Google Cloud Platform Load Balancers. This configuration provides:

- **Cloudflare benefits**: DDoS protection, CDN, WAF, SSL certificates
- **GCP benefits**: Scalable load balancing, Cloud Run integration
- **Simplified setup**: No need to change nameservers

## Architecture

```
User → Cloudflare DNS → Cloudflare Proxy → GCP Load Balancer → Cloud Run
                    ↓
              Cloudflare SSL
```

## Setup Steps

### Step 1: Create GCP Infrastructure

```bash
# Authenticate with GCP
gcloud auth login
gcloud config set project workflow-app

# Enable required APIs
gcloud services enable compute.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable artifactregistry.googleapis.com

# Initialize Terraform
cd infrastructure/terraform/main
terraform init

# Create Load Balancer IPs first
terraform apply -var="project_id=workflow-app" \
  -var="environment=dev" \
  -target=google_compute_global_address.web_lb_ip \
  -target=google_compute_global_address.api_lb_ip

# Get the IP addresses
terraform output web_lb_ip
terraform output api_lb_ip
```

### Step 2: Configure Cloudflare DNS

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Select `workflow-app.app` domain
3. Navigate to **DNS** → **Records**
4. Add the following records:

#### A Records
| Type | Name | IPv4 address | Proxy status | TTL |
|------|------|--------------|--------------|-----|
| A | @ | [WEB_LB_IP] | Proxied | Auto |
| A | api | [API_LB_IP] | Proxied | Auto |

#### CNAME Records
| Type | Name | Target | Proxy status | TTL |
|------|------|--------|--------------|-----|
| CNAME | www | workflow-app.app | Proxied | Auto |
| CNAME | assets | storage.googleapis.com | DNS only | Auto |

### Step 3: Configure Cloudflare SSL/TLS

1. Go to **SSL/TLS** → **Overview**
2. Set encryption mode to **Full**
   - Note: We use "Full" not "Full (strict)" because GCP Load Balancer uses HTTP
3. Go to **SSL/TLS** → **Edge Certificates**
   - Enable "Always Use HTTPS"
   - Enable "Automatic HTTPS Rewrites"
   - Set Minimum TLS Version to 1.2

### Step 4: Add Cloudflare Page Rules

1. Go to **Rules** → **Page Rules**
2. Create these rules:

**Rule 1: Force HTTPS**
- URL: `http://*workflow-app.app/*`
- Setting: Always Use HTTPS

**Rule 2: WWW to Non-WWW Redirect**
- URL: `www.workflow-app.app/*`
- Setting: Forwarding URL (301 Permanent Redirect)
- Destination: `https://workflow-app.app/$1`

### Step 5: Deploy Complete Infrastructure

```bash
# Deploy all resources
terraform apply -var="project_id=workflow-app" \
  -var="environment=dev"

# This will create:
# - Load Balancers with HTTP endpoints
# - Cloud Run services
# - GCS bucket for static assets
# - Backend configurations
```

### Step 6: Configure CORS for GCS

Create `cors-config.json`:
```json
[
  {
    "origin": ["https://workflow-app.app", "https://www.workflow-app.app", "https://assets.workflow-app.app"],
    "method": ["GET", "HEAD", "OPTIONS"],
    "responseHeader": ["*"],
    "maxAgeSeconds": 3600
  }
]
```

Apply CORS configuration:
```bash
# Get bucket name from Terraform
BUCKET_NAME=$(terraform output -raw static_assets_bucket | sed 's|gs://||')

# Apply CORS
gsutil cors set cors-config.json gs://${BUCKET_NAME}
```

## Verification

### Check DNS Resolution
```bash
# Check A records
dig workflow-app.app @1.1.1.1
dig api.workflow-app.app @1.1.1.1

# Check CNAME records
dig www.workflow-app.app @1.1.1.1
dig assets.workflow-app.app @1.1.1.1
```

### Test HTTPS
```bash
# Test main domain
curl -I https://workflow-app.app

# Test API
curl -I https://api.workflow-app.app

# Test redirect
curl -I https://www.workflow-app.app
```

### Check SSL Certificate
```bash
# View Cloudflare SSL certificate
openssl s_client -connect workflow-app.app:443 -servername workflow-app.app </dev/null
```

## Benefits of This Setup

1. **No SSL Certificate Management**: Cloudflare provides and auto-renews SSL certificates
2. **Instant SSL**: No waiting for Google-managed certificates to provision
3. **Additional Security**: Cloudflare WAF, DDoS protection, bot management
4. **Edge Caching**: Cloudflare CDN for static assets
5. **Flexible Rules**: Page rules, workers, custom caching
6. **Simple Configuration**: No nameserver changes needed

## Troubleshooting

### Issue: 521 Error (Web server is down)
- Check if Cloud Run services are deployed
- Verify Load Balancer is created and healthy
- Check Cloud Run logs: `gcloud run logs read --service=workflow-app-web-ssr-dev`

### Issue: 523 Error (Origin is unreachable)
- Verify IP addresses are correct in Cloudflare
- Check GCP firewall rules allow HTTP traffic
- Ensure Load Balancer forwarding rules are active

### Issue: SSL errors
- Ensure Cloudflare SSL mode is set to "Full" (not "Full strict")
- Check that Cloudflare proxy is enabled (orange cloud)

### Issue: CORS errors on assets
- Verify assets.workflow-app.app is NOT proxied (grey cloud)
- Check GCS bucket CORS configuration
- Ensure bucket is publicly accessible

## Next Steps

1. Deploy Web SSR application to Cloud Run
2. Deploy API to Cloud Run
3. Upload static assets to GCS
4. Configure monitoring and alerts
5. Set up Cloudflare security features (WAF rules, rate limiting)

## Cost Optimization

- Cloudflare Free plan includes SSL and basic features
- GCP Load Balancer charges per rule and data processed
- Consider using Cloud CDN for assets if Cloudflare caching isn't sufficient
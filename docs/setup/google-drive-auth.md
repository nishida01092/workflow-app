# Google Drive Authentication Setup (BYOK Model)

This guide explains how to set up Google Drive authentication for Workflow App using the BYOK (Bring Your Own Key) model.

## Overview

Workflow App follows the **BYOK (Bring Your Own Key) principle**, which means:
- Each user provides their own Google Cloud credentials
- No shared or server-wide authentication
- Complete data isolation between users
- Users maintain full control over their data access

## Authentication Methods

### 1. OAuth2 (Recommended for Individual Users)

Best for personal Google accounts with full access to your Drive.

**Setup Steps:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing one
3. Enable Google Drive API:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Drive API"
   - Click "Enable"
4. Create OAuth2 credentials:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth client ID"
   - Configure OAuth consent screen if prompted
   - Select "Web application" as application type
   - Add authorized redirect URI: `http://localhost:3100/api/v1/workflow-execution/oauth2/callback`
   - Save the Client ID and Client Secret
5. In Workflow App:
   - Navigate to Settings > Credentials Management
   - Select "Google Drive" service
   - Choose "OAuth2" authentication type
   - Enter your Client ID and Client Secret
   - You'll also need to obtain a Refresh Token through the OAuth flow

### 2. Service Account (For Organizations)

Best for server-to-server authentication without user interaction.

**Setup Steps:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create or select a project
3. Enable Google Drive API (same as OAuth2 step 3)
4. Create Service Account:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "Service account"
   - Fill in service account details
   - Grant appropriate roles (e.g., "Editor")
   - Create and download JSON key file
5. Share Google Drive folder with service account:
   - Find the service account email (ends with @...iam.gserviceaccount.com)
   - Share your Google Drive folder with this email address
6. In Workflow App:
   - Navigate to Settings > Credentials Management
   - Select "Google Drive" service
   - Choose "Service Account" authentication type
   - Paste the entire JSON key file content
   - Optionally add a default folder ID

### 3. API Key (Limited Use)

API Keys provide limited access and are not recommended for production use.

**Setup Steps:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Enable Google Drive API
3. Create API Key:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API key"
   - Restrict the key to Google Drive API
4. In Workflow App:
   - Navigate to Settings > Credentials Management
   - Select "Google Drive" service
   - Choose "API Key" authentication type
   - Enter your API key

## Managing Credentials in Workflow App

### Adding Credentials
1. Click the Settings icon (⚙️) in the workflow editor
2. Select "認証情報管理" (Credentials Management)
3. Click "認証情報を追加" (Add Credentials)
4. Select Google Drive and your preferred authentication method
5. Enter your credentials
6. Click "保存" (Save)

### Testing Credentials
- Click the "検証" (Validate) button next to your credentials
- This will test the connection to Google Drive

### Security Notes
- Credentials are encrypted before storage
- Each user's credentials are isolated
- Never share your credentials with others
- Credentials are only used for your workflows

## Troubleshooting

### Common Issues

1. **"No Google Drive credentials found"**
   - Ensure you've added credentials in Settings
   - Check that credentials are marked as "Active"

2. **"Authentication failed"**
   - Verify your Client ID and Client Secret are correct
   - For Service Accounts, ensure the JSON is valid
   - Check that Google Drive API is enabled in your project

3. **"Permission denied"**
   - For Service Accounts, ensure you've shared the folder with the service account email
   - For OAuth2, ensure you've granted necessary permissions during consent

## Benefits of BYOK Model

1. **Data Privacy**: Your data never passes through shared credentials
2. **Security**: You control who has access to your Google Drive
3. **Compliance**: Meets data residency and compliance requirements
4. **Flexibility**: Use different credentials for different workflows
5. **Cost Control**: API usage is tracked under your own Google Cloud project

## Support

For additional help with Google Drive authentication, please refer to:
- [Google Drive API Documentation](https://developers.google.com/drive/api/v3/about-sdk)
- [Google Cloud Console](https://console.cloud.google.com)
- Workflow App Support (create an issue on GitHub)
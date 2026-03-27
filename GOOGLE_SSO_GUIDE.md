# Google SSO Configuration Guide

This document explains how to integrate Google OAuth 2.0 with the Redis Audit Panel to secure your organization's access.

## 📋 Prerequisites

1.  A [Google Cloud Console](https://console.cloud.google.com/) account.
2.  Access to your organization's domain-wide settings.

## 🔧 Step 1: Configure Google Cloud Console

1.  **Create a New Project** or select an existing one.
2.  Navigate to **APIs & Services** > **OAuth consent screen**:
    *   **User Type**: `Internal` (recommended for organizations).
    *   **App Information**: `Redis Audit Panel`.
    *   **Scopes**: `openid`, `email`, `profile`.
3.  Navigate to **Credentials** > **Create Credentials** > **OAuth 2.0 Client ID**:
    *   **Application Type**: `Web application`.
    *   **Name**: `Redis Panel Production`.
    *   **Authorized JavaScript origins**:
        ```
        https://yourdomain.com
        http://localhost:8000
        http://localhost:5173
        ```
    *   **Authorized redirect URIs**: (Not needed for this implementation).
4.  **Copy your Client ID**: You'll need this in the next steps (e.g., `123-abc.apps.googleusercontent.com`).

## ⚙️ Step 2: Configure Environment Variables

Update your `.env` or CI/CD secrets with these values:

*   `GOOGLE_CLIENT_ID`: Your Google OAuth Client ID.
*   `GOOGLE_ALLOWED_DOMAIN`: The only email domain allowed to sign in (e.g., `yourcompany.com`).

## 🚢 Step 3: Deployment

### CI/CD (GitHub Actions)
If using the provided Docker workflows, ensure you set `GOOGLE_CLIENT_ID` as a secret. The build process will inject this during the frontend build phase.

### Local Development
1.  Add the variables to `.env`.
2.  Run `docker-compose up --build`.

## 🔐 Security Details

### Domain Restriction
The backend validates every token from Google to ensure the email address matches `GOOGLE_ALLOWED_DOMAIN`. Non-matching domains (like `@gmail.com`) receive a `403 Forbidden` error.

### Access Levels (RBAC)
New users are automatically created with the `support_readonly` role by default. Admins can adjust permissions via the Django Admin panel:

1.  Log into `/admin/`.
2.  Select the user.
3.  Update the **Role** field:
    *   `admin`: Total system control.
    *   `support_write`: Can view and edit keys.
    *   `support_readonly`: View-only access.

## 🛠 Troubleshooting

**Error: "Google configuration not available"**
- The backend failed to find the `GOOGLE_CLIENT_ID` environment variable.

**Error: "Domain not authorized for SSO login"**
- The email domain used for login doesn't match the configured `GOOGLE_ALLOWED_DOMAIN`.

**Google login button doesn't appear**
- Verify that the frontend was built with the `Client ID` properly injected during construction.

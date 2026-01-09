# Google Sheets Setup Guide

## Overview

The Prompt Builder saves prompts and features directly to a Google Sheet. This guide will help you set up the integration using Google Apps Script (the simplest method).

## Prerequisites

- A Google Account
- A Google Sheet to store prompts
- Basic access to Google Drive

## Method 1: Using Google Apps Script (Recommended - Easiest)

This method uses a Google Apps Script as a webhook to save data to your sheet. No authentication keys needed!

### Step 1: Create Your Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Click "Create new spreadsheet"
3. Name it "Prompt Archive" (or your preferred name)
4. Copy the **Sheet ID** from the URL: `https://docs.google.com/spreadsheets/d/**[SHEET_ID]**/edit`
   - Save this ID, you'll need it later

### Step 2: Set Up Your Sheet Headers

1. In your new sheet, add these column headers in row 1:
   - A1: `Timestamp`
   - B1: `Prompt`
   - C1: `Feature Count`
   - D1: `Features`
   - E1: `Conversation Length`

2. Make sure your sheet is named `Prompts` (or adjust the Apps Script code accordingly)

### Step 3: Create a Google Apps Script

1. In your Google Sheet, click **Extensions** → **Apps Script**
2. Delete the default code and paste this:

```javascript
function doPost(e) {
  try {
    // Parse the incoming JSON payload
    const payload = JSON.parse(e.postData.contents);
    
    // Get the active spreadsheet and sheet named "Prompts"
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Prompts");
    
    if (!sheet) {
      return ContentService.createTextOutput(
        JSON.stringify({
          success: false,
          error: "Sheet named 'Prompts' not found"
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Append the data as a new row
    sheet.appendRow([
      payload.timestamp,
      payload.prompt,
      payload.featureCount,
      payload.features.join(", "),
      payload.conversation
    ]);
    
    // Get the spreadsheet ID for the response
    const spreadsheetId = SpreadsheetApp.getActiveSpreadsheet().getId();
    const sheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
    
    return ContentService.createTextOutput(
      JSON.stringify({
        success: true,
        sheetUrl: sheetUrl
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({
        success: false,
        error: error.toString()
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
```

3. Click **Save** and name the project (e.g., "Prompt Saver")

### Step 4: Deploy as a Web App

1. Click **Deploy** (top right) → **New Deployment**
2. Select **Type**: "Web app"
3. Fill in the deployment details:
   - **Execute as**: Your Google Account
   - **Who has access**: "Anyone" (allows external requests)
4. Click **Deploy**
5. You'll see a dialog with a URL like: `https://script.google.com/macros/d/[DEPLOYMENT_ID]/useTrigger`
   - **Copy this entire URL** - this is your webhook URL

### Step 5: Configure Your .env.local

1. Open `.env.local` in the project
2. Add/update these values:

```
GOOGLE_APPS_SCRIPT_WEBHOOK_URL=https://script.google.com/macros/d/[DEPLOYMENT_ID]/useTrigger
GOOGLE_SHEET_ID=[YOUR_SHEET_ID]
```

Replace:
- `[DEPLOYMENT_ID]` with the ID from step 4
- `[YOUR_SHEET_ID]` with the sheet ID from step 1

### Step 6: Test

1. Start the dev server: `npm run dev`
2. Build a prompt and click "Save Prompt"
3. Check your Google Sheet - the data should appear!

## Troubleshooting

### Webhook URL not working
- Make sure the deployment is set to "Anyone" for access
- Check that the Apps Script code is exactly as provided
- Verify the webhook URL is correctly copied in `.env.local`

### Data not appearing in sheet
- Confirm the sheet is named exactly "Prompts"
- Check that column headers are in row 1
- Look at the Apps Script execution logs (click Executions tab in Apps Script)

### Sheet not found error
- Make sure your sheet tab is named "Prompts"
- You can rename a sheet by right-clicking the tab

## Method 2: Using Service Account (Advanced)

If you prefer using service account credentials (OAuth2):

### Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top
3. Click "NEW PROJECT"
4. Enter a project name (e.g., "Prompt Builder")
5. Click "CREATE"

### Step 2: Enable Google Sheets API

1. In the Google Cloud Console, go to **APIs & Services** → **Library**
2. Search for "Google Sheets API"
3. Click on it
4. Click "ENABLE"

### Step 3: Create a Service Account

1. Go to **APIs & Services** → **Credentials**
2. Click "Create Credentials" → "Service Account"
3. Fill in the service account name
4. Click "Create and Continue"
5. Grant the service account the "Editor" role
6. Click "Continue" → "Done"
7. Click on the service account
8. Go to the "Keys" tab
9. Click "Add Key" → "Create new key"
10. Choose "JSON" format
11. Click "Create" - a JSON file will download

### Step 4: Set Up Your Sheet

1. Create a new Google Sheet
2. Copy the Sheet ID from the URL
3. Share the sheet with the service account email (found in the JSON)
4. Add headers: Timestamp, Prompt, Feature Count, Features, Conversation Length

### Step 5: Configure Environment

1. Open `.env.local`
2. Add:
```
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...paste the entire JSON...}
GOOGLE_SHEET_ID=YOUR_SHEET_ID
```

**Note:** This requires internet access from your server to authenticate with Google.

## Common Issues

### "GOOGLE_APPS_SCRIPT_WEBHOOK_URL not configured" message
- This means you haven't set the webhook URL in `.env.local`
- The app will work in development mode, but data won't be saved
- Follow Step 5 above to configure it

### Deployment creates but webhook fails
- Check the Apps Script execution logs for errors
- Make sure the sheet is shared/accessible
- Verify the sheet name is exactly "Prompts"

## Features Saved

Each prompt save includes:
- **Timestamp**: When the prompt was saved
- **Prompt**: The generated SRS/specification (first 1000 characters)
- **Feature Count**: Number of features extracted
- **Features**: List of all extracted features by category
- **Conversation Length**: Number of messages in the conversation


1. Go to [Google Sheets](https://sheets.google.com)
2. Click "Create New Spreadsheet" or use a template
3. Name it "Prompt Builder" (or your preferred name)
4. In the URL, find the Spreadsheet ID: `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit`
5. Copy this ID - you'll need it for `.env.local`

### Option B: Use This Template

We provide a template with pre-configured headers. Here's how to set it up:

#### Sheet Name: "Prompts"

Create a Google Sheet with the following columns:

| Column | Header        | Description                            |
| ------ | ------------- | -------------------------------------- |
| A      | Timestamp     | When the prompt was saved (ISO format) |
| B      | Prompt        | The first 500 characters of the prompt |
| C      | Feature Count | Number of extracted features           |
| D      | Features      | List of features with categories       |

#### Example Rows:

| A                        | B                            | C   | D                                                           |
| ------------------------ | ---------------------------- | --- | ----------------------------------------------------------- |
| 2024-01-09T10:30:00.000Z | Build a Streamlit app for... | 5   | UI Features: Dark Mode, Functional Features: User Auth, ... |
| 2024-01-09T11:15:00.000Z | Create a dashboard that...   | 8   | Data Features: Real-time Updates, ...                       |

## Step 5: Add Environment Variables

1. Open `.env.local` in your project
2. Add these variables:

```env
# Google Sheets Configuration
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"your-project-id",...}
GOOGLE_SHEET_ID=your_spreadsheet_id_here
```

### Setting up GOOGLE_SERVICE_ACCOUNT_JSON:

1. Open the JSON file you downloaded from Step 3 in a text editor
2. Copy the entire JSON content
3. In `.env.local`, paste it as the value for `GOOGLE_SERVICE_ACCOUNT_JSON`
4. Make sure it's on a single line (remove line breaks)

Example:

```env
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"prompt-builder-123456","private_key_id":"abc123...","private_key":"-----BEGIN PRIVATE KEY-----\nMIIE...","client_email":"prompt-builder@prompt-builder-123456.iam.gserviceaccount.com","client_id":"123456789...","auth_uri":"https://accounts.google.com/o/oauth2/auth","token_uri":"https://oauth2.googleapis.com/token","auth_provider_x509_cert_url":"https://www.googleapis.com/oauth2/v1/certs"}
GOOGLE_SHEET_ID=1kifjalBeYoTqgYXHG3g-XsbiEAhh3fDuqfRnkRll1ug
```

Replace:

- The entire JSON object with your downloaded service account JSON
- `your_spreadsheet_id_here` with the Spreadsheet ID from Step 4

## Step 6: Share Your Sheet with the Service Account

**Important:** The service account needs edit access to your sheet.

1. Open your Google Sheet
2. Click "Share" in the top right
3. Add the service account email as a collaborator
   - The email is in the JSON file under "client_email" (looks like: `prompt-builder@prompt-builder-123456.iam.gserviceaccount.com`)
4. Give it "Editor" role
5. Click "Share" (uncheck "Notify people" since it's a service account)

## Step 7: Test the Integration

1. Start your dev server: `npm run dev`
2. Navigate to http://localhost:3000
3. Go through the chat flow to create a prompt
4. Click "Approve Prompt"
5. Click "Save Prompt"
6. You should see a success message with a link to your sheet
7. Click the link to verify the data was saved

## Troubleshooting

### "GOOGLE_SERVICE_ACCOUNT_JSON environment variable is not set" error

- Make sure `GOOGLE_SERVICE_ACCOUNT_JSON` is set in `.env.local`
- Ensure the JSON is properly formatted (on a single line or properly escaped)
- Restart your dev server after updating `.env.local`

### "Invalid GOOGLE_SERVICE_ACCOUNT_JSON format" error

- Check that the JSON is valid (use a JSON validator)
- Make sure newlines in the private_key are escaped as `\n` not actual newlines
- Try copying the JSON again from the downloaded file

### "Failed to save to Google Sheets" error

- Check that the service account email is shared with your sheet with "Editor" access
- Verify the Spreadsheet ID is correct (from the URL)
- Ensure the sheet name is "Prompts" (with capital P)
- Check that column headers exist (A: Timestamp, B: Prompt, C: Feature Count, D: Features)

### "Unauthenticated" error

- The service account needs to be shared with the Google Sheet
- Make sure you added the service account email (from `client_email` in the JSON) to your sheet
- The service account needs "Editor" or "Contributor" role

## What Gets Saved

When you save a prompt, the following information is recorded:

- **Timestamp**: ISO format date/time of when it was saved
- **Prompt**: The first 500 characters of the generated specification
- **Feature Count**: Total number of extracted features
- **Features**: List of all features with their categories (e.g., "UI Features: Dark Mode")

## Next Steps

- Set up your team's workflow to review saved prompts in the sheet
- Use the sheet for analytics on prompt types and features
- Export the sheet data for further analysis

## Support

For issues with Google Cloud or Google Sheets:

- [Google Sheets API Documentation](https://developers.google.com/sheets/api)
- [Google Cloud Console](https://console.cloud.google.com/)
- [Create an Issue](https://github.com/yourusername/prompt_builder_frontend/issues)

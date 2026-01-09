# Prompt Builder - Google Sheets Template

## Instructions to Use This Template

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new spreadsheet
3. Copy the headers and structure below into your sheet
4. Rename the first sheet to "Prompts"
5. Keep the sheet publicly accessible or share with your team

---

## Sheet: "Prompts"

### Headers (Row 1)

Create columns with these exact headers:

| A             | B          | C                 | D            |
| ------------- | ---------- | ----------------- | ------------ |
| **Timestamp** | **Prompt** | **Feature Count** | **Features** |

### Column Configuration

#### Column A - Timestamp

- **Format**: Text (auto-populated by API, ISO format)
- **Example**: `2024-01-09T10:30:00.000Z`
- **Width**: 25 characters

#### Column B - Prompt

- **Format**: Text (wrapped)
- **Example**: `Build a Streamlit app for real-time data visualization with...`
- **Width**: 50+ characters
- **Note**: Contains first 500 characters of the generated prompt

#### Column C - Feature Count

- **Format**: Number
- **Example**: `5`
- **Width**: 15 characters

#### Column D - Features

- **Format**: Text (wrapped)
- **Example**: `UI Features: Dark Mode, Functional Features: User Auth, Data Features: Real-time Updates`
- **Width**: 70+ characters

---

## Sample Data

Here's sample data to understand the structure:

| Timestamp                | Prompt                                                                                                                                                                                     | Feature Count | Features                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2024-01-09T10:30:00.000Z | Build a Streamlit app that displays real-time analytics dashboard with user authentication, data filtering, and export capabilities. The dashboard should support multiple data sources... | 5             | UI Features: Dark Mode, Functional Features: User Authentication, Data Features: Real-time Updates, Data Features: Data Filtering, Functional Features: Export to CSV |
| 2024-01-09T11:15:00.000Z | Create an interactive chatbot interface using Streamlit that can handle multiple conversation threads, store conversation history, and provide sentiment analysis for user inputs...       | 8             | UI Features: Chat Interface, Functional Features: Multi-thread Support, Data Features: Conversation History, Data Features: Sentiment Analysis                        |

---

## Optional: Add Formatting

For a professional look, consider adding:

1. **Header Row Formatting**

   - Bold text
   - Background color (light blue or gray)
   - Text alignment: center

2. **Data Validation** (Column C)

   - Ensure Feature Count is a number
   - Add data range: >= 0

3. **Conditional Formatting** (Column C)

   - Highlight cells with high feature counts (>= 10) in green
   - Highlight cells with low feature counts (< 3) in yellow

4. **Freeze Header Row**
   - Go to View → Freeze → 1 row
   - Keeps headers visible while scrolling

---

## Sharing Settings

### For Team Use

1. Click "Share" button (top right)
2. Choose sharing method:

   - **Restricted**: Add specific people (more secure)
   - **Anyone with link**: Allow anyone with the link to view/edit
   - **Public**: Anyone on the internet can view

3. Set permissions:
   - **Viewer**: Can view only
   - **Commenter**: Can view and comment
   - **Editor**: Can view, comment, and edit

---

## Accessing Your Sheet Data

### View in Browser

- Click the "View Sheet" link provided after saving a prompt
- Or go to: `https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID`

### Export Data

1. Right-click on sheet tab → **Download**

   - Options: Excel, CSV, PDF, etc.

2. Or use Sheet menu → **Download** → Choose format

### Analyze with Google Sheets

- Use built-in charts and pivot tables
- Create formulas to analyze feature frequency
- Generate reports for your team

---

## API Integration Details

The Prompt Builder sends the following JSON structure to Google Sheets API:

```json
{
  "values": [
    [
      "2024-01-09T10:30:00.000Z",
      "Build a Streamlit app for...",
      5,
      "UI Features: Dark Mode, Functional Features: User Auth, ..."
    ]
  ],
  "majorDimension": "ROWS"
}
```

Each row is appended to the "Prompts" sheet starting from column A.

---

## Tips for Best Results

1. **Organize by Date**: The timestamp is ISO format, so sorting by Column A (descending) shows newest first
2. **Search Features**: Use Ctrl+F to find specific features across all prompts
3. **Track Trends**: Periodically export to analyze which features are most common
4. **Team Collaboration**: Share the sheet with your team for collective review
5. **Backup**: Make copies periodically as a backup using File → Make a copy

---

## Need Help?

See [GOOGLE_SHEETS_SETUP.md](./GOOGLE_SHEETS_SETUP.md) for detailed setup instructions and troubleshooting.

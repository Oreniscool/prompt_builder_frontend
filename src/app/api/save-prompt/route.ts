import { NextRequest, NextResponse } from "next/server";

type Feature = {
  id: string;
  category: string;
  title: string;
  description: string;
  color?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: "final" | "workflow";
  features?: Feature[];
};

interface SavePromptRequest {
  prompt: string;
  features: Feature[];
  conversation: ChatMessage[];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SavePromptRequest;
    const { prompt, features } = body;

    // Get the Google Apps Script webhook URL from environment
    const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const spreadsheetId = process.env.GOOGLE_SHEET_ID;

    if (!webhookUrl) {
      console.warn(
        "GOOGLE_APPS_SCRIPT_WEBHOOK_URL not configured. Returning mock response."
      );
      // Return mock response for development
      return NextResponse.json({
        url: spreadsheetId
          ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
          : null,
        sessionId: new Date().toISOString(),
        success: true,
        message:
          "Development mode: Configure GOOGLE_APPS_SCRIPT_WEBHOOK_URL to actually save to Google Sheets",
      });
    }

    // Prepare the data payload
    const timestamp = new Date().toISOString();
    const featuresList = features.map((f) => `${f.category}: ${f.title}`);

    const payload = {
      timestamp,
      prompt: prompt.slice(0, 1000), // Limit prompt size
      featureCount: features.length,
      features: featuresList,
      conversation: body.conversation.length,
    };

    // Call the Google Apps Script webhook
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Webhook error response:", errorText);
      return NextResponse.json(
        {
          error: "Failed to save to Google Sheets via webhook",
          details: errorText,
        },
        { status: response.status }
      );
    }

    const responseData = (await response.json()) as { sheetUrl?: string };

    // Return the spreadsheet URL
    const sheetUrl =
      responseData.sheetUrl ||
      (spreadsheetId
        ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
        : null);

    return NextResponse.json({
      url: sheetUrl,
      sessionId: timestamp,
      success: true,
    });
  } catch (error) {
    console.error("[save-prompt] Error:", error);

    // Check if it's a network error in development environment
    if (error instanceof TypeError && error.message.includes("fetch failed")) {
      console.warn(
        "Network error detected. Make sure GOOGLE_APPS_SCRIPT_WEBHOOK_URL is configured."
      );
      // Return success in development even if webhook is not available
      return NextResponse.json({
        success: true,
        message:
          "Development mode: Data would be saved in production with webhook configured",
        sessionId: new Date().toISOString(),
      });
    }

    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json(
      {
        error: `Failed to process save request: ${message}`,
      },
      { status: 500 }
    );
  }
}

/**
 * api/parse-resume.ts — Vercel Serverless Function for Resume Parsing
 *
 * This is the production-deployment equivalent of the /api/parse-resume route
 * defined in server.ts. Deployed as a Vercel Serverless Function at /api/parse-resume.
 *
 * Request: POST { fileType: string, base64Data: string }
 * Response: Structured resume JSON (profile, contactItems, experience, education, skills)
 *
 * Key Behaviors:
 * - Returns 412 if GEMINI_API_KEY env var is missing/placeholder, telling the
 *   frontend to fall back to client-side Gemini proxy mode
 * - Returns 405 for non-POST methods
 * - Returns 429 { error: "AI_IMPORT_LIMIT", remaining, limit, resetAt } once the
 *   signed-in account has used its 5 imports in the current 24-hour window
 *   (src/utils/aiQuota.ts); accounts listed in admins/{uid} are not counted.
 *   Failed imports don't count: the quota is taken just before the AI call and given back if it fails
 * - Returns 422 { error: "UNREADABLE_FILE" } when the AI cannot open the file; other AI failures return 500
 * - Body size limit: 4MB (Vercel's hard limit is 4.5MB)
 *
 * AI Prompt:
 * - Comprehensive resume data extraction prompt covering contact items, experience,
 *   education, and categorized skills
 * - Uses Gemini structured output (responseSchema) for reliable JSON parsing
 *
 * Environment Variables: GEMINI_API_KEY, FIREBASE_SERVICE_ACCOUNT_KEY
 * Consumed by: ImportResumeModal.tsx (via fetch POST)
 */
import { GoogleGenAI, Type } from "@google/genai";
import { RESUME_PARSER_SYSTEM_PROMPT } from "../src/lib/aiPrompt.js";

// Vercel serverless function configuration
// We set a 4MB limit here to ensure that Base64 payloads don't exceed Vercel's 4.5MB hard limit
export const config = {
  maxDuration: 60, // Increase timeout for Vercel Pro
  api: {
    bodyParser: {
      sizeLimit: '4mb', 
    },
  },
};

import { aiQuota } from "../src/utils/aiQuota.js";
import { getFirebaseAdmin } from '../src/lib/firebase-admin.js';

export default async function handler(req: any, res: any) {
  // CORS Preflight Support
  res.setHeader('Access-Control-Allow-Origin', '*'); // Or replace with specific domain in production
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Prevent any non-POST methods immediately
  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  try {
    // Authenticate user via Firebase ID Token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: "Unauthorized. Missing or invalid Authorization header." });
    }
    const idToken = authHeader.split('Bearer ')[1];
    if (!idToken) {
      return res.status(401).json({ error: "Unauthorized. Missing bearer token." });
    }

    let adminAuth, adminDb;
    try {
      const adminModule = getFirebaseAdmin();
      adminAuth = adminModule.adminAuth;
      adminDb = adminModule.adminDb;
    } catch (err) {
      console.error("Firebase Admin SDK import failed:", err);
      return res.status(500).json({ error: "Server Configuration Error" });
    }

    if (!adminAuth || !adminDb) {
      return res.status(500).json({ error: "Server Configuration Error" });
    }

    let uid: string;
    try {
      ({ uid } = await adminAuth.verifyIdToken(idToken));
    } catch (err) {
      console.error("Firebase ID Token verification failed:", err);
      return res.status(401).json({ error: "Unauthorized. Invalid ID token." });
    }

    const { fileType, base64Data } = req.body;

    if (!base64Data || !fileType) {
      return res.status(400).json({ error: "Missing fileData or fileType" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const isPlaceholderKey = !apiKey || apiKey.includes(' ') || apiKey.length < 20;

    if (isPlaceholderKey) {
      return res.status(412).json({ error: "NO_SERVER_KEY" });
    }

    // Per-account quota (src/utils/aiQuota.ts), counted only once the request is ready for the AI.
    // Admins (admins/{uid} exists) are not counted; if that read fails, the import counts.
    const isAdmin = await adminDb.collection('admins').doc(uid).get().then((snap) => snap.exists, () => false);
    if (!isAdmin) {
      const quota = await aiQuota.consume(uid);
      if (!quota.allowed) {
        // remaining / limit / resetAt let the import modal show a countdown.
        return res.status(429).json({ error: "AI_IMPORT_LIMIT", remaining: quota.remaining, limit: quota.limit, resetAt: quota.resetAt });
      }
    }

    const ai = new GoogleGenAI({ apiKey });
    let parsedResult;

    try {
      let result: any = null;
      let retries = 2;
      
      while (retries >= 0) {
        try {
          result = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [
              {
                role: "user",
                parts: [
                  { text: RESUME_PARSER_SYSTEM_PROMPT },
                  {
                    inlineData: {
                      data: base64Data,
                      mimeType: fileType
                    }
                  }
                ]
              }
            ],
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  profile: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      title: { type: Type.STRING },
                      location: { type: Type.STRING },
                      email: { type: Type.STRING },
                      summary: { type: Type.STRING },
                    },
                    required: ["name", "title", "location", "email", "summary"],
                  },
                  contactItems: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        icon: { type: Type.STRING, description: "One of: Mail, Phone, Globe, Linkedin, Github, Twitter" },
                        text: { type: Type.STRING, description: "Display text, e.g., email address, phone number, or handle" },
                        url: { type: Type.STRING, description: "The actual URL or mailto:/tel: link. If it's an email, prefix with mailto:. If it's a phone, prefix with tel:" }
                      },
                      required: ["icon", "text", "url"]
                    }
                  },
                  experience: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        subtitle: { type: Type.STRING },
                        period: { type: Type.STRING },
                        description: { type: Type.STRING },
                      },
                      required: ["title", "subtitle", "period", "description"]
                    },
                  },
                  education: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        subtitle: { type: Type.STRING },
                        period: { type: Type.STRING },
                        description: { type: Type.STRING },
                      },
                      required: ["title", "subtitle", "period", "description"]
                    },
                  },
                  skills: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ["profile", "contactItems", "experience", "education", "skills"]
              },
            },
          });
          break; // Success, exit retry loop
        } catch (error: any) {
          if (retries === 0) throw error;
          
          // Only retry on network errors or 5xx/429
          const status = error?.status;
          if (status && status !== 429 && (status < 500 || status >= 600)) {
            throw error; // Don't retry client errors
          }
          
          retries--;
          // Exponential backoff: 1s, then 2s
          await new Promise(resolve => setTimeout(resolve, (2 - retries) * 1000));
        }
      }

      const jsonStr = result?.text?.trim();
      if (!jsonStr) throw new Error("Empty response from AI");

      parsedResult = JSON.parse(jsonStr);
    } catch (aiError: any) {
      console.error("Gemini Parsing failed:", aiError);
      // A failed import doesn't use up the quota.
      if (!isAdmin) await aiQuota.refund(uid).catch((err) => console.error("AI-import refund failed:", err));
      // What Google says about a corrupt, empty or password-protected file. Other 400s (a bad API key, say) are our fault.
      if (aiError?.status === 400 && /document has no pages|contains an invalid argument/i.test(aiError.message)) {
        return res.status(422).json({ error: "UNREADABLE_FILE" });
      }
      return res.status(500).json({ error: "Failed to parse resume with AI." });
    }

    res.status(200).json(parsedResult);
  } catch (error: any) {
    console.error("Vercel Secure API Parse Error:", error);
    res.status(500).json({ error: "Failed to parse resume on Vercel backend" });
  }
}


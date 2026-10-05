import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, Type } from '@google/genai';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { image, mimeType } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'Missing image content' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({
        found: true,
        x: 50,
        y: 52,
        fontSize: 4.8,
        color: '#111827',
        fontStyle: 'serif',
        fontWeight: 'bold',
        alignment: 'center',
        isMoked: true,
        message: 'API Key not configured on Vercel. Using standard center coordinates fallback.'
      });
    }

    // Initialize Google GenAI
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const imagePart = {
      inlineData: {
        mimeType: mimeType || 'image/png',
        data: image,
      },
    };

    const promptPart = {
      text: `You are an expert design layout analyzer. 
Analyze the provided certificate template image and find the exact location of the placeholder text meant for the recipient or participant's name (commonly 'Participant's Name', 'Participant Name', 'Name of Participant', 'Recipient Name', '[Name]', or similar text elements).

We need the precise bounding coordinates and style parameters of this placeholder to dynamically render other names over it.

Respond in JSON format only with the following structure:
{
  "found": boolean (whether a participant name placeholder was found),
  "x": number (the center X horizontal position as a percentage from 0 to 100, where 50 is the middle of the certificate template),
  "y": number (the center Y vertical position as a percentage from 0 to 100, where 50 is the vertical middle),
  "fontSize": number (approximate font size as a percentage of the image height, e.g. 5.0 for a standard template),
  "color": string (the exact or closest CSS hex color of the text placeholder, e.g. '#111827' or '#000000'),
  "fontStyle": "serif" | "sans-serif" | "script" | "cursive" (the closest visual category of font style),
  "fontWeight": "normal" | "bold" (detected weight),
  "alignment": "center" | "left" | "right" (alignment of the placeholder text)
}`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [imagePart, promptPart],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: { type: Type.BOOLEAN },
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
            fontSize: { type: Type.NUMBER },
            color: { type: Type.STRING },
            fontStyle: { type: Type.STRING },
            fontWeight: { type: Type.STRING },
            alignment: { type: Type.STRING },
          },
          required: ['found', 'x', 'y', 'fontSize', 'color', 'fontStyle', 'fontWeight', 'alignment'],
        },
      },
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error('Gemini returned an empty response');
    }

    const result = JSON.parse(responseText.trim());
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Placeholder detection error:', error);
    return res.status(200).json({ 
      error: 'Failed to analyze template', 
      details: error.message,
      found: false,
      x: 50,
      y: 50,
      fontSize: 5,
      color: '#111827',
      fontStyle: 'serif',
      fontWeight: 'bold',
      alignment: 'center'
    });
  }
}

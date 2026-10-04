import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(__dirname, 'dist'));

async function startServer() {
  const app = express();
  
  // Increase payload size limit for high-resolution certificate template base64 uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // --- API Endpoints ---
  
  // Endpoint to detect "Participant's Name" placeholder coordinate & details in template
  app.post('/api/detect-placeholder', async (req, res) => {
    try {
      const { image, mimeType } = req.body;
      
      if (!image) {
        return res.status(400).json({ error: 'Missing image content' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        // Fallback info if API Key is not set or configured
        return res.json({
          found: true,
          x: 50,
          y: 52,
          fontSize: 4.8,
          color: '#111827',
          fontStyle: 'serif',
          fontWeight: 'bold',
          alignment: 'center',
          isMoked: true,
          message: 'API Key not configured. Using standard center coordinates fallback.'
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

      // Prepare image parts for Gemini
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
      res.json(result);
    } catch (error: any) {
      console.error('Placeholder detection error:', error);
      res.status(500).json({ 
        error: 'Failed to analyze template', 
        details: error.message,
        // Safe defaults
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
  });

  // --- Serve Frontend Application ---

  if (!isProd) {
    console.log('Running in Development mode with Vite server middlewares...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    
    app.use(vite.middlewares);
  } else {
    console.log('Running in Production mode serving built static files...');
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
});

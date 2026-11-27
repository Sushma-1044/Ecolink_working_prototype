import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface WasteAdviceRequestBody {
  title?: unknown;
  category?: unknown;
  quantity?: unknown;
  unit?: unknown;
  locationCluster?: unknown;
  purityNotes?: unknown;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'ecolink-api' });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    const mapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ mapsApiKey });
  });

  app.post('/api/gemini/advise-waste', async (req: Request, res: Response) => {
    const body = (req.body || {}) as WasteAdviceRequestBody;

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 100) : '';
    const unit = typeof body.unit === 'string' ? body.unit.trim().slice(0, 40) : 'Metric Tons';
    const locationCluster =
      typeof body.locationCluster === 'string' ? body.locationCluster.trim().slice(0, 160) : 'India';
    const purityNotes =
      typeof body.purityNotes === 'string' ? body.purityNotes.trim().slice(0, 500) : '';
    const quantity = typeof body.quantity === 'number' && Number.isFinite(body.quantity) ? body.quantity : 1;

    if (!title || !category) {
      res.status(400).json({ error: 'Waste title and material category are required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const prompt = [
        'You are an Indian B2B circular-economy and industrial waste-to-resource advisor.',
        'Analyze this industrial byproduct stream in India and recommend practical reuse pathways, market pricing in Indian Rupees (INR per Metric Ton), and CPCB/SPCB handling compliance tips.',
        `Waste Title: ${title}`,
        `Material Category: ${category}`,
        `Quantity: ${quantity} ${unit}`,
        `Industrial Cluster: ${locationCluster}`,
        `Purity / Condition Notes: ${purityNotes || 'Standard industrial batch'}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Provide concise, realistic Indian B2B industrial circular-economy guidance. All monetary estimates must be in INR per Metric Ton.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise 2-sentence commercial viability summary for Indian recyclers.',
              },
              estimatedMarketRateInrPerTon: {
                type: Type.OBJECT,
                properties: {
                  min: { type: Type.NUMBER, description: 'Minimum realistic INR rate per metric ton.' },
                  max: { type: Type.NUMBER, description: 'Maximum realistic INR rate per metric ton.' },
                  rationale: { type: Type.STRING, description: 'Brief pricing driver explanation.' },
                },
                required: ['min', 'max', 'rationale'],
              },
              co2SavingsPerTonKg: {
                type: Type.NUMBER,
                description: 'Estimated kg of CO2e avoided per metric ton diverted from landfill.',
              },
              topReusePathways: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    pathway: { type: Type.STRING },
                    targetIndustry: { type: Type.STRING },
                    endProduct: { type: Type.STRING },
                    valuePotential: { type: Type.STRING },
                  },
                  required: ['pathway', 'targetIndustry', 'endProduct', 'valuePotential'],
                },
              },
              handlingAndComplianceTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'summary',
              'estimatedMarketRateInrPerTon',
              'co2SavingsPerTonKg',
              'topReusePathways',
              'handlingAndComplianceTips',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze waste stream.';
      console.error('Gemini advise-waste error:', message);
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoLink server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EcoLink server:', err);
  process.exit(1);
});

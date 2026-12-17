const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
  }

  const systemPrompt = typeof body?.systemPrompt === 'string' ? body.systemPrompt.trim() : '';
  const contents = Array.isArray(body?.contents) ? body.contents : [];
  if (contents.length === 0) {
    return res.status(400).json({ error: 'Missing contents array.' });
  }

  const payload = {
    ...(systemPrompt
      ? {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
        }
      : {}),
    contents: contents.slice(-10),
    generationConfig: {
      temperature: 0.35,
      maxOutputTokens: 700,
    },
  };

  let lastError = 'Gemini request failed.';
  for (const model of GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await upstream.json().catch(() => null);
      if (!upstream.ok) {
        lastError = json?.error?.message || `Upstream error ${upstream.status}`;
        continue;
      }

      const text = json?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim();

      if (text) {
        return res.status(200).json({ text, model });
      }
      lastError = 'Empty model response.';
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error calling Gemini.';
    }
  }

  return res.status(502).json({ error: lastError });
};

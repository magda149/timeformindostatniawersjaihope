// Funkcja serwerowa Vercel: trzyma Twój klucz Gemini po stronie serwera.
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      hasKey: Boolean(process.env.GEMINI_API_KEY),
      model: process.env.GEMINI_MODEL || 'domyślny',
    });
  }
  if (req.method !== 'POST') return res.status(405).end();
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'config', detail: 'Brak GEMINI_API_KEY w ustawieniach projektu.' });
    }
    const { messages, json } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
      return res.status(400).json({ error: 'bad request', detail: 'Niepoprawne dane z przeglądarki.' });
    }
    const contents = [];
    for (const m of messages) {
      const role = m.role === 'assistant' ? 'model' : 'user';
      const text = String(m.content).slice(0, 12000);
      const last = contents[contents.length - 1];
      if (last && last.role === role) last.parts[0].text += '\n' + text;
      else contents.push({ role, parts: [{ text }] });
    }
    // Kolejne modele po kolei: jeśli jeden jest przeciążony (503) albo nie istnieje, próbujemy następny.
    const models = [process.env.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-3.7-flash', 'gemini-2.5-flash-lite'].filter(Boolean);
    let lastErr = null;
    outer: for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
            body: JSON.stringify({ contents, generationConfig: json ? { responseMimeType: 'application/json' } : {} }),
          }
        );
        if (r.ok) {
          const j = await r.json();
          const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
          const text = parts.map(p => p.text || '').join('');
          if (text) return res.status(200).json({ text, model });
          lastErr = { status: 502, detail: model + ': pusta odpowiedź' };
          continue outer;
        }
        let msg = '';
        try { msg = ((await r.json()).error || {}).message || ''; } catch (e) {}
        lastErr = { status: r.status, detail: model + ': ' + msg.slice(0, 200) };
        if (r.status === 401 || r.status === 403 || /API key/i.test(msg)) break outer; // zły klucz: inne modele nie pomogą
        if ([429, 500, 502, 503, 504].includes(r.status) && attempt === 0) { await sleep(700); continue; }
        continue outer;
      }
    }
    return res.status(lastErr && lastErr.status === 429 ? 429 : 502).json({ error: 'upstream', ...lastErr });
  } catch (e) {
    return res.status(500).json({ error: 'server', detail: String(e && e.message || e).slice(0, 200) });
  }
};

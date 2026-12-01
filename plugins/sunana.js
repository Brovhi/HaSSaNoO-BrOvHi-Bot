async function askSunana(history) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) throw new Error('Missing GEMINI_API_KEY');

  const contents = history.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents,
        generationConfig: {
          maxOutputTokens: 350,
          temperature: 0.8,
        },
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = await response.json();

    if (response.ok) {
      return (data.candidates?.[0]?.content?.parts || [])
        .map(part => part.text || '')
        .join('')
        .trim();
    }

    const retryable = [429, 500, 502, 503, 504]
      .includes(response.status);

    if (!retryable || attempt === 3) {
      throw new Error(
        data.error?.message || `Gemini API error: ${response.status}`
      );
    }

    const delay = 1000 * (2 ** attempt);
    console.log(`[Sunana] Retrying in ${delay / 1000}s...`);

    await new Promise(resolve => setTimeout(resolve, delay));
  }

  throw new Error('Gemini request failed after retries');
}

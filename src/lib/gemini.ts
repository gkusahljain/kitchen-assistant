import { GoogleGenAI, GenerateContentParameters } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

const PREFERRED_MODELS = [
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

export async function generateWithGeminiFallback(
  params: Omit<GenerateContentParameters, "model">
): Promise<{ text: string; modelUsed: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  let lastError: unknown = null;
  for (const model of PREFERRED_MODELS) {
    try {
      const response = await ai.models.generateContent({
        ...params,
        model,
      });
      const text = response.text;
      if (!text) {
        throw new Error(`Empty response from ${model}`);
      }
      return { text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Only fall through on model-not-found / unsupported errors
      if (/404|NOT_FOUND|not found|no longer available/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

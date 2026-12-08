import { defineAgent } from "eve";

// A small, scoped agent: it reads one page and writes one script.
// No shell, no file tools, no sandbox. Only web_fetch and save_linya_script.
//
// Pick a model with environment variables:
//   MODEL_BASE_URL + MODEL_API_KEY + MODEL_ID  any OpenAI-compatible endpoint (Gemini, OpenRouter, LM Studio, Ollama)
//   ANTHROPIC_API_KEY                          Anthropic directly
//   nothing                                    the Vercel AI Gateway, which a Vercel deployment reaches with no key
async function model() {
  const { MODEL_BASE_URL, MODEL_API_KEY, MODEL_ID, ANTHROPIC_API_KEY } = process.env;
  if (MODEL_BASE_URL) {
    const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
    const provider = createOpenAICompatible({ name: "custom", baseURL: MODEL_BASE_URL, apiKey: MODEL_API_KEY, includeUsage: true });
    return provider(MODEL_ID || "gemini-3.6-flash");
  }
  if (ANTHROPIC_API_KEY) {
    const { anthropic } = await import("eve/models/anthropic");
    return anthropic();
  }
  return "anthropic/claude-sonnet-5";
}

export default defineAgent({
  model: await model(),
  // A custom endpoint's model is not in the Gateway catalog, so eve needs its context size to know when to compact.
  ...(process.env.MODEL_BASE_URL ? { modelContextWindowTokens: Number(process.env.MODEL_CONTEXT_TOKENS) || 128_000 } : {}),
  defaultTools: false,
});

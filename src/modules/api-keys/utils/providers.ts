import type {
  ApiKeyAuthorizationType,
} from "@/core/vault/schema/types";

export type ProviderGroup =
  | "AI & LLM"
  | "Hosting & Infrastructure"
  | "Database"
  | "Development"
  | "Social Media & Automation";

export interface ProviderPreset {
  name: string;
  group: ProviderGroup;
  mark: string;
  baseUrl?: string;
  authorizationType?: ApiKeyAuthorizationType;
  envVar?: string;
}

export const PROVIDER_GROUPS: readonly ProviderGroup[] = [
  "AI & LLM",
  "Hosting & Infrastructure",
  "Database",
  "Development",
  "Social Media & Automation",
];

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  { name: "OpenAI", group: "AI & LLM", mark: "AI", baseUrl: "https://api.openai.com/v1", authorizationType: "bearer", envVar: "OPENAI_API_KEY" },
  { name: "Anthropic", group: "AI & LLM", mark: "AN", baseUrl: "https://api.anthropic.com/v1", authorizationType: "header", envVar: "ANTHROPIC_API_KEY" },
  { name: "Google Gemini", group: "AI & LLM", mark: "GE", baseUrl: "https://generativelanguage.googleapis.com/v1beta", authorizationType: "query", envVar: "GEMINI_API_KEY" },
  { name: "OpenRouter", group: "AI & LLM", mark: "OR", baseUrl: "https://openrouter.ai/api/v1", authorizationType: "bearer", envVar: "OPENROUTER_API_KEY" },
  { name: "DeepSeek", group: "AI & LLM", mark: "DS", baseUrl: "https://api.deepseek.com/v1", authorizationType: "bearer", envVar: "DEEPSEEK_API_KEY" },
  { name: "Groq", group: "AI & LLM", mark: "GQ", baseUrl: "https://api.groq.com/openai/v1", authorizationType: "bearer", envVar: "GROQ_API_KEY" },
  { name: "Mistral AI", group: "AI & LLM", mark: "MI", baseUrl: "https://api.mistral.ai/v1", authorizationType: "bearer", envVar: "MISTRAL_API_KEY" },
  { name: "Hugging Face", group: "AI & LLM", mark: "HF", baseUrl: "https://api-inference.huggingface.co", authorizationType: "bearer", envVar: "HUGGINGFACE_TOKEN" },
  { name: "NVIDIA", group: "AI & LLM", mark: "NV", baseUrl: "https://integrate.api.nvidia.com/v1", authorizationType: "bearer", envVar: "NVIDIA_API_KEY" },
  { name: "Bilibili Index Translate", group: "AI & LLM", mark: "BI", authorizationType: "bearer", envVar: "BILIBILI_TOKEN" },
  { name: "Custom OpenAI-compatible API", group: "AI & LLM", mark: "OC", authorizationType: "bearer", envVar: "CUSTOM_API_KEY" },
  { name: "ToolNet API", group: "AI & LLM", mark: "TN", authorizationType: "bearer", envVar: "TOOLNET_API_KEY" },
  { name: "Vercel", group: "Hosting & Infrastructure", mark: "V", authorizationType: "bearer", envVar: "VERCEL_TOKEN" },
  { name: "Render", group: "Hosting & Infrastructure", mark: "R", authorizationType: "bearer", envVar: "RENDER_API_KEY" },
  { name: "Railway", group: "Hosting & Infrastructure", mark: "RW", authorizationType: "bearer", envVar: "RAILWAY_TOKEN" },
  { name: "Northflank", group: "Hosting & Infrastructure", mark: "NF", authorizationType: "bearer", envVar: "NORTHFLANK_TOKEN" },
  { name: "Cloudflare", group: "Hosting & Infrastructure", mark: "CF", baseUrl: "https://api.cloudflare.com/client/v4", authorizationType: "bearer", envVar: "CLOUDFLARE_API_TOKEN" },
  { name: "DigitalOcean", group: "Hosting & Infrastructure", mark: "DO", baseUrl: "https://api.digitalocean.com/v2", authorizationType: "bearer", envVar: "DIGITALOCEAN_TOKEN" },
  { name: "AWS", group: "Hosting & Infrastructure", mark: "AWS", authorizationType: "custom", envVar: "AWS_ACCESS_KEY_ID" },
  { name: "Google Cloud", group: "Hosting & Infrastructure", mark: "GC", authorizationType: "bearer", envVar: "GOOGLE_CLOUD_KEY" },
  { name: "Microsoft Azure", group: "Hosting & Infrastructure", mark: "AZ", authorizationType: "bearer", envVar: "AZURE_CLIENT_SECRET" },
  { name: "Turso", group: "Database", mark: "T", authorizationType: "bearer", envVar: "TURSO_AUTH_TOKEN" },
  { name: "Neon", group: "Database", mark: "N", baseUrl: "https://console.neon.tech/api/v2", authorizationType: "bearer", envVar: "NEON_API_KEY" },
  { name: "Aiven", group: "Database", mark: "AV", authorizationType: "bearer", envVar: "AIVEN_TOKEN" },
  { name: "Supabase", group: "Database", mark: "SB", authorizationType: "header", envVar: "SUPABASE_SERVICE_ROLE_KEY" },
  { name: "MongoDB Atlas", group: "Database", mark: "MDB", baseUrl: "https://cloud.mongodb.com/api/atlas/v2", authorizationType: "basic", envVar: "MONGODB_ATLAS_KEY" },
  { name: "Upstash", group: "Database", mark: "UP", baseUrl: "https://api.upstash.com/v2", authorizationType: "bearer", envVar: "UPSTASH_TOKEN" },
  { name: "GitHub", group: "Development", mark: "GH", baseUrl: "https://api.github.com", authorizationType: "bearer", envVar: "GITHUB_TOKEN" },
  { name: "GitLab", group: "Development", mark: "GL", baseUrl: "https://gitlab.com/api/v4", authorizationType: "header", envVar: "GITLAB_TOKEN" },
  { name: "Docker Hub", group: "Development", mark: "DK", authorizationType: "bearer", envVar: "DOCKERHUB_TOKEN" },
  { name: "npm", group: "Development", mark: "NP", baseUrl: "https://registry.npmjs.org", authorizationType: "bearer", envVar: "NPM_TOKEN" },
  { name: "Telegram Bot API", group: "Social Media & Automation", mark: "TG", baseUrl: "https://api.telegram.org/bot", authorizationType: "none", envVar: "TELEGRAM_BOT_TOKEN" },
  { name: "Facebook Graph API", group: "Social Media & Automation", mark: "FB", baseUrl: "https://graph.facebook.com", authorizationType: "bearer", envVar: "FACEBOOK_ACCESS_TOKEN" },
  { name: "Instagram API", group: "Social Media & Automation", mark: "IG", baseUrl: "https://graph.facebook.com", authorizationType: "bearer", envVar: "INSTAGRAM_ACCESS_TOKEN" },
  { name: "TikTok API", group: "Social Media & Automation", mark: "TT", baseUrl: "https://open-api.tiktok.com", authorizationType: "bearer", envVar: "TIKTOK_ACCESS_TOKEN" },
  { name: "YouTube Data API", group: "Social Media & Automation", mark: "YT", baseUrl: "https://www.googleapis.com/youtube/v3", authorizationType: "query", envVar: "YOUTUBE_API_KEY" },
  { name: "RapidAPI", group: "Social Media & Automation", mark: "RA", baseUrl: "https://api.rapidapi.com", authorizationType: "header", envVar: "RAPIDAPI_KEY" },
  { name: "Custom Provider", group: "Social Media & Automation", mark: "CP", authorizationType: "bearer", envVar: "CUSTOM_PROVIDER_KEY" },
];

export function findProvider(
  name: string,
): ProviderPreset | undefined {
  const value = name.trim().toLowerCase();
  return PROVIDER_PRESETS.find(
    (preset) =>
      preset.name.toLowerCase() === value,
  );
}

export function providerMark(
  name: string,
): string {
  const preset = findProvider(name);
  if (preset) return preset.mark;

  const letters = Array.from(name.trim()).filter(
    (character) => /\p{L}|\p{N}/u.test(character),
  );

  if (!letters.length) return "•";

  return (letters[0] + (letters[1] ?? ""))
    .toUpperCase();
}

export function providerSuggestion(
  name: string,
): Pick<
  ProviderPreset,
  "baseUrl" | "authorizationType" | "envVar"
> {
  const preset = findProvider(name);
  return {
    baseUrl: preset?.baseUrl ?? "",
    authorizationType:
      preset?.authorizationType ?? "bearer",
    envVar:
      preset?.envVar ?? "API_KEY",
  };
}

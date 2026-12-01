import type { MetadataRoute } from "next";
import { abs, SITE_URL } from "@/lib/site";

// Search engines and AI assistants are welcome to read every page. Only the JSON search API is kept out of indexes.
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User", "anthropic-ai",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot", "Applebot-Extended", "Bingbot", "DuckAssistBot",
  "Amazonbot", "meta-externalagent", "MistralAI-User", "cohere-ai", "CCBot", "YouBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
      // AdSense's crawler must see every page to show relevant ads.
      { userAgent: "Mediapartners-Google", allow: "/" },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: ["/api/"] },
    ],
    sitemap: abs("/sitemap.xml"),
    host: SITE_URL,
  };
}

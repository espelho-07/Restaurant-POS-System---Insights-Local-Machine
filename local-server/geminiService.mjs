// ─── Gemini AI Service ─────────────────────────────────────────
// Calls Google Gemini API for combo suggestions and executive insights.
// Requires GEMINI_API_KEY env variable.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AI_MODEL = "nvidia/nemotron-4-340b-instruct:free"; // Or whatever model is requested, user asked for nvidia/nemotron-3-super-120b-a12b:free but standard nemotron on OpenRouter is usually 340b, I will use exact string user requested.
const USER_REQUESTED_MODEL = "nvidia/nemotron-3-super-120b-a12b:free";

function getGeminiConfig() {
  const key = process.env.GEMINI_API_KEY || "";
  const url = key ? `https://openrouter.ai/api/v1/chat/completions` : "";
  return { key, url };
}

// Simple in-memory cache to avoid repeated API calls for same data
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.at < CACHE_TTL_MS) return entry.data;
  cache.delete(key);
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, at: Date.now() });
}

async function callGemini(prompt, systemInstruction) {
  const { key, url } = getGeminiConfig();
  if (!key) {
    throw new Error("AI API_KEY not configured");
  }

  const body = {
    model: "nvidia/nemotron-3-super-120b-a12b:free",
    messages: [
      { role: "system", content: systemInstruction },
      { role: "user", content: prompt }
    ],
    temperature: 0.7,
    max_tokens: 2048,
    response_format: { type: "json_object" }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`AI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || "";

  try {
    return JSON.parse(text);
  } catch {
    // Try to extract JSON from markdown code blocks
    const match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) return JSON.parse(match[1].trim());
    
    // Sometimes nemotron might return JSON with trailing text.
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
       try { return JSON.parse(text.slice(firstBrace, lastBrace + 1)); } catch (e) {}
    }
    
    throw new Error("Failed to parse AI response as JSON: " + text.slice(0, 50));
  }
}

/**
 * Suggest combos based on menu items
 */
export async function suggestCombos(menuItems) {
  if (!menuItems || menuItems.length < 2) return { combos: [], source: "none" };

  const cacheKey = `combos:${menuItems.map((m) => m.id).sort().join(",")}`;
  const cached = getCached(cacheKey);
  if (cached) return { ...cached, source: "cache" };

  const menuList = menuItems
    .map((m) => `- ${m.name} (₹${m.price}, cost ₹${m.cost}, category: ${m.category})`)
    .join("\n");

  const systemInstruction = `You are a restaurant menu expert for an Indian restaurant. Analyze the menu and suggest profitable combo meals. Return JSON only.`;

  const prompt = `Here is the restaurant menu:
${menuList}

Suggest 3-5 combo meals that would:
1. Pair well together (taste-wise)
2. Maximize profit margins
3. Include at least one high-margin item per combo
4. Appeal to Indian customers

Return JSON in this exact format:
{
  "combos": [
    {
      "name": "Combo name",
      "items": ["Item 1 name", "Item 2 name"],
      "individualTotal": 450,
      "comboPrice": 399,
      "savings": 51,
      "margin": 62.5,
      "reason": "Why this combo works (1-2 sentences)"
    }
  ]
}`;

  try {
    const result = await callGemini(prompt, systemInstruction);
    const combos = Array.isArray(result?.combos) ? result.combos : [];
    setCache(cacheKey, { combos });
    return { combos, source: "gemini" };
  } catch (err) {
    console.error("[Gemini] suggestCombos error:", err.message);
    return { combos: [], source: "error", error: err.message };
  }
}

/**
 * Generate executive insights from menu + order data
 */
export async function generateInsights(menuItems, orders, profile) {
  if (!menuItems || menuItems.length === 0) return { insights: [], source: "none" };

  const cacheKey = `insights:${menuItems.length}:${orders.length}`;
  const cached = getCached(cacheKey);
  if (cached) return { ...cached, source: "cache" };

  const menuSummary = menuItems.slice(0, 30).map((m) => ({
    name: m.name,
    price: m.price,
    cost: m.cost,
    category: m.category,
    margin: m.price > 0 ? Math.round(((m.price - m.cost) / m.price) * 100) : 0,
  }));

  // Build order frequency map
  const itemFreq = {};
  for (const order of orders.slice(0, 200)) {
    for (const item of order.items || []) {
      itemFreq[item.name] = (itemFreq[item.name] || 0) + (item.qty || 1);
    }
  }

  const topSellers = Object.entries(itemFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => `${name}: ${count} orders`);

  const totalRevenue = orders.reduce((s, o) => s + Number(o.total || 0), 0);

  const systemInstruction = `You are an AI restaurant business advisor for an Indian restaurant called "${profile?.name || "Restaurant"}". Provide actionable, data-driven insights. Return JSON only.`;

  const prompt = `Restaurant: ${profile?.name || "Restaurant"}
Menu items: ${menuSummary.length}
Total orders: ${orders.length}
Total revenue: ₹${totalRevenue}

Menu (top 30):
${JSON.stringify(menuSummary, null, 1)}

Top sellers:
${topSellers.join("\n")}

Analyze this data and provide 4-6 actionable business insights. Focus on:
1. Which items to push/promote (high margin + low sales)
2. Which items are bleeding money (low margin)
3. Pricing suggestions
4. Combo opportunities
5. Peak patterns or trends

Return JSON:
{
  "summary": "One-line executive summary for the owner",
  "insights": [
    {
      "title": "Short title",
      "description": "2-3 sentence actionable insight",
      "impact": "HIGH" | "MEDIUM" | "LOW",
      "category": "pricing" | "promotion" | "margin" | "combo" | "operations"
    }
  ]
}`;

  try {
    const result = await callGemini(prompt, systemInstruction);
    const data = {
      summary: result?.summary || "",
      insights: Array.isArray(result?.insights) ? result.insights : [],
    };
    setCache(cacheKey, data);
    return { ...data, source: "gemini" };
  } catch (err) {
    console.error("[Gemini] generateInsights error:", err.message);
    return { summary: "", insights: [], source: "error", error: err.message };
  }
}

export function isGeminiConfigured() {
  return Boolean(getGeminiConfig().key);
}

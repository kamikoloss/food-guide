import { FOODS } from "./foods.js";
import { allocate } from "./allocate.js";

const MAX_LENGTH = 200;
// 画面から選べるモデルと、それぞれの回数制限（回数は wrangler.jsonc）
const LIMITERS = { "clef-flash": "LIMITER_FLASH", "clef-2": "LIMITER_CLEF2" };
const DEFAULT_MODEL = "clef-flash";
const EMOJI = new Map(FOODS.map(([emoji, name]) => [name, emoji]));
const CRITERIA = Object.fromEntries(FOODS.map(([, name, mood]) => [name, mood]));

const fail = (status, error) => Response.json({ error }, { status });

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/taste") return fail(404, "ページが見つかりません。");
    if (request.method !== "POST") return fail(405, "POST で送ってください。");

    const body = await request.json().catch(() => null);
    const mood = typeof body?.mood === "string" ? body.mood.trim() : "";
    if (!mood) return fail(400, "いまの気分を書いてください。");
    if (mood.length > MAX_LENGTH) return fail(400, `${MAX_LENGTH}文字以内で書いてください。`);

    const model = body.model ?? DEFAULT_MODEL;
    if (!Object.hasOwn(LIMITERS, model)) return fail(400, "選べないモデルです。");

    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    const { success } = await env[LIMITERS[model]].limit({ key: ip });
    if (!success) return fail(429, model === "clef-2"
      ? "「じっくり」は食べすぎです。1分ほど待つか、「さくっと」でどうぞ。"
      : "食べすぎです。1分ほど待ってからどうぞ。");

    try {
      const result = await env.AI.run(`@cf/cloudflare/${model}`, {
        model,
        state: { 今の気分や状態: mood },
        questions: {
          food: {
            type: "choice",
            instructions: "この人の今の気分や状態に最も合う食べ物はどれか。食べたいものが書かれていればそれを優先する。",
            criteria: CRITERIA,
          },
        },
      });
      console.log(model, "input_tokens", result.usage?.input_tokens);

      const foods = allocate(result.answers.food.probabilities, {
        temperature: Number(env.TEMPERATURE) || 1,
      }).map((x) => ({ ...x, emoji: EMOJI.get(x.name) }));
      if (!foods.length) throw new Error("empty distribution");
      return Response.json({ foods });
    } catch (e) {
      console.error(e);
      // Workers AI の1日の無料枠切れ
      if (/daily free allocation|neurons/i.test(String(e))) {
        return fail(503, "本日分は売り切れました。朝9時に仕込み直します。");
      }
      return fail(502, "うまく占えませんでした。もう一度試してください。");
    }
  },
};

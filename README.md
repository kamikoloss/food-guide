# 腹の内

いまの気分を書くと、Cloudflare の判断モデル Clef-flash が100種類の食べ物から合うものを選び、割合どおりに絵文字を100個並べます。

https://food-guide.gloxi.workers.dev

## 公開と開発

`main` に push すると、Cloudflare Workers Builds が自動で公開します。

```sh
npm install
npm test             # AI は呼びません
npx wrangler login
npm run dev          # AI は本番の Workers AI を呼び、無料枠も使います
```

## 調整

- 食べ物と、どんな気分に合うか: `src/foods.js`
- モデルと混ざり具合（`MODEL` / `TEMPERATURE`）: `wrangler.jsonc`

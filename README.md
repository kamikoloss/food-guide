# 腹の内

いまの気分を書くと、Cloudflare の判断モデル Clef 2 が100種類の食べ物から合うものを選び、割合どおりに絵文字を100個並べます。

## 公開

```sh
npm install
npx wrangler login
npm run deploy
```

`npm run dev` で手元でも動きます（AI は本番の Workers AI を呼ぶため、ログインが必要で無料枠も使います）。`npm test` は AI を呼びません。

## 調整

- 食べ物と、どんな気分に合うか: `src/foods.js`
- モデルと混ざり具合（`MODEL` / `TEMPERATURE`）: `wrangler.jsonc`

# Reverse: 1999 Story Viewer (`re1999-story-web`)

Web đọc truyện đa ngôn ngữ cho *Reverse: 1999* (không đụng file game, không patch client), lấy cảm hứng từ [azupro-web](https://azupro-web.pages.dev/).

- **Nguồn dữ liệu:** [VioletWilde/Reverse1999-Story-Compendium](https://github.com/VioletWilde/Reverse1999-Story-Compendium) (`en`, `ja`, `ko`, `zh-CN`, `zh-TW`, cùng slot `vi` cho cộng đồng).
- **Tech stack:** Astro + Preact + TypeScript + TailwindCSS v4 + Nanostores.
- **Hosting:** Cloudflare Pages (frontend) + Cloudflare R2 (`re1999-wiki-data`, JSON tĩnh fetch client-side).

## Cấu trúc

- `scripts/parse_compendium.py`: Parser Markdown → JSON (`story_index.json`, `chapters/<id>.json`, `i18n/<lang>/<id>.json`, `speakers.json`, `name_variants.json`).
- `scripts/validate_data.py`: Kiểm tra schema và đối chiếu số lượng với README compendium (`692` file chương, `7,660` story unit, `3,151` trail).
- `scripts/upload_r2.mjs`: Upload `wiki-data/` lên R2 bucket `re1999-wiki-data`.
- `src/`: Giao diện Astro + Preact (`Sidebar`, `ChapterCard`, `Reader`, `DialogueLine`, `ChoiceButton`, `CGGallery`, `VideoPlayer`, `SettingsModal`).

## Lệnh phát triển

```bash
# 1. Sinh JSON tĩnh từ data/compendium vào ./wiki-data
pnpm parse

# 2. Validate schema & counts
pnpm validate

# 3. Chạy dev server (phục vụ /wiki-data cục bộ qua Vite middleware)
pnpm dev

# 4. Upload dữ liệu tĩnh lên Cloudflare R2 (cần wrangler login)
pnpm upload:r2

# 5. Build & deploy Cloudflare Pages
pnpm deploy
```

## Ghi nguồn & Bản quyền

- Dự án phi thương mại (non-commercial), lưu trữ và tra cứu cốt truyện.
- *Reverse: 1999* và toàn bộ nội dung gốc thuộc về **Bluepoch**.
- Dữ liệu text chuẩn hóa từ kho lưu trữ cộng đồng **VioletWilde/Reverse1999-Story-Compendium**.

# AI 優先與本機備援

照片匯入會優先使用 OpenAI Responses API；AI 未設定、免費額度耗盡、限流、逾時或輸出無效時，改用瀏覽器內的 PP-OCRv5 mobile。AI 請求只從 Cloudflare Worker 發送，API key 不會出現在前端。

## 啟用前的帳務條件

本次已由使用者確認：OpenAI 帳號已領取 API 抵用額度，且沒有付費餘額或自動加值。請為這個 organization 建立 project API key；ChatGPT／Codex 對話額度不能直接提供給網站。

`MENU_AI_FREE_ONLY_CONFIRMED=true` 是部署者對上述帳務條件的確認，**不是程式已讀取或驗證 OpenAI 免費餘額**。目前不使用未公開的帳務 API，也不估算剩餘 token 冒充真實餘額。沒有 key 或未確認時只用本機辨識。

依 [OpenAI API 抵用額度文件](https://developers.openai.com/api/docs/guides/chatgpt-api-credits)，免費抵用額度用完後，如果 organization 還有購買的餘額，API 會接著使用付費餘額。只有沒有其他可用餘額時，才會回傳 `credit_balance_exhausted`。因此若日後購買餘額或開啟自動加值，請先將 `MENU_AI_FREE_ONLY_CONFIRMED` 改為 `false`，停止此功能；本程式不能替 OpenAI 設定「每次請求只扣免費點數」。

## 本機設定

1. 在 OpenAI API Platform 中選擇領到免費額度的 organization，確認 Billing → Credit grants 有效，再建立該 organization 的 project API key。
2. 將 [.env.example](../.env.example) 的內容合併到根目錄 `.env`，填寫 `OPENAI_API_KEY`。若 `.env` 已存在，保留原有內容。不要把 key 貼進對話、放進 `VITE_` 變數或提交 Git。
3. 執行 `pnpm dev`。啟動流程會套用本機 D1 migration，包括新的 `0002_menu_ai.sql`。
4. 建立餐廳後匯入照片。結果會逐張標示「AI 辨識」或本機備援原因。沒有設定 key 時，不影響照片預覽及本機辨識。

根目錄 `.env` 同時管理本機 Worker 設定與本機部署所需的 D1／R2 識別資訊。部署設定產生器只讀取指定的資源欄位，不會將 `OPENAI_API_KEY` 複製進生成設定檔；Wrangler 本機開發則透過 `--env-file` 明確載入同一份 `.env`。

預設模型 `gpt-6.2-sol`，支援圖片輸入與 Structured Outputs；可透過 Worker runtime 變數 `OPENAI_MENU_MODEL` 修改，但替代模型需相容目前 Responses API 的圖片、JSON Schema 與 reasoning 設定。型別檢查及測試未代表該帳號一定有模型權限。[模型文件](https://developers.openai.com/api/docs/models/gpt-6.2-sol)

## Cloudflare 設定

在 **Workers & Pages → Splitly → Settings → Variables and Secrets** 新增：

| 名稱 | 類型 | 值 |
| --- | --- | --- |
| `OPENAI_API_KEY` | Secret | 上述 project API key |
| `OPENAI_MENU_MODEL` | Text | `gpt-6.2-sol` |
| `MENU_AI_FREE_ONLY_CONFIRMED` | Text | `true`，只在符合免費帳務條件時啟用 |
| `MENU_AI_DAILY_LIMIT` | Text | 預設 `20` |

後三項已列在 `wrangler.jsonc`，runtime secret 需自行設定。`OPENAI_API_KEY` 放在 Worker runtime Secrets，**不是 Build 環境變數**。D1 ID 等部署設定仍依 [Cloudflare 設定](./cloudflare-setup.md)；不要把 API key 放進公開設定檔。

Cloudflare 線上設定若已完成，無須重複設定；本機 `.env` 不會取代已設定的線上 Secret。

既有 `pnpm run deploy` 會先套用遠端 D1 migrations，再部署 Worker。直接 `wrangler deploy` 不會自動套用這次新增的資料表。此功能實作期間沒有執行遠端 migration、部署、commit 或 push。

## 備援與用量控制

- 每張照片最多送一次 OpenAI，不自動重試。AI 使用 JPEG 高品質辨識影像，保留照片仍另行壓縮存 R2；不先保存照片才辨識。
- 未設定時，前端先查可用狀態，不把照片送到 AI endpoint。狀態查詢 8 秒、AI 後端呼叫 75 秒上限，逾時走本機。
- 收到 `credit_balance_exhausted`、`insufficient_quota` 等額度錯誤時，D1 暫停同一 key／模型的 AI 呼叫 1 小時。期間所有參與者直接走本機；期滿後才允許新的使用者操作嘗試，不做背景付費請求。
- 一批多張照片中若 AI 耗盡或失敗，保留已成功的 AI 結果，其餘照片直接走本機，不會重複辨識或遺失照片。
- 預設全站每天最多 20 次 AI 嘗試，同一人每天最多 10 次；以 UTC 日期計算。全站可設定 1–100 次，上限包含失敗嘗試及保守預留，並發下也不會超發。這是額外次數限制，不是免費金額保證。
- 只有餐廳建立者／主揪能使用 AI endpoint；其他參與者可查看匯入後菜單。API 限定同源、既有訪客 session、圖片格式與 4 MB 本體上限。照片超過 AI 上限時改用本機。
- OpenAI `store=false`；未宣稱 Zero Data Retention。照片會送往 OpenAI 處理，其資料政策依使用的 API 帳號設定。模型輸出仍須人工確認，不將對話讀圖的表現當成 API 準確率。

## 點餐分類 tab

匯入品項保存 `recognizedCategory`，只有確實從辨識流程取得分類時才標記。點餐菜單中，只要有有效辨識分類，就顯示「全部」及現有分類 tab；部分未分類品項仍保留在「其他」。手機可橫向捲動 tab，不撐寬頁面。

若沒有辨識分類、全部是「其他」，或只有手動輸入的分類，維持原本列表。匯入／辨識／校對畫面不新增 tab。舊資料若缺少分類來源標記，但既有照片匯入紀錄能對應品項名稱與價格，會恢復分類 tab；沒有匯入證據或全部未分類時仍維持列表。既有資料及訂單無須重設。

## 驗證範圍

測試以替身攔截所有 OpenAI 請求，涵蓋 AI 成功、免費額度耗盡、限流、逾時／連線錯誤、輸出不完整、取消、多張照片途中切換、D1 持久化暫停及並發次數上限。分類 tab 測試涵蓋手動菜單、辨識分類、其他分類、切換及分類消失。這次沒有使用真實 OpenAI key 執行辨識，正式模型準確度仍待帳號設定後驗證。


本次已通過 `pnpm test`（76 項 Vitest 測試，另有 4 項部署設定測試）、`pnpm test:cloud`（16 項）、`pnpm lint`、`pnpm typecheck` 及 `pnpm build`。新增 migration 已在現有本機 D1 套用，未重設資料。桌面 Chrome 的 375px 手機寬度模擬確認頁面寬度維持 375px，343px 可視區內的 tab 可橫向捲動、點擊高度至少 44px，分類篩選正確；這不代表已完成 iPhone／Android 真機驗證。正式建置仍有既有的大型 JavaScript chunk 警告。

# Cloudflare 建立與部署

目前使用 Workers API + D1 + 私有 R2。`wrangler.jsonc` 只保留公開的設定範本，不含 `database_id` 欄位或佔位符；保留 `DB` binding、資料庫名稱及 migrations 位置。實際 Database ID 從本機 `.env` 或部署環境變數取得，產生不納入 Git 的完整設定檔。已手動建立 D1／R2 時，跳過建立資源的步驟即可。

## Cloudflare Builds 的必要設定

在 Cloudflare 控制台：**Workers & Pages → Splitly → Settings → Build → Build variables and secrets**，設定：

| 名稱                       | 值                                                  | 是否必填       |
| -------------------------- | --------------------------------------------------- | -------------- |
| `SPLITLY_D1_DATABASE_ID`   | 你已建立的 D1 Database ID；可選 Secret 遮蔽建置日誌 | 是             |
| `SPLITLY_D1_DATABASE_NAME` | D1 名稱，預設 `splitly-db`                          | 使用其他名稱時 |
| `SPLITLY_R2_BUCKET_NAME`   | R2 名稱，預設 `splitly-menu-photos`                 | 使用其他名稱時 |
| `CLOUDFLARE_ACCOUNT_ID`    | 帳號 ID                                             | 多帳號時可指定 |

這些是**建置／部署變數**，不是 Settings → Variables and Secrets 裡的 Worker 執行階段文字變數。D1／R2 仍透過真正的資源 binding 取得，不會用文字 ID 取代 `env.DB`。不要使用 `VITE_` 前綴，以免前端打包時曝光。

Build command 保持 `pnpm run build`，Deploy command 使用 `pnpm run deploy`。部署腳本會讀取變數、套用 migrations，再部署生成的 `wrangler.deploy.json`。缺少 ID 時會中止，不會自動建立新的資料庫。

**不可直接使用 `npx wrangler deploy` 作為本專案的 Deploy command。** Wrangler 不會把 `.env` 的 `SPLITLY_D1_DATABASE_ID` 自動填進 JSON 設定的 `database_id`。`pnpm run deploy` 才會先讀取設定、驗證實際 ID，並讓 migrations 與發布使用同一份 `wrangler.deploy.json`。直接部署來源範本會繞過這些步驟。

`.env` 已被 Git 忽略，Cloudflare 從 Git 拉下來的專案沒有你電腦裡的 `.env`。線上即使已設定 Worker runtime 變數，仍需確認 ID 設定在 **Build variables and secrets**；產生部署設定時使用的是建置／部署環境。

本機可先執行下列預檢，不會發布 Worker 或執行遠端 migration：

```sh
pnpm run deploy:check
```

預檢使用實際 `.env`／環境變數產生的設定執行 `wrangler deploy --dry-run`。它只能驗證本機設定與打包，不代表已驗證線上 Build 命令、帳號權限或資源是否存在。

本機使用忽略的 `.env`。資源識別資訊與本機 OpenAI 設定統一放在此檔；既有本機 D1 的識別資訊保留。新環境可複製 `.env.example` 為 `.env` 後填寫；實際值不要寫回 Git 追蹤的範本。生成的 `wrangler.local.json`、`wrangler.deploy.json` 與 `wrangler.test.json` 都已忽略，並以僅擁有者可讀寫的權限建立。

Database ID 是資源識別碼，不是能直接存取資料的憑證；真正的 Cloudflare API Token 由 Cloudflare Builds 或 Wrangler 登入管理，不放入前端或本機資源範本。

## 1. 登入你的 Cloudflare 帳號

在專案根目錄執行：

```sh
pnpm install
pnpm exec wrangler login
pnpm exec wrangler whoami
```

瀏覽器登入時，選擇目前託管 Splitly 的帳號。若有多個帳號，可在部署環境變數或 `.env` 設定 `CLOUDFLARE_ACCOUNT_ID`。database ID 與 account ID 是不同的值，都不是 API Token；不要將 API Token 或 Cookie 貼入設定檔。

## 2. 建立 D1

```sh
pnpm exec wrangler d1 create splitly-db
```

複製輸出中的 `database_id`，填入 Cloudflare Builds 的 `SPLITLY_D1_DATABASE_ID`，以及需要本機部署時的 `.env`。CLI 若詢問是否將 ID 自動寫入 Wrangler 範本，請跳過。控制台建立的資料庫則直接從 D1 頁面複製 Database ID。

## 3. 開通 R2、建立私有 bucket

先在 Cloudflare 控制台的 Storage & databases → R2 → Overview 完成 R2 開通流程。R2 有免費額度，但屬於按用量計費訂閱；請確認控制台顯示的條款後自行開通。

接著執行：

```sh
pnpm exec wrangler r2 bucket create splitly-menu-photos
```

保留預設私有存取。**不需要開啟 public development URL、自訂公開網域或建立 S3 API Key**；Worker 透過 `MENU_PHOTOS` binding 存取照片，瀏覽器必須通過活動成員權限才能讀取。

如果使用不同 bucket 名稱，請設定 `SPLITLY_R2_BUCKET_NAME`，不需將實際名稱寫回範本。

## 4. 本機驗證（不會修改線上資料）

```sh
pnpm build
pnpm db:migrate:local
```

啟動前後端只需一個終端機：

```sh
pnpm dev
```

此指令會確認本機 D1 migrations，再同時啟動 Wrangler API（8888 埠）與 Vite 前端。按 Ctrl+C 會一起停止。如果你已開著舊的 Vite，請先停止再重新執行。

若需要分開執行，兩個終端機分別使用 `pnpm dev:api` 與 `pnpm dev:web`。只啟動前端時，`/api` 會因後端未啟動而失敗。

開啟 Vite 印出的網址。Vite 將 `/api` 轉送至 `http://127.0.0.1:8888`，Wrangler 使用本機 D1 與本機 R2；不需要使用 `--remote`。

也可直接用 Wrangler 顯示的 `http://localhost:8888` 預覽建置後的完整應用程式。Cookie、訪客身分與舊 localStorage 都依網站來源區分；localhost、127.0.0.1、不同 port 與正式網域不共用資料。

檢查命令：

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:cloud
```

`test:cloud` 使用 `wrangler deploy --dry-run` 打包，再啟動獨立的 Miniflare 測試環境；不部署、不使用 Cloudflare 帳號，也不讀寫本機開發帳本或正式資料。

## 5. 部署正式版

確認資源與上述部署環境變數已設定後：

```sh
pnpm build
pnpm run deploy
```

`pnpm run deploy` 依序從環境變數生成忽略的設定、執行遠端 D1 migrations、部署 Worker 與前端靜態檔。初次遷移會建立資料表，不會自動搬移瀏覽器資料。往後 migrations 必須審查後執行，不可刪除正式資料庫重建。

如果沿用 Cloudflare 連接 GitHub 的自動部署：

- Build command：`pnpm run build`
- Deploy command：`pnpm run deploy`
- Root directory：專案根目錄
- 建置所用 API Token 需能部署 Workers、執行 D1 migrations 及綁定 R2。請在 Cloudflare 的建置設定管理 Token，勿放入前端環境變數。
- D1/R2 資源需先存在，Build variables and secrets 也需先填妥。請先完成上述資源設定與本機檢查，再自行 commit／push，避免觸發尚未準備好的自動部署。
- 預覽部署請使用獨立 Worker、D1 與 R2；本次尚未建立 staging 環境，請勿把未審查的預覽版本連到正式帳本。

## 6. 第一次使用與搬移舊資料

1. 開啟正式網站，系統自動建立訪客身分，不需註冊。
2. 不新增個人資料設定頁。訪客在加入活動時填寫暱稱，收款方式維持原本管理介面。訪客 Cookie 有效 180 天。
3. 在**原本使用的正式網址與瀏覽器**開啟空白雲端帳本，畫面若找到舊本機資料，會顯示「匯入本機帳本」。一次匯入 1–10 筆由 `local-user` 發起的活動；同一份帳本不可重複匯入。其他人發起的活動或超過 10 筆，需另外整理，不會自動刪除。
4. 匯入保留金額、餐點說明與歷史紀錄，重新產生資料 ID，將 Base64 照片搬到 R2；原 localStorage 不會刪除。其他人的銀行帳戶不會代為上傳，需本人加入後自行設定。
5. 主揪透過「邀請朋友」建立連結；選擇新成員加入，或認領已預先建立的成員。認領會將該成員的既有餐點與分攤紀錄綁定至加入者，不會再多建立一份分攤。
6. 餐廳建立者可邀請新成員加入自己建立的餐廳；主揪可邀請整個活動。邀請有效七天、每條限一人，主揪可撤銷尚未使用的邀請。

若先前已保存身分恢復連結，既有連結仍可使用；目前介面不額外提供個人資料與恢復連結設定頁。

## AI 金鑰與 Cloudflare 環境變數

線上辨識透過 Worker 的 `env.OPENAI_API_KEY` 讀取金鑰，另需 `MENU_AI_FREE_ONLY_CONFIRMED=true` 才會啟用。請在 **Workers & Pages → splitly → Settings → Variables and Secrets** 新增名稱為 `OPENAI_API_KEY` 的 **Secret**，儲存並部署設定。一般文字變數技術上也能讀取，但金鑰應使用 Secret 保護。

也可以統一在 **Build → Build variables and secrets** 設定 `OPENAI_API_KEY`（類型選 Secret）。`pnpm run deploy` 會讀取建置環境或本機 `.env`，只將這個金鑰透過 Wrangler `--secrets-file` 上傳為 Worker Secret；暫存檔放在系統暫存目錄，權限為 0600，成功或失敗後都會清除。不會上傳其他建置秘密，也不會將金鑰寫入 `wrangler.deploy.json`、前端或 Git。未提供金鑰時不覆寫既有 Worker Secret。`deploy:check` 不上傳金鑰，也不產生金鑰暫存檔。本機 `.env` 不會隨 Git 自動送到 Cloudflare；直接執行 `npx wrangler deploy` 仍會繞過本專案的同步流程。請勿將金鑰放入 `VITE_` 變數或 `wrangler.jsonc`。

建置環境的 `OPENAI_MENU_MODEL`、`MENU_AI_FREE_ONLY_CONFIRMED` 與 `MENU_AI_DAILY_LIMIT` 也會帶入 Worker vars。免費額度確認必須拼成 `true` 或 `false`，`ture` 會在部署前被拒絕；每日上限需為 1–100 的整數。只在使用者確實確認免費抵用額度且未開啟付費／自動加值時使用 `true`，此設定本身不是供應商的費用上限。

`keep_vars: true` 讓後續部署保留控制台新增的執行階段文字變數；設定檔內明確宣告的同名 `vars` 仍以設定檔為準。此選項不會恢復已遺失的變數，也不會把建置變數變成執行階段變數。現有 Worker secrets 由 Cloudflare 保留，不應將同名金鑰加入 `vars`。

確認是否啟用時，可上傳菜單查看「辨識方式」：應顯示 AI；若顯示「AI 尚未啟用」，請確認正確 Worker／環境、名稱大小寫、金鑰非空白及免費額度確認設定。設定正確並不代表帳號有可用免費額度；尚未確認額度時不要為驗證設定而呼叫 AI。

## 儲存設計與目前範圍

- `members`／`sessions`／`recoveries`：訪客資料、雜湊後的 Cookie token、恢復 token。正式 API 的操作人由 Cookie 決定，不接受前端指定身分。
- `activities`：每個活動各有一份 JSON 帳本與 revision。JSON 不含照片二進位；目前每活動上限 1 MB。`activity_members` 建索引，查詢只載入目前訪客參加的活動。
- 更新每次以單一活動為單位，版本檢查與寫入在 D1 atomic batch 中執行；版本落後回傳 409，前端重新讀取並請使用者重試，不會默默覆蓋別人的修改。
- `collections`：各人的收款方式，僅本人能修改；僅與本人共同參與活動的人可查看。
- `invites`：雜湊邀請 token、範圍、認領對象、有效期與使用狀態。
- `photos`：圖片 metadata；圖片位元組放在 R2。建立者／主揪可刪除照片，保留稽核紀錄，既有品項與帳目不受影響。點擊照片會在站內放大預覽。每張上限 500 KB，每間最多 4 張。上傳會檢查檔案格式與管理權限，讀取會檢查活動成員資格。上傳失敗會補償清理 R2。
- `object_deletions`：刪除活動時一併建立照片清理工作；每日 UTC 03:00 重試失敗的物件刪除，並清理過期 session／邀請／恢復 token。排程每次處理至多 100 張，活動刪除後照片立即無法透過 API 存取。
- 前端每 15 秒同步一次，重新聚焦時也會更新。現階段需要連線才能載入與儲存；斷線時保留已載入的畫面並提示，**尚未實作 IndexedDB 離線快取／離線操作佇列**。
- 過往活動仍是「顯示最近十筆」，並非自動刪除雲端資料。主揪可自行刪除活動。
- 菜單優先使用已啟用的雲端 AI，未啟用或無法使用時退回瀏覽器本機 PP-OCRv5 mobile。照片經辨識、校對並確認後，品項才會加入點餐選單；本機辨識不需 AI 金鑰。細節見 [菜單辨識](menu-recognition.md)。

## 官方文件

- [D1 建立](https://developers.cloudflare.com/d1/get-started/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [R2 開通](https://developers.cloudflare.com/r2/get-started/)
- [R2 bucket 建立](https://developers.cloudflare.com/r2/buckets/create-buckets/)
- [Workers static assets 與 API 路由](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)

資安檢查範圍與結果見 [資安檢查](security-review.md)。

[Cloudflare Builds 變數與秘密官方說明](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#build-variables-and-secrets)。

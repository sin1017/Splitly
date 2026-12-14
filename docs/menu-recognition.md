# 菜單照片辨識

餐廳建立者與活動主揪可從「一起點餐 → 匯入菜單」拍照或選擇照片，也可重新辨識已上傳的菜單。操作在同一畫面完成，不使用分頁 tab。

## 使用流程

1. 選擇 JPG、PNG、WebP，或使用手機相機拍攝；每張原始檔上限 15 MB，每間最多保留 4 張。
2. 優先使用後端 OpenAI Responses API 辨識；未設定、免費額度耗盡、限流、逾時或內容無效時，改用 PP-OCRv5 mobile。AI 模式會將照片送至 OpenAI，本機模式則在獨立 Worker 內完成，不送第三方。免費帳務條件及設定見 [AI 設定](./menu-ai-setup.md)。
3. AI 回傳經 schema 驗證的結構化品項；本機模式則依文字座標配對菜名與價格、判定所在分類區塊，排除可識別的電話地址。辨識文字轉為繁體顯示，原始文字仍保留供比較；不會推測缺少的菜名、價格、食材或過敏原。
4. 結果依分類顯示精簡清單，點鉛筆才展開編輯。可切換「只看待確認項目」；缺價、低信心、多規格及重複品項預設不勾選。展開品項時可編輯欄位；本機模式另可查看座標對應的原圖片段，AI 模式可對照完整照片及回傳文字。
5. 確認後整批匯入選取的有效品項，單次最多 200 個。所有有權查看此餐廳的成員都能在菜單中點餐。
6. 照片壓縮至每張 500 KB 內後存進私有 R2，品項存入 D1 並留下批次紀錄。照片保存成功、品項儲存失敗時，重試不會重複上傳照片。

完整菜單照片可點擊放大、縮小及捲動查看。餐廳建立者與主揪可刪除照片並留下紀錄，已匯入品項和訂單保留。辨識失敗時，已選照片仍可預覽並使用「重新辨識這些照片」重試；手動補充後匯入，也會保留該次選取的照片。關閉未儲存的匯入視窗會捨棄草稿。

點餐菜單只有在品項具備辨識分類來源時才顯示分類 tab，並保留「全部」與未分類的「其他」。沒有辨識分類、只有手動分類或舊資料缺乏來源資訊時維持列表。匯入流程本身仍不使用 tab。

辨識與匯入不等於送出訂單，不會自動建立任何人的消費，也不會改動既有訂單的單價。

## 本機模型與部署

- 正式前端已移除 Tesseract 及舊的語言模型，因此不再使用 `language_model_ngram_on` 等 Tesseract 參數。
- `scripts/prepare-ocr.mjs` 準備版本固定的 PP-OCRv5 mobile detection／recognition ONNX 模型，校驗 SHA-256 後快取到忽略的 `public/ocr/`，並複製 ONNX WASM、OpenCV 與字典。模型來源、校驗值及歸屬說明在程式和 `scripts/ocr-assets/NOTICE.txt`。
- `pnpm dev`、`pnpm test`、`pnpm build` 都會準備資源。乾淨環境第一次需要網路下載約 20.5 MB 模型；校驗失敗會中止，不會部署損壞模型。之後模型內容不變時直接使用快取。
- 使用者第一次辨識需從同一網站載入模型、OpenCV 與 ONNX WASM，合計約 45 MB 未壓縮資源；後續快取由瀏覽器處理，未宣稱完全離線可用。本機備援不需要 AI API 金鑰，也不消耗 Workers AI 用量。AI 優先模式需要後端 OpenAI API key，使用該 organization 的 API 抵用額度。
- 單執行緒 WASM 放在獨立 Worker，避免辨識阻塞頁面；取消／關閉會終止 Worker。每次作業結束即釋放 Worker，作業內多張照片共用模型。偵測影像最長邊限制 1600、最多處理 500 個文字框，保留照片的壓縮規則獨立於辨識影像。
- 需要支援 Worker、WebAssembly SIMD、createImageBitmap 與 OffscreenCanvas 的近期 Safari／Chrome。較舊瀏覽器會顯示錯誤並保留照片；沒有默默改用付費雲端辨識。

## 準確性與驗證範圍

此版比原 Tesseract 更適合本次提供的多欄深色菜單，但仍有少數菜名錯字及漏字，尤其罕見食材。高信心也可能錯誤，未標示待確認不代表絕對正確；未辨識出過敏原也不代表沒有過敏原。不使用這張照片專用的分欄座標或菜名更正表。

本次照片實測詳見 [評估報告](./menu-recognition-evaluation.md)。桌面 Chrome 已實際執行 `recognizeMenu`、Worker、同站模型載入及照片處理；尚未實測真機 iPhone／Android 的效能和記憶體。

一般測試 `pnpm test`：包含實際 PP-OCRv5 WASM 圖片辨識、CTC／輸入正規化、欄位分類、價格配對、地址排除、重複品項、權限、照片保存及匯入流程。另有 React StrictMode 下的照片網址生命週期、辨識失敗後原照片預覽與重試回歸測試。自製清楚 PNG 測試通過不代表所有真實菜單的準確率。

可選的真實照片評估：將私人照片轉成 PNG 並放在專案外，執行：

```sh
SPLITLY_OCR_SAMPLE=/private/tmp/menu.png SPLITLY_OCR_OUTPUT=/private/tmp/menu-result.json pnpm exec vitest run src/features/orders/__tests__/ocr-engine.test.ts
```

此額外測試的 20 組預期值針對本次提供的示範菜單，不能直接拿來評分其他菜單。輸出含辨識文字，請勿加入 Git。原圖不隨專案提供。

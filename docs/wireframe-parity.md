# 原始 wireframe / React 比對紀錄

比對來源：`wireframe/index.html`、`orders.js`、`expenses.js`、`banks-data.js`。保留原始檔案，未用 React 覆寫設計稿。

| 流程            | 比對結果與處理                                                                                                     | React 位置                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| 新增項目        | 保留「發起點餐／已發生支出」分流；餐廳不用預填實付或分攤                                                           | features/forms.tsx                      |
| 餐廳名稱        | 補上其他自訂名稱；編輯既有自訂名稱時正確還原                                                                       | features/forms.tsx                      |
| 服務費          | 無、10%、自訂 0–100%，保留兩位小數；建立與編輯皆支援                                                               | features/forms.tsx                      |
| 餐廳設定        | 建立者／主揪管理；主要代付可稍後指定；異動原因與前後姓名、名稱、日期、服務費、成員及代付者留存                     | features/forms.tsx                      |
| 菜單照片        | 多張菜單照片、OCR 與原圖檢視；辨識菜名／價格／說明，校對後批次匯入                                                 | features/orders.tsx                     |
| 菜單維護        | 名稱、價格、分類、供應狀態、原因；菜單使用單一完整清單、不依分類分 tab，照片匯入不用推斷分類；既有點餐保留價格快照 | features/orders.tsx                     |
| 點餐與共享      | 數量、個人／指定共享、全選／清除、糖冰、備註、送出草稿皆保留                                                       | features/forms.tsx                      |
| 點餐輪次        | 主揪／建立者鎖定、重新開放；舊單固定，新輪可重複點同一道餐；無「請勿重複點餐」                                     | features/orders.tsx、lib/domain.ts      |
| 管理異動        | 管理者可修正／取消已鎖定單，需原因；記錄前後資料，補齊糖冰                                                         | features/forms.tsx、features/orders.tsx |
| 餐廳核算        | 增補共同代付者、自訂各人分攤；合計需一致；更新同一支出，不重複入帳，既有還款保留                                   | features/orders.tsx                     |
| 一般支出        | 名目預設／其他、日期、實付、服務費、多代付、平均／權重／自訂、部分人共享、備註                                     | features/forms.tsx                      |
| 費用明細        | 總表、僅自己、日期與搜尋、每筆分攤／代付細節                                                                       | features/expenses.tsx                   |
| 成員範圍        | 各項目獨立名單；補回參與對照表，包含餐廳與已入帳住宿／交通等費用                                                   | features/overview.tsx                   |
| 邀請示意        | 補回全活動／單餐廳範圍與暱稱加入預覽；與原稿同樣不建立跨裝置真實邀請                                               | components/app-shell.tsx                |
| 收款設定        | 銀行、現金、LINE Pay 獨立開關；銀行下拉、帳號複製；無多餘搜尋 input                                                | features/settlement.tsx                 |
| 付款／沖帳      | 部分付款、後五碼選填、收款人確認才沖帳、重複確認不重複計算                                                         | features/settlement.tsx、lib/domain.ts  |
| 撤銷收款        | 補回收款人撤銷、雙方餘額還原、恢復待確認，撤銷時間寫入備註                                                         | features/settlement.tsx、lib/domain.ts  |
| 活動建立        | 名稱、目的、日期；補回目的「其他」；聚餐切換時預設同日，可自行調整日期                                             | features/forms.tsx                      |
| 歷史活動        | 真實 mock 獨立帳本與活動切換；歷史列表最近 10 筆；不自動刪除帳本                                                   | features/overview.tsx                   |
| RWD／選單／金額 | 保留手機版面與有界限的錨定選單；付紅、收綠、零額中性                                                               | components/shared.tsx、styles.css       |

## 原稿與 React 都尚未串接的項目

- AI 備援辨識與爬蟲取得菜單尚未實作；OCR 與 R2 菜單照片儲存已完成。
- 跨裝置多人同步、正式邀請／訪客驗證與伺服器權限。
- 真實銀行及 LINE Pay 金流、PWA 安裝與正式離線同步。

照片只儲存在目前瀏覽器：每張上限 500 KB，每家最多四張。瀏覽器容量不足時顯示儲存警告；清除網站資料會失去 mock 資料。這是前端預覽的限制，不代表已完成正式儲存方案。

## 專案位置

React、套件設定、CI、Git 與部署設定皆在 Splitly 根目錄。`wireframe/` 只有四份原始 HTML/JS 設計稿；開發與建置自動複製到忽略追蹤的 `public/wireframe/` 供 `/wireframe/` 查看。

## 驗證

執行 ESLint、TypeScript、Vitest 與 Vite production build。回歸涵蓋服務費、自訂名稱、分攤金額守恆、管理權限、鎖定與加點、付款確認冪等、撤銷還原、選單及所有頁面載入。本次未完成瀏覽器視覺驗收，新增表單手機實際觀感仍需 UI review。

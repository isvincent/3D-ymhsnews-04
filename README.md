# 梅高新聞時光膠囊館

桃園市立楊梅高級中等學校歷年新聞剪輯的 **3D 互動典藏館**。每一年是一顆時光膠囊，點開才會浮出當年的剪報卡片，點卡片閱讀 PDF 原件。另外保留未來 10 年的封存膠囊。

- 首頁：`index.html`
- 純靜態網站，不需建置，可直接放上 **GitHub Pages**
- 支援 **RWD**（桌機、平板、手機直立與橫向）與 **PWA**（可安裝到主畫面，3D 場景可離線瀏覽）

---

## 功能一覽

| 區域 | 內容與互動 |
|---|---|
| 時光膠囊環 | 每年一顆，「今年」在正前方。綠色＝已收錄、黃色＝今年、灰色＝尚無剪報、橘色鎖環＝未來膠囊。點膠囊：開蓋、光束、剪報卡片浮出；點卡片：翻轉後開啟 PDF |
| 中央全息台 | 立體校徽（倒三角形擠出體，正面貼校徽）、旋轉光環、典藏機械手臂（會轉向被選的膠囊） |
| 主播台與電視牆 | 輪播頭條（點擊開啟該則剪報）、各年長條圖、典藏儀表板、時鐘、膠囊狀態格、跑馬燈、ON AIR 燈箱；攝影機（點擊切換鏡頭）、搖臂、搖頭燈、提詞機 |
| 印刷機 | 滾筒與輸送帶運轉，壓力錶與印量計。按紅色按鈕印號外，報紙依物理效果掉落堆疊 |
| 衛星轉播車 | 天線旋轉、信號燈閃爍。點擊即重新同步剪報資料 |
| 導播控制台 | 音訊波形（Tone.js 即時音量）、雷達、同步資訊，以及閃爍按鈕、推桿、旋鈕 |
| 合訂本書架 | 每年一本（含未來空白本），點書直接開啟那年的膠囊 |
| 人物 | 主播、記者、學生、印刷技師、工程師、攝影師、導播。點擊會說話、揮手、跳躍，台詞取自真實剪報標題（開音效時主播與記者會朗讀） |
| 介面 | 全站搜尋、年度清單與篩選、分頁、PDF 上一則／下一則、已讀標記、自動導覽、⌂ 回到全景、音效開關、安裝按鈕 |

### 操作

| 裝置 | 旋轉 | 縮放 | 平移 |
|---|---|---|---|
| 桌機 | 左鍵拖曳 | 滾輪 | 右鍵拖曳 |
| 手機／平板 | 單指拖曳 | 雙指捏合 | 雙指拖曳 |

`Esc` 關閉視窗；⌂ 隨時回到全景。

### 網址參數

| 網址 | 效果 |
|---|---|
| `?year=2019` | 進場後直接打開 2019 年膠囊 |
| `?year=now` | 打開今年的膠囊 |
| `?tour=1` | 進場後自動導覽 |

---

## 使用技術

| 用途 | 技術 |
|---|---|
| 3D 幾何、材質、光源、陰影、鏡頭 | [Three.js](https://threejs.org/) r170 ＋ OrbitControls |
| 鏡頭飛行、開蓋、卡片動畫 | [GSAP](https://gsap.com/) 3.12 |
| 背景音樂、音效、音量表 | [Tone.js](https://tonejs.github.io/) 15（另用瀏覽器語音朗讀） |
| 報紙掉落物理 | [Rapier](https://rapier.rs/) 0.14（載入失敗時改用 GSAP 動畫） |
| 離線、安裝 | Web App Manifest ＋ Service Worker |

函式庫都從 jsDelivr CDN 載入，不需要 npm。

---

## 檔案結構

```
.
├── index.html                  首頁
├── manifest.webmanifest        PWA 設定（名稱、圖示、主題色、捷徑）
├── sw.js                       Service Worker（離線快取）
├── .nojekyll                   讓 GitHub Pages 不經 Jekyll 處理
├── .gitignore
├── README.md
├── 校徽.jpg                     原始校徽
├── assets/
│   └── emblem.jpg              網站使用的校徽
├── icons/
│   ├── icon-192.png            PWA 圖示
│   ├── icon-512.png
│   ├── maskable-512.png        Android 自適應圖示
│   ├── apple-touch-icon.png    iOS 主畫面圖示
│   └── favicon-32.png
├── css/
│   └── style.css               介面樣式與 RWD 斷點
├── src/
│   ├── main.js                 進入點：渲染器、鏡頭、點擊、導覽、同步
│   ├── config.js               設定（liveUrl、未來年數、每頁卡片數）
│   ├── data.js                 讀取資料、解析「日期_主題.pdf」
│   ├── world.js                地板、報紙牆、燈光、校徽全息台、機械手臂
│   ├── capsules.js             時光膠囊、開蓋動畫、剪報卡片
│   ├── studio.js               主播台、電視牆、攝影機、印刷機、轉播車、控制台、書架、人物
│   ├── people.js               人物模型與動作
│   ├── ui.js                   年度面板、PDF 視窗、搜尋、對話泡泡
│   ├── audio.js                Tone.js 音效
│   ├── physics.js              Rapier 物理
│   └── pwa.js                  Service Worker 註冊、安裝按鈕、離線提示
├── data/
│   └── news.json               剪報清單（年份 → 檔案）
├── apps-script/
│   └── Code.gs                 即時讀取雲端硬碟的 API（選用）
├── tools/
│   ├── serve.py                本機預覽伺服器
│   └── update-news.ps1         從 Apps Script 下載最新 news.json
└── .github/workflows/
    ├── pages.yml               推送後自動部署 GitHub Pages
    └── update-news.yml         每天自動更新 news.json（選用）
```

---

## 本機預覽

```powershell
python tools/serve.py
```

開啟 <http://127.0.0.1:8765>。不能直接雙擊 `index.html`，因為瀏覽器會阻擋 `file://` 讀取資料與 Service Worker。

---

## 上傳到 GitHub 並發佈

### 方法一：網頁上傳（不需安裝 Git）

1. 到 GitHub 建立新的 repository，例如 `ymhs-news-capsule`，設為 **Public**。
2. 在 repository 頁面點 **Add file → Upload files**，把本資料夾**裡面的所有檔案與資料夾**拖進去，包含 `.github`、`.nojekyll`、`.gitignore`，再按 **Commit changes**。
   - Windows 檔案總管預設不顯示以「.」開頭的檔案，可在「檢視 → 顯示 → 隱藏的項目」打開。
   - 不需上傳 `.claude/` 與 `release/`。
3. 進入 **Settings → Pages**，在 **Source** 選 **GitHub Actions**。
4. 到 **Actions** 分頁等「Deploy to GitHub Pages」跑完（約 1 分鐘），網址會是：
   `https://<帳號>.github.io/<repository 名稱>/`

### 方法二：Git 指令

```powershell
git init
git add .
git commit -m "梅高新聞時光膠囊館"
git branch -M main
git remote add origin https://github.com/<帳號>/<repository 名稱>.git
git push -u origin main
```

然後同樣到 **Settings → Pages** 把 Source 設為 **GitHub Actions**。

> 所有路徑都是相對路徑，放在 `https://帳號.github.io/任意名稱/` 子路徑下也能正常運作。

---

## 安裝成 App（PWA）

| 裝置 | 作法 |
|---|---|
| 電腦 Chrome／Edge | 點頂列「⤓ 安裝」或網址列右側的安裝圖示 |
| Android Chrome | 點「⤓ 安裝」或選單「加到主畫面」 |
| iPhone／iPad Safari | 「分享」→「加入主畫面」 |

安裝後以全螢幕開啟。

**離線時**：網站程式、3D 函式庫和剪報清單都已快取，所以 3D 場景、膠囊與卡片都能瀏覽。PDF 原件存放在 Google 雲端硬碟，需要連線才能閱讀。

**更新**：Service Worker 對網站檔案採「網路優先」策略，連線時一定拿到最新版。每次部署時，GitHub Actions 會自動更換 `sw.js` 裡的快取版本號。

---

## 新增年份與剪報

雲端硬碟根資料夾：<https://drive.google.com/drive/folders/13BCUSDr706Oahv922mA8EaUQfSoAPxsb>

1. 每年一個「`YYYY年`」資料夾，例如 `2027年`。
2. 檔名格式為「`日期_主題.pdf`」，例如 `2027.03.15_梅高繁星放榜.pdf`。`2027.3.15主題.pdf`、`20270315_主題.pdf` 也能辨識。
3. 檔案共用設定須為「知道連結的人都能檢視」（網站用 Google Drive 預覽嵌入 PDF）。

膠囊數量會自動計算：從最早的年份排到「今年與最新資料年份中較晚的那一年」，之後再接 `futureYears`（預設 10）顆未來膠囊。新增一年時，對應的未來膠囊會自動解鎖。

### 讓網站讀到新檔案（擇一）

**A. 即時讀取（建議）**

1. 到 <https://script.google.com> 新增專案，貼上 `apps-script/Code.gs`。
2. 選「部署 → 新增部署作業 → 網頁應用程式」，執行身分選「我」，存取權選「所有人」。
3. 把產生的 `.../exec` 網址填入 `src/config.js` 的 `liveUrl`，再提交到 GitHub。

之後只要在 Drive 放檔案，網站最多 10 分鐘內就會讀到。在場景中點「衛星轉播車」可立即同步。

**B. 由 GitHub 每天自動更新 `news.json`**

1. 完成 A 的步驟 1–2，取得網址。
2. GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**，名稱填 `NEWS_API_URL`，值填該網址。
3. 「Update news data」流程會每天台灣時間 06:00 執行。清單有變動時，它會提交 `data/news.json` 並重新部署。也可以在 **Actions** 分頁手動執行。

**C. 手動更新**

```powershell
powershell -ExecutionPolicy Bypass -File tools\update-news.ps1 -Url "https://script.google.com/macros/s/XXXX/exec"
```

執行後把 `data/news.json` 上傳到 GitHub。

### `news.json` 格式

```json
{
  "generated": "2026-12-18",
  "rootFolder": "13BCUSDr706Oahv922mA8EaUQfSoAPxsb",
  "years": [
    {
      "year": 2009,
      "folderId": "…",
      "items": [
        { "id": "Drive 檔案 ID", "name": "2009.06.06_梅高管樂班發表會.pdf", "date": "2009-06-06", "title": "梅高管樂班發表會", "mime": "application/pdf" }
      ]
    }
  ]
}
```

`date` 與 `title` 可以省略，網站會從 `name` 自動解析。

---

## RWD 斷點

| 條件 | 版面 |
|---|---|
| 寬度 ≥ 1600px | 側欄加寬到 440px |
| 寬度 ≤ 1050px | 按鈕只顯示圖示，側欄 340px |
| 寬度 ≤ 760px（直立） | 頂列分兩行（搜尋獨立一行）、年度清單改為可收合的底部抽屜、每頁 6 張卡片（2 欄）、PDF 全螢幕 |
| 高度 ≤ 520px（橫向手機） | 精簡頂列、窄側欄、每頁 8 張卡片（4 欄 2 列） |
| 低記憶體手機 | 自動降低解析度與陰影品質 |
| 系統開啟「減少動態效果」 | 關閉介面轉場動畫 |

所有版面都會避開 iPhone 瀏海與底部橫條（safe-area）。鏡頭取景也會避開側欄或抽屜，讓卡片保持在可見區域中央。

---

## 自訂設定（`src/config.js`）

| 項目 | 說明 | 預設 |
|---|---|---|
| `liveUrl` | Apps Script 網址；留空則讀 `data/news.json` | `''` |
| `futureYears` | 保留的未來膠囊數 | `10` |
| `pageSize` | 桌機每頁卡片數 | `12` |
| `pageSizeMobile` | 直立手機每頁卡片數 | `6` |
| `pageSizeLandscape` | 橫向手機每頁卡片數 | `8` |

---

## 瀏覽器支援

支援 WebGL 2 的新版 Chrome、Edge、Firefox 與 Safari（iOS 15 以上）。不支援 WebGL 的瀏覽器會顯示提示訊息。

// 網站設定：新增年份或剪報時通常不需改這裡。
export const CONFIG = {
  title: '梅高新聞時光膠囊館',
  schoolName: '桃園市立楊梅高級中等學校',
  driveFolderUrl: 'https://drive.google.com/drive/folders/13BCUSDr706Oahv922mA8EaUQfSoAPxsb',

  // 部署 apps-script/Code.gs 為「網頁應用程式」後，把網址貼在這裡，
  // 網站就會直接讀取雲端硬碟最新內容；留空則讀取 data/news.json。
  liveUrl: '',
  dataUrl: 'data/news.json',

  // 在「今年」與最新資料年份之後，保留幾年的未來膠囊
  futureYears: 10,

  // 每頁浮出的剪報卡片數（桌面／直立手機／橫向手機）
  pageSize: 12,
  pageSizeMobile: 6,
  pageSizeLandscape: 8,
};

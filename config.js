// ── 云端同步设置 / Cloud sync config ──────────────────────────────
// 留空 (null) = 只用本机模式，所有功能可用，但不能多人实时共编。
// 填入 Firebase 项目的 Web App 配置即可启用 Google 登录 + 共享地图。
// Leave null for local-only mode. Paste your Firebase web config to enable
// Google sign-in and shared, real-time maps.  (See README.md)
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBT2_dtxcuz-7FsCnfkJo5TtnDjS8DM8gQ",
  authDomain: "mypoint-c315e.firebaseapp.com",
  projectId: "mypoint-c315e",
  storageBucket: "mypoint-c315e.firebasestorage.app",
  messagingSenderId: "710756664773",
  appId: "1:710756664773:web:ff0be34f5242f616f577ac"
};

// ── Google 地点搜索 + Google 卫星图 / Google Places + satellite ─────────────
// 这把金钥只能在 bryanwoo988.github.io 使用，而且只开放 Places API (New) 和 Map Tiles API，
// 每日用量有上限（Google Cloud 项目 mypoint-maps）。留空 = 用免费的 OpenStreetMap 搜索和 Esri 卫星图。
// Restricted to bryanwoo988.github.io + Places API (New) + Map Tiles API, with daily quotas.
// Leave empty to use the free OpenStreetMap search and Esri satellite instead.
window.GOOGLE_KEY = "AIzaSyBXhRlDXnPm1eK0OOYRtWHCmaAzF2nM9uQ";

// ── 手机通知 / Phone notifications ─────────────
// 发通知的小服务（worker/ 资料夹，放在 Cloudflare）的网址。留空 = 没有手机通知，留言和动态照常。
// Address of the small sender in worker/ (Cloudflare). Empty = no phone notifications; comments still work.
window.PUSH_URL = "https://mapnotes-push.hockhynnwoo.workers.dev";

/* 例 / Example:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  appId: "1:123:web:abc"
};
*/

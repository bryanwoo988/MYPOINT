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

/* 例 / Example:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  appId: "1:123:web:abc"
};
*/

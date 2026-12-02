// ── 云端同步设置 / Cloud sync config ──────────────────────────────
// 留空 (null) = 只用本机模式，所有功能可用，但不能多人实时共编。
// 填入 Firebase 项目的 Web App 配置即可启用 Google 登录 + 共享地图。
// Leave null for local-only mode. Paste your Firebase web config to enable
// Google sign-in and shared, real-time maps.  (See README.md)
window.FIREBASE_CONFIG = null;

/* 例 / Example:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  appId: "1:123:web:abc"
};
*/

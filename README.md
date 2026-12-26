# 地图笔记 Map Notes

一个可以安装到手机主屏幕的地图收藏 App（PWA）。

## 功能
- 自定义**标签**（emoji + 颜色），一个地点可以有多个标签，按标签筛选
- **想去 / 去过** 状态、自己的 ★ 评分、备注
- **多张地图**（例如「吉隆坡美食」「日本旅行」）
- 离家距离、按距离 / 最新 / 评分排序
- 一键打开 Google 地图看**评价和营业时间**，一键 **Google 导航 / Waze**
- **共享地图**：用 Google 登录，邀请朋友一起实时编辑（需要设置 Firebase，见下方）
- 快照链接、备份导出导入（连同照片，一个 ZIP）、导入 Google Takeout 的「已保存的地点」
- 繁中 / 简中 / English，浅色 / 深色模式，离线可用
- 地图样式：标准、街道、地形、卫星（右下角图层按钮）
- 分类可以自己排序（设置 → 标签 → ↑↓）

## 只想自己用（不需要账号）
`config.js` 保持 `null`，直接把整个文件夹拖到 https://app.netlify.com/drop 就有网址。
手机用 Safari / Chrome 打开 → 分享 → 「添加到主屏幕」。

## 开启 Google 登录 + 多人共享（免费，约 10 分钟）
1. 打开 https://console.firebase.google.com → **添加项目**（不用开 Google Analytics）。免费的 Spark 方案即可。
2. 项目首页点 **</>（Web）** 新增 Web 应用 → 复制显示的 `firebaseConfig`，贴进 `config.js`：
   ```js
   window.FIREBASE_CONFIG = { apiKey: "...", authDomain: "xxx.firebaseapp.com", projectId: "xxx", appId: "..." };
   ```
3. 左侧 **Authentication** → 开始使用 → **Sign-in method** → 启用 **Google**。
4. 左侧 **Firestore Database** → 创建数据库（选「正式版模式」，地区选 asia-southeast1 新加坡）→ **规则（Rules）** 标签 → 把 `firestore.rules` 的内容整个贴上 → 发布。
5. 部署（推荐 Firebase Hosting，Google 登录最稳）：
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use mypoint-c315e
   firebase deploy             # 会同时发布网站和安全规则
   ```
   完成后网址是 `https://<项目ID>.web.app`。
   如果改用 Netlify 等其他网址，要到 Authentication → Settings → **已获授权的网域** 加上你的网址。

## 怎么共享
每张地图有**自己的成员和邀请码**，例如「地图 1」只分享给 A，「地图 2」只分享给 B 和 C，互相看不到。

- 邀请：地图名称 ▾ → 地图旁的 👥 → **分享链接**，或把 **6 位邀请码** 告诉朋友（可以自定义邀请码，改了之后旧的就失效）。
- 加入：朋友打开链接，或在 App 里 地图名称 ▾ → **输入邀请码加入**。可以「直接加入」（不用账号），也可以用 Google 登录。
- 管理：地图旁的 ⋯ 可以看到成员，建立者可以把人移出。

### 开启「直接加入」（不用账号）
Firebase → Authentication → Sign-in method → **Add new provider** → **Anonymous** → 启用。

## 已知限制
- 「评价·营业」是跳到 Google 地图查看，App 内不直接显示星级（那需要付费的 Google Places API）。
- 与 Google 地图收藏不能双向同步（Google 没有开放这个接口），只能用 Takeout 单向导入。
- 搜索用的是 OpenStreetMap 资料，小店可能搜不到 → 直接贴 Google 地图分享链接最准。

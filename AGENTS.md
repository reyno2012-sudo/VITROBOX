# VITROBOX — 音乐播放器与可视化界面
React 19 + TypeScript 7 + Vite 8 + Express 4 + Vercel

<directory>
api/ - Spotify OAuth 与服务端 API。
public/ - 播放器封面、音频和静态资源。
scripts/ - 构建辅助与 OAuth 路由校验。
src/ - 播放器界面、状态和视觉模块。
</directory>
<config>
package.json - 依赖、脚本与运行入口。
vite.config.ts - Vite 开发和构建配置。
server.ts - 本地 Express 开发服务。
vercel.json - Vercel API 与页面路由配置。
</config>

依赖沿用现有模块边界。
界面状态由 React 组件接收。
Spotify 请求经现有 API 路由。

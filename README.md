# TeamWebsite

一个基于 React、TypeScript 和 Three.js 的团队展示网站，包含 3D 场景、页面交互和项目展示内容。

## 环境要求

- Node.js
- npm

## 本地运行

在项目根目录打开终端，执行：

```bash
npm install
npm run dev
```

启动后，根据终端显示的地址访问本地网站。默认地址为：

```text
http://localhost:3000/
```

## 构建项目

执行以下命令生成生产环境文件：

```bash
npm run build
```

构建完成后，生成的文件位于 `dist/` 目录。

## 本地预览构建结果

```bash
npm run preview
```

根据终端显示的地址打开页面，即可预览生产构建版本。

## 环境变量

如果需要使用 Gemini API 相关功能，请参考项目中的 `.env.example` 创建 `.env` 文件，并填写所需配置。

请勿将真实 API Key 提交到公开仓库。

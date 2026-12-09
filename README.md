# XiaoV2Board 前端主题

一个面向 XiaoV2Board 的现代化用户中心前端主题，界面设计参考 Vercel Dashboard，使用 Vue 3、Vite、Tailwind CSS 等技术构建。

> **注意：本项目仍在开发中，尚未完成全面测试，功能可能不完善，也可能存在 Bug、显示异常或兼容性问题。请勿未经测试就直接用于正式生产环境。使用前请自行备份并充分测试。**

## 项目技术

- Vue 3
- Vite
- Tailwind CSS
- Vue Router
- Vuex
- Axios
- Lucide Vue
- ECharts
- Vue I18n（简体中文、英文）

## 项目结构

```text
src/
├── api/          # API 接口模块
├── assets/       # 静态资源与样式
├── components/   # 公共组件与 UI 组件
├── composables/  # Vue 组合式函数
├── i18n/         # 多语言配置
├── router/       # 路由配置
├── store/        # Vuex 状态管理
├── utils/        # 工具函数
└── views/        # 页面视图
```

## 本地开发

安装依赖：

```bash
npm install
```

复制环境变量配置：

```bash
cp .env.example .env
```

启动开发服务器：

```bash
npm run dev
```

## 构建与预览

请先在 `.env` 中配置 XiaoV2Board 后端 API 地址（通常以 `/api/v1` 结尾），再执行：

```bash
npm run build
npm run preview
```

## API 说明

本项目的 API 模块根据 XiaoV2Board 对应的 EZ-Theme API 参考实现。Axios 请求会从本地读取 `auth_data`，并将其放入 `Authorization` 请求头；POST 请求使用 `application/x-www-form-urlencoded` 格式。

不同面板版本或后端配置可能存在差异，实际接口字段及功能请以目标 XiaoV2Board 面板为准。正式使用前，请逐项验证登录、订阅、订单、钱包、工单等功能。

## 免责声明

- 本项目目前处于开发阶段，功能和界面仍可能持续调整。
- 项目尚未经过完整、全面的测试，可能存在未知 Bug、接口兼容问题或数据展示错误。
- 请在测试环境中验证功能，并在部署前做好数据与配置备份。
- 因使用本项目造成的数据丢失、服务中断或其他损失，请使用者自行评估和承担风险。

## 作者

**ChatGPT**

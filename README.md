# Vercel 风格的 v2board 前端

一个面向 XiaoV2Board、XBoard 和 V2Board 的现代化用户中心前端，界面设计参考 Vercel Dashboard，使用 Vue 3、Vite、Tailwind CSS 等技术构建。

> **注意：本项目仍在开发中，尚未完成全面测试，功能可能不完善，也可能存在 Bug、显示异常或兼容性问题。不同面板版本的 API 可能存在差异，请勿未经测试就直接用于正式生产环境。**

## 支持的面板

通过环境变量选择后端：

- `VITE_PANEL_TYPE=xiaov2board`
- `VITE_PANEL_TYPE=xboard`
- `VITE_PANEL_TYPE=v2board`

当前版本以三个面板共有的用户 API 为兼容基础。登录、用户资料、套餐、订单、支付、订阅、流量、推广和工单等功能，仍需根据实际后端版本逐项验证；扩展插件、礼品卡及定制接口不保证完全一致。

## 环境配置

复制 `.env.example` 为 `.env`，配置面板类型和 API 地址：

```env
VITE_PANEL_TYPE=xboard
VITE_API_BASE_URL=https://panel.example.com
```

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
├── api/          # API 接口与统一请求层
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

```bash
npm install
cp .env.example .env
npm run dev
```

## 构建与预览

```bash
npm run build
npm run preview
```

## API 兼容说明

统一请求层负责 API Base URL、Authorization 认证头、Laravel 表单格式 POST 请求及常见登录过期处理。三个面板的基础 API 有较高的继承关系，但不同分支、版本和插件可能改变接口路径、字段或返回结构。

请在目标面板上实际测试登录、注册、用户资料、套餐、下单、支付、订阅、流量、钱包、推广和工单。某个面板不支持的接口或插件功能，需要单独适配，不能仅凭面板名称推断其可用。

## 免责声明

- 本项目目前处于开发阶段，功能和界面仍可能持续调整。
- 项目尚未经过完整、全面的测试，可能存在未知 Bug、接口兼容问题或数据展示错误。
- 请在测试环境中验证功能，并在部署前做好数据与配置备份。
- 因使用本项目造成的数据丢失、服务中断或其他损失，请使用者自行评估和承担风险。

## 作者

**ChatGPT**

## 开源协议

本项目基于 **MIT License** 开源。你可以自由使用、复制、修改、合并、发布、分发、再许可和/或销售本软件的副本，但须遵守 MIT License 中的版权声明和许可声明要求。

完整许可条款请查看仓库根目录下的 [LICENSE](./LICENSE) 文件。

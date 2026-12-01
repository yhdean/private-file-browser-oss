# 私人文件库 · Vue 前端

Vue 3 + TypeScript + Tailwind CSS + Lucide Vue 实现的新版前端，覆盖：

| 页面 / 弹窗 | 说明 |
|---|---|
| 登录页 | 密码显隐切换、错误提示、登录失败限速提示 |
| 我的文件 | 表格 + 移动端卡片列表；搜索过滤、按名称/大小/时间排序、面包屑、多选批量删除、拖拽上传 |
| 文件上传 | 多文件逐个上传、实时进度、传输诊断（HTTP 状态 / 已用时间 / 平均速率） |
| 重命名 | 行内编辑（含同名报错状态）；移动端使用重命名弹窗 |
| 新建文件夹 / 文件 | 名称弹窗，冲突时显示错误 |
| 分享文件 | 永久有效 / 自定义截止日期，生成并复制分享链接与直接下载链接 |
| 分享管理 | 全部 / 永久有效 / 限时有效 Tab，复制链接、撤销分享 |
| 代码编辑 / 预览 | 左右分栏：语法高亮编辑器（Tab 缩进、Ctrl+S 保存）+ 沙箱 HTML 预览 / 大纲 |
| 回收站 | 多选还原、彻底删除确认框，30 天保留 |
| 预览设置 | 默认预览方式、代码高亮、行号、编辑器主题、字号、可预览扩展名、大小上限 |
| 更多操作 | 下载、移动到、复制到（原项目功能） |

## 开发

```bash
cd frontend
npm install
npm run dev        # 本地响应式 Mock 数据，无需后端（任意用户名/密码可登录）
npm run dev:api    # 连接本地 Flask 后端（默认 http://127.0.0.1:18081，代理 /_api）
npm run build      # 类型检查并构建到 ../web，由 Flask 在 /_ui/ 提供
npm run build:mock # 纯前端演示包（dist-mock/，可静态托管）
```

## 目录结构

```
src/
  api/
    types.ts   # 与后端 JSON 结构一一对应的类型 + FileApi 接口
    http.ts    # Axios 实例：会话 Cookie、X-CSRF-Token、统一错误 ApiError、401 跳转登录
    real.ts    # 对接 /_api 的实现
    mock.ts    # 本地响应式 Mock（文件树 / 分享 / 回收站 / 设置），行为与后端一致
    index.ts   # 按 VITE_USE_MOCK 选择实现
  components/  # BaseModal、UploadModal、ShareModal、EditorModal、CodeEditor、MoveDialog…
  views/       # LoginView、FilesView、SharesView、TrashView、SettingsView
  layouts/     # AppLayout（侧边栏 + 移动端抽屉）
  utils/       # 格式化、文件类型、语法高亮
```

## 后端接口（api.py）

所有写操作需要请求头 `X-CSRF-Token`（由 `GET /_api/session` 返回）。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/_api/session` | 会话状态与 CSRF Token |
| POST | `/_api/login` / `/_api/logout` | 登录 / 退出 |
| GET | `/_api/files?path=` | 列目录、面包屑、存储用量 |
| POST | `/_api/files/mkdir` · `/touch` | 新建文件夹 / 文件 `{directory, name}` |
| POST | `/_api/files/upload` | multipart：`directory`、`files` |
| POST | `/_api/files/rename` · `/move` · `/copy` · `/trash` | `{path, name?, directory?}` |
| GET / PUT | `/_api/files/content` | 读取 / 保存文本（带版本号并发检查与备份） |
| GET / POST | `/_api/shares` | 分享列表 / 创建 `{path, duration: permanent\|custom\|小时数, until?}` |
| DELETE | `/_api/shares/:id` | 撤销分享 |
| GET | `/_api/trash` | 回收站列表 |
| POST | `/_api/trash/restore` · `/purge` | 批量 `{ids: []}` |
| GET / PUT | `/_api/settings` | 预览设置 |

下载与分享访问沿用原有路由：`/<path>?download=1`、`/<path>?key=…`。

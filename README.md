# OWT

OWT 是面向一人公司的本地经营工作台。集中管理市场研究、商机、项目、交付记录、数字唱片和定制订单。

## Docker Compose 启动

使用 Docker Engine 或 Docker Desktop 的 Linux 容器和 Docker Compose v2 及以上版本。在仓库根目录执行

```sh
docker compose up -d --build --wait
docker compose ps
```

打开 [OWT 工作台](http://127.0.0.1:5278/#home) 或 [数字唱片](http://127.0.0.1:5278/#music)。容器运行在普通用户下，宿主机只开放回环地址。OWT 没有公网登录保护，请勿直接暴露到公网。

若本机已有服务占用 5278，可复制 `.env.example` 为 `.env`，将 `OWT_PORT` 改为 `5279`，重新启动后打开 [5279 端口](http://127.0.0.1:5279/#home)。

```sh
docker compose logs --tail=100 owt
docker compose down
```

账本、曲库、订单和导出文件保存在命名卷 `owt-data` 的 `/app/data`。首次启动使用独立数据，普通 `down` 保留数据。加上 `-v` 会删除卷。迁移桌面数据前请先备份并停止两个实例，避免同时写入同一个目录。

## 可选功能

- **本机写歌** 使用 Qwen2.5 0.5B Instruct 的 GGUF 文字模型。将 `Qwen2.5-0.5B-Instruct-Q4_K_M.gguf` 放到仓库的 `models/`，或在 `.env` 指定 `OWT_MODELS_DIR=D:/OWT/models`。容器只读挂载此目录。没有模型仍可启动、管理业务和导出媒体。模型权重不随仓库或镜像分发。
- **语音与视频** 在容器中使用 eSpeak NG 普通话、FFmpeg 和 Noto CJK 字体。音色与 Windows Huihui 不同，合成版本仅供试听。
- **经营助手** 可通过 `OWT_OLLAMA_URL` 连接已运行且允许容器访问的 Ollama，默认为 `http://host.docker.internal:11434`。不连接时保留规则初稿。
- **客户跟踪表** 可在 Compose 的 `volumes` 中额外挂载 `./clients.csv:/app/data/clients.csv:ro`，并在服务的 `environment` 中设置 `OWT_CSV: /app/data/clients.csv`。缺少表格时仍能使用账本。
- **外部账号** 如需使用 Postiz，在本地 `.env` 配置 `OWT_POSTIZ_KEY` 和 `OWT_POSTIZ_CHANNELS`。不要提交密钥或客户数据。

## Windows 本机启动

安装 Node.js 24，在项目根目录执行 `npm ci --ignore-scripts` 和 `npm start`。详细功能、数据目录和平台提交要求见 [启动说明](启动说明.md)。

## 测试

运行 `npm test`。设置 `OWT_TEST_SING=1` 启用本机语音和竖屏视频测试，设置 `OWT_TEST_MP4` 指向可用的单音轨 MP4 启用整轨导出测试。GitHub Actions 在 Linux 上验证镜像构建、启动、数据持久化及媒体流程。

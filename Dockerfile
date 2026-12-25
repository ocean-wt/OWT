FROM node:24-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates ffmpeg fonts-noto-cjk espeak-ng libgomp1 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
 && npm cache clean --force \
 && install -d -o node -g node /app/data /app/models

COPY *.js *.cjs *.css index.html ./
ENV NODE_ENV=production OWT_BIND=0.0.0.0 OWT_MODEL_DIR=/app/models
USER node
EXPOSE 5278
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.OWT_PORT||5278)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.cjs"]

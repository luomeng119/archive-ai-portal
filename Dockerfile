# Next.js Production Dockerfile (V3 - Multi-stage with SQLite + Brand)
FROM node:20-alpine AS base

# ── Stage 1: Install build dependencies for better-sqlite3 native compilation ──
FROM base AS deps
RUN apk add --no-cache \
    libc6-compat \
    curl \
    unzip \
    python3 \
    make \
    g++ \
    build-base
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps || npm install --legacy-peer-deps

# ── Stage 2: Build application ──
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED 1

# Copy .env.example as reference
RUN cp .env.example .env.local 2>/dev/null || true

# Download Live2D Cubism Core runtime to public/libs
RUN mkdir -p /app/public/libs && \
    test -f node_modules/@ai-zen/live2d-core/live2dcubismcore.min.js && \
    cp node_modules/@ai-zen/live2d-core/live2dcubismcore.min.js /app/public/libs/ || true

# Download Hiyori model files (from Live2D Cubism SDK public samples)
RUN mkdir -p /app/public/models/hiyori/Hiyori.2048 /app/public/models/hiyori/motions

# Download model JSON files via a helper script (avoids Docker parser issues with 'import')
RUN printf '#!/usr/bin/env python3\nimport json,sys,base64,os\ndata=json.load(sys.stdin)\nfor item in data:\n if item["type"]=="file" and item["size"]<500000:\n  fname=os.path.basename(item["path"])\n  content=base64.b64decode(item.get("content",""))\n  open(fname,"wb").write(content)\n  print("Downloaded "+fname)\n' > /tmp/fetch_models.py && \
    cd /app/public/models/hiyori && \
    curl -sL "https://api.github.com/repos/Live2D/CubismWebSamples/contents/Samples/Resources/Hiyori" | python3 /tmp/fetch_models.py 2>/dev/null; \
    echo "Model download done (may be empty if offline)"

# Download texture images (large, use mirror)
RUN cd /app/public/models/hiyori/Hiyori.2048 && \
    curl -sL --max-time 30 -o texture_00.png "https://ghfast.top/https://raw.githubusercontent.com/Live2D/CubismWebSamples/develop/Samples/Resources/Hiyori/Hiyori.2048/texture_00.png" 2>/dev/null || true && \
    curl -sL --max-time 30 -o texture_01.png "https://ghfast.top/https://raw.githubusercontent.com/Live2D/CubismWebSamples/develop/Samples/Resources/Hiyori/Hiyori.2048/texture_01.png" 2>/dev/null || true

# Download motion files
RUN cd /app/public/models/hiyori/motions && \
    for m in m01 m02 m03 m04 m05 m06 m07 m08 m09 m10; do \
        curl -sL --max-time 15 -o "Hiyori_${m}.motion3.json" \
            "https://ghfast.top/https://raw.githubusercontent.com/Live2D/CubismWebSamples/develop/Samples/Resources/Hiyori/motions/Hiyori_${m}.motion3.json" 2>/dev/null || true; \
    done

RUN npm run build

# ── Stage 3: Production runner (minimal image) ──
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1
ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD wget -q --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]

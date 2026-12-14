FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ARG VITE_GOOGLE_MAPS_API_KEY
ARG VITE_ENABLE_GEMMA=true
ARG VITE_USE_WEBGPU=false
RUN bun run build

FROM oven/bun:1.4.5-slim
WORKDIR /app
ENV HOST=0.0.0.0 PORT=4176
COPY --from=build /app/release ./release
COPY deploy/server.mjs ./deploy/server.mjs
USER bun
EXPOSE 4176
HEALTHCHECK --interval=30s --timeout=5s CMD ["bun","-e","if (!(await fetch('http://127.0.0.1:'+process.env.PORT+'/healthz')).ok) process.exit(1)"]
CMD ["bun","deploy/server.mjs"]

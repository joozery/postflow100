FROM node:24-alpine AS build
RUN npm install -g pnpm@11
WORKDIR /app/apps/web
COPY apps/web/package.json apps/web/pnpm-lock.yaml apps/web/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps/web ./
# An empty public API URL means "same origin": Nginx routes /api/v1 and /ws to FastAPI.
ENV NEXT_PUBLIC_API_URL="" NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1
RUN pnpm exec next build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3100
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3100
CMD ["node", "apps/web/server.js"]

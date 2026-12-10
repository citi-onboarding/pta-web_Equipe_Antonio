FROM node:22-alpine AS base

WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# corepack install reads the pinned version from "packageManager" and caches
# both the launcher and the native pnpm binary in this layer, so later stages
# reuse them instead of downloading pnpm again.
RUN corepack enable
COPY package.json ./
RUN corepack install && pnpm --version

FROM base AS dependencies

COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS builder

COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ARG VITE_APP_NAME="DistriLux"
ARG VITE_APP_URL=http://localhost:5173
ARG VITE_API_URL=http://localhost:3001
ARG VITE_ERP_SYNC_INTERVAL_MINUTES=60
ARG VITE_SALES_DASHBOARD_SOURCE=example
ARG VITE_CHURN_RISK_SOURCE=example
ARG VITE_CUSTOMER_LOOKUP_SOURCE=example
ARG VITE_ORDERS_SOURCE=api
ARG VITE_TRIAGE_SOURCE=example
ARG VITE_HISTORY_LOAD_SOURCE=example
ARG VITE_CONTRACTS_SOURCE=example
ARG VITE_NOTICES_SOURCE=example
ARG VITE_USERS_SOURCE=api
ARG VITE_MONITORING_METRICS_SOURCE=example
ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_API_URL=$VITE_API_URL \
    VITE_ERP_SYNC_INTERVAL_MINUTES=$VITE_ERP_SYNC_INTERVAL_MINUTES \
    VITE_SALES_DASHBOARD_SOURCE=$VITE_SALES_DASHBOARD_SOURCE \
    VITE_CHURN_RISK_SOURCE=$VITE_CHURN_RISK_SOURCE \
    VITE_CUSTOMER_LOOKUP_SOURCE=$VITE_CUSTOMER_LOOKUP_SOURCE \
    VITE_ORDERS_SOURCE=$VITE_ORDERS_SOURCE \
    VITE_TRIAGE_SOURCE=$VITE_TRIAGE_SOURCE \
    VITE_HISTORY_LOAD_SOURCE=$VITE_HISTORY_LOAD_SOURCE \
    VITE_CONTRACTS_SOURCE=$VITE_CONTRACTS_SOURCE \
    VITE_NOTICES_SOURCE=$VITE_NOTICES_SOURCE \
    VITE_USERS_SOURCE=$VITE_USERS_SOURCE \
    VITE_MONITORING_METRICS_SOURCE=$VITE_MONITORING_METRICS_SOURCE
RUN pnpm rebuild && pnpm build
RUN node scripts/render-security-headers.mjs /app/security-headers.rendered.conf

FROM nginxinc/nginx-unprivileged:1.29-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
# Outside conf.d, which nginx would load on its own.
COPY --from=builder /app/security-headers.rendered.conf /etc/nginx/security-headers.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]

FROM node:24-alpine AS base

RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN npm run build

ENV HOSTNAME="0.0.0.0"
EXPOSE 3000

CMD ["npm", "start"]
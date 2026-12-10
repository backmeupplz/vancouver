FROM nginx:1.31-alpine@sha256:15306c4d74667b1bc983f3683fd35331b2eceb1325c860df6905b568b3a0ebbb
# the base image can lag Alpine's security fixes (libxml2 CVEs, #1196): take them whenever this layer rebuilds (a base bump or a no_cache deploy)
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html

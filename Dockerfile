FROM nginx:1.31-alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
# the base image can lag Alpine's security fixes (libxml2 CVEs, #1196): take them whenever this layer rebuilds (a base bump or a no_cache deploy)
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
# the commit (Tugport passes GIT_SHA) for the feedback email; after the layers above so they stay cached
ARG GIT_SHA=
RUN sed -i "s/<meta name=\"build\" content=\"\">/<meta name=\"build\" content=\"$(printf %.7s "$GIT_SHA")\">/" /usr/share/nginx/html/index.html \
 && grep -q '<meta name="build" content="[0-9a-f]*">' /usr/share/nginx/html/index.html

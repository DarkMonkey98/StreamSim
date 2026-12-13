FROM node:22-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY server.js ./
COPY public ./public
RUN mkdir -p stream
# In Docker the RTMP port must bind all interfaces inside the container;
# only publish it to localhost on the host (see docker-compose.yml).
ENV STREAMSIM_RTMP_BIND=0.0.0.0
EXPOSE 8787 1935
CMD ["node", "server.js"]

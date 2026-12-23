FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends novnc websockify && rm -rf /var/lib/apt/lists/* && rm -f /usr/share/novnc/index.html
COPY --chmod=755 start.sh /usr/local/bin/mobile-start
COPY index.html mobile.js /usr/share/novnc/
EXPOSE 6080
CMD ["mobile-start"]

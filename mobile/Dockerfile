FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends novnc websockify && rm -rf /var/lib/apt/lists/* && rm -f /usr/share/novnc/index.html
COPY index.html mobile.js /usr/share/novnc/
EXPOSE 6080
CMD ["websockify", "--web", "/usr/share/novnc", "6080", "127.0.0.1:5900"]

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    TRACKER_TRUSTED_API_CLIENT_IPS=127.0.0.1,::1
RUN mkdir /app/data && chown 10001:10001 /app/data
COPY server.py index.html sw.js site.webmanifest favicon* android-chrome-*.png apple-touch-icon.png ./
COPY css/ css/
COPY js/ js/
COPY assets/exercises/ assets/exercises/
USER 10001:10001
EXPOSE 9020
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD ["python", "-c", "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.getenv('PORT','9020')+'/api/health',timeout=3).close()"]
CMD ["python", "server.py"]

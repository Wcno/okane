# Build the React frontend, then serve it from the Django backend.
# Official images through the AWS public mirror; Docker Hub limits anonymous pulls from CI.
FROM public.ecr.aws/docker/library/node:26-slim AS frontend

WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

FROM public.ecr.aws/docker/library/python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FRONTEND_DIST=/app/frontend-dist

WORKDIR /app

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend /frontend/dist ./frontend-dist

RUN useradd --system --no-create-home okane
USER okane

EXPOSE 8000
CMD ["sh", "entrypoint.sh"]

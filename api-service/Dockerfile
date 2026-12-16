# The official image through the AWS public mirror; Docker Hub limits anonymous pulls from CI.
FROM public.ecr.aws/docker/library/python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . ./

RUN useradd --system --no-create-home okane
USER okane

EXPOSE 8000
CMD ["sh", "entrypoint.sh"]

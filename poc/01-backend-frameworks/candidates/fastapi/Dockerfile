# Build context: poc/01-backend-frameworks
FROM python:3.14.10-slim
WORKDIR /app
COPY candidates/fastapi/requirements.txt ./
RUN pip install --no-cache-dir --root-user-action=ignore --target /deps -r requirements.txt \
 && python -c "import glob,json,subprocess; print(json.dumps({'deps': len(glob.glob('/deps/*.dist-info')), 'install_kb': int(subprocess.check_output(['du','-sk','/deps']).split()[0])}))" > /meta.json
ENV PYTHONPATH=/deps PATH=/deps/bin:$PATH
COPY candidates/fastapi/main.py ./
COPY shared/about.json ./
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--log-level", "warning", "--no-access-log"]

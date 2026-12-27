release: cd backend && alembic upgrade head && python -m app.cli cleanup
web: cd backend && uvicorn app.main:create_app --factory --host 0.0.0.0 --port $PORT --no-server-header --no-access-log --no-proxy-headers --timeout-graceful-shutdown 9

#!/bin/sh
PORT=${X_ZOHO_CATALYST_LISTEN_PORT:-8000}
exec gunicorn app:app --bind 0.0.0.0:$PORT

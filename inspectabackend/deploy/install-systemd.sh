#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Ejecuta este instalador con sudo." >&2
  exit 1
fi

if [[ "$#" -ne 2 ]]; then
  echo "Uso: sudo bash deploy/install-systemd.sh /ruta/al/backend usuario_linux" >&2
  exit 1
fi

APP_DIR="$(cd "$1" && pwd)"
SERVICE_USER="$2"
if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  echo "No existe el usuario Linux: $SERVICE_USER" >&2
  exit 1
fi

SERVICE_GROUP="$(id -gn "$SERVICE_USER")"
NODE_BIN="$(command -v node || true)"
NPM_BIN="$(command -v npm || true)"
DOCKER_BIN="$(command -v docker || true)"

case "$APP_DIR" in
  *[[:space:]]*)
    echo "La ruta del backend no puede contener espacios: $APP_DIR" >&2
    exit 1
    ;;
esac

if [[ ! -f "$APP_DIR/package-lock.json" || ! -f "$APP_DIR/.env" || ! -f "$APP_DIR/docker-compose.yml" ]]; then
  echo "Se requieren package-lock.json, .env y docker-compose.yml en $APP_DIR." >&2
  echo "Copia .env.example a .env y configura sus valores de producción antes de continuar." >&2
  exit 1
fi

if [[ -z "$NODE_BIN" || -z "$NPM_BIN" || -z "$DOCKER_BIN" ]]; then
  echo "Instala Node.js, npm y Docker antes de ejecutar este instalador." >&2
  exit 1
fi

if ! "$DOCKER_BIN" compose version >/dev/null 2>&1; then
  echo "No se encontró el plugin Docker Compose (docker compose)." >&2
  exit 1
fi

if ! runuser -u "$SERVICE_USER" -- test -w "$APP_DIR"; then
  echo "El usuario $SERVICE_USER necesita permisos de escritura en $APP_DIR." >&2
  echo "Ajusta el propietario del directorio y vuelve a ejecutar el instalador." >&2
  exit 1
fi

cd "$APP_DIR"
mkdir -p "$APP_DIR/uploads"
chown -R "$SERVICE_USER:$SERVICE_GROUP" "$APP_DIR/uploads"
chown "$SERVICE_USER:$SERVICE_GROUP" "$APP_DIR/.env"
chmod 600 "$APP_DIR/.env"

systemctl enable --now docker.service

echo "Instalando dependencias de producción y desarrollo..."
runuser -u "$SERVICE_USER" -- "$NPM_BIN" ci --prefix "$APP_DIR"

echo "Iniciando PostgreSQL..."
"$DOCKER_BIN" compose up -d postgres

database_ready=false
for attempt in $(seq 1 30); do
  if "$DOCKER_BIN" compose exec -T postgres pg_isready -q; then
    database_ready=true
    break
  fi
  sleep 2
done

if [[ "$database_ready" != true ]]; then
  echo "PostgreSQL no estuvo disponible después de 60 segundos." >&2
  "$DOCKER_BIN" compose logs --tail=50 postgres >&2 || true
  exit 1
fi

echo "Aplicando migraciones y compilando el backend..."
runuser -u "$SERVICE_USER" -- "$NPM_BIN" --prefix "$APP_DIR" run db:migrate
runuser -u "$SERVICE_USER" -- "$NPM_BIN" --prefix "$APP_DIR" run build

cat > /etc/systemd/system/inspecta-postgres.service <<EOF
[Unit]
Description=Inspecta PostgreSQL container
Requires=docker.service
After=docker.service

[Service]
Type=simple
WorkingDirectory=$APP_DIR
ExecStart=$DOCKER_BIN compose up postgres
ExecStop=$DOCKER_BIN compose stop postgres
Restart=always
RestartSec=5
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/inspecta-api.service <<EOF
[Unit]
Description=Inspecta API
Requires=inspecta-postgres.service
After=network-online.target inspecta-postgres.service
Wants=network-online.target

[Service]
Type=simple
User=$SERVICE_USER
Group=$SERVICE_GROUP
WorkingDirectory=$APP_DIR
EnvironmentFile=$APP_DIR/.env
ExecStart=$NODE_BIN $APP_DIR/dist/server.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now inspecta-postgres.service
systemctl enable inspecta-api.service

if systemctl is-active --quiet inspecta-api.service; then
  systemctl restart inspecta-api.service
else
  systemctl start inspecta-api.service
fi

sleep 2
if ! systemctl is-active --quiet inspecta-api.service; then
  echo "La API no inició correctamente. Últimos registros:" >&2
  journalctl -u inspecta-api.service -n 50 --no-pager >&2
  exit 1
fi

echo "Inspecta API y PostgreSQL quedaron habilitados para iniciar con Ubuntu."
echo "Estado: systemctl status inspecta-api inspecta-postgres"
echo "Registros API: journalctl -u inspecta-api -f"

# Inicio automático en Ubuntu

Este despliegue no modifica la lógica de la API. El instalador compila el proyecto, aplica la migración existente y configura `systemd` para iniciar la API y PostgreSQL con Ubuntu, además de reiniciarlos si fallan.

## Requisitos

- Ubuntu con Node.js, npm, Docker Engine y el plugin `docker compose`.
- Repositorio clonado en una ruta sin espacios, por ejemplo `/opt/inspectabackend`.
- Un usuario Linux propietario del repositorio (por ejemplo, `ubuntu`).

## Instalación inicial

Clona el repositorio como el usuario de servicio y crea el archivo de entorno:

```bash
sudo mkdir -p /opt/inspectabackend
sudo chown ubuntu:ubuntu /opt/inspectabackend
git clone <URL_DEL_REPOSITORIO> /opt/inspectabackend
cd /opt/inspectabackend
cp .env.example .env
nano .env
```

Configura en `.env` un `JWT_SECRET` aleatorio de al menos 32 caracteres, el `DATABASE_URL` correcto para PostgreSQL y el `CORS_ORIGIN` de la app cliente. El valor de `DATABASE_URL` debe coincidir con las credenciales de PostgreSQL configuradas en `docker-compose.yml`. No subas `.env` al repositorio.

Antes de exponerlo a Internet, cambia también la contraseña predeterminada `password` de PostgreSQL en `docker-compose.yml` y usa esa misma contraseña en `DATABASE_URL`. El puerto `5434` no debe permitirse desde Internet.

Ejecuta el instalador:

```bash
sudo bash deploy/install-systemd.sh /opt/inspectabackend ubuntu
```

El instalador habilita `inspecta-api` e `inspecta-postgres` para el arranque automático, y los inicia inmediatamente. Para revisar el estado y los registros:

```bash
sudo systemctl status inspecta-api inspecta-postgres
sudo journalctl -u inspecta-api -f
```

Cuando publiques una actualización, desde el directorio del repositorio ejecuta `git pull` y vuelve a correr el instalador; reconstruirá la API y reiniciará su servicio.

## Acceso desde Internet

La API escucha en el puerto definido por `PORT` (por defecto, `3000`). Permite ese puerto en el Security Group de AWS y, si usas UFW, en el firewall de Ubuntu. No abras los puertos de PostgreSQL (`5434`) ni Adminer (`8081`) al público. Con la configuración habitual, la comprobación es `http://IP_PUBLICA:3000/health`.

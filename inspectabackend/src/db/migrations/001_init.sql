CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nombre_completo VARCHAR(120) NOT NULL,
  telefono VARCHAR(30) NOT NULL DEFAULT '',
  cargo VARCHAR(100) NOT NULL DEFAULT '',
  zona_asignada VARCHAR(120) NOT NULL DEFAULT '',
  ultimo_correlativo INTEGER NOT NULL DEFAULT 0 CHECK (ultimo_correlativo >= 0)
);

CREATE TABLE IF NOT EXISTS tipos_inspeccion (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS inspecciones (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(32) NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo_inspeccion_id INTEGER NOT NULL REFERENCES tipos_inspeccion(id) ON DELETE RESTRICT,
  nombre_sitio VARCHAR(60) NOT NULL CHECK (char_length(nombre_sitio) BETWEEN 5 AND 60),
  fecha_inspeccion DATE NOT NULL,
  estado VARCHAR(20) NOT NULL CHECK (estado IN ('Conforme', 'No conforme')),
  severidad VARCHAR(20) CHECK (severidad IN ('Baja', 'Media', 'Alta', 'Crítica')),
  observaciones TEXT,
  requiere_seguimiento BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_seguimiento DATE,
  CONSTRAINT inspecciones_codigo_por_usuario UNIQUE (usuario_id, codigo),
  CONSTRAINT inspecciones_estado_detalle CHECK (
    (estado = 'Conforme' AND severidad IS NULL)
    OR
    (estado = 'No conforme' AND severidad IS NOT NULL AND char_length(trim(coalesce(observaciones, ''))) >= 20)
  ),
  CONSTRAINT inspecciones_fecha_seguimiento CHECK (
    (requiere_seguimiento = FALSE AND fecha_seguimiento IS NULL)
    OR
    (requiere_seguimiento = TRUE AND fecha_seguimiento IS NOT NULL AND fecha_seguimiento > fecha_inspeccion)
  )
);

CREATE INDEX IF NOT EXISTS inspecciones_usuario_fecha_idx
  ON inspecciones (usuario_id, fecha_inspeccion DESC, id DESC);

CREATE TABLE IF NOT EXISTS fotografias (
  id SERIAL PRIMARY KEY,
  inspeccion_id INTEGER NOT NULL REFERENCES inspecciones(id) ON DELETE CASCADE,
  url VARCHAR(500) NOT NULL
);

CREATE INDEX IF NOT EXISTS fotografias_inspeccion_idx
  ON fotografias (inspeccion_id, id);

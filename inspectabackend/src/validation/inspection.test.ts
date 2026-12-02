import assert from 'node:assert/strict';
import test from 'node:test';
import { parseInspectionInput, validatePhotoCount } from './inspection';

const today = new Date().toISOString().slice(0, 10);

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    nombreSitio: 'Bodega central',
    tipoInspeccionId: '1',
    fechaInspeccion: today,
    estado: 'Conforme',
    requiereSeguimiento: 'false',
    ...overrides,
  };
}

test('parsea una inspección conforme y normaliza campos condicionales', () => {
  const result = parseInspectionInput(validInput());

  assert.equal(result.status, 'Conforme');
  assert.equal(result.severity, null);
  assert.equal(result.observations, null);
  assert.equal(result.requiresFollowUp, false);
});

test('rechaza inspecciones no conformes sin severidad y observaciones suficientes', () => {
  assert.throws(() => parseInspectionInput(validInput({ estado: 'No conforme' })));
});

test('acepta los datos condicionales de una inspección crítica', () => {
  const result = parseInspectionInput(validInput({
    estado: 'No conforme',
    severidad: 'Crítica',
    observaciones: 'Se requiere corregir el hallazgo detectado.',
  }));

  assert.equal(result.severity, 'Crítica');
  assert.equal(result.observations, 'Se requiere corregir el hallazgo detectado.');
});

test('rechaza fechas futuras y seguimiento anterior a la inspección', () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  assert.throws(() => parseInspectionInput(validInput({ fechaInspeccion: tomorrow })));
  assert.throws(() => parseInspectionInput(validInput({
    requiereSeguimiento: 'true',
    fechaSeguimiento: today,
  })));
});

test('exige dos fotografías para severidad crítica y permite hasta tres', () => {
  assert.throws(() => validatePhotoCount('Crítica', 1));
  assert.doesNotThrow(() => validatePhotoCount('Crítica', 2));
  assert.throws(() => validatePhotoCount('Alta', 0));
  assert.throws(() => validatePhotoCount('Alta', 4));
});

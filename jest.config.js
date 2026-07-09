'use strict';

/** @type {import('jest').Config} */
const config = {
  // Entorno de ejecución: Node.js (apropiado para Express/backend)
  testEnvironment: 'node',

  // Patrones para encontrar los archivos de test
  testMatch: [
    '**/tests/**/*.test.js',
    '**/tests/**/*.spec.js',
  ],

  // Carpetas ignoradas al buscar tests
  testPathIgnorePatterns: [
    '/node_modules/',
  ],

  // Habilitar reporte de cobertura de código
  collectCoverage: false, // false por defecto; se activa con --coverage o npm run test:coverage

  // Carpetas y archivos incluidos en el análisis de cobertura
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/index.js', // excluir el punto de entrada principal
  ],

  // Directorio de salida de los reportes de cobertura
  coverageDirectory: 'coverage',

  // Formatos de reporte generados
  coverageReporters: [
    'text',          // tabla en consola
    'text-summary',  // resumen en consola
    'lcov',          // formato HTML navegable en coverage/lcov-report/
    'json-summary',  // coverage/coverage-summary.json usado por el workflow de PRs
  ],

  // Umbrales mínimos de cobertura — el test falla si no se alcanzan
  coverageThreshold: {
    global: {
      lines: 80,
      branches: 80,
      functions: 80,
      statements: 80,
    },
  },

  // Mostrar cada test individualmente en la salida (útil en CI)
  verbose: true,

  // Limpiar mocks automáticamente entre cada test
  clearMocks: true,
  restoreMocks: true,
};

module.exports = config;

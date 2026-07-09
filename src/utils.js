'use strict';

/**
 * Valida si una cadena tiene formato de email válido.
 *
 * @param {string} email - La dirección de email a validar.
 * @returns {boolean} `true` si el formato es válido, `false` en caso contrario.
 *
 * @example
 * validateEmail('usuario@ejemplo.com'); // true
 * validateEmail('no-es-un-email');      // false
 */
function validateEmail(email) {
  if (typeof email !== 'string' || email.trim() === '') {
    return false;
  }
  // RFC 5322 simplificado: local@dominio.tld
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email.trim());
}

/**
 * Convierte un texto a formato slug URL-friendly.
 * Elimina acentos, caracteres especiales y reemplaza espacios por guiones.
 *
 * @param {string} text - El texto a convertir.
 * @returns {string} El slug generado en minúsculas.
 *
 * @example
 * slugify('Hola Mundo');           // 'hola-mundo'
 * slugify('Café con Leche!');      // 'cafe-con-leche'
 * slugify('  espacios  extras  '); // 'espacios-extras'
 */
function slugify(text) {
  if (typeof text !== 'string') {
    throw new TypeError('El parámetro "text" debe ser una cadena de texto.');
  }
  return text
    .trim()
    .normalize('NFD')                    // descomponer caracteres acentuados
    .replace(/[\u0300-\u036f]/g, '')     // eliminar marcas diacríticas (tildes, etc.)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')        // eliminar caracteres especiales
    .replace(/[\s]+/g, '-')              // reemplazar espacios por guiones
    .replace(/-+/g, '-')                 // colapsar guiones consecutivos
    .replace(/^-|-$/g, '');              // eliminar guiones al inicio y al final
}

/**
 * Calcula el precio final aplicando un porcentaje de descuento.
 *
 * @param {number} price      - El precio original (debe ser mayor o igual a 0).
 * @param {number} percentage - El porcentaje de descuento (entre 0 y 100).
 * @returns {number} El precio con el descuento aplicado, redondeado a 2 decimales.
 * @throws {RangeError} Si el precio es negativo o el porcentaje está fuera del rango [0, 100].
 * @throws {TypeError} Si alguno de los parámetros no es un número.
 *
 * @example
 * calculateDiscount(100, 20);  // 80
 * calculateDiscount(49.99, 10); // 44.99
 * calculateDiscount(200, 0);   // 200
 */
function calculateDiscount(price, percentage) {
  if (typeof price !== 'number' || typeof percentage !== 'number') {
    throw new TypeError('Los parámetros "price" y "percentage" deben ser números.');
  }
  if (price < 0) {
    throw new RangeError('El precio no puede ser negativo.');
  }
  if (percentage < 0 || percentage > 100) {
    throw new RangeError('El porcentaje de descuento debe estar entre 0 y 100.');
  }
  const discounted = price * (1 - percentage / 100);
  return Math.round(discounted * 100) / 100;
}

/**
 * Formatea un monto numérico como cadena de moneda localizada.
 * Usa la API Intl.NumberFormat para respetar las convenciones regionales.
 *
 * @param {number} amount        - El monto a formatear.
 * @param {string} [currency='USD'] - El código de moneda ISO 4217 (ej: 'USD', 'COP', 'EUR').
 * @returns {string} El monto formateado con símbolo de moneda.
 * @throws {TypeError} Si el monto no es un número.
 *
 * @example
 * formatCurrency(1234.5);          // '$1,234.50'
 * formatCurrency(1234.5, 'COP');   // 'COP 1.234,50' (según locale)
 * formatCurrency(99.99, 'EUR');    // '€99.99'
 */
function formatCurrency(amount, currency = 'USD') {
  if (typeof amount !== 'number') {
    throw new TypeError('El parámetro "amount" debe ser un número.');
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

module.exports = {
  validateEmail,
  slugify,
  calculateDiscount,
  formatCurrency,
};

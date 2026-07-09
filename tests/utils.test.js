'use strict';

const {
  validateEmail,
  slugify,
  calculateDiscount,
  formatCurrency,
} = require('../src/utils');

// ─────────────────────────────────────────────────────────────────────────────
// validateEmail
// ─────────────────────────────────────────────────────────────────────────────
describe('validateEmail', () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test('retorna true para un email con formato válido estándar', () => {
    // Verifica el caso más común: usuario@dominio.tld
    expect(validateEmail('usuario@ejemplo.com')).toBe(true);
  });

  test('retorna true para un email con subdominio', () => {
    // El regex debe aceptar dominios compuestos como mail.empresa.co
    expect(validateEmail('contacto@mail.empresa.co')).toBe(true);
  });

  test('retorna true para un email con caracteres especiales válidos en la parte local', () => {
    // Los puntos, guiones y guiones bajos son válidos antes del @
    expect(validateEmail('usuario.nombre+filtro@dominio.org')).toBe(true);
  });

  test('retorna true para un email con espacios al inicio y al final (los recorta)', () => {
    // La función hace trim() antes de validar, por lo que los espacios externos no deben afectar
    expect(validateEmail('  usuario@dominio.com  ')).toBe(true);
  });

  // ── Edge cases ───────────────────────────────────────────────────────────────

  test('retorna false para un email sin símbolo @', () => {
    // Sin @ no puede ser un email válido
    expect(validateEmail('usuariosinArroba.com')).toBe(false);
  });

  test('retorna false para un email sin dominio después del @', () => {
    // La parte del dominio no puede estar vacía
    expect(validateEmail('usuario@')).toBe(false);
  });

  test('retorna false para un email sin extensión de dominio (.tld)', () => {
    // El regex requiere al menos un punto después del @
    expect(validateEmail('usuario@dominio')).toBe(false);
  });

  test('retorna false para un email con espacios en el medio', () => {
    // Los espacios internos invalidan el email
    expect(validateEmail('usu ario@dominio.com')).toBe(false);
  });

  test('retorna false para un email con múltiples símbolos @', () => {
    // Solo se permite un @ en un email válido
    expect(validateEmail('a@b@dominio.com')).toBe(false);
  });

  // ── Inputs inválidos ─────────────────────────────────────────────────────────

  test('retorna false para una cadena vacía', () => {
    // Una cadena vacía no es un email
    expect(validateEmail('')).toBe(false);
  });

  test('retorna false para una cadena con solo espacios', () => {
    // Después del trim() queda vacío, debe retornar false
    expect(validateEmail('   ')).toBe(false);
  });

  test('retorna false para null', () => {
    // null no es string, la guardia de tipo debe retornar false sin lanzar error
    expect(validateEmail(null)).toBe(false);
  });

  test('retorna false para undefined', () => {
    // undefined no es string
    expect(validateEmail(undefined)).toBe(false);
  });

  test('retorna false para un número', () => {
    // Un número no es una cadena de email válida
    expect(validateEmail(12345)).toBe(false);
  });

  test('retorna false para un arreglo', () => {
    // Un arreglo no es de tipo string
    expect(validateEmail(['usuario@dominio.com'])).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// slugify
// ─────────────────────────────────────────────────────────────────────────────
describe('slugify', () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test('convierte texto simple con espacios a slug en minúsculas', () => {
    // El caso más básico: palabras separadas por espacios → guiones
    expect(slugify('Hola Mundo')).toBe('hola-mundo');
  });

  test('elimina tildes y acentos correctamente', () => {
    // Los caracteres acentuados deben normalizarse: á→a, é→e, etc.
    expect(slugify('Café con Leche')).toBe('cafe-con-leche');
  });

  test('elimina caracteres especiales como signos de puntuación', () => {
    // Los signos de exclamación, comas, etc. deben desaparecer del slug
    expect(slugify('¡Hola, Mundo!')).toBe('hola-mundo');
  });

  test('maneja la ñ correctamente eliminándola o convirtiéndola', () => {
    // La ñ se descompone en n + tilde; la tilde se elimina, quedando solo n
    expect(slugify('España bonita')).toBe('espana-bonita');
  });

  test('colapsa múltiples espacios consecutivos en un solo guión', () => {
    // Varios espacios entre palabras deben generar un único guión
    expect(slugify('texto   con   espacios')).toBe('texto-con-espacios');
  });

  test('elimina espacios al inicio y al final antes de slugificar', () => {
    // El trim() evita guiones innecesarios en los extremos del slug
    expect(slugify('  espacios extremos  ')).toBe('espacios-extremos');
  });

  test('convierte correctamente texto ya en minúsculas', () => {
    // El texto en minúsculas no debería alterarse, solo se procesa
    expect(slugify('texto-simple')).toBe('texto-simple');
  });

  // ── Edge cases ───────────────────────────────────────────────────────────────

  test('retorna cadena vacía para un texto vacío', () => {
    // Un string vacío después del procesamiento debe retornar cadena vacía
    expect(slugify('')).toBe('');
  });

  test('retorna cadena vacía para texto con solo caracteres especiales', () => {
    // Si no quedan caracteres alfanuméricos, el resultado es vacío
    expect(slugify('!@#$%^&*()')).toBe('');
  });

  test('no genera guiones al inicio ni al final del slug', () => {
    // El paso final del regex elimina guiones en los extremos
    expect(slugify('-texto-')).toBe('texto');
  });

  test('no colapsa guiones si el texto ya tiene guiones entre palabras', () => {
    // Los guiones existentes deben conservarse como separadores
    expect(slugify('palabra-con-guiones')).toBe('palabra-con-guiones');
  });

  test('maneja texto con números correctamente', () => {
    // Los números son caracteres válidos en un slug
    expect(slugify('Version 2.0 lanzada')).toBe('version-20-lanzada');
  });

  // ── Inputs inválidos ─────────────────────────────────────────────────────────

  test('lanza TypeError si se pasa null', () => {
    // La guardia de tipo debe lanzar un error descriptivo
    expect(() => slugify(null)).toThrow(TypeError);
    expect(() => slugify(null)).toThrow('El parámetro "text" debe ser una cadena de texto.');
  });

  test('lanza TypeError si se pasa un número', () => {
    // Los números no son cadenas de texto
    expect(() => slugify(123)).toThrow(TypeError);
  });

  test('lanza TypeError si se pasa un arreglo', () => {
    // Los arreglos no son cadenas de texto
    expect(() => slugify(['texto'])).toThrow(TypeError);
  });

  test('lanza TypeError si se pasa un objeto', () => {
    // Los objetos no son cadenas de texto
    expect(() => slugify({ text: 'hola' })).toThrow(TypeError);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// calculateDiscount
// ─────────────────────────────────────────────────────────────────────────────
describe('calculateDiscount', () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test('aplica un descuento del 20% sobre un precio entero', () => {
    // 100 - 20% = 80
    expect(calculateDiscount(100, 20)).toBe(80);
  });

  test('aplica un descuento del 10% sobre un precio decimal', () => {
    // 49.99 - 10% = 44.991 → redondeado a 44.99
    expect(calculateDiscount(49.99, 10)).toBe(44.99);
  });

  test('aplica un descuento del 50% correctamente', () => {
    // 200 - 50% = 100
    expect(calculateDiscount(200, 50)).toBe(100);
  });

  test('retorna el precio original cuando el descuento es 0%', () => {
    // 0% de descuento no debe modificar el precio
    expect(calculateDiscount(150, 0)).toBe(150);
  });

  test('retorna 0 cuando el descuento es 100%', () => {
    // Con 100% de descuento el precio final debe ser cero
    expect(calculateDiscount(99.99, 100)).toBe(0);
  });

  test('redondea correctamente a 2 decimales para evitar errores de punto flotante', () => {
    // Este cálculo puede producir errores de punto flotante sin redondeo
    expect(calculateDiscount(10, 33.33)).toBe(6.67);
  });

  // ── Edge cases ───────────────────────────────────────────────────────────────

  test('acepta precio igual a 0 sin lanzar error', () => {
    // Un precio de 0 es válido (límite inferior permitido)
    expect(calculateDiscount(0, 50)).toBe(0);
  });

  test('acepta porcentaje exactamente en los límites del rango (0 y 100)', () => {
    // Los valores límite deben ser aceptados sin error
    expect(calculateDiscount(100, 0)).toBe(100);
    expect(calculateDiscount(100, 100)).toBe(0);
  });

  test('aplica descuento a precios con muchos decimales y redondea a 2', () => {
    // El resultado debe tener máximo 2 decimales
    const result = calculateDiscount(33.333, 15);
    expect(result).toBe(Math.round(33.333 * 0.85 * 100) / 100);
    expect(result.toString().split('.')[1]?.length ?? 0).toBeLessThanOrEqual(2);
  });

  // ── Inputs inválidos ─────────────────────────────────────────────────────────

  test('lanza TypeError si el precio es una cadena de texto', () => {
    // El precio debe ser un número, no un string
    expect(() => calculateDiscount('100', 20)).toThrow(TypeError);
    expect(() => calculateDiscount('100', 20)).toThrow(
      'Los parámetros "price" y "percentage" deben ser números.'
    );
  });

  test('lanza TypeError si el porcentaje es una cadena de texto', () => {
    // El porcentaje debe ser un número
    expect(() => calculateDiscount(100, '20')).toThrow(TypeError);
  });

  test('lanza TypeError si ambos parámetros son undefined', () => {
    // Sin argumentos ambos son undefined, que no es número
    expect(() => calculateDiscount()).toThrow(TypeError);
  });

  test('lanza RangeError si el precio es negativo', () => {
    // Un precio negativo no tiene sentido comercial
    expect(() => calculateDiscount(-10, 20)).toThrow(RangeError);
    expect(() => calculateDiscount(-10, 20)).toThrow('El precio no puede ser negativo.');
  });

  test('lanza RangeError si el porcentaje es negativo', () => {
    // Un descuento negativo no está permitido
    expect(() => calculateDiscount(100, -5)).toThrow(RangeError);
    expect(() => calculateDiscount(100, -5)).toThrow(
      'El porcentaje de descuento debe estar entre 0 y 100.'
    );
  });

  test('lanza RangeError si el porcentaje supera 100', () => {
    // No se puede descontar más del precio total
    expect(() => calculateDiscount(100, 101)).toThrow(RangeError);
  });

  test('lanza TypeError si se pasa null como precio', () => {
    // null no es número
    expect(() => calculateDiscount(null, 10)).toThrow(TypeError);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// formatCurrency
// ─────────────────────────────────────────────────────────────────────────────
describe('formatCurrency', () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test('formatea un monto en USD por defecto con símbolo de dólar', () => {
    // Sin especificar moneda debe usar USD y el símbolo $
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  test('formatea un monto en USD con separador de miles y 2 decimales', () => {
    // Los montos grandes deben tener separador de miles (coma en en-US)
    expect(formatCurrency(1000000, 'USD')).toBe('$1,000,000.00');
  });

  test('formatea un monto en EUR con su símbolo correspondiente', () => {
    // El euro debe mostrarse con el símbolo € en locale en-US
    expect(formatCurrency(99.99, 'EUR')).toBe('€99.99');
  });

  test('formatea un monto en COP con código de moneda', () => {
    // El peso colombiano en locale en-US se muestra con código COP
    expect(formatCurrency(5000, 'COP')).toBe('COP\u00a05,000.00');
  });

  test('siempre muestra exactamente 2 decimales aunque el monto sea entero', () => {
    // El formato debe incluir .00 para montos sin decimales
    expect(formatCurrency(50, 'USD')).toBe('$50.00');
  });

  test('siempre muestra exactamente 2 decimales aunque el monto tenga 1 decimal', () => {
    // Debe completar con un cero: 9.9 → $9.90
    expect(formatCurrency(9.9, 'USD')).toBe('$9.90');
  });

  // ── Edge cases ───────────────────────────────────────────────────────────────

  test('formatea correctamente el valor 0', () => {
    // El cero debe formatearse como $0.00
    expect(formatCurrency(0, 'USD')).toBe('$0.00');
  });

  test('formatea correctamente montos negativos', () => {
    // Los montos negativos deben representarse con signo negativo
    expect(formatCurrency(-150.5, 'USD')).toBe('-$150.50');
  });

  test('redondea correctamente montos con más de 2 decimales', () => {
    // El formateador debe redondear al tercer decimal: 1.005 → $1.01
    expect(formatCurrency(1.005, 'USD')).toBe('$1.01');
  });

  test('formatea correctamente números muy pequeños', () => {
    // Un centavo debe mostrarse correctamente
    expect(formatCurrency(0.01, 'USD')).toBe('$0.01');
  });

  // ── Inputs inválidos ─────────────────────────────────────────────────────────

  test('lanza TypeError si el monto es una cadena de texto', () => {
    // El monto debe ser un número, no un string
    expect(() => formatCurrency('100')).toThrow(TypeError);
    expect(() => formatCurrency('100')).toThrow(
      'El parámetro "amount" debe ser un número.'
    );
  });

  test('lanza TypeError si el monto es null', () => {
    // null no es un número válido
    expect(() => formatCurrency(null)).toThrow(TypeError);
  });

  test('lanza TypeError si el monto es undefined', () => {
    // Sin argumentos, amount es undefined
    expect(() => formatCurrency(undefined)).toThrow(TypeError);
  });

  test('lanza TypeError si el monto es un arreglo', () => {
    // Un arreglo no es un monto numérico
    expect(() => formatCurrency([100])).toThrow(TypeError);
  });

  test('lanza RangeError de Intl si se usa un código de moneda inválido', () => {
    // Intl.NumberFormat lanza RangeError para códigos ISO 4217 inválidos
    expect(() => formatCurrency(100, 'INVALIDA')).toThrow(RangeError);
  });
});

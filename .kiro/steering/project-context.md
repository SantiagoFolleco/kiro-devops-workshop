# Contexto del Proyecto

## Propósito

Este workspace es un **workshop de DevOps** diseñado para aprender a usar Kiro como herramienta de desarrollo asistido por IA. El objetivo es practicar la creación y gestión de pipelines, infraestructura y flujos de trabajo DevOps modernos con el apoyo de Kiro.

## Stack Tecnológico

| Capa | Tecnología |
|---|---|
| Runtime | Node.js 20 |
| Framework web | Express |
| Testing | Jest |
| Deploy target | AWS (Lambda o ECS) |

### Detalles del stack

- **Node.js + Express**: API REST o servicios backend. Las rutas, middlewares y controladores siguen las convenciones de Express.
- **Jest**: Framework de testing para pruebas unitarias e integración. Los archivos de test se ubican en la carpeta `tests/` con extensión `.test.js` o `.spec.js`.
- **AWS como destino de despliegue**:
  - **Lambda**: Para funciones serverless, handlers de eventos o APIs ligeras con API Gateway.
  - **ECS**: Para contenedores Docker que requieren más control sobre el entorno de ejecución.

## Preferencias de Comunicación

- **Responder siempre en español**, tanto en explicaciones como en comentarios de código, nombres de workflows y documentación generada.
- Usar terminología técnica en inglés cuando sea el estándar de la industria (e.g., `pipeline`, `deploy`, `build`, `handler`), pero explicar en español.

## Convenciones del Proyecto

- El código fuente vive en `src/`
- Los tests viven en `tests/`
- Los workflows de GitHub Actions se definen en `.github/workflows/`
- Seguir los estándares DevOps definidos en `.kiro/steering/devops-standards.md`

## Notas para Kiro

- Al generar código, asumir Node.js 20 y sintaxis ES Modules o CommonJS según lo que ya use el proyecto.
- Al generar workflows de CI/CD, aplicar siempre los estándares del equipo (ver `devops-standards.md`).
- Al sugerir infraestructura AWS, considerar primero Lambda para cargas de trabajo sin estado y ECS para servicios que requieren contenedores de larga duración.
- Priorizar simplicidad y claridad por encima de sobre-ingeniería, dado el contexto educativo del workshop.

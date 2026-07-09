# Estándares DevOps - Equipo Carvajal

## Plataforma de CI/CD

- Todos los pipelines deben implementarse usando **GitHub Actions**
- No se permite el uso de otras plataformas de CI/CD (Jenkins, CircleCI, GitLab CI, etc.) sin aprobación explícita del equipo

## Nomenclatura de Workflows

- Los workflows deben tener nombres descriptivos **en español**
- El campo `name` del workflow debe reflejar claramente su propósito
- Ejemplos válidos:
  - `name: Integración Continua - Rama Principal`
  - `name: Despliegue a Producción`
  - `name: Verificación de Calidad de Código`
- Evitar nombres genéricos como `CI`, `Build`, `Deploy`

## Pasos Obligatorios en Todo Workflow

Todo pipeline debe incluir los siguientes steps en el orden indicado:

1. **Lint** — Análisis estático del código
2. **Test** — Ejecución de pruebas automatizadas
3. **Build** — Compilación o empaquetado del artefacto

```yaml
steps:
  - name: Verificar estilo de código (lint)
    run: npm run lint

  - name: Ejecutar pruebas
    run: npm test

  - name: Compilar proyecto
    run: npm run build
```

## Versión de Node.js

- Usar **Node.js 20** como versión por defecto en todos los workflows
- Configurar mediante la action `actions/setup-node`:

```yaml
- name: Configurar Node.js
  uses: actions/setup-node@v4
  with:
    node-version: '20'
    cache: 'npm'
```

## Manejo de Secrets

- Todos los secrets deben referenciarse con el prefijo **`CARVAJAL_`**
- Formato: `${{ secrets.CARVAJAL_<NOMBRE_DEL_SECRET> }}`
- Ejemplos:
  - `${{ secrets.CARVAJAL_SLACK_WEBHOOK_URL }}`
  - `${{ secrets.CARVAJAL_NPM_TOKEN }}`
  - `${{ secrets.CARVAJAL_AWS_ACCESS_KEY_ID }}`
- Nunca hardcodear valores sensibles en los archivos de workflow
- Los secrets se registran en la configuración del repositorio o de la organización en GitHub

## Notificación a Slack en Caso de Fallo

Todo workflow debe incluir un step final que notifique al canal de Slack correspondiente cuando el pipeline falle. Usar `if: failure()` para garantizar que solo se dispare ante errores:

```yaml
- name: Notificar fallo en Slack
  if: failure()
  uses: slackapi/slack-github-action@v1.27.0
  with:
    payload: |
      {
        "text": "❌ *Pipeline fallido*",
        "attachments": [
          {
            "color": "danger",
            "fields": [
              { "title": "Repositorio", "value": "${{ github.repository }}", "short": true },
              { "title": "Rama", "value": "${{ github.ref_name }}", "short": true },
              { "title": "Workflow", "value": "${{ github.workflow }}", "short": true },
              { "title": "Ejecutado por", "value": "${{ github.actor }}", "short": true },
              { "title": "Ver detalles", "value": "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}", "short": false }
            ]
          }
        ]
      }
  env:
    SLACK_WEBHOOK_URL: ${{ secrets.CARVAJAL_SLACK_WEBHOOK_URL }}
    SLACK_WEBHOOK_TYPE: INCOMING_WEBHOOK
```

## Ejemplo de Workflow Completo

```yaml
name: Integración Continua

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  calidad:
    name: Verificación de Calidad
    runs-on: ubuntu-latest

    steps:
      - name: Obtener código fuente
        uses: actions/checkout@v4

      - name: Configurar Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Instalar dependencias
        run: npm ci

      - name: Verificar estilo de código (lint)
        run: npm run lint

      - name: Ejecutar pruebas
        run: npm test

      - name: Compilar proyecto
        run: npm run build

      - name: Notificar fallo en Slack
        if: failure()
        uses: slackapi/slack-github-action@v1.27.0
        with:
          payload: |
            {
              "text": "❌ *Pipeline fallido* en `${{ github.repository }}`",
              "attachments": [
                {
                  "color": "danger",
                  "fields": [
                    { "title": "Rama", "value": "${{ github.ref_name }}", "short": true },
                    { "title": "Ejecutado por", "value": "${{ github.actor }}", "short": true },
                    { "title": "Ver detalles", "value": "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}", "short": false }
                  ]
                }
              ]
            }
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.CARVAJAL_SLACK_WEBHOOK_URL }}
          SLACK_WEBHOOK_TYPE: INCOMING_WEBHOOK
```

## Resumen de Reglas

| Regla | Valor |
|---|---|
| Plataforma | GitHub Actions |
| Idioma de nombres | Español |
| Steps obligatorios | lint → test → build |
| Versión Node.js | 20 |
| Prefijo de secrets | `CARVAJAL_` |
| Notificación de fallos | Slack (obligatorio) |

# Documentación del Pipeline CI/CD

Archivo: `.github/workflows/ci.yml`
Equipo responsable: Equipo DevOps - Carvajal

---

## Tabla de contenidos

1. [Resumen](#resumen)
2. [Diagrama del flujo](#diagrama-del-flujo)
3. [Jobs y steps detallados](#jobs-y-steps-detallados)
4. [Secrets y variables de entorno](#secrets-y-variables-de-entorno)
5. [Cómo agregar nuevos steps](#cómo-agregar-nuevos-steps)
6. [Troubleshooting](#troubleshooting)
7. [Contacto](#contacto)

---

## Resumen

El pipeline `CI Pipeline` ejecuta dos jobs en secuencia:

| Job | Cuándo corre | Propósito |
|---|---|---|
| `integracion-continua` | Push a `main` y pull requests | Calidad, tests, seguridad |
| `build-y-push-ecr` | Solo push a `main` | Build Docker y push a ECR |

El segundo job solo se ejecuta si el primero pasa exitosamente. En pull requests, únicamente corre el job de calidad — la imagen Docker no se publica hasta que el código sea fusionado a `main`.

---

## Diagrama del flujo

```mermaid
flowchart TD
    A([Evento: push a main\no pull request]) --> B

    subgraph JOB1["Job 1: Verificación de Calidad"]
        B[Checkout código fuente] --> C[Configurar Node.js 20]
        C --> D[Restaurar caché de node_modules]
        D --> E{¿Cache hit?}
        E -- No --> F[npm ci]
        E -- Sí --> G
        F --> G[npm run lint]
        G --> H[npm test]
        H --> I[npm run build]
        I --> J[Trivy: escanear dependencias]
        J --> K[Publicar SARIF en GitHub Security]
    end

    K --> L{¿Hubo fallos?}
    L -- Sí --> M[Notificar fallo en Slack]
    L -- No --> N{¿Es push a main?}

    N -- No es push a main\n solo PR --> O([Pipeline finalizado])
    N -- Sí --> P

    subgraph JOB2["Job 2: Build y Push a ECR (solo main)"]
        P[Checkout código fuente] --> Q[Autenticarse en AWS via OIDC]
        Q --> R[Login en Amazon ECR]
        R --> S[Configurar Docker Buildx]
        S --> T[Build y push imagen\nTags: SHA + latest]
        T --> U[Trivy: escanear imagen Docker]
        U --> V[Publicar SARIF imagen en GitHub Security]
        V --> W[Mostrar resumen en Actions]
    end

    W --> X{¿Hubo fallos?}
    X -- Sí --> Y[Notificar fallo Docker en Slack]
    X -- No --> Z([Pipeline finalizado con éxito])
```

---

## Jobs y steps detallados

### Job 1: `integracion-continua`

Corre en todo evento (push a `main` y pull requests). Es el guardián de calidad del repositorio.

#### Paso 1 — Obtener código fuente
```yaml
uses: actions/checkout@v4
```
Descarga el código del repositorio en el runner. Sin este step ningún otro puede acceder a los archivos del proyecto.

#### Paso 2 — Configurar Node.js 20
```yaml
uses: actions/setup-node@v4
with:
  node-version: '20'
  cache: 'npm'
```
Instala Node.js 20 LTS y activa el caché interno de npm de GitHub Actions. Se usa la versión 20 porque es la LTS activa, garantizando soporte de seguridad a largo plazo.

#### Paso 3 — Restaurar caché de dependencias
```yaml
uses: actions/cache@v4
key: ${{ runner.os }}-node-20-${{ hashFiles('package-lock.json') }}
```
Intenta restaurar `node_modules` desde el caché de GitHub Actions. La clave incluye el hash de `package-lock.json`, por lo que el caché se invalida automáticamente cuando cambian las dependencias. Reduce el tiempo de instalación entre 30 y 60 segundos en ejecuciones subsecuentes.

#### Paso 4 — Instalar dependencias
```yaml
if: steps.cache-node-modules.outputs.cache-hit != 'true'
run: npm ci
```
Solo se ejecuta cuando no hay caché disponible. Se usa `npm ci` en lugar de `npm install` porque instala exactamente lo que indica `package-lock.json`, garantizando builds reproducibles y detectando dependencias que no están commiteadas.

#### Paso 5 — Lint
```yaml
run: npm run lint
```
Ejecuta ESLint sobre `src/**/*.js`. Detecta errores de estilo, variables no usadas, patrones problemáticos y violaciones de las reglas del equipo antes de correr los tests, lo que ahorra tiempo si hay errores evidentes.

#### Paso 6 — Tests
```yaml
run: npm test
```
Ejecuta la suite de Jest con el flag `--ci`. En modo CI, Jest deshabilita el modo interactivo, falla si hay snapshots desactualizados y produce una salida determinística para los logs del pipeline.

#### Paso 7 — Build
```yaml
run: npm run build
```
Verifica que el código compila correctamente. En este proyecto ejecuta `node --check src/**/*.js`, que valida la sintaxis de todos los archivos fuente sin ejecutarlos.

#### Paso 8 — Escaneo de vulnerabilidades con Trivy
```yaml
uses: aquasecurity/trivy-action@0.28.0
with:
  scan-type: 'fs'
  severity: 'CRITICAL,HIGH'
  vuln-type: 'library'
```
Trivy analiza las dependencias npm del proyecto en busca de CVEs conocidos. El pipeline falla si encuentra vulnerabilidades de severidad `CRITICAL` o `HIGH`. Escanea únicamente dependencias de la aplicación (`library`), no el sistema operativo del runner.

#### Paso 9 — Publicar resultados en GitHub Security
```yaml
uses: github/codeql-action/upload-sarif@v3
if: always()
```
Sube el reporte SARIF de Trivy a la pestaña **Security → Code scanning** del repositorio. Se ejecuta con `if: always()` para que el reporte quede visible incluso cuando el step anterior falla por encontrar vulnerabilidades.

#### Paso 10 — Notificación de fallo en Slack
```yaml
if: failure()
uses: slackapi/slack-github-action@v1.27.0
```
Solo se ejecuta si alguno de los pasos anteriores falla. Envía un mensaje al canal de Slack configurado con detalles del workflow, rama, autor y enlace directo a la ejecución fallida.

---

### Job 2: `build-y-push-ecr`

Solo corre en push a `main` y únicamente si el Job 1 pasó (`needs: integracion-continua`).

#### Paso 1 — Obtener código fuente
Igual que en el Job 1. Se hace checkout nuevamente porque cada job corre en un runner limpio e independiente.

#### Paso 2 — Autenticarse en AWS via OIDC
```yaml
uses: aws-actions/configure-aws-credentials@v4
with:
  role-to-assume: ${{ secrets.CARVAJAL_AWS_ROLE_ARN }}
```
Usa OpenID Connect para asumir un rol IAM en AWS sin necesidad de access keys de larga duración. Es el método recomendado por AWS para autenticación en CI/CD ya que las credenciales son temporales y se rotan automáticamente.

#### Paso 3 — Login en Amazon ECR
```yaml
uses: aws-actions/amazon-ecr-login@v2
```
Obtiene el token de autenticación del registry de ECR y configura Docker para poder hacer push. El token es válido por 12 horas.

#### Paso 4 — Configurar Docker Buildx
```yaml
uses: docker/setup-buildx-action@v3
```
Habilita el builder extendido de Docker con soporte para caché avanzado de capas y builds multi-plataforma. Necesario para usar `cache-from: type=gha`.

#### Paso 5 — Build y push de imagen Docker
```yaml
uses: docker/build-push-action@v6
tags: |
  <registry>/<repo>:${{ github.sha }}
  <registry>/<repo>:latest
```
Construye la imagen usando el `Dockerfile` del repositorio y la publica en ECR con dos tags:
- **SHA del commit**: permite trazabilidad exacta — dado un SHA se puede saber qué imagen se desplegó
- **latest**: referencia conveniente siempre apuntando al último build de `main`

Los `build-args` inyectan metadatos de trazabilidad en la imagen (`BUILD_DATE`, `GIT_SHA`, `GIT_REF`).

#### Paso 6 — Escaneo de imagen con Trivy
```yaml
scan-type: 'image'
vuln-type: 'os,library'
```
Complementa el escaneo de dependencias del Job 1 con un análisis de la imagen Docker construida. Escanea tanto el sistema operativo base (`os`) como las librerías (`library`), cubriendo vulnerabilidades que pueden provenir de la imagen base `node:20-alpine`.

#### Paso 7 — Publicar SARIF de imagen
Igual que el Paso 9 del Job 1, pero con `category: 'trivy-imagen-docker'` para diferenciar los resultados en el dashboard de seguridad.

#### Paso 8 — Resumen del build
Escribe un resumen en `$GITHUB_STEP_SUMMARY`, visible directamente en la página de la ejecución en GitHub Actions, con el registry, repositorio, SHA y digest de la imagen publicada.

#### Paso 9 — Notificación de fallo en Slack
Igual que en el Job 1, pero con un mensaje específico de fallo de imagen Docker.

---

## Secrets y variables de entorno

Todos los secrets siguen el prefijo `CARVAJAL_` según los estándares del equipo. Se configuran en **Settings → Secrets and variables → Actions** del repositorio o de la organización.

### Secrets requeridos

| Secret | Job | Descripción |
|---|---|---|
| `CARVAJAL_SLACK_WEBHOOK_URL` | Job 1 y Job 2 | URL del Incoming Webhook de Slack para notificaciones de fallo |
| `CARVAJAL_AWS_ROLE_ARN` | Job 2 | ARN del rol IAM con permisos de ECR, asumido via OIDC |
| `CARVAJAL_AWS_REGION` | Job 2 | Región AWS donde está el repositorio ECR (ej: `us-east-1`) |
| `CARVAJAL_ECR_REPOSITORY` | Job 2 | Nombre del repositorio ECR (ej: `kiro-devops-workshop`) |

### Variables de entorno implícitas (GitHub Actions)

Estas variables las provee GitHub automáticamente y no requieren configuración:

| Variable | Descripción |
|---|---|
| `GITHUB_TOKEN` | Token automático para operaciones de GitHub API (read-only en este pipeline) |
| `github.sha` | SHA completo del commit que disparó el workflow |
| `github.ref_name` | Nombre de la rama o tag |
| `github.actor` | Usuario que disparó el evento |
| `github.repository` | `owner/nombre-repo` |
| `runner.os` | Sistema operativo del runner (`Linux` en ubuntu-latest) |

### Configuración del Identity Provider OIDC en AWS

Para que la autenticación OIDC del Job 2 funcione, se debe configurar una vez en la cuenta AWS:

1. Crear un Identity Provider OIDC con URL `https://token.actions.githubusercontent.com`
2. Crear un rol IAM con la política de confianza apuntando al repositorio:
```json
{
  "StringLike": {
    "token.actions.githubusercontent.com:sub": "repo:SantiagoFolleco/kiro-devops-workshop:*"
  }
}
```
3. Adjuntar la política `AmazonEC2ContainerRegistryPowerUser` al rol
4. Guardar el ARN del rol como secret `CARVAJAL_AWS_ROLE_ARN`

---

## Cómo agregar nuevos steps

### Agregar un step al Job 1 (calidad)

Abre `.github/workflows/ci.yml` y agrega el step antes de la notificación de Slack:

```yaml
      # Descripción clara de qué hace el step y por qué existe
      - name: Nombre descriptivo en español
        run: npm run mi-nuevo-script
```

Reglas a seguir:
- El nombre del step debe ser descriptivo y en español
- Agregar un comentario explicando el propósito
- Si el step puede fallar sin bloquear el pipeline, usar `continue-on-error: true`
- Si el step solo debe correr en ciertas condiciones, usar `if:`

### Agregar un step condicional (solo en main)

```yaml
      - name: Paso que solo corre en main
        if: github.ref == 'refs/heads/main'
        run: npm run deploy:staging
```

### Agregar un step que siempre corre (incluso en fallo)

```yaml
      - name: Generar reporte de resultados
        if: always()
        run: npm run generar-reporte
```

### Agregar un nuevo job

Para agregar un job que corra después del Job 1, seguir este patrón:

```yaml
  mi-nuevo-job:
    name: Descripción del Job
    runs-on: ubuntu-latest
    needs: integracion-continua  # espera que el Job 1 pase
    if: github.event_name == 'push'  # condición opcional

    steps:
      - name: Obtener código fuente
        uses: actions/checkout@v4

      # ... steps del job
```

### Agregar un nuevo secret

1. Ir a **Settings → Secrets and variables → Actions** en GitHub
2. Crear el secret con prefijo `CARVAJAL_`
3. Referenciarlo en el workflow como `${{ secrets.CARVAJAL_NOMBRE_DEL_SECRET }}`
4. Documentarlo en la tabla de secrets de este archivo

---

## Troubleshooting

### El pipeline falla en el step de lint

**Síntoma:** `npm run lint` termina con exit code distinto de 0.

**Causa probable:** Hay errores de ESLint en archivos de `src/`.

**Solución:**
```bash
# Ejecutar lint localmente para ver los errores
npm run lint

# Corregir automáticamente los errores con autofix
npx eslint src/**/*.js --fix
```

Si el error persiste, revisar `.eslintrc.json` — puede haber una regla muy estricta para el patrón de código en cuestión.

---

### El pipeline falla en el step de tests

**Síntoma:** `npm test` falla con errores de Jest.

**Causa probable:** Un test está fallando o hay un error de sintaxis en los archivos de test.

**Solución:**
```bash
# Correr los tests localmente con output detallado
npx jest --verbose

# Correr solo un archivo de test específico
npx jest tests/utils.test.js --verbose

# Correr tests relacionados con un archivo modificado
npx jest --testPathPattern=utils
```

Si el error es `Cannot find module`, verificar que los imports en los tests usen rutas relativas correctas (`../src/utils`).

---

### El pipeline falla por vulnerabilidades de Trivy

**Síntoma:** `Escanear vulnerabilidades con Trivy` falla con CVEs encontrados.

**Causa probable:** Una dependencia npm tiene una vulnerabilidad `CRITICAL` o `HIGH` conocida.

**Solución:**
```bash
# Ver las vulnerabilidades reportadas
npm audit

# Actualizar dependencias con fix disponible
npm audit fix

# Para vulnerabilidades sin fix automático, evaluar actualización manual
npm install nombre-paquete@version-segura
```

Si la vulnerabilidad no tiene fix disponible y se necesita desbloquear el pipeline temporalmente, se puede agregar una excepción en un archivo `.trivyignore`:

```
# .trivyignore — excepciones temporales documentadas
CVE-XXXX-XXXXX  # Descripción: razón de la excepción, fecha de revisión
```

Cualquier excepción debe ser aprobada por el equipo de seguridad.

---

### El caché de node_modules no se restaura

**Síntoma:** El step de instalación siempre corre aunque no hayan cambiado las dependencias.

**Causa probable:** `package-lock.json` no está commiteado o cambia en cada ejecución.

**Solución:**
1. Verificar que `package-lock.json` está en el repositorio y no en `.gitignore`
2. Si se usa `npm install` localmente en lugar de `npm ci`, puede generar diferencias en el lockfile
3. Usar siempre `npm ci` en local para mantener el lockfile estable

---

### La autenticación con AWS falla (Job 2)

**Síntoma:** `Autenticarse en AWS` falla con `Error assuming role`.

**Causas posibles y soluciones:**

| Causa | Solución |
|---|---|
| El secret `CARVAJAL_AWS_ROLE_ARN` no existe o está mal escrito | Verificar en Settings → Secrets del repo |
| El Identity Provider OIDC no está configurado en AWS | Seguir los pasos de configuración OIDC de este documento |
| La política de confianza del rol no incluye este repositorio | Actualizar el `StringLike` en la política de confianza del rol IAM |
| El repositorio ECR no existe | Crear el repositorio en la consola de AWS ECR |

---

### El build de Docker falla

**Síntoma:** `Construir y publicar imagen en ECR` falla.

**Causa probable:** Error en el `Dockerfile` o en el contexto de build.

**Solución:**
```bash
# Construir la imagen localmente para reproducir el error
docker build -t kiro-devops-workshop:local .

# Ver el log detallado de cada capa
docker build --progress=plain -t kiro-devops-workshop:local .
```

---

### No llega la notificación a Slack

**Síntoma:** El pipeline falla pero no aparece mensaje en Slack.

**Causa probable:** El secret `CARVAJAL_SLACK_WEBHOOK_URL` no está configurado o la URL del webhook expiró.

**Solución:**
1. Verificar que el secret existe en Settings → Secrets
2. Regenerar el webhook en la configuración de la app de Slack
3. Actualizar el secret con la nueva URL

---

## Contacto

**Equipo responsable:** Equipo DevOps - Carvajal

| Rol | Responsabilidad |
|---|---|
| DevOps Lead | Mantenimiento del pipeline, aprobación de cambios estructurales |
| Equipo de Seguridad | Revisión y aprobación de excepciones en `.trivyignore` |
| Desarrolladores | Corrección de fallos de lint, tests y build en sus PRs |

**Repositorio:** [kiro-devops-workshop](https://github.com/SantiagoFolleco/kiro-devops-workshop)

**Issues del pipeline:** Abrir un issue con el label `ci/cd` en el repositorio e incluir:
- Nombre del workflow y step que falló
- Enlace a la ejecución fallida en GitHub Actions
- Mensaje de error completo

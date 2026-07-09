# Runbook Operativo — kiro-devops-workshop

Repositorio: [SantiagoFolleco/kiro-devops-workshop](https://github.com/SantiagoFolleco/kiro-devops-workshop)
Equipo responsable: Equipo DevOps - Carvajal
Documentación relacionada: [PIPELINE.md](./PIPELINE.md)

> Este runbook contiene procedimientos operativos de copy-paste para las tareas más frecuentes.
> Ejecutar los pasos en el orden indicado. No saltarse pasos.

---

## Tabla de contenidos

1. [Rollback de un deploy](#1-rollback-de-un-deploy)
2. [Re-ejecutar un pipeline fallido](#2-re-ejecutar-un-pipeline-fallido)
3. [Agregar un nuevo secret](#3-agregar-un-nuevo-secret)
4. [Habilitar o deshabilitar un workflow](#4-habilitar-o-deshabilitar-un-workflow)
5. [Escalamiento](#5-escalamiento)

---

## 1. Rollback de un deploy

Usar cuando una imagen recién desplegada en ECS o Lambda genera errores en producción y se necesita volver a la versión anterior.

### Prerequisitos

- Tener instalada la [AWS CLI](https://aws.amazon.com/cli/) y configuradas las credenciales
- Conocer el SHA del commit de la versión estable anterior (visible en ECR o en el historial de Git)

---

### Opción A — Rollback en ECS (tarea en Fargate o EC2)

**Tiempo estimado: 3-5 minutos**

1. Obtener el nombre del cluster y el servicio afectado:
```bash
aws ecs list-clusters
aws ecs list-services --cluster <nombre-del-cluster>
```

2. Listar las últimas revisiones de la task definition para identificar la versión estable:
```bash
aws ecs list-task-definitions \
  --family-prefix kiro-devops-workshop \
  --sort DESC \
  --max-items 10
```

3. Identificar el SHA del commit de la última versión estable en ECR:
```bash
aws ecr list-images \
  --repository-name kiro-devops-workshop \
  --query 'imageIds[*].imageTag' \
  --output table
```

4. Forzar un nuevo deploy apuntando a la revisión anterior de la task definition:
```bash
aws ecs update-service \
  --cluster <nombre-del-cluster> \
  --service <nombre-del-servicio> \
  --task-definition kiro-devops-workshop:<numero-revision-anterior> \
  --force-new-deployment
```

5. Monitorear que el rollback se desplegó correctamente:
```bash
aws ecs wait services-stable \
  --cluster <nombre-del-cluster> \
  --services <nombre-del-servicio>

echo "Rollback completado"
```

6. Verificar que el servicio responde correctamente:
```bash
# Obtener la IP o DNS del servicio y probar el health check
curl -f https://<url-del-servicio>/health
```

7. Abrir un issue en GitHub con label `incident` documentando qué falló y qué versión se restauró.

---

### Opción B — Rollback en Lambda

**Tiempo estimado: 2-3 minutos**

1. Listar las versiones publicadas de la función:
```bash
aws lambda list-versions-by-function \
  --function-name kiro-devops-workshop \
  --query 'Versions[*].[Version,Description,LastModified]' \
  --output table
```

2. Apuntar el alias `production` a la versión anterior estable:
```bash
aws lambda update-alias \
  --function-name kiro-devops-workshop \
  --name production \
  --function-version <numero-version-anterior>
```

3. Verificar que el alias apunta a la versión correcta:
```bash
aws lambda get-alias \
  --function-name kiro-devops-workshop \
  --name production
```

4. Probar la función con un evento de prueba:
```bash
aws lambda invoke \
  --function-name kiro-devops-workshop:production \
  --payload '{"path":"/health","httpMethod":"GET"}' \
  --cli-binary-format raw-in-base64-out \
  response.json && cat response.json
```

5. Abrir un issue en GitHub con label `incident` documentando qué falló y qué versión se restauró.

---

### Opción C — Rollback via Git (revert del commit)

Usar cuando el problema está en el código fuente y se quiere revertir el commit que lo introdujo.

1. Identificar el SHA del commit problemático:
```bash
git log --oneline -10
```

2. Crear un commit de revert (no reescribe el historial, es seguro en `main`):
```bash
git revert <sha-del-commit-problemático> --no-edit
git push origin main
```

3. El pipeline CI se dispara automáticamente, construye la imagen con el revert y la publica en ECR.

4. Una vez que el pipeline pasa, hacer el deploy de la nueva imagen según la Opción A o B.

---

## 2. Re-ejecutar un pipeline fallido

Usar cuando un pipeline falla por razones transitorias (timeout de red, runner sobrecargado, API de GitHub inestable) y no por un error en el código.

### Desde la interfaz de GitHub Actions

1. Ir a la pestaña **Actions** del repositorio:
   ```
   https://github.com/SantiagoFolleco/kiro-devops-workshop/actions
   ```

2. Hacer clic en la ejecución fallida (aparece con ícono rojo ✗).

3. En la esquina superior derecha, hacer clic en **Re-run jobs**:
   - **Re-run all jobs**: vuelve a ejecutar todos los jobs desde el inicio.
   - **Re-run failed jobs**: vuelve a ejecutar solo los jobs que fallaron, reutilizando los resultados exitosos. Recomendado para ahorrar tiempo.

4. Confirmar en el diálogo y monitorear la nueva ejecución.

---

### Desde la CLI con GitHub CLI (`gh`)

1. Instalar GitHub CLI si no está disponible: https://cli.github.com

2. Listar las últimas ejecuciones del workflow para obtener el ID:
```bash
gh run list \
  --repo SantiagoFolleco/kiro-devops-workshop \
  --workflow ci.yml \
  --limit 5
```

3. Re-ejecutar solo los jobs fallidos (opción recomendada):
```bash
gh run rerun <run-id> --failed \
  --repo SantiagoFolleco/kiro-devops-workshop
```

4. Re-ejecutar todos los jobs si se necesita una ejecución completamente limpia:
```bash
gh run rerun <run-id> \
  --repo SantiagoFolleco/kiro-devops-workshop
```

5. Monitorear en tiempo real la nueva ejecución:
```bash
gh run watch <run-id> \
  --repo SantiagoFolleco/kiro-devops-workshop
```

---

### Disparar el pipeline manualmente con `workflow_dispatch`

Si el pipeline necesita ejecutarse sin un push o PR:

1. Agregar el trigger `workflow_dispatch` al workflow (si no lo tiene):
```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:  # permite ejecución manual
```

2. Disparar desde la CLI:
```bash
gh workflow run ci.yml \
  --repo SantiagoFolleco/kiro-devops-workshop \
  --ref main
```

3. O desde la UI: **Actions → CI Pipeline → Run workflow → Run workflow**.

---

## 3. Agregar un nuevo secret

Usar cuando un nuevo workflow o step requiere una credencial, token o valor sensible.

### Prerequisitos

- Tener rol de **Admin** o **Owner** en el repositorio de GitHub
- Tener el valor del secret listo (no se puede recuperar después de guardarlo)

---

### Agregar un secret a nivel de repositorio

1. Ir a la configuración del repositorio:
   ```
   https://github.com/SantiagoFolleco/kiro-devops-workshop/settings/secrets/actions
   ```

2. Hacer clic en **New repository secret**.

3. En el campo **Name**, escribir el nombre con el prefijo obligatorio del equipo:
   ```
   CARVAJAL_NOMBRE_DEL_SECRET
   ```

4. En el campo **Secret**, pegar el valor. No incluir espacios ni saltos de línea al inicio o al final.

5. Hacer clic en **Add secret**.

6. Verificar que el secret aparece en la lista (el valor nunca es visible después de guardarlo).

---

### Agregar un secret desde la CLI

```bash
# Agregar un secret leyendo el valor desde stdin (más seguro que pasarlo como argumento)
gh secret set CARVAJAL_NOMBRE_DEL_SECRET \
  --repo SantiagoFolleco/kiro-devops-workshop

# El CLI pedirá el valor de forma interactiva

# Verificar que el secret fue creado
gh secret list \
  --repo SantiagoFolleco/kiro-devops-workshop
```

---

### Referenciar el secret en un workflow

```yaml
- name: Paso que usa el nuevo secret
  run: npm run mi-script
  env:
    MI_VARIABLE: ${{ secrets.CARVAJAL_NOMBRE_DEL_SECRET }}
```

---

### Reglas obligatorias para secrets

| Regla | Descripción |
|---|---|
| Prefijo `CARVAJAL_` | Todos los secrets del equipo deben tener este prefijo |
| Sin valores hardcodeados | Nunca escribir el valor de un secret directamente en el YAML |
| Rotación periódica | Los secrets de acceso a AWS y Slack deben rotarse cada 90 días |
| Documentar en PIPELINE.md | Agregar el nuevo secret a la tabla de secrets en `docs/PIPELINE.md` |

---

### Rotar (actualizar) un secret existente

1. Obtener el nuevo valor de la credencial desde el sistema de origen (AWS, Slack, etc.).

2. Ir a **Settings → Secrets and variables → Actions**.

3. Hacer clic en el ícono de lápiz (editar) junto al secret a rotar.

4. Pegar el nuevo valor y hacer clic en **Update secret**.

5. Re-ejecutar el último pipeline para verificar que el nuevo valor funciona correctamente (ver sección 2).

---

## 4. Habilitar o deshabilitar un workflow

Usar cuando se necesita pausar temporalmente un pipeline (mantenimiento, repositorio archivado, costos) o reactivar uno previamente desactivado.

### Deshabilitar un workflow

**Desde la UI:**

1. Ir a **Actions** en el repositorio.
2. En el panel izquierdo, hacer clic en el workflow a deshabilitar (`CI Pipeline`).
3. Hacer clic en el menú **...** (tres puntos) en la esquina superior derecha.
4. Seleccionar **Disable workflow**.
5. El workflow aparecerá en gris y no se disparará por ningún evento hasta ser reactivado.

**Desde la CLI:**

```bash
# Obtener el ID del workflow
gh workflow list \
  --repo SantiagoFolleco/kiro-devops-workshop

# Deshabilitar por nombre
gh workflow disable "CI Pipeline" \
  --repo SantiagoFolleco/kiro-devops-workshop

# Verificar estado
gh workflow list \
  --repo SantiagoFolleco/kiro-devops-workshop
```

---

### Habilitar un workflow desactivado

**Desde la UI:**

1. Ir a **Actions → CI Pipeline**.
2. Hacer clic en el banner amarillo que dice "This workflow is disabled".
3. Hacer clic en **Enable workflow**.

**Desde la CLI:**

```bash
# Habilitar por nombre
gh workflow enable "CI Pipeline" \
  --repo SantiagoFolleco/kiro-devops-workshop

# Verificar que quedó activo
gh workflow list \
  --repo SantiagoFolleco/kiro-devops-workshop
```

---

### Deshabilitar un workflow editando el archivo YAML

Para una desactivación más controlada que quede registrada en el historial de Git:

1. Abrir `.github/workflows/ci.yml`.

2. Comentar el bloque `on:` y reemplazarlo con uno vacío que nunca se dispara:
```yaml
# WORKFLOW DESHABILITADO TEMPORALMENTE
# Razón: <motivo>
# Fecha: <fecha>
# Reactivar: <condición para reactivar>
#
# on:
#   push:
#     branches: [main]
#   pull_request:
#     branches: [main]

on:
  workflow_dispatch:  # solo manual mientras está desactivado
```

3. Commitear el cambio con un mensaje descriptivo:
```bash
git add .github/workflows/ci.yml
git commit -m "ci: deshabilitar temporalmente CI Pipeline - <motivo>"
git push origin main
```

4. Para reactivar, revertir el cambio:
```bash
git revert HEAD --no-edit
git push origin main
```

---

## 5. Escalamiento

Guía de a quién contactar según el tipo de incidente. Escalar en el orden indicado — no saltar niveles salvo que el tiempo de respuesta lo requiera.

---

### Incidente: Pipeline bloqueado (falla persistente sin causa clara)

**Tiempo de respuesta esperado: 30 minutos en horario laboral**

| Nivel | Contacto | Cuándo escalar |
|---|---|---|
| 1 | Desarrollador que hizo el push | Primero siempre — puede ser un error en su código |
| 2 | DevOps Lead del equipo | Si el falla no está en el código sino en la infraestructura del pipeline |
| 3 | Soporte de GitHub Actions | Si hay indicios de incidente en la plataforma: https://www.githubstatus.com |

**Acciones inmediatas:**
```bash
# Verificar estado de GitHub Actions
curl -s https://www.githubstatus.com/api/v2/status.json | \
  node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.status.description)"

# Ver las últimas ejecuciones para detectar patrones
gh run list --repo SantiagoFolleco/kiro-devops-workshop --limit 10
```

---

### Incidente: Vulnerabilidad crítica detectada por Trivy

**Tiempo de respuesta esperado: 4 horas**

| Nivel | Contacto | Cuándo escalar |
|---|---|---|
| 1 | Desarrollador responsable de la dependencia afectada | Para evaluar si hay fix disponible |
| 2 | Equipo de Seguridad - Carvajal | Si la vulnerabilidad no tiene fix y se necesita una excepción en `.trivyignore` |
| 3 | CISO / Dirección de Tecnología | Si la vulnerabilidad afecta datos de clientes o sistemas críticos |

**Acciones inmediatas:**
```bash
# Ver detalles de la vulnerabilidad
npm audit --audit-level=critical

# Intentar fix automático
npm audit fix

# Si no hay fix, documentar la excepción temporal
echo "CVE-XXXX-XXXXX # Razón: <motivo> | Revisión: <fecha>" >> .trivyignore
```

---

### Incidente: Fallo en deploy a producción (ECS o Lambda)

**Tiempo de respuesta esperado: 15 minutos — ALTA PRIORIDAD**

| Nivel | Contacto | Cuándo escalar |
|---|---|---|
| 1 | DevOps Lead | Inmediatamente — ejecutar rollback (ver sección 1) |
| 2 | Tech Lead / Arquitecto | Si el rollback falla o hay pérdida de datos |
| 3 | Dirección de Tecnología | Si el incidente afecta SLA con clientes |

**Acciones inmediatas:**
1. Ejecutar rollback inmediatamente (ver [Sección 1](#1-rollback-de-un-deploy))
2. Notificar en el canal de Slack `#incidentes-produccion`
3. Abrir issue con label `incident` y `production`:
```bash
gh issue create \
  --repo SantiagoFolleco/kiro-devops-workshop \
  --title "INCIDENTE: Fallo en deploy <fecha>" \
  --label "incident,production" \
  --body "## Descripción\n\n## SHA afectado\n\n## Acciones tomadas\n\n## Estado actual"
```

---

### Incidente: Secret comprometido o expuesto

**Tiempo de respuesta esperado: INMEDIATO**

| Nivel | Contacto | Cuándo escalar |
|---|---|---|
| 1 | DevOps Lead + Equipo de Seguridad | Simultáneamente y de inmediato |
| 2 | CISO | Si el secret da acceso a datos de clientes o sistemas financieros |

**Acciones inmediatas (en este orden exacto):**

1. Revocar el secret comprometido en el sistema de origen **antes** de hacer cualquier otra cosa:
   - AWS: revocar las credenciales en IAM → **Identity and Access Management → Users / Roles**
   - Slack: regenerar el webhook en **Slack App Settings → Incoming Webhooks**

2. Eliminar el secret del repositorio de GitHub:
```bash
gh secret delete CARVAJAL_NOMBRE_DEL_SECRET \
  --repo SantiagoFolleco/kiro-devops-workshop
```

3. Si el secret fue commiteado accidentalmente en el código, usar `git filter-repo` para reescribir el historial:
```bash
# PELIGROSO: coordinar con todo el equipo antes de ejecutar
pip install git-filter-repo
git filter-repo --string-replace \
  "VALOR_DEL_SECRET_COMPROMETIDO==>REDACTED"
git push origin --force --all
```

4. Generar un nuevo secret y agregarlo al repositorio (ver [Sección 3](#3-agregar-un-nuevo-secret)).

5. Revisar los logs de AWS CloudTrail para detectar uso no autorizado:
```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventSource,AttributeValue=sts.amazonaws.com \
  --start-time $(date -d '24 hours ago' --iso-8601=seconds) \
  --query 'Events[*].[EventTime,Username,EventName]' \
  --output table
```

6. Documentar el incidente con fecha, secret afectado y acciones tomadas.

---

### Incidente: Fallo en autenticación AWS / ECR

**Tiempo de respuesta esperado: 1 hora**

| Nivel | Contacto | Cuándo escalar |
|---|---|---|
| 1 | DevOps Lead | Para verificar configuración OIDC y secrets de AWS |
| 2 | Administrador de AWS | Si el Identity Provider o el rol IAM fue modificado externamente |

**Diagnóstico rápido:**
```bash
# Verificar que los secrets de AWS existen
gh secret list --repo SantiagoFolleco/kiro-devops-workshop | grep CARVAJAL_AWS

# Verificar estado del Identity Provider OIDC en AWS
aws iam list-open-id-connect-providers

# Verificar que el rol IAM existe y tiene los permisos correctos
aws iam get-role --role-name <nombre-del-rol-oidc>
aws iam list-attached-role-policies --role-name <nombre-del-rol-oidc>
```

---

### Resumen de contactos

| Escenario | Contacto principal | Canal de notificación |
|---|---|---|
| Pipeline bloqueado | DevOps Lead | `#devops-alertas` en Slack |
| Vulnerabilidad crítica | Equipo de Seguridad | `#seguridad` en Slack |
| Fallo en producción | DevOps Lead + Tech Lead | `#incidentes-produccion` en Slack |
| Secret comprometido | DevOps Lead + Seguridad + CISO | Llamada directa — no usar canales públicos |
| Fallo AWS/ECR | DevOps Lead | `#devops-alertas` en Slack |

## Qué y por qué

[HU-NNN — qué cambia y por qué. Reglas citadas: `BIZ-*`, `SEC-*`, ...]

## Cambios

- [ ] Backend / Frontend / Móvil / Infra (IaC va en PR aparte)
- [ ] Contrato modificado (`contrato`) · Cambio incompatible (`breaking`) — versión: [x.y.z]
- [ ] Migración de base de datos (una sola cabeza: [revision])

## Revisión

> Hallazgos de Lens arreglados en este PR (los diferidos van a issue y se enlazan abajo).

| Hallazgo | Severidad | Arreglo | Commit |
|---|---|---|---|
| | | | |

Diferidos: [#issue, #issue]

## Evidencia de Vera

- [ ] Lint · [ ] Tipos · [ ] Tests · [ ] Cobertura · [ ] Build
- [ ] `check_breaking` · [ ] gitleaks · [ ] Checkov (si hay IaC)
- Todo lo "no verificado" está resuelto (bloquea el PR).

## Definition of Done (`docs/kit/11`)

- [ ] Criterios de aceptación cumplidos y reglas citadas con test
- [ ] Sin secretos ni `.env*`; `.env.example` actualizado
- [ ] Kit actualizado en este PR · PR de menos de 400 líneas
- [ ] Lens y Vera aprobaron antes de abrir el PR

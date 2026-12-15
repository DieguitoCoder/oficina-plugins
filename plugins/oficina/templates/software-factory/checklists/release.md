# Checklist de release

> Copia por release a `docs/releases/<version>.md` o pégala en el PR de release. El dueño decide y mergea.

**Release:** [versión o `sprint/NN -> dev` / `dev -> main`] · **Fecha:** [AAAA-MM-DD]

## Antes del release

- [ ] Todos los PR del sprint están mergeados y la CI de la rama de integración está en verde.
- [ ] Ningún punto "no verificado" abierto (bloquea).
- [ ] Hallazgos diferidos revisados: ninguno bloqueante sin issue.
- [ ] Migración con **una sola cabeza**; anotado qué `head` debe quedar en cada entorno: [revision].
- [ ] La versión del contrato coincide en back y front: [x.y.z]. Sin `breaking` sin aprobación de ambos lados.
- [ ] Variables de entorno nuevas documentadas en `.env.example` y cargadas en el entorno destino (por el dueño).
- [ ] Cambios de IaC en su propio PR, ya revisados y aplicados en el orden correcto.
- [ ] Kit y changelog actualizados (`docs/kit/`, versión del kit asignada al mergear).
- [ ] El PR de release se mergea con **merge commit, nunca squash**.
- [ ] Plan de reversa escrito: [cómo se vuelve atrás y quién lo decide].

## Aprobaciones

- [ ] Lens · [ ] Vera · [ ] Aegis (si toca auth, datos sensibles o pagos) · [ ] Dueño

## Después del merge

- [ ] Ejecutar `docs/checklists/post-deploy.md` (lo vigila un agente; nadie da por hecho que salió bien).
- [ ] Tag y release de GitHub solo con aprobación del dueño del comando exacto.

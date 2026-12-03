# rachetta

Версия 0.0.1 держит одну метрику: покрытие строк не должно падать ниже базы в `rachetta.json`.

Jest и Vitest пишут нужный отчёт, если включён `json-summary`. Файл по умолчанию — `coverage/coverage-summary.json`, поле `total.lines.pct`.

```bash
npx rachetta init
npx rachetta check
npx rachetta update
```

`check` ничего не записывает. Код выхода `1`, если покрытие ниже базы, `0`, если оно такое же или выше. `update` поднимает базу до нового значения и отказывается её опускать. Повторный `init` не перезаписывает уже существующий файл.

Свои пути:

```bash
rachetta check --summary coverage/coverage-summary.json --baseline rachetta.json
```

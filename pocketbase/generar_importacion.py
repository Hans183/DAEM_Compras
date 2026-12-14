"""Genera el archivo para Settings → Import collections.

Uso: python generar_importacion.py <exportacion.json> <salida.json>

Escribe todas las colecciones de la exportación (así la importación no borra ninguna),
agrega los índices que falten, añade la vista compras_resumen y limita lo que lee el Observador.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
VIEW = "compras_resumen"
AUTH = '@request.auth.id != ""'


def read_rule(school_field: str) -> str:
    """El Observador (aunque tenga otros roles) solo lee lo de su establecimiento."""
    own = f'(@request.auth.dependencia != "" && {school_field} = @request.auth.dependencia)'
    return f'{AUTH} && (@request.auth.role:each != "Observador" || {own})'


def main(source: str, target: str) -> None:
    collections = json.loads(Path(source).read_text(encoding="utf-8"))
    indexes = json.loads((HERE / "indices.json").read_text(encoding="utf-8"))
    limited = json.loads((HERE / "reglas_lectura.json").read_text(encoding="utf-8"))

    names = {c["name"] for c in collections}
    missing = (set(indexes) | set(limited)) - names - {VIEW}
    if missing:
        sys.exit(f"La exportación no tiene estas colecciones: {', '.join(sorted(missing))}")

    for collection in collections:
        current = collection.get("indexes", [])
        for index in indexes.get(collection["name"], []):
            name = index.split("`")[1]
            if not any(f"`{name}`" in existing for existing in current):
                current.append(index)
        collection["indexes"] = current

    # Si la vista ya existe se conserva lo que PocketBase le agregó, para no marcarla como cambiada
    existing = next((c for c in collections if c["name"] == VIEW), {})
    view = {
        **existing,
        "id": existing.get("id", "pbc_compras_resumen"),
        "name": VIEW,
        "type": "view",
        "viewQuery": existing.get("viewQuery") or (HERE / f"{VIEW}.sql").read_text(encoding="utf-8").strip(),
        "listRule": AUTH,
        "viewRule": AUTH,
        "createRule": None,
        "updateRule": None,
        "deleteRule": None,
    }
    collections = [c for c in collections if c["name"] != VIEW] + [view]
    for collection in collections:
        if collection["name"] in limited:
            collection["listRule"] = collection["viewRule"] = read_rule(limited[collection["name"]])
    Path(target).write_text(json.dumps(collections, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

"""Genera el archivo para Settings → Import collections.

Uso: python generar_importacion.py <exportacion.json> <salida.json>

Escribe todas las colecciones de la exportación (así la importación no borra ninguna),
agrega los índices que falten y añade la vista compras_resumen.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
VIEW = "compras_resumen"
AUTH = '@request.auth.id != ""'


def main(source: str, target: str) -> None:
    collections = json.loads(Path(source).read_text(encoding="utf-8"))
    indexes = json.loads((HERE / "indices.json").read_text(encoding="utf-8"))

    names = {c["name"] for c in collections}
    missing = set(indexes) - names
    if missing:
        sys.exit(f"La exportación no tiene estas colecciones: {', '.join(sorted(missing))}")

    for collection in collections:
        current = collection.get("indexes", [])
        for index in indexes.get(collection["name"], []):
            name = index.split("`")[1]
            if not any(f"`{name}`" in existing for existing in current):
                current.append(index)
        collection["indexes"] = current

    view = {
        "id": "pbc_compras_resumen",
        "name": VIEW,
        "type": "view",
        "viewQuery": (HERE / f"{VIEW}.sql").read_text(encoding="utf-8").strip(),
        "listRule": AUTH,
        "viewRule": AUTH,
        "createRule": None,
        "updateRule": None,
        "deleteRule": None,
    }
    collections = [c for c in collections if c["name"] != VIEW] + [view]
    Path(target).write_text(json.dumps(collections, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

"""Install documented free BoardUI registry source with dependency/provenance records."""
import concurrent.futures
import json
import pathlib
import re
import urllib.request

root = pathlib.Path(__file__).resolve().parents[1]
destination = (root / "src").resolve()
wanted = {"button", "textarea", "input", "select", "number-field", "modal", "tabs", "table", "checkbox", "chip", "skeleton"}
items = {}

def fetch(name):
    if not re.fullmatch(r"[a-z0-9-]+", name):
        raise ValueError("Unexpected registry dependency: " + name)
    url = f"https://www.boardui.com/r/{name}.json"
    with urllib.request.urlopen(url, timeout=45) as response:
        return name, json.load(response)

while wanted:
    batch = wanted - items.keys()
    if not batch:
        break
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for name, item in pool.map(fetch, batch):
            if not item.get("files"):
                raise ValueError("No public source for: " + name)
            items[name] = item
    wanted = {dep for item in items.values() for dep in item.get("registryDependencies", [])} - items.keys()

dependencies = set()
records = []
for name, item in sorted(items.items()):
    dependencies.update(item.get("dependencies", []))
    for file in item["files"]:
        relative = file.get("target") or file["path"]
        target = (destination / relative).resolve()
        if not target.is_relative_to(destination):
            raise ValueError("Registry path escaped source directory")
        if target.suffix not in {".ts", ".tsx", ".css", ".json"}:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(file["content"], encoding="utf-8")
        records.append({"item": name, "file": relative, "source": f"https://www.boardui.com/r/{name}.json"})
(root / "boardui-dependencies.json").write_text(json.dumps(sorted(dependencies), indent=2) + "\n", encoding="utf-8")
(root / "boardui-source.json").write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")
print(f"Installed {len(items)} free registry items, {len(records)} source files.")
print("Required npm dependencies: " + ", ".join(sorted(dependencies)))

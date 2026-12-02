"""Keep free Affect UI source styles external to respect the Rust server's CSP."""
from pathlib import Path
import re
for path in Path('src/components/affect').glob('*.tsx'):
    source=path.read_text(encoding='utf-8')
    match=re.search(r'const css\s*=\s*(?:/\* css \*/\s*)?`([\s\S]*?)`;',source)
    if not match and source.startswith('import "./'):
        continue  # already converted
    if not match:
        raise ValueError('Review stylesheet declaration in '+str(path))
    css=match.group(1)
    ease=re.search(r'const EASE\s*=\s*"([^"]+)"',source)
    if ease:
        css=css.replace('${EASE}',ease.group(1))
    if '${' in css:
        raise ValueError('Dynamic CSS needs explicit review in '+str(path))
    path.with_suffix('.css').write_text(css.strip()+'\n',encoding='utf-8')
    source=source[:match.start()]+source[match.end():]
    source=re.sub(r'<style\b[^>]*>\s*\{css\}\s*</style>','',source)
    source='import "./'+path.stem+'.css";\n'+source
    path.write_text(source,encoding='utf-8')

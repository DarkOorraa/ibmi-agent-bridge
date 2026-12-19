"""Build the public VSIX from reviewed source and repository documentation."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
root = Path(__file__).resolve().parent
config = json.loads((root / 'package.json').read_text(encoding='utf8'))
setting = config['contributes']['configuration']['properties']['ibmiAgentBridge.incidentEmailTo']
if setting['default'] != '':
    raise ValueError('Public build requires an empty email recipient')
target = root.parent / (config['name'] + '-' + config['version'] + '.vsix')
with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
    for item in ['[Content_Types].xml', 'extension.vsixmanifest']:
        archive.write(root / item, item)
    for item in ['package.json', *config['files']]:
        base = root.parent if item.endswith('.md') else root
        archive.write(base / item, 'extension/' + item)
print(target.name)

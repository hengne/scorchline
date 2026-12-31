#!/usr/bin/env python3
"""devices.py in.hap out.hap: the public SDK only accepts default/tablet at build time, so list phone and 2in1 as well afterwards."""
import json, sys, zipfile
T = ['default', 'phone', 'tablet', '2in1']
with zipfile.ZipFile(sys.argv[1]) as a, zipfile.ZipFile(sys.argv[2], 'w') as b:
    for i in a.infolist():
        d = a.read(i)
        if i.filename == 'module.json': j = json.loads(d); j['module']['deviceTypes'] = T; d = json.dumps(j).encode()
        elif i.filename == 'pack.info':
            j = json.loads(d)
            for m in j['summary']['modules']: m['deviceType'] = T
            for p in j['packages']: p['deviceType'] = T
            d = json.dumps(j).encode()
        b.writestr(i, d)

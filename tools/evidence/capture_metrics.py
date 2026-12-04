#!/usr/bin/env python3
"""Capture only aggregate local demo metrics and bounded alert names for image evidence."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import subprocess
from urllib.parse import urlencode
from urllib.request import urlopen
ROOT=Path(__file__).resolve().parents[2]
QUERIES={'business_requests_per_second':'ticketing_auth:http_requests:rate2m','server_error_fraction':'ticketing_auth:http_server_errors:ratio2m','p95_seconds':'ticketing_auth:http_request_duration:p95_2m','collector_up':'up{job="auth-collector"}'}
def get(path):
 with urlopen('http://127.0.0.1:9090'+path,timeout=5) as r:return json.load(r)
def capture(stage):
 values={}
 for name,query in QUERIES.items():
  rows=get('/api/v1/query?'+urlencode({'query':query}))['data']['result']
  value=float(rows[0]['value'][1]) if len(rows)==1 else None
  values[name]=value if value is not None and math.isfinite(value) else None
 alerts=[{'name':a['labels']['alertname'],'severity':a['labels'].get('severity'),'state':a['state']} for a in get('/api/v1/alerts')['data']['alerts'] if a['labels'].get('alertname','').startswith('Ticketing')]
 firing={a['name'] for a in alerts if a['state']=='firing'}
 if stage=='collector-outage':
  assert values['collector_up']==0
  assert 'TicketingCollectorUnavailable' in firing
  assert 'TicketingAuthTelemetryMissing' not in firing
 else:
  assert values['collector_up']==1
  assert all(values[k] is not None for k in ['business_requests_per_second','server_error_fraction','p95_seconds']), 'Expected fresh finite business metrics'
  assert values['business_requests_per_second'] is not None and values['business_requests_per_second']>0.5
  if stage in ('degraded','degraded-confirmation'):
   assert values['server_error_fraction']>0.05 and values['p95_seconds']>0.5
   assert {'TicketingAuthServerErrorRatioHigh','TicketingAuthLatencyHigh'}.issubset(firing)
  else:
   assert values['server_error_fraction']==0 and values['p95_seconds']<0.5
   assert not firing
 files=['tools/observability/generate-traffic.cjs','tools/observability/traffic-profile.cjs','tools/observability/prometheus/rules.yaml','tools/observability/grafana/dashboards/auth.json']
 return {'stage':stage,'captured_at':datetime.now(timezone.utc).isoformat(),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'scope':'Local synthetic auth middleware; no MongoDB, deployed auth routes, user data or capacity/SLO measurement.','values':values,'alerts':alerts,'source_sha256':{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in files}}
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('stage',choices=['healthy','degraded','degraded-confirmation','recovery','collector-outage','collector-recovered']);p.add_argument('--output',type=Path,required=True);a=p.parse_args();item=capture(a.stage)
 previous=json.loads(a.output.read_text()) if a.output.exists() else []
 assert all(x['stage']!=a.stage for x in previous),'Refuse to overwrite a measured stage'
 a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps(previous+[item],indent=2,allow_nan=False)+'\n');print(json.dumps({'stage':a.stage,'values':item['values'],'alerts':item['alerts']},indent=2))

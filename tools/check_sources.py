"""Check that every source URL in data/research/parts/*.json resolves.

usage: python3 tools/check_sources.py [region ...]

ok: 2xx or 3xx. blocked: 401/403/429/451/503 or a TLS/timeout error (cannot verify, not a failure).
dead: 404/410, DNS failure, malformed URL (treat as a suspect citation).
Writes build/source_check.json with the status of every URL.
"""
import json, glob, os, sys, ssl, socket
import urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = ('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) '
      'Chrome/126.0 Safari/537.36')


def probe(url):
    if not url.startswith(('http://', 'https://')):
        return url, 'dead', 'malformed'
    for method in ('HEAD', 'GET'):
        req = urllib.request.Request(url, method=method, headers={'User-Agent': UA, 'Accept': 'text/html,*/*'})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return url, 'ok', r.status
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                if method == 'HEAD':
                    continue  # some servers 404 HEAD only
                return url, 'dead', e.code
            if e.code in (405, 400) and method == 'HEAD':
                continue
            if e.code in (401, 403, 429, 451, 503, 999, 402, 406):
                return url, 'blocked', e.code
            if method == 'HEAD':
                continue
            return url, 'blocked', e.code
        except urllib.error.URLError as e:
            if isinstance(e.reason, socket.gaierror):
                return url, 'dead', 'dns'
            if method == 'HEAD':
                continue
            return url, 'blocked', str(e.reason)[:60]
        except (ssl.SSLError, socket.timeout, TimeoutError, ConnectionError) as e:
            if method == 'HEAD':
                continue
            return url, 'blocked', type(e).__name__
    return url, 'blocked', 'unknown'


def main():
    want = set(sys.argv[1:])
    urls = {}  # url -> [(region, cuisine)]
    for path in sorted(glob.glob(os.path.join(ROOT, 'data/research/parts/*.json'))):
        R = json.load(open(path))
        if want and R['region'] not in want:
            continue
        cuisines = R['cuisines'] if 'cuisines' in R else {R['cuisine']: R}
        for cid, e in cuisines.items():
            for u in e.get('sources', []):
                urls.setdefault(u, []).append((R['region'], cid))
    with ThreadPoolExecutor(24) as ex:
        res = list(ex.map(probe, urls))
    out = {u: {'status': s, 'detail': d, 'used_by': urls[u]} for u, s, d in res}
    os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
    json.dump(out, open(os.path.join(ROOT, 'build/source_check.json'), 'w'), indent=1)
    by = {}
    for u, v in out.items():
        for reg, _ in v['used_by']:
            by.setdefault(reg, {'ok': 0, 'blocked': 0, 'dead': 0})
        for reg in {r for r, _ in v['used_by']}:
            by[reg][v['status']] += 1
    for reg, c in sorted(by.items()):
        print(f'{reg:20s} ok {c["ok"]:4d}  blocked {c["blocked"]:4d}  dead {c["dead"]:4d}')
    for u, v in out.items():
        if v['status'] == 'dead':
            print('  DEAD', v['detail'], u, sorted({c for _, c in v['used_by']}))


if __name__ == '__main__':
    main()

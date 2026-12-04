"""Submit new and updated pages to IndexNow (Bing, Yandex, Seznam, Naver…) — free, no account needed.

Bing's index also feeds ChatGPT search and Microsoft Copilot, so this is the quickest way to get pages
in front of AI search. Runs in GitHub Actions after each push to main (.github/workflows/ralfy-index.yml),
next to the Ralfy Index submission, with the same page detection. By hand, from the site root:
  python3 _tools/indexnow_submit.py --range <before> <after> | --all | --urls <url> …   [--dry-run]
The key is public by design: it is the file /500ce13b7256989dc57f2bb07a551ac7.txt at the site root, which proves we own the site.
"""
import json, os, sys, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
from ralfy_submit import changed, sitemap_urls, live, BASE, UA

KEY = '500ce13b7256989dc57f2bb07a551ac7'
ENDPOINT = 'https://api.indexnow.org/indexnow'

def submit(urls):
    body = {'host': BASE.split('//')[1], 'key': KEY, 'keyLocation': f'{BASE}/{KEY}.txt', 'urlList': urls}
    req = urllib.request.Request(ENDPOINT, data=json.dumps(body).encode(), method='POST',
                                 headers={'Content-Type': 'application/json; charset=utf-8', 'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=60) as r: return r.status, r.read().decode()[:200]
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:300]

if __name__ == '__main__':
    a = sys.argv[1:]
    if '--range' in a: i = a.index('--range'); urls = changed(a[i + 1], a[i + 2])
    elif '--all' in a: urls = sitemap_urls()
    elif '--urls' in a: urls = [u for u in a[a.index('--urls') + 1:] if u.startswith('http')]
    else: sys.exit(__doc__)
    if not urls: print('IndexNow: no new or updated pages.'); sys.exit(0)
    print(f'IndexNow: {len(urls)} page(s)'); [print('  ' + u) for u in urls]
    if '--dry-run' in a: sys.exit(0)
    if '--all' not in a: urls = [u for u in urls if live(u, tries=3)]
    for i in range(0, len(urls), 10000):
        status, text = submit(urls[i:i + 10000])
        print(f'IndexNow response: HTTP {status} {text}'.strip())
        if status not in (200, 202): sys.exit(f'IndexNow submission failed (HTTP {status})')
    print(f'Submitted {len(urls)} URL(s) to IndexNow (Bing and partners).')

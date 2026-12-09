"""First visit to a built Blank: one empty note, no greeting, typing works at once.

    python3 tests/e2e/first-visit.py http://localhost:8766/

Needs Python Playwright and Google Chrome. Serve the built dist/ first.
Exits 1 on any failure.
"""
import json
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/'
failed = []


def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok:
        failed.append(name)


def notes(page):
    return page.evaluate("""async () => {
        const db = await new Promise((r) => { const q = indexedDB.open('blank'); q.onsuccess = () => r(q.result); });
        const all = await new Promise((r) => { const q = db.transaction('notes').objectStore('notes').getAll(); q.onsuccess = () => r(q.result); });
        db.close();
        return all;
    }""")


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 412, 'height': 823})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    page.goto(URL)
    page.wait_for_timeout(1800)
    body = page.inner_text('main')
    check('no greeting or welcome text', not any(w in body for w in ('Welcome', 'Good morning', 'Good afternoon', 'Good evening', 'Still up')))
    check('no welcome card element', page.locator('#welcome, #welcomeWrap').count() == 0)
    check('editor holds one empty paragraph', page.evaluate("document.querySelector('.ProseMirror').textContent") == '' and page.locator('.ProseMirror > *').count() == 1)
    check('placeholder shows', page.evaluate("getComputedStyle(document.querySelector('.ProseMirror .is-empty'), '::before').content") != 'none')
    check('cursor is active in the page', page.evaluate("document.activeElement?.id === 'title' || document.activeElement?.classList.contains('ProseMirror')"))
    check('no toast on first load', not page.locator('#toast:visible').count())

    stored = notes(page)
    check('exactly one stored note', len(stored) == 1)
    check('that note is untitled and empty', stored[0]['title'] == '' and 'text' not in json.dumps(stored[0]['doc']))

    page.keyboard.type('Hello')
    page.wait_for_timeout(1000)  # past the autosave delay, so nothing is parked for the next load
    check('typing works immediately', page.inner_text('#title') == 'Hello')

    cdp = context.new_cdp_session(page)
    cdp.send('Storage.clearDataForOrigin', {'origin': URL.rstrip('/'), 'storageTypes': 'all'})
    page.reload()
    page.wait_for_timeout(1800)
    stored = notes(page)
    check('clearing data gives one empty note again', len(stored) == 1 and stored[0]['title'] == '')
    check('no page errors', not errors)
    browser.close()

sys.exit(1 if failed else 0)

"""First visit to a built Blank: one empty note titled "Note 1", the cursor in its body,
the greeting card showing, nothing shifting, and typing working at once.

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
    page.add_init_script(
        "window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});"
    )
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    page.goto(URL)
    page.wait_for_timeout(1800)
    check('greeting card shows a time-of-day greeting', any(w in page.inner_text('#wTitle') for w in ('Good morning.', 'Good afternoon.', 'Good evening.', 'Still up?')) and 'Welcome to your notepad.' in page.inner_text('#wTitle'))
    check('greeting floats (fixed, out of the flow)', page.evaluate("getComputedStyle(document.querySelector('#welcomeWrap')).position") == 'fixed')
    check('dismiss button is not a tab stop', page.get_attribute('#welcome button', 'tabindex') == '-1')
    check('no seeded note text', 'Try it' not in page.inner_text('.ProseMirror'))
    check('no layout shift', page.evaluate('window.__cls') == 0)
    check('editor holds one empty paragraph', page.evaluate("document.querySelector('.ProseMirror').textContent") == '' and page.locator('.ProseMirror > *').count() == 1)
    check('placeholder shows', page.evaluate("getComputedStyle(document.querySelector('.ProseMirror .is-empty'), '::before').content") != 'none')
    check('cursor is in the body, not the title', page.evaluate("document.activeElement?.classList.contains('ProseMirror')"))
    check('no toast on first load', not page.locator('#toast:visible').count())

    stored = notes(page)
    check('exactly one stored note', len(stored) == 1)
    check('that note is titled Note 1 and its body is empty', stored[0]['title'] == 'Note 1' and 'text' not in json.dumps(stored[0]['doc']))
    check('the title shows in the page', page.inner_text('#title') == 'Note 1')

    page.keyboard.type('Hello')
    page.wait_for_timeout(1000)  # past the autosave delay, so nothing is parked for the next load
    check('typing goes into the body at once', page.inner_text('.ProseMirror') == 'Hello' and page.inner_text('#title') == 'Note 1')

    cdp = context.new_cdp_session(page)
    cdp.send('Storage.clearDataForOrigin', {'origin': URL.rstrip('/'), 'storageTypes': 'all'})
    page.reload()
    page.wait_for_timeout(1800)
    stored = notes(page)
    check('clearing data gives one empty Note 1 again', len(stored) == 1 and stored[0]['title'] == 'Note 1')
    check('no page errors', not errors)
    browser.close()

sys.exit(1 if failed else 0)

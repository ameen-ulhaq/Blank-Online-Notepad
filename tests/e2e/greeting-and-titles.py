"""The greeting card's auto-hide, and the default "Note N" titles, in a built Blank.

    python3 tests/e2e/greeting-and-titles.py http://localhost:8766/

Needs Python Playwright and Google Chrome. Serve the built dist/ first.
Exits 1 on any failure.
"""
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/'
failed = []
CLS = "window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});"


def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok:
        failed.append(name)


def card_gone(page):
    return page.evaluate("getComputedStyle(document.querySelector('#welcomeWrap')).display") == 'none'


def titles(page):
    page.click('#tog')
    page.wait_for_timeout(300)
    names = page.evaluate("[...document.querySelectorAll('#side .item .t')].map(e => e.textContent)")
    page.keyboard.press('Escape')
    return names


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--no-sandbox'])

    # --- Greeting ---
    def fresh(**options):
        context = browser.new_context(viewport={'width': 412, 'height': 823}, **options)
        page = context.new_page()
        page.add_init_script(CLS)
        return context, page

    context, page = fresh()
    page.clock.install()
    page.goto(URL)
    page.wait_for_timeout(500)
    check('greeting shows on load', not card_gone(page))
    page.clock.run_for(29_000)
    check('still showing at 29 s', not card_gone(page))
    page.clock.run_for(2_000)
    page.clock.run_for(500)
    check('hidden after 30 s', card_gone(page))
    check('no layout shift through the whole life of the card', page.evaluate('window.__cls') == 0)
    context.close()

    context, page = fresh()
    page.goto(URL)
    page.wait_for_timeout(500)
    page.click('#welcome .ib')
    page.wait_for_timeout(600)
    check('hidden at once by the dismiss button', card_gone(page))
    check('dismissing leaves the cursor in the editor', page.evaluate("document.activeElement?.classList.contains('ProseMirror')"))
    context.close()

    context, page = fresh()
    page.goto(URL)
    page.wait_for_timeout(500)
    page.keyboard.type('a')
    page.wait_for_timeout(600)
    check('hidden by the first keystroke', card_gone(page))
    check('the keystroke still landed', page.inner_text('.ProseMirror') == 'a')
    check('no layout shift after dismissing', page.evaluate('window.__cls') == 0)
    context.close()

    context, page = fresh(reduced_motion='reduce')
    page.goto(URL)
    page.wait_for_timeout(500)
    page.click('#welcome .ib')
    page.wait_for_timeout(50)
    check('reduced motion: gone with no fade', card_gone(page))
    context.close()

    context, page = fresh()
    page.goto(URL)
    page.wait_for_timeout(500)
    page.keyboard.press('Tab')
    check('Tab from the editor never lands on the card', page.evaluate("!document.activeElement?.closest('#welcome')"))
    context.close()

    # --- Titles ---
    context = browser.new_context(viewport={'width': 412, 'height': 823})
    page = context.new_page()
    page.goto(URL)
    page.wait_for_timeout(1200)
    check('first note is Note 1', titles(page) == ['Note 1'])

    for _ in range(2):
        page.click('#newtop')
        page.wait_for_timeout(500)
    check('cursor is in the body of a new note', page.evaluate("document.activeElement?.classList.contains('ProseMirror')"))
    check('the title is a real value', page.inner_text('#title') == 'Note 3')
    check('then Note 2 and Note 3', sorted(titles(page)) == ['Note 1', 'Note 2', 'Note 3'])

    page.click('#tog')
    page.wait_for_timeout(300)
    page.hover('#side .item:has-text("Note 2")')
    page.click('#side .item:has-text("Note 2") .x')
    page.wait_for_timeout(500)
    page.keyboard.press('Escape')
    page.click('#newtop')
    page.wait_for_timeout(500)
    check('deleting Note 2 then creating gives Note 4', sorted(titles(page)) == ['Note 1', 'Note 3', 'Note 4'])

    page.click('#title')
    page.keyboard.press('Control+a')
    page.keyboard.press('Backspace')
    page.wait_for_timeout(100)
    page.keyboard.press('Tab')
    page.click('.ProseMirror')
    page.wait_for_timeout(500)
    check('clearing a title restores a Note N', page.inner_text('#title') == 'Note 4')  # its own number is free again

    page.click('#title')
    page.keyboard.press('Control+a')
    page.keyboard.type('My plan')
    page.wait_for_timeout(500)
    page.click('.ProseMirror')
    check('a typed title is kept', page.inner_text('#title') == 'My plan')

    # An old note called Untitled, or with no title at all, is left as it is.
    page.evaluate("""async () => {
        const db = await new Promise((r) => { const q = indexedDB.open('blank'); q.onsuccess = () => r(q.result); });
        const tx = db.transaction('notes', 'readwrite');
        const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
        tx.objectStore('notes').put({ id: 'old11111', token: 'old11111', title: 'Untitled', updated: 1, doc });
        tx.objectStore('notes').put({ id: 'old22222', token: 'old22222', title: '', updated: 2, doc });
        await new Promise((r) => (tx.oncomplete = r));
        db.close();
    }""")
    page.reload()
    page.wait_for_timeout(1200)
    page.click('#title')
    page.keyboard.press('Tab')
    names = titles(page)
    check('existing Untitled and blank notes are not renamed', 'Untitled' in names and names.count('Untitled') == 2)
    check('no old number was reused', 'Note 6' not in names)

    # Sharing keeps the "(shared)" suffix.
    page.click('#tog')
    page.wait_for_timeout(300)
    page.click('#side .item:has-text("Note 3") .open')
    page.wait_for_timeout(500)
    context.grant_permissions(['clipboard-read', 'clipboard-write'])
    page.click('#share')
    page.wait_for_timeout(1200)
    link = page.evaluate('navigator.clipboard.readText()')
    other = browser.new_context().new_page()
    other.goto(link)
    other.wait_for_timeout(1500)
    check('a shared preview shows Note 3', 'Note 3' in other.inner_text('dialog'))
    other.click('dialog button:has-text("Add to my notes")')
    other.wait_for_timeout(800)
    check('it arrives as "Note 3 (shared)"', 'Note 3 (shared)' in titles(other))

    browser.close()

sys.exit(1 if failed else 0)

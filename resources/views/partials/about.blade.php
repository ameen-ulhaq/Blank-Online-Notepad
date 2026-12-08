{{--
    The page's readable content, under the editor. Keep it under 400 words and
    claim only what works. The questions come from config/seo.php, which the
    FAQ structured data also reads, so the two always match.
--}}
<section id="about" aria-labelledby="aboutTitle">
    <h1 id="aboutTitle">Online notepad that works offline</h1>
    <p>Blank is a free online notepad for block notes. Write, make lists and sketch, then carry on when the connection drops. There is no sign-up: open the page and type.</p>

    <h2>What this offline notepad does</h2>
    <div class="features">
        <div>
            <h3>Offline first</h3>
            <p>After your first visit, Blank opens and saves without a connection. Many browsers can also install it as an app.</p>
        </div>
        <div>
            <h3>Blocks and drawing</h3>
            <p>Type <kbd>/</kbd> for headings, lists, to-dos, quotes, code, dividers and a sketch area. Markdown shortcuts work too.</p>
        </div>
        <div>
            <h3>Notebook view</h3>
            <p>Switch to ruled paper with one button. The light or dark theme follows your system until you choose.</p>
        </div>
        <div>
            <h3>Share by link</h3>
            <p>Copy a link that holds the whole note. The reader sees a preview and decides whether to keep it.</p>
        </div>
    </div>

    <h2 id="privacy">Privacy</h2>
    <p>Your notes never leave your browser on their own. They are saved on your device, not on a server. When you share a note, the link carries it in the URL, so whoever you give it to can read it. Blank has no accounts and no analytics.</p>

    <h2>Questions</h2>
    @foreach (config('seo.faq') as ['question' => $question, 'answer' => $answer])
        <details>
            <summary>{{ $question }}</summary>
            <p>{{ $answer }}</p>
        </details>
    @endforeach
</section>

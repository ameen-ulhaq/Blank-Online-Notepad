import { parseMarkdown } from './markdown.js';

// The welcome note. Claims only what works today.
const WELCOME = `A quiet place to write. Press **/** for blocks, or type markdown: \`#\` \`-\` \`1.\` \`[]\` \`>\`
## Try it
- [x] Check this off
- [ ] Select text to **bold**, *italicise* or mark it as \`code\`
- [ ] Drag the ⋮⋮ handle to reorder blocks
- [ ] Hit the share icon to copy a link to this note
- [ ] Type /draw to sketch right on the page
> Notes are held in this tab for now. Reloading the page clears them.

\`\`\`
Route::view('/', 'notepad');
\`\`\`
---`;

export const welcomeDoc = () => ({ type: 'doc', content: [...parseMarkdown(WELCOME), { type: 'paragraph' }] });

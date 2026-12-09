import { parseMarkdown } from './markdown.js';

// The welcome note, in step with the content under the editor (partials/about).
// Claims only what works today.
const WELCOME = `Blank is a free online notepad for block notes. Press **/** for blocks, or type markdown: \`#\` \`-\` \`1.\` \`[]\` \`>\`
## Try it
- [x] Check this off
- [ ] **Offline first:** after your first visit, it opens and saves without a connection
- [ ] **Blocks and drawing:** type /draw to sketch right on the page
- [ ] **Notebook view:** switch to ruled paper with the book icon
- [ ] **Share by link:** the share icon copies a link that holds this note
> Notes save automatically in this browser as you type. No sign-up.

\`\`\`
A code block keeps its spacing, indents and line breaks.
\`\`\`
---`;

export const welcomeDoc = () => ({ type: 'doc', content: [...parseMarkdown(WELCOME), { type: 'paragraph' }] });

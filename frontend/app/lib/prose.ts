/**
 * The one class list that styles TipTap-authored `content_html` — CMS
 * pages and blog posts, on the storefront and in the backoffice preview
 * alike.
 *
 * It lives here rather than being pasted at each call site because the
 * four places that render this HTML are supposed to look identical: what
 * an admin previews in Contenu › Pages/Blog is what a customer sees. That
 * was previously a comment and four hand-copied class strings that had
 * already drifted (the two backoffice previews were missing the `ol`/`a`/
 * `img` rules, so an ordered list rendered unstyled there but numbered on
 * the storefront).
 *
 * Sizes follow the design tokens in app/app.css; `h3` composes a weight on top of
 * `text-body-lg` because Figma's CMS/legal pages set section headings at
 * 18px SemiBold (e.g. node 506:41994) and the type scale has no
 * 18px-SemiBold entry — `text-title` (24px) was a full step too large.
 */
export const PROSE_CONTENT_CLASS = [
  "prose-content",
  "[&_h1]:text-h3 [&_h2]:text-h4 [&_h3]:text-body-lg [&_h3]:font-semibold",
  // Breathing room above each section heading, but never before the very
  // first block — that gap is owned by the container's own padding.
  "[&_h1]:mt-6 [&_h2]:mt-6 [&_h3]:mt-6 [&>:first-child]:mt-0",
  "[&_p]:text-body [&_p]:text-foreground-secondary [&_p]:mb-3.5",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6",
  "[&_a]:text-accent [&_a]:underline",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-border-strong [&_blockquote]:pl-4 [&_blockquote]:italic",
  "[&_img]:rounded-xl",
].join(" ");

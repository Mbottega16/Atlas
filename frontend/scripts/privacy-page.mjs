// The body of privacy.html. It must match what the page really does, so the counting
// section follows the GoatCounter setting in site-config.mjs.
export function privacyBody(site, updated) {
  const counting = site.goatcounter
    ? `<p>Atlas counts visits with GoatCounter. Your browser sends the page address, the page you came from,
any campaign tag in the link and your screen size. GoatCounter works out your browser, system, language and
location from the request. It sets no cookies, and it says it does not store your IP address. Atlas also counts
presses of &ldquo;Submit your app&rdquo;. Read <a href="https://www.goatcounter.com/help/privacy" rel="noopener noreferrer">GoatCounter&rsquo;s privacy page</a>.</p>`
    : "<p>Atlas does not count visitors.</p>";
  return `<main class="doc">
<p><a class="back" href="./">&larr; Back to Atlas</a></p>
<h1>Privacy</h1>
<p class="muted">Last updated ${updated}.</p>
<p>Atlas is a free library of links. It has no accounts.</p>
<h2>What stays in your browser</h2>
<p>Your favorites, recently visited links and sidebar choice stay in this browser&rsquo;s storage. Atlas does not
send them anywhere. Clear your browser data to delete them.</p>
<h2>Visitor counting</h2>
${counting}
<h2>Hosting</h2>
<p>Render hosts Atlas. Like any web host, Render and its network providers receive your IP address and browser
details when a page loads. Read <a href="https://render.com/privacy" rel="noopener noreferrer">Render&rsquo;s privacy policy</a>.</p>
<h2>Submitting an app</h2>
<p>The submission form is a Google Form, so Google&rsquo;s privacy policy applies too. The person who runs Atlas
receives what you type, including your email address. It is used for your submission. To ask for it to be deleted,
send a message to <a href="${site.instagramUrl}" rel="noopener noreferrer">@atlas.aidrops</a>. Do not type
passwords or private data into the form.</p>
<h2>Links to other sites</h2>
<p>Each link opens another site with its own privacy rules. A listing is not a safety guarantee. Check a site
before you give it personal data.</p>
<h2>Contact</h2>
<p>Send a message to <a href="${site.instagramUrl}" rel="noopener noreferrer">@atlas.aidrops</a> on Instagram, or
<a href="${site.reportUrl}" rel="noopener noreferrer">open a public issue on GitHub</a>.</p>
</main>`;
}

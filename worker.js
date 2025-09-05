export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    function page(title, body) {
      return new Response(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>${title}</title>
  <style>
    body {
      font-family: monospace, sans-serif;
      background: #111;
      color: #eee;
      margin: 2em;
    }
    h1, h2 { color: #0f0; }
    a { color: #0ff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .container {
      border: 2px solid #0f0;
      padding: 1em;
      margin-bottom: 1em;
      background: #000;
    }
    textarea, input {
      width: 100%;
      background: #111;
      color: #eee;
      border: 1px solid #555;
      padding: 0.5em;
      font-family: monospace;
    }
    button {
      background: #0f0;
      border: none;
      padding: 0.5em 1em;
      font-weight: bold;
      cursor: pointer;
      margin-top: 0.5em;
    }
    button:hover {
      background: #0c0;
    }
    pre {
      white-space: pre-wrap;
      background: #111;
      border: 1px solid #333;
      padding: 1em;
      overflow-x: auto;
    }
    .progress {
      width: 100%;
      background: #222;
      border: 1px solid #0f0;
      height: 20px;
      margin-top: 1em;
      position: relative;
    }
    .bar {
      background: #0f0;
      width: 0%;
      height: 100%;
      transition: width 0.3s;
    }
  </style>
</head>
<body>
  <h1>${title}</h1>
  ${body}
</body>
</html>`, { headers: { "content-type": "text/html; charset=utf-8" } });
    }

    function progressPage(message, key, mode) {
      // mode = "create" or "delete"
      return page("Processing...", `
        <div class="container">
          <h2>${message}</h2>
          <div class="progress"><div class="bar" id="bar"></div></div>
        </div>
        <script>
          let i = 0;
          let bar = document.getElementById("bar");
          let interval = setInterval(() => {
            i = Math.min(i + 2, 100);
            bar.style.width = i + "%";
          }, 300);

          async function check() {
            try {
              const res = await fetch("/check?key=${encodeURIComponent(key)}&mode=${mode}");
              const data = await res.json();
              if (data.ready) {
                clearInterval(interval);
                window.location.href = "/";
                return;
              }
            } catch(e) {}
            setTimeout(check, 2000);
          }

          check();
        </script>
      `);
    }

    // ------------------------------
    // List records
    // ------------------------------
    if (url.pathname === "/" && request.method === "GET") {
      const list = await env.VAULT_NOTES.list();
      const items = list.keys.map(k => `
        <li>
          <a href="/record/${encodeURIComponent(k.name)}">${k.name}</a> 
          [<a href="/delete/${encodeURIComponent(k.name)}" style="color:red;">delete</a>]
        </li>`);
      return page("Vault", `
        <div class="container">
          <h2>New Record</h2>
          <form method="POST" action="/new">
            <input name="title" placeholder="Title" required /><br/><br/>
            <textarea name="content" placeholder="Write your text..." rows="10"></textarea><br/>
            <button type="submit">Save Record</button>
          </form>
        </div>
        <div class="container">
          <h2>All Records</h2>
          <ul>${items.join("") || "<i>No records yet.</i>"}</ul>
        </div>
      `);
    }

    // ------------------------------
    // Create record
    // ------------------------------
    if (url.pathname === "/new" && request.method === "POST") {
      const form = await request.formData();
      const title = form.get("title");
      const content = form.get("content");
      if (!title) return new Response("Missing title", { status: 400 });
      await env.VAULT_NOTES.put(title, content || "");
      return progressPage("Saving record...", title, "create");
    }

    // ------------------------------
    // View record
    // ------------------------------
    if (url.pathname.startsWith("/record/") && request.method === "GET") {
      const key = decodeURIComponent(url.pathname.replace("/record/", ""));
      const content = await env.VAULT_NOTES.get(key);
      if (content) {
        return page(`Record: ${key}`, `
          <div class="container">
            <h2>${key}</h2>
            <pre>${content.replace(/[<>&]/g, c => (
              c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&amp;"
            ))}</pre>
            <p>
              <a href="/">← Back</a> | 
              <a href="/delete/${encodeURIComponent(key)}" style="color:red;">Delete</a>
            </p>
          </div>
        `);
      }
      return new Response("Record not found", { status: 404 });
    }

    // ------------------------------
    // Delete record
    // ------------------------------
    if (url.pathname.startsWith("/delete/") && request.method === "GET") {
      const key = decodeURIComponent(url.pathname.replace("/delete/", ""));
      await env.VAULT_NOTES.delete(key);
      return progressPage("Deleting record...", key, "delete");
    }

    // ------------------------------
    // Polling endpoint
    // ------------------------------
    if (url.pathname === "/check" && request.method === "GET") {
      const key = url.searchParams.get("key");
      const mode = url.searchParams.get("mode"); // "create" or "delete"
      let exists = false;
      if (key) {
        const value = await env.VAULT_NOTES.get(key);
        exists = !!value;
      }
      let ready = false;
      if (mode === "create") ready = exists;
      if (mode === "delete") ready = !exists;
      return new Response(JSON.stringify({ ready }), {
        headers: { "content-type": "application/json" }
      });
    }

    // ------------------------------
    // Fallback
    // ------------------------------
    return new Response("Not found", { status: 404 });
  }
}

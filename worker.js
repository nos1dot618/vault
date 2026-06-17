export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        // =====================================================
        // LIST NOTES
        // =====================================================

        if (
            url.pathname === "/api/list" &&
            request.method === "GET"
        ) {
            const list = await env.VAULT_NOTES.list();

            const notes = list.keys
                .map(k => k.name)
                .sort((a, b) =>
                    a.localeCompare(b)
                );

            return Response.json(notes);
        }

        // =====================================================
        // LOAD NOTE
        // =====================================================

        if (
            url.pathname === "/api/note" &&
            request.method === "GET"
        ) {
            const title =
                url.searchParams.get("id");

            if (!title) {
                return new Response(
                    "Missing note id",
                    { status: 400 }
                );
            }

            const content =
                await env.VAULT_NOTES.get(title);

            return Response.json({
                title,
                content: content ?? ""
            });
        }

        // =====================================================
        // SAVE NOTE
        // =====================================================

        if (
            url.pathname === "/api/save" &&
            request.method === "POST"
        ) {
            const body =
                await request.json();

            const title =
                String(body.title || "")
                    .trim();

            const content =
                String(body.content || "");

            if (!title) {
                return new Response(
                    "Missing title",
                    { status: 400 }
                );
            }

            await env.VAULT_NOTES.put(
                title,
                content
            );

            return Response.json({
                success: true
            });
        }

        // =====================================================
        // DELETE NOTE
        // =====================================================

        if (
            url.pathname === "/api/delete" &&
            request.method === "POST"
        ) {
            const body =
                await request.json();

            const title =
                String(body.title || "");

            if (!title) {
                return new Response(
                    "Missing title",
                    { status: 400 }
                );
            }

            await env.VAULT_NOTES.delete(
                title
            );

            return Response.json({
                success: true
            });
        }

        // =====================================================
        // MAIN UI
        // =====================================================

        if (
            url.pathname === "/" &&
            request.method === "GET"
        ) {

            return new Response(
                html(),
                {
                    headers: {
                        "content-type":
                            "text/html; charset=utf-8"
                    }
                }
            );
        }

        return new Response(
            "Not found",
            { status: 404 }
        );
    }
};

function html() {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Vault</title>
    <link rel="stylesheet" href="https://unpkg.com/98.css" />

    <style>
        html,
        body {
            margin: 0;
            height: 100%;
            overflow: hidden;
        }
        body {
            background: teal;
        }
        .app {
            display: flex;
            height: 100vh;
            padding: 4px;
            gap: 4px;
            box-sizing: border-box;
        }
        .sidebar {
            width: 360px;

            display: flex;
            flex-direction: column;
        }
        .sidebar-body {
            display: flex;
            flex-direction: column;
            gap: 8px;

            flex: 1;
            min-height: 0;
        }
        .notes-panel {
            flex: 1 1 auto;
            min-height: 0;
            overflow-y: auto;
            overflow-x: hidden;
        }
        .note-item {
            cursor: pointer;
            padding: 2px 4px;
        }
        .note-item:hover {
            background: navy;
            color: white;
        }
        .note-item.selected {
            background: navy;
            color: white;
        }
        .editor-window {
            flex: 1;
            display: flex;
            flex-direction: column;
        }
        .editor-body {
            display: flex;
            flex-direction: column;
            gap: 8px;
            height: 100%;
        }
        .editor {
            flex: 1;
        }
        textarea {
            resize: none;
            width: 100%;
            height: 100%;
            box-sizing: border-box;
        }
        .toolbar {
            display: flex;
            gap: 6px;
        }
        .search-box {
            width: 100%;
            box-sizing: border-box;
        }
        .status-bar {
            margin-top: auto;
        }
    </style>
</head>

<body>
    <div class="app">

        <div class="window sidebar">
            <div class="title-bar">
                <div class="title-bar-text">
                    Vault Explorer
                </div>
            </div>

            <div class="window-body sidebar-body">
                <button id="newBtn">
                    New Note
                </button>

                <input id="search" class="search-box" placeholder="Search...">
                <div class="sunken-panel notes-panel" id="notesList">
                </div>

                <div class="status-bar">
                    <p class="status-bar-field" id="noteCount">
                        Notes: 0
                    </p>
                </div>
            </div>
        </div>

        <div class="window editor-window">
            <div class="title-bar">
                <div class="title-bar-text" id="titleBar">
                    Note Editor
                </div>
            </div>

            <div class="window-body editor-body">
                <input id="titleInput" placeholder="Title">
                <div class="editor">
                    <textarea id="contentInput" placeholder="Write something..."></textarea>
                </div>

                <div class="toolbar">
                    <button id="saveBtn">
                        Save
                    </button>
                    <button id="deleteBtn">
                        Delete
                    </button>
                </div>

                <div class="status-bar">
                    <p class="status-bar-field" id="status">
                        Ready
                    </p>
                    <p class="status-bar-field" id="currentNote">
                        No note selected
                    </p>
                </div>
            </div>
        </div>
    </div>

    <script>
        let notes = [];
        let currentNote = null;
        let dirty = false;
        const notesList = document.getElementById("notesList");
        const searchInput = document.getElementById("search");
        const titleInput = document.getElementById("titleInput");
        const contentInput = document.getElementById("contentInput");

        function setDirty(value) {
            dirty = value;

            document.getElementById(
                "status"
            ).textContent =
                dirty
                    ? "Unsaved changes"
                    : "Saved";
        }

        async function refreshNotes() {
            notes = await fetch("/api/list").then(r => r.json());
            renderNotes();
        }

        function renderNotes() {
            const filter = searchInput.value.toLowerCase();
            let html = "";

            for (const note of notes) {
                if (!note.toLowerCase().includes(filter)) {
                    continue;
                }

                html +=
                    '<div class="note-item ' +
                    (currentNote === note
                        ? 'selected'
                        : '') +
                    '" onclick="openNote(' +
                    JSON.stringify(note)
                        .replace(/"/g, '&quot;') +
                    ')">' +
                    note +
                    '</div>';
            }

            notesList.innerHTML = html;

            document.getElementById("noteCount").textContent = "Notes: " + notes.length;
        }

        async function openNote(title) {
            const note =
                await fetch(
                    "/api/note?id=" +
                    encodeURIComponent(title)
                )
                    .then(r => r.json());

            currentNote = note.title;
            titleInput.value = note.title;
            contentInput.value = note.content;

            document.getElementById("currentNote").textContent = note.title;

            setDirty(false);
            renderNotes();
        }

        searchInput.addEventListener("input", renderNotes);
        titleInput.addEventListener("input", () => setDirty(true));
        contentInput.addEventListener("input", () => setDirty(true));
        document.getElementById("newBtn" ).onclick = () => {
            currentNote = null;
            titleInput.value = "";
            contentInput.value = "";
            document.getElementById("titleBar").textContent = "New Note";

            setDirty(false);
            renderNotes();
        };

        document.getElementById(
            "saveBtn"
        ).onclick = async () => {

            const title =
                titleInput.value.trim();

            if (!title) {
                alert(
                    "Title required"
                );
                return;
            }

            await fetch(
                "/api/save",
                {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/json"
                    },
                    body: JSON.stringify({
                        title,
                        content:
                            contentInput.value
                    })
                }
            );

            currentNote =
                title;

            await refreshNotes();

            setDirty(false);

            document.getElementById(
                "currentNote"
            ).textContent =
                title;
        };

        document.getElementById(
            "deleteBtn"
        ).onclick = async () => {

            if (!currentNote) {
                return;
            }

            if (
                !confirm(
                    'Delete "' +
                    currentNote +
                    '"?'
                )
            ) {
                return;
            }

            await fetch(
                "/api/delete",
                {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/json"
                    },
                    body: JSON.stringify({
                        title:
                            currentNote
                    })
                }
            );

            currentNote = null;

            titleInput.value = "";

            contentInput.value = "";

            document.getElementById(
                "titleBar"
            ).textContent =
                "No Note Selected";

            await refreshNotes();
        };

        refreshNotes();

    </script>

</body>

</html>
`}
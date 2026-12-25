"use strict";
const $ = (id) => document.getElementById(id);
const show = (message) => ($("status").textContent = message);
function element(tag, text, cls = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}
function bind(id, fn) {
  const node = $(id);
  node.addEventListener(
    node.tagName === "FORM" ? "submit" : "click",
    async (event) => {
      event.preventDefault();
      const button = event.submitter || node;
      button.disabled = true;
      show("Working…");
      try {
        await fn();
        if ($("status").textContent === "Working…") show("");
      } catch (error) {
        show(error.message);
      } finally {
        button.disabled = false;
      }
    },
  );
}
async function api(path, data) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}

let active = "",
  busy = false,
  archive = [];
function render() {
  $("files").replaceChildren();
  $("versions").replaceChildren();
  if (!archive.length) {
    $("files").textContent = "No snapshots yet. Add a file to Tracked.";
    $("versions").textContent = "No history yet.";
    return;
  }
  if (!archive.some((item) => item.name === active)) active = archive[0].name;
  for (const item of archive) {
    const row = element("div", "", "item");
    const btn = element(
      "button",
      item.name,
      item.name === active ? "" : "light",
    );
    btn.onclick = () => {
      active = item.name;
      render();
    };
    row.append(
      btn,
      element("div", item.state + " · " + item.versions.length + " versions"),
    );
    $("files").append(row);
    if (item.name !== active) continue;
    $("selected").textContent = item.name;
    item.versions.forEach((v, i) => {
      const entry = element("div", "", "item");
      const a = element("a", "Restore copy", "button");
      a.href = "/api/version/" + v.id;
      a.download = item.name;
      entry.append(
        element(
          "b",
          "v" + (item.versions.length - i) + " · " + v.size + " bytes",
        ),
        element(
          "p",
          new Date(v.date).toLocaleString() + " · " + v.digest.slice(0, 10),
        ),
        a,
        element("p", ""),
      );
      if (i + 1 < item.versions.length) {
        const btn = element("button", "Compare with previous", "light");
        const diff = element("pre", "");
        btn.onclick = async () => {
          if (diff.textContent) {
            diff.textContent = "";
            btn.textContent = "Compare with previous";
            return;
          }
          btn.disabled = true;
          diff.textContent = "Comparing…";
          try {
            diff.textContent = (await api("diff/" + v.id)).diff;
          } catch (err) {
            diff.textContent = err.message;
          } finally {
            btn.disabled = false;
            btn.textContent = "Close comparison";
          }
        };
        entry.append(btn, diff);
      }
      $("versions").append(entry);
    });
  }
}
async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const result = await api("scan", {});
    if (
      JSON.stringify(result.files) !== JSON.stringify(archive) ||
      !archive.length
    ) {
      archive = result.files;
      render();
    }
    $("stamp").textContent =
      "Scanned " +
      new Date().toLocaleTimeString() +
      " · " +
      result.skipped +
      " skipped";
    show("");
  } catch (e) {
    show("Scan failed. " + e.message);
  } finally {
    busy = false;
  }
}
bind("scan", refresh);
refresh();
setInterval(refresh, 5000);

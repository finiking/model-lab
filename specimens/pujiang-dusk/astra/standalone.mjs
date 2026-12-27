import { readFile, writeFile } from "node:fs/promises";
const dist = new URL("./dist/", import.meta.url);
let html = await readFile(new URL("index.html", dist), "utf8");
for (const match of [
  ...html.matchAll(
    /<script\b[^>]*src="([^"]+)"[^>]*><\/script>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  ),
]) {
  const body = await readFile(new URL(match[1] || match[2], dist), "utf8");
  html = html.replace(match[0], () =>
    match[1]
      ? '<script type="module">' +
        body.replace(/<\/script/gi, "<\\/script") +
        "</script>"
      : "<style>" + body + "</style>",
  );
}
await writeFile(new URL("pujiang.html", dist), html);

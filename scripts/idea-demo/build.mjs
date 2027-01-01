import { build } from "esbuild"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

const destination = new URL("../../output/Idea-Hub-Demo/", import.meta.url)
const result = await build({
  entryPoints: [fileURLToPath(new URL("App.tsx", import.meta.url))],
  bundle: true,
  minify: true,
  target: "es2020",
  write: false,
  legalComments: "inline",
  define: { "process.env.NODE_ENV": '"production"' },
})
const styles = await readFile(new URL("style.css", import.meta.url), "utf8")
const script = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">
<title>Idea Hub · 离线互动演示</title>
<style>${styles}</style>
</head>
<body><div id="root"></div><noscript>请使用已启用 JavaScript 的浏览器打开演示。</noscript>
<script>${script}</script></body></html>`
await mkdir(destination, { recursive: true })
const page = new URL("Idea-Hub.html", destination)
await writeFile(page, html)
console.log(fileURLToPath(page))

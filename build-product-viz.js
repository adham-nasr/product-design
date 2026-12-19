#!/usr/bin/env node
/**
 * Build script for Product Domain Visualization
 * Generates product.html with embedded compressed data matching IAM's kit-based approach
 */

const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

// Paths
const PRODUCT_GRAPH_PATH = path.join(__dirname, 'product-graph.json');
const IAM_HTML_PATH = path.join(__dirname, '..', 'iam-html.html');
const IAM_CSS_PATH = path.join(__dirname, '..', 'iam-css.css');
const IAM_JS_PATH = path.join(__dirname, '..', 'iam-js.js');
const OUTPUT_HTML_PATH = path.join(__dirname, 'product.html');

// Read IAM template parts
const iamHtml = fs.readFileSync(IAM_HTML_PATH, 'utf8');
const iamCss = fs.readFileSync(IAM_CSS_PATH, 'utf8');
const iamJs = fs.readFileSync(IAM_JS_PATH, 'utf8');

// Read product graph data
const productGraph = JSON.parse(fs.readFileSync(PRODUCT_GRAPH_PATH, 'utf8'));

// Update the HTML title and heading for product domain
let productHtml = iamHtml
  .replace('Identity and access: proposed design', 'Product Domain: proposed design')
  .replace('The proposed entity model as a small graph database (drag, zoom, filter, query)', 'The product domain entity model as a graph database (drag, zoom, filter, query)');

// Update CSS: change accent colors to match product domain tones
// IAM uses purple theme; we'll keep the same CSS structure but the graph data
// defines tones per node, so the CSS works as-is with data-tone attributes

// Update JS: The JS is generic and reads from kit-gdb-data script tag
// No changes needed to JS - it reads the embedded data

// Prepare the 4-element array for compression
// [0] = HTML (SVG symbols + app structure)
// [1] = CSS
// [2] = JS
// [3] = Graph data (JSON stringified)

const graphDataJson = JSON.stringify(productGraph);

const dataArray = [
  productHtml,
  iamCss,
  iamJs,
  graphDataJson
];

// Compress using deflate-raw + base64 (matching IAM exactly)
const jsonStr = JSON.stringify(dataArray);
const compressed = zlib.deflateRawSync(Buffer.from(jsonStr, 'utf8'));
const base64 = compressed.toString('base64');

console.log('Compressed size:', compressed.length, 'bytes');
console.log('Base64 length:', base64.length, 'chars');
console.log('Original JSON size:', jsonStr.length, 'chars');
console.log('Compression ratio:', (compressed.length / jsonStr.length * 100).toFixed(1), '%');

// Generate final HTML
const finalHtml = `<!doctype html>
<html lang="en" class="ui-scroll"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Product Domain — Proposed Design</title><script>(function(){var m=new URLSearchParams(location.search).get("theme");document.documentElement.setAttribute("data-theme",m||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"))})()</script></head><body class="kit kit-app kit-bare"><script>var B="${base64}";(async function(){var b=Uint8Array.from(atob(B),function(c){return c.charCodeAt(0)});var t=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text(),p=JSON.parse(t),s=document.createElement("style");s.textContent=p[1];document.head.appendChild(s);document.body.insertAdjacentHTML("beforeend",p[0]);var d=document.createElement("script");d.type="application/json";d.className="kit-gdb-data";d.setAttribute("data-view","next");d.textContent=p[3];document.querySelector("[data-kit-graph]").appendChild(d);new Function(p[2])()})()</script></body></html>`;

// Write output
fs.writeFileSync(OUTPUT_HTML_PATH, finalHtml);
console.log('Generated:', OUTPUT_HTML_PATH);
console.log('HTML size:', finalHtml.length, 'chars');

// Verify by reading back and checking structure
const verifyHtml = fs.readFileSync(OUTPUT_HTML_PATH, 'utf8');
const bMatch = verifyHtml.match(/var B="([^"]+)"/);
if (bMatch) {
  const verifyBuf = Buffer.from(bMatch[1], 'base64');
  const verifyDecompressed = zlib.inflateRawSync(verifyBuf);
  const verifyData = JSON.parse(verifyDecompressed.toString());
  console.log('\nVerification:');
  console.log('  Array length:', verifyData.length);
  console.log('  HTML length:', verifyData[0].length);
  console.log('  CSS length:', verifyData[1].length);
  console.log('  JS length:', verifyData[2].length);
  console.log('  Graph data length:', verifyData[3].length);
  const graph = JSON.parse(verifyData[3]);
  console.log('  Graph nodes:', graph.nodes.length);
  console.log('  Graph edges:', graph.edges.length);
  console.log('  Graph legend:', graph.legend.length);
  console.log('  Graph presets:', graph.presets.length);
}
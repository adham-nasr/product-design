#!/usr/bin/env node
/**
 * Build script for Product Domain Visualization
 * Generates product.html with embedded compressed data matching IAM's kit-based approach
 */

const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

// Paths
const DBML_PATH = path.join(__dirname, '..', 'new_design3.dbml');
const PRODUCT_GRAPH_PATH = path.join(__dirname, 'product-graph.json');
const IAM_HTML_PATH = path.join(__dirname, '..', 'iam-html.html');
const IAM_CSS_PATH = path.join(__dirname, '..', 'iam-css.css');
const IAM_JS_PATH = path.join(__dirname, '..', 'iam-js.js');
const OUTPUT_HTML_PATH = path.join(__dirname, 'product.html');

const schemaTones = {
  product: '',
  learning: 'success',
  library: 'success',
  marketplace: 'amber',
  solution: 'warning',
  booking: 'warning'
};

const schemaLabels = {
  product: 'Product',
  learning: 'Learning',
  library: 'Library',
  marketplace: 'Marketplace',
  solution: 'Solution',
  booking: 'Booking'
};

function parseDbml(dbml) {
  const enumNames = new Set(
    Array.from(dbml.matchAll(/^\s*Enum\s+([\w.]+)/gm), match => match[1])
  );
  const tables = [];
  const lines = dbml.split(/\r?\n/);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const tableMatch = lines[lineIndex].match(/^\s*Table\s+([\w.]+)\s*\{/);
    if (!tableMatch) continue;

    const tableName = tableMatch[1];
    const [schema, table] = tableName.split('.');
    const bodyLines = [];
    let depth = 1;
    for (lineIndex++; lineIndex < lines.length && depth > 0; lineIndex++) {
      const line = lines[lineIndex];
      depth += (line.match(/\{/g) || []).length;
      depth -= (line.match(/\}/g) || []).length;
      if (depth > 0) bodyLines.push(line);
    }
    if (depth !== 0) throw new Error(`Unclosed table definition: ${tableName}`);
    lineIndex--;
    const body = bodyLines.join('\n');
    const indexTags = new Map();
    const indexBlock = body.match(/\bindexes\s*\{([\s\S]*?)\}/);

    if (indexBlock) {
      for (const match of indexBlock[1].matchAll(/\(([^)]+)\)\s*\[(pk|unique)\]/g)) {
        const tag = match[2] === 'pk' ? 'PK' : 'UK';
        for (const field of match[1].split(',').map(name => name.trim())) {
          indexTags.set(field, [...(indexTags.get(field) || []), tag]);
        }
      }
    }

    const fields = [];
    for (const line of body.split(/\r?\n/)) {
      const fieldMatch = line.match(/^\s*([A-Za-z_]\w*)\s+([\w.]+(?:\[\])?)\s*\[([^\]]*)\]/);
      if (!fieldMatch) continue;

      const [, name, rawType, attributes] = fieldMatch;
      const primary = /\bpk\b/.test(attributes) || (indexTags.get(name) || []).includes('PK');
      const foreign = /ref:\s*[>-]\s*[\w.]+/.test(attributes);
      const tags = [];
      if (primary) tags.push('PK');
      if (foreign) tags.push('FK');
      if ((indexTags.get(name) || []).includes('UK')) tags.push('UK');

      let type = rawType;
      if (enumNames.has(type)) type = 'enum';
      else if (type === 'boolean') type = 'bool';
      else if (type === 'integer') type = 'int';
      else if (type === 'timestamptz') type = 'ts';

      fields.push({
        name,
        type,
        tag: tags.join(' '),
        nullable: !primary && !/\bnot null\b/.test(attributes) && /\bnull\b/.test(attributes)
      });

      const reference = attributes.match(/ref:\s*([>-])\s*([\w.]+)\.([\w]+)/);
      if (reference) {
        const [, direction, targetTable, targetField] = reference;
        fields[fields.length - 1].reference = {
          direction,
          targetTable,
          targetField,
          sharedPrimaryKey: primary
        };
      }
    }

    const primaryKeyFields = fields.filter(field => field.tag.split(' ').includes('PK'));
    for (const field of fields) {
      if (field.reference) {
        field.reference.sharedPrimaryKey = primaryKeyFields.length === 1 &&
          field.tag.split(' ').includes('PK');
      }
    }

    tables.push({ tableName, schema, table, fields });
  }

  if (!tables.length) throw new Error(`No tables found in ${DBML_PATH}`);
  return tables;
}

function titleCase(value) {
  return value
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function createProductGraph(dbml) {
  const tables = parseDbml(dbml);
  const tableByName = new Map(tables.map(table => [table.tableName, table]));
  const schemas = [...new Set(tables.map(table => table.schema))];
  const schemaPositions = {};
  const centerX = 1800;
  const centerY = 1400;
  const moduleRadius = 900;

  const edges = [];
  for (const child of tables) {
    for (const field of child.fields) {
      if (!field.reference) continue;

      const parent = tableByName.get(field.reference.targetTable);
      if (!parent) {
        throw new Error(`${child.tableName}.${field.name} references unknown table ${field.reference.targetTable}`);
      }

      const inheritance = field.reference.sharedPrimaryKey;
      edges.push({
        s: parent.tableName,
        t: child.tableName,
        type: inheritance ? 'inherits' : 'references',
        cross: parent.schema !== child.schema,
        table: child.tableName,
        key: field.name,
        target: parent.tableName,
        what: inheritance
          ? `${child.tableName} shares its primary key with ${parent.tableName} through ${field.name}.`
          : `${child.tableName}.${field.name} references ${parent.tableName}.${field.reference.targetField}.`
      });
    }
  }

  const childEdges = new Map(tables.map(table => [table.tableName, []]));
  const incomingCount = new Map(tables.map(table => [table.tableName, 0]));
  for (const edge of edges) {
    childEdges.get(edge.s).push(edge);
    incomingCount.set(edge.t, incomingCount.get(edge.t) + 1);
  }
  const hierarchyDepth = new Map(tables.map(table => [table.tableName, 0]));
  const queue = tables.filter(table => incomingCount.get(table.tableName) === 0)
    .map(table => table.tableName);

  while (queue.length) {
    const parentId = queue.shift();
    for (const edge of childEdges.get(parentId)) {
      hierarchyDepth.set(edge.t, Math.max(hierarchyDepth.get(edge.t), hierarchyDepth.get(parentId) + 1));
      incomingCount.set(edge.t, incomingCount.get(edge.t) - 1);
      if (incomingCount.get(edge.t) === 0) queue.push(edge.t);
    }
  }

  const hierarchyLayers = new Map();
  for (const table of tables) {
    const depth = hierarchyDepth.get(table.tableName);
    hierarchyLayers.set(depth, [...(hierarchyLayers.get(depth) || []), table]);
  }
  const hierarchyPositions = new Map();
  for (const [depth, layer] of hierarchyLayers) {
    layer.forEach((table, index) => {
      hierarchyPositions.set(table.tableName, {
        x: 400 + depth * 420,
        y: centerY + (index - (layer.length - 1) / 2) * 170
      });
    });
  }

  schemas.forEach((schema, index) => {
    const angle = (index / schemas.length) * Math.PI * 2 - Math.PI / 2;
    schemaPositions[schema] = {
      x: centerX + Math.cos(angle) * moduleRadius,
      y: centerY + Math.sin(angle) * moduleRadius
    };
  });

  const nodes = tables.map((table, index) => {
    const moduleTables = tables.filter(candidate => candidate.schema === table.schema);
    const moduleIndex = moduleTables.indexOf(table);
    const column = moduleIndex % 4;
    const row = Math.floor(moduleIndex / 4);
    const schemaIndex = schemas.indexOf(table.schema);
    const schemaPosition = schemaPositions[table.schema];
    const hierarchyPosition = hierarchyPositions.get(table.tableName);
    const isCore = table.tableName === 'product.core';
    const displayName = `${titleCase(table.schema)} ${titleCase(table.table)}`;

    return {
      id: table.tableName,
      name: table.tableName,
      label: 'Entity',
      domain: 'products',
      module: table.schema,
      kind: isCore ? 'master data (planet)' : 'detail of one master (moon)',
      change: 'new',
      why: `DBML table ${table.tableName}.`,
      was: '',
      props: table.fields.map(field => [field.name, field.type, field.tag, field.nullable]),
      root: isCore,
      agg: isCore ? 'product.core' : table.schema,
      rls: 'unspecified',
      keep: 'unspecified',
      personal: false,
      cache: false,
      store: 'table',
      what: displayName,
      tone: schemaTones[table.schema] || '',
      domainName: schemaLabels[table.schema] || titleCase(table.schema),
      x: schemaPosition.x + (column - 1.5) * 210,
      y: schemaPosition.y + (row - (Math.ceil(moduleTables.length / 4) - 1) / 2) * 170,
      r: isCore ? 60 : 40,
      lines: [titleCase(table.schema), titleCase(table.table)],
      sx: 250 + schemaIndex * 760 + column * 210,
      sy: 300 + row * 170,
      tx: hierarchyPosition.x,
      ty: hierarchyPosition.y
    };
  });

  return {
    legend: schemas.map(schema => ({
      name: schemaLabels[schema] || titleCase(schema),
      tone: schemaTones[schema] || ''
    })),
    stores: {
      table: {
        name: 'Table',
        why: 'A relational table defined in the DBML schema.'
      }
    },
    changes: [
      'Generated from new_design3.dbml; each node represents a DBML table.',
      'Edges represent explicit DBML foreign-key references; shared-primary-key references are shown as subtype relationships.'
    ],
    presets: [
      ['All tables', 'MATCH (n) RETURN n'],
      ...schemas.map(schema => [
        schemaLabels[schema] || titleCase(schema),
        `MATCH (n) WHERE n.module = '${schema}' RETURN n`
      ]),
      ['Shared-primary-key subtypes', 'MATCH (n)-[r:inherits]->(m) RETURN n, r, m'],
      ['All relationships', 'MATCH (n)-[r]->(m) RETURN n, r, m']
    ],
    nodes,
    edges
  };
}

// Read IAM template parts
const iamHtml = fs.readFileSync(IAM_HTML_PATH, 'utf8');
const iamCss = fs.readFileSync(IAM_CSS_PATH, 'utf8');
const iamJs = fs.readFileSync(IAM_JS_PATH, 'utf8');

// Build graph data directly from the current product-domain schema
const productGraph = createProductGraph(fs.readFileSync(DBML_PATH, 'utf8'));
fs.writeFileSync(PRODUCT_GRAPH_PATH, JSON.stringify(productGraph, null, 2));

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
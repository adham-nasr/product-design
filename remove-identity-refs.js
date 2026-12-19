#!/usr/bin/env node
/**
 * Remove identity reference nodes and edges from product-graph.json
 * Product domain should not include Identity & Ownership entities
 */

const fs = require('fs');
const path = require('path');

const GRAPH_PATH = path.join(__dirname, 'product-graph.json');
const graph = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf8'));

// Remove the 5 identity nodes I added
const identityIds = ['User', 'Employer', 'Provider', 'Instructor', 'Vendor'];
const originalCount = graph.nodes.length;
graph.nodes = graph.nodes.filter(n => !identityIds.includes(n.id));
console.log('Removed', originalCount - graph.nodes.length, 'identity nodes');

// Remove edges that reference identity entities
const originalEdges = graph.edges.length;
graph.edges = graph.edges.filter(e => !identityIds.includes(e.s) && !identityIds.includes(e.t));
console.log('Removed', originalEdges - graph.edges.length, 'cross-identity edges');

// Verify no missing refs
const nodeIds = new Set(graph.nodes.map(n => n.id));
let missing = 0;
graph.edges.forEach(e => {
  if (!nodeIds.has(e.s)) { console.log('Missing source:', e.s); missing++; }
  if (!nodeIds.has(e.t)) { console.log('Missing target:', e.t); missing++; }
});
console.log('Missing refs:', missing);
console.log('Final nodes:', graph.nodes.length);
console.log('Final edges:', graph.edges.length);

fs.writeFileSync(GRAPH_PATH, JSON.stringify(graph, null, 2));
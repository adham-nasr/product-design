#!/usr/bin/env node
/**
 * Add missing fields to product-graph.json to match IAM structure
 * Required by kit runtime: domainName, x, y, r, lines, sx, sy, tx, ty, edge.what
 */

const fs = require('fs');
const path = require('path');

const GRAPH_PATH = path.join(__dirname, 'product-graph.json');
const graph = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf8'));

// Module to domainName mapping (for filter by domain)
const moduleToDomainName = {
  'catalog': 'Catalog',
  'offer': 'Offer',
  'learning': 'Learning',
  'marketplace': 'Marketplace',
  'commerce': 'Commerce',
  'governance': 'Governance',
  'talents': 'Talents',
  'community': 'Community',
  'identity': 'Identity'
};

// Generate layout positions (simple circular layout by module)
const modules = [...new Set(graph.nodes.map(n => n.module))].sort();
const modulePositions = {};
const centerX = 1500, centerY = 1000;
modules.forEach((mod, i) => {
  const angle = (i / modules.length) * Math.PI * 2;
  const radius = 400 + (i % 3) * 150;
  modulePositions[mod] = {
    x: centerX + Math.cos(angle) * radius,
    y: centerY + Math.sin(angle) * radius
  };
});

// Assign positions to nodes
graph.nodes.forEach((node, idx) => {
  const modPos = modulePositions[node.module] || { x: centerX, y: centerY };
  const modNodes = graph.nodes.filter(n => n.module === node.module);
  const nodeIdx = modNodes.indexOf(node);
  const angle = (nodeIdx / modNodes.length) * Math.PI * 2;
  const r = 120;
  
  node.domainName = moduleToDomainName[node.module] || node.module;
  node.x = modPos.x + Math.cos(angle) * r;
  node.y = modPos.y + Math.sin(angle) * r;
  node.r = node.root ? 60 : (node.store === 'document' ? 50 : 40);
  node.lines = [node.name];
  
  // Sequence layout (left to right by module order)
  const modOrder = modules.indexOf(node.module);
  node.sx = 300 + modOrder * 350 + (nodeIdx % 5) * 60;
  node.sy = 300 + Math.floor(nodeIdx / 5) * 120;
  
  // Tree layout (hierarchical)
  node.tx = modPos.x + Math.cos(angle) * (r * 2);
  node.ty = modPos.y + Math.sin(angle) * (r * 2);
});

// Add 'what' field to edges (description of relationship)
const edgeTypeDescriptions = {
  'hasOffer': 'has commercial offer',
  'categorizedBy': 'categorized by',
  'hasMedia': 'has media assets',
  'hasReview': 'has reviews',
  'requiresConsent': 'requires consent',
  'inherits': 'inherits from',
  'hasModule': 'has module',
  'hasLesson': 'has lesson',
  'hasAssessment': 'has assessment',
  'hasProject': 'has project',
  'composes': 'composes',
  'hasStep': 'has step',
  'hasCohort': 'has cohort',
  'hasSession': 'has session',
  'soldVia': 'sold via',
  'grantsAccess': 'grants access to',
  'paidBy': 'paid by',
  'invoicedBy': 'invoiced by',
  'discountedBy': 'discounted by',
  'refundedBy': 'refunded by',
  'grantsLicense': 'grants license',
  'grantsEnrollment': 'grants enrollment',
  'tracksProgress': 'tracks progress',
  'earnsCertificate': 'earns certificate',
  'earnsBadge': 'earns badge',
  'hasVersion': 'has version',
  'hasBuild': 'has build',
  'hasDemo': 'has demo',
  'licensedBy': 'licensed by',
  'enablesDownload': 'enables download',
  'hasSupport': 'has support',
  'receivesOffer': 'receives offer',
  'governedBy': 'governed by',
  'scannedBy': 'scanned by',
  'hasRightsScan': 'has rights scan',
  'flaggedBy': 'flagged by',
  'appealedBy': 'appealed by',
  'auditedBy': 'audited by',
  'syncsTo': 'syncs to',
  'postsJob': 'posts job',
  'receivesApplication': 'receives application',
  'postsInternship': 'posts internship',
  'bookedBy': 'booked by',
  'sharesCalendarWith': 'shares calendar with',
  'hasTransaction': 'has transaction',
  'ownsWallet': 'owns wallet',
  'enrolledIn': 'enrolled in',
  'holdsLicense': 'holds license',
  'hasBooking': 'has booking',
  'appliedTo': 'applied to',
  'providesCourse': 'provides course',
  'providesProgram': 'provides program',
  'teachesCourse': 'teaches course',
  'teachesCohort': 'teaches cohort',
  'sellsProduct': 'sells product',
  'isA': 'is a'
};

graph.edges.forEach(edge => {
  edge.what = edgeTypeDescriptions[edge.type] || edge.type;
});

// Write fixed graph
fs.writeFileSync(GRAPH_PATH, JSON.stringify(graph, null, 2));
console.log('Fixed product-graph.json:');
console.log('  Nodes:', graph.nodes.length);
console.log('  Edges:', graph.edges.length);
console.log('  Added domainName, x, y, r, lines, sx, sy, tx, ty to all nodes');
console.log('  Added what to all edges');

// Verify
const sampleNode = graph.nodes[0];
console.log('\nSample node keys:', Object.keys(sampleNode).sort());
const sampleEdge = graph.edges[0];
console.log('Sample edge keys:', Object.keys(sampleEdge).sort());
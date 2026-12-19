#!/usr/bin/env node
/**
 * Add missing identity reference nodes to product-graph.json
 * These are referenced by edges but don't exist as nodes
 */

const fs = require('fs');
const path = require('path');

const GRAPH_PATH = path.join(__dirname, 'product-graph.json');
const graph = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf8'));

// Identity reference nodes (minimal, cross-context)
const identityNodes = [
  {
    "id": "User",
    "name": "User",
    "label": "Entity",
    "domain": "products",
    "module": "identity",
    "kind": "master data (planet)",
    "change": "new",
    "why": "Single record for person or AI agent; signs in; everything points to it. (Identity context reference)",
    "was": "",
    "props": [
      [ "id", "uuid", "PK", false ],
      [ "kind", "enum", "", false ],
      [ "username", "text", "", false ],
      [ "status", "enum", "", false ]
    ],
    "root": true,
    "agg": "User",
    "rls": "owner",
    "keep": "account",
    "personal": false,
    "cache": false,
    "store": "table",
    "what": "Identity context: single record for person or AI agent; used to sign in; all hats, profiles, accounts, memberships point to it.",
    "tone": "",
    "domainName": "Identity",
    "x": 500, "y": 1000, "r": 50,
    "lines": ["User"],
    "sx": 200, "sy": 300, "tx": 2000, "ty": 200
  },
  {
    "id": "Employer",
    "name": "Employer",
    "label": "Entity",
    "domain": "products",
    "module": "identity",
    "kind": "master data (planet)",
    "change": "new",
    "why": "Employer posting jobs/internships and requesting talent. (Identity context reference)",
    "was": "",
    "props": [
      [ "id", "uuid", "PK", false ],
      [ "company", "text", "", false ],
      [ "hiringProfile", "json", "", true ]
    ],
    "root": true,
    "agg": "Employer",
    "rls": "owner",
    "keep": "account",
    "personal": false,
    "cache": false,
    "store": "table",
    "what": "Identity context: employer posting jobs/internships and requesting talent.",
    "tone": "",
    "domainName": "Identity",
    "x": 500, "y": 1150, "r": 50,
    "lines": ["Employer"],
    "sx": 200, "sy": 250, "tx": 2000, "ty": 250
  },
  {
    "id": "Provider",
    "name": "Provider",
    "label": "Entity",
    "domain": "products",
    "module": "identity",
    "kind": "master data (planet)",
    "change": "new",
    "why": "Course/Program provider: i-fikra, independent, center, university, enterprise. (Identity context reference)",
    "was": "",
    "props": [
      [ "id", "uuid", "PK", false ],
      [ "kind", "enum", "", false ],
      [ "name", "text", "", false ],
      [ "description", "text", "", true ]
    ],
    "root": true,
    "agg": "Provider",
    "rls": "public",
    "keep": "published",
    "personal": false,
    "cache": false,
    "store": "table",
    "what": "Identity context: provider of courses/programs: i-fikra, independent, center, university, enterprise.",
    "tone": "",
    "domainName": "Identity",
    "x": 500, "y": 1300, "r": 50,
    "lines": ["Provider"],
    "sx": 200, "sy": 200, "tx": 2000, "ty": 300
  },
  {
    "id": "Instructor",
    "name": "Instructor",
    "label": "Entity",
    "domain": "products",
    "module": "identity",
    "kind": "master data (planet)",
    "change": "new",
    "why": "Instructor profile: bio, avatar, courses, social links. (Identity context reference)",
    "was": "",
    "props": [
      [ "id", "uuid", "PK", false ],
      [ "bio", "text", "", true ],
      [ "avatar", "text", "", true ],
      [ "role", "text", "", false ],
      [ "courseIds", "uuid[]", "", true ],
      [ "social", "json", "", true ]
    ],
    "root": true,
    "agg": "Instructor",
    "rls": "owner",
    "keep": "account",
    "personal": true,
    "cache": false,
    "store": "table",
    "what": "Identity context: instructor: bio, avatar, role, courses, social links.",
    "tone": "",
    "domainName": "Identity",
    "x": 650, "y": 1150, "r": 50,
    "lines": ["Instructor"],
    "sx": 250, "sy": 250, "tx": 2450, "ty": 250
  },
  {
    "id": "Vendor",
    "name": "Vendor",
    "label": "Entity",
    "domain": "products",
    "module": "identity",
    "kind": "master data (planet)",
    "change": "new",
    "why": "Marketplace vendor: bio, KYC, payout info, products, rating, sales. (Identity context reference)",
    "was": "",
    "props": [
      [ "id", "uuid", "PK", false ],
      [ "bio", "text", "", true ],
      [ "verified", "bool", "", false ],
      [ "kyc", "json", "", true ],
      [ "payoutInfo", "json", "", true ],
      [ "productIds", "uuid[]", "", true ],
      [ "rating", "decimal", "", true ],
      [ "sales", "int", "", true ]
    ],
    "root": true,
    "agg": "Vendor",
    "rls": "owner",
    "keep": "account",
    "personal": true,
    "cache": false,
    "store": "table",
    "what": "Identity context: marketplace vendor: bio, KYC, payout info, products, rating, sales.",
    "tone": "",
    "domainName": "Identity",
    "x": 650, "y": 1300, "r": 50,
    "lines": ["Vendor"],
    "sx": 250, "sy": 200, "tx": 2450, "ty": 300
  }
];

// Check if already added
const existingIds = new Set(graph.nodes.map(n => n.id));
const toAdd = identityNodes.filter(n => !existingIds.has(n.id));

if (toAdd.length > 0) {
  graph.nodes.push(...toAdd);
  fs.writeFileSync(GRAPH_PATH, JSON.stringify(graph, null, 2));
  console.log('Added', toAdd.length, 'identity nodes:', toAdd.map(n => n.id).join(', '));
  console.log('Total nodes:', graph.nodes.length);
} else {
  console.log('Identity nodes already present');
}

// Verify
const nodeIds = new Set(graph.nodes.map(n => n.id));
let missing = 0;
graph.edges.forEach(e => {
  if (!nodeIds.has(e.s)) { console.log('Missing source:', e.s); missing++; }
  if (!nodeIds.has(e.t)) { console.log('Missing target:', e.t); missing++; }
});
console.log('Missing refs after fix:', missing);
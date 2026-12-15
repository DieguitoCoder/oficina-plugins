#!/usr/bin/env node
// Validates a project's .claude/factory.json against factory.schema.json. Run it FROM THE TEMPLATE (it is not copied):
//   node <template>/_claude/hooks/validate-factory.mjs <project>/.claude/factory.json [--schema <file>]
// Exit codes: 0 valid, 1 invalid (errors on stderr), 2 usage or I/O error.
// Supports the JSON-schema subset factory.schema.json uses (type, enum, pattern, maxLength, minimum, maximum,
// minItems, items, required, properties, additionalProperties:false). Zero dependencies, Node >= 22.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SCHEMA = path.join(HERE, "..", "..", "factory.schema.json");

const IS = {
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === "string",
  integer: Number.isInteger,
};

/** @returns {string[]} list of errors (empty when valid) */
export function validate(schema, value, at = "$") {
  const errs = [];
  const bad = (m) => errs.push(`${at}: ${m}`);
  if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${JSON.stringify(value)} not in enum ${JSON.stringify(schema.enum)}`];
  const type = schema.type;
  if (type && !IS[type](value)) return [`${at}: expected ${type}`];
  if (type === "string") {
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) bad(`does not match ${schema.pattern}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) bad("too long");
  } else if (type === "integer") {
    if (schema.minimum !== undefined && value < schema.minimum) bad("below minimum");
    if (schema.maximum !== undefined && value > schema.maximum) bad("above maximum");
  } else if (type === "array") {
    if (schema.minItems !== undefined && value.length < schema.minItems) bad("too few items");
    if (schema.items) value.forEach((v, i) => errs.push(...validate(schema.items, v, `${at}[${i}]`)));
  } else if (type === "object") {
    for (const k of schema.required ?? []) if (!(k in value)) bad(`missing required "${k}"`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) errs.push(...validate(schema.properties[k], v, `${at}.${k}`));
      else if (schema.additionalProperties === false) bad(`unexpected property "${k}"`);
    }
  }
  return errs;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

function main(argv) {
  let file = "";
  let schemaFile = DEFAULT_SCHEMA;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--schema") schemaFile = argv[++i] ?? "";
    else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("usage: validate-factory.mjs <factory.json> [--schema <factory.schema.json>]");
      return 0;
    } else if (!file) file = argv[i];
    else {
      console.error(`unexpected argument: ${argv[i]}`);
      return 2;
    }
  }
  if (!file) {
    console.error("usage: validate-factory.mjs <factory.json> [--schema <factory.schema.json>]");
    return 2;
  }
  let errors;
  try {
    errors = validate(readJson(schemaFile), readJson(file));
  } catch (e) {
    console.error(`validate-factory: ${e.message}`);
    return 2;
  }
  if (errors.length) {
    for (const e of errors) console.error(e);
    console.error(`INVALID: ${file}`);
    return 1;
  }
  console.log(`valid: ${file}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));

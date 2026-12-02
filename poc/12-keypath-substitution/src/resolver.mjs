// Résolveur lexical {{ node.key }} : une seule passe, données uniquement, jamais d'évaluation.
// Grammaire stricte : "{{" espaces? IDENT "." IDENT espaces? "}}", IDENT = [A-Za-z_][A-Za-z0-9_]{0,63}
const IDENT = '[A-Za-z_][A-Za-z0-9_]{0,63}';
const REF_SRC = `\\{\\{[ \\t]*(${IDENT})\\.(${IDENT})[ \\t]*\\}\\}`;
const REF_GLOBAL = new RegExp(REF_SRC, 'g');
const REF_STICKY = new RegExp(REF_SRC, 'y');
export const MAX_TEMPLATE_LENGTH = 10_000;

export class TemplateError extends Error {
  constructor(code, message, position) {
    super(message);
    this.code = code;
    this.position = position;
  }
}

const declares = (declared, node, key) =>
  Object.hasOwn(declared, node) && Array.isArray(declared[node]) && declared[node].includes(key);

/**
 * Validation à l'enregistrement du workflow.
 * @param {string} template
 * @param {Record<string,string[]>} declared clés publiées par les nœuds EN AMONT du nœud courant
 * @returns {{node:string,key:string,position:number}[]} références trouvées
 */
export function validateTemplate(template, declared) {
  if (typeof template !== 'string') throw new TemplateError('TYPE', 'template must be a string', 0);
  if (template.length > MAX_TEMPLATE_LENGTH)
    throw new TemplateError('TOO_LONG', `template longer than ${MAX_TEMPLATE_LENGTH}`, MAX_TEMPLATE_LENGTH);
  const refs = [];
  let pos = template.indexOf('{{');
  while (pos !== -1) {
    REF_STICKY.lastIndex = pos;
    const m = REF_STICKY.exec(template);
    if (!m) throw new TemplateError('MALFORMED', `malformed reference at ${pos}`, pos);
    const [, node, key] = m;
    if (!declares(declared, node, key))
      throw new TemplateError('UNDECLARED', `undeclared reference ${node}.${key}`, pos);
    refs.push({ node, key, position: pos });
    pos = template.indexOf('{{', REF_STICKY.lastIndex);
  }
  // Un "}}" isolé reste du texte (ex. corps JSON {"a":{"b":1}}) : seul "{{" ouvre une référence.
  return refs;
}

/**
 * Validation d'un workflow complet : chaque nœud ne peut référencer que les clés déclarées
 * par les nœuds qui le précèdent.
 * @param {{nodes:{id:string,type:string,params:Record<string,string>}[]}} workflow
 * @param {Record<string,{outputs:string[]}>} nodeTypes
 */
export function validateWorkflow(workflow, nodeTypes) {
  const upstream = Object.create(null);
  const errors = [];
  for (const node of workflow.nodes) {
    if (!Object.hasOwn(nodeTypes, node.type)) {
      errors.push({ node: node.id, field: null, code: 'UNKNOWN_TYPE', message: node.type });
      continue;
    }
    for (const [field, value] of Object.entries(node.params ?? {})) {
      try {
        validateTemplate(value, upstream);
      } catch (e) {
        if (!(e instanceof TemplateError)) throw e;
        errors.push({ node: node.id, field, code: e.code, message: e.message });
      }
    }
    upstream[node.id] = nodeTypes[node.type].outputs;
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Substitution à l'exécution. Une seule passe String.replace : la valeur insérée n'est jamais relue.
 * Valeur manquante (clé déclarée mais absente/null) : politique déterministe documentée.
 * @param {'error'|'empty'} missing
 */
export function resolve(template, outputs, declared, { missing = 'error' } = {}) {
  return template.replace(REF_GLOBAL, (_m, node, key) => {
    if (!declares(declared, node, key)) throw new TemplateError('UNDECLARED', `undeclared reference ${node}.${key}`);
    const bag = Object.hasOwn(outputs, node) ? outputs[node] : undefined;
    const value = bag != null && Object.hasOwn(bag, key) ? bag[key] : undefined;
    if (value === undefined || value === null) {
      if (missing === 'empty') return '';
      throw new TemplateError('MISSING', `missing value for ${node}.${key}`);
    }
    return typeof value === 'string' ? value : JSON.stringify(value);
  });
}

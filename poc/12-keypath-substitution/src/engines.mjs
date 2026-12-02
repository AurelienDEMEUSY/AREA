// Adaptateurs : chaque moteur reçoit le gabarit {{ node.key }} et les sorties des nœuds amont.
// compile(tpl) -> render(data) pour mesurer séparément compilation et rendu.
import Handlebars from 'handlebars';
import Mustache from 'mustache';
import template from 'lodash.template';
import nunjucks from 'nunjucks';
import { Eta } from 'eta';
import { Liquid } from 'liquidjs';
import jsonata from 'jsonata';
import { resolve } from './resolver.mjs';

const BRACES = /\{\{([\s\S]+?)\}\}/g;
const nunjucksEnv = new nunjucks.Environment(null, { autoescape: true });
const eta = new Eta({ tags: ['{{', '}}'], useWith: true, parse: { exec: '#', interpolate: '', raw: '~' } });
const liquid = new Liquid();

export const engines = {
  lexical: {
    compile: (tpl, declared) => (data) => resolve(tpl, data, declared),
  },
  handlebars: {
    compile: (tpl) => Handlebars.compile(tpl),
  },
  mustache: {
    compile: (tpl) => (data) => Mustache.render(tpl, data),
  },
  'lodash.template': {
    // Seul moyen d'avoir la syntaxe {{ }} : redéfinir "interpolate" (= expression JS).
    compile: (tpl) => template(tpl, { interpolate: BRACES }),
  },
  nunjucks: {
    compile: (tpl) => {
      const t = nunjucks.compile(tpl, nunjucksEnv);
      return (data) => t.render(data);
    },
  },
  eta: {
    compile: (tpl) => {
      const fn = eta.compile(tpl);
      return (data) => eta.render(fn, data);
    },
  },
  liquidjs: {
    compile: (tpl) => {
      const t = liquid.parse(tpl);
      return (data) => liquid.renderSync(t, data);
    },
  },
  jsonata: {
    // Chaque {{ expr }} est une expression JSONata évaluée sur les sorties amont.
    compile: (tpl) => {
      const parts = [];
      let last = 0;
      for (const m of tpl.matchAll(BRACES)) {
        parts.push(tpl.slice(last, m.index), jsonata(m[1]));
        last = m.index + m[0].length;
      }
      parts.push(tpl.slice(last));
      return async (data) => {
        let out = '';
        for (const p of parts) {
          if (typeof p === 'string') out += p;
          else {
            const v = await p.evaluate(data);
            out += typeof v === 'string' ? v : v === undefined ? '' : JSON.stringify(v);
          }
        }
        return out;
      };
    },
  },
  'new Function': {
    compile: (tpl) => {
      const body = tpl.replace(/[`\\]/g, '\\$&').replace(BRACES, (_m, e) => '${' + e + '}');
      // eslint-disable-next-line no-new-func
      return new Function('data', 'with (data) { return `' + body + '`; }');
    },
  },
};

export const engineNames = Object.keys(engines);

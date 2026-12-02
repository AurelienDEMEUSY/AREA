import { createRoot } from 'react-dom/client';
import { ClassicPreset, NodeEditor, type GetSchemes } from 'rete';
import { AreaExtensions, AreaPlugin } from 'rete-area-plugin';
import { ConnectionPlugin, Presets as ConnectionPresets } from 'rete-connection-plugin';
import { Presets, ReactPlugin, type ReactArea2D } from 'rete-react-plugin';

type Schemes = GetSchemes<ClassicPreset.Node, ClassicPreset.Connection<ClassicPreset.Node, ClassicPreset.Node>>;
const socket = new ClassicPreset.Socket('socket');
const editor = new NodeEditor<Schemes>();
const area = new AreaPlugin<Schemes, ReactArea2D<Schemes>>(document.getElementById('editor')!);
const connection = new ConnectionPlugin<Schemes, ReactArea2D<Schemes>>();
const render = new ReactPlugin<Schemes, ReactArea2D<Schemes>>({ createRoot });
AreaExtensions.selectableNodes(area, AreaExtensions.selector(), { accumulating: AreaExtensions.accumulateOnCtrl() });
render.addPreset(Presets.classic.setup());
connection.addPreset(ConnectionPresets.classic.setup());
editor.use(area);
area.use(connection);
area.use(render);
AreaExtensions.simpleNodesOrder(area);

async function node(label: string, input: boolean, outputs: string[], x: number, y: number) {
  const n = new ClassicPreset.Node(label);
  if (input) n.addInput('in', new ClassicPreset.Input(socket, undefined, true));
  for (const o of outputs) n.addOutput(o, new ClassicPreset.Output(socket, o === 'out' ? undefined : o));
  await editor.addNode(n);
  await area.translate(n.id, { x, y });
  return n;
}
const link = (a: ClassicPreset.Node, out: string, b: ClassicPreset.Node) => editor.addConnection(new ClassicPreset.Connection(a, out, b, 'in'));

const t = await node('Trigger: new email', false, ['out'], 0, 120);
const r1 = await node('Reaction 1', true, ['out'], 220, 120);
const c = await node('Condition: subject contains invoice', true, ['true', 'false'], 440, 100);
const r2 = await node('Reaction 2 (if true)', true, ['out'], 700, 0);
const r3 = await node('Reaction 3 (if false)', true, ['out'], 700, 220);
await link(t, 'out', r1);
await link(r1, 'out', c);
await link(c, 'true', r2);
await link(c, 'false', r3);
let n = 3;
document.getElementById('add')!.addEventListener('click', () => { n++; node(`Reaction ${n}`, true, ['out'], 920, 60 * (n - 3)); });

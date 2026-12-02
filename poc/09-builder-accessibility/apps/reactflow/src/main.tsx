import { createRoot } from 'react-dom/client';
import { useCallback } from 'react';
import { ReactFlow, Handle, Position, addEdge, useNodesState, useEdgesState, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

// Default (library) a11y only: no custom aria-labels added on handles, to measure what the library gives.
const Trigger = ({ data }: NodeProps) => <div className="n">{String(data.label)}<Handle type="source" position={Position.Right} /></div>;
const Reaction = ({ data }: NodeProps) => (
  <div className="n"><Handle type="target" position={Position.Left} />{String(data.label)}<Handle type="source" position={Position.Right} /></div>
);
const Condition = ({ data }: NodeProps) => (
  <div className="n"><Handle type="target" position={Position.Left} />{String(data.label)}
    <Handle type="source" id="true" position={Position.Right} style={{ top: '30%' }} />
    <Handle type="source" id="false" position={Position.Right} style={{ top: '70%' }} />
  </div>
);
const nodeTypes = { trigger: Trigger, reaction: Reaction, condition: Condition };

const initialNodes: Node[] = [
  { id: 't', type: 'trigger', position: { x: 0, y: 150 }, data: { label: 'Trigger: new email' } },
  { id: 'r1', type: 'reaction', position: { x: 200, y: 150 }, data: { label: 'Reaction 1' } },
  { id: 'c', type: 'condition', position: { x: 400, y: 150 }, data: { label: 'Condition: subject contains invoice' } },
  { id: 'r2', type: 'reaction', position: { x: 650, y: 50 }, data: { label: 'Reaction 2 (if true)' } },
  { id: 'r3', type: 'reaction', position: { x: 650, y: 250 }, data: { label: 'Reaction 3 (if false)' } },
];
const initialEdges: Edge[] = [
  { id: 't-r1', source: 't', target: 'r1' },
  { id: 'r1-c', source: 'r1', target: 'c' },
  { id: 'c-r2', source: 'c', sourceHandle: 'true', target: 'r2', label: 'true' },
  { id: 'c-r3', source: 'c', sourceHandle: 'false', target: 'r3', label: 'false' },
];

function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const onConnect = useCallback((c: Connection) => setEdges((e) => addEdge(c, e)), [setEdges]);
  const add = () => {
    const n = nodes.filter((x) => x.type === 'reaction').length + 1;
    setNodes((ns) => [...ns, { id: `r${n}`, type: 'reaction', position: { x: 900, y: 50 + 60 * (n - 4) }, data: { label: `Reaction ${n}` } }]);
  };
  return (
    <main>
      <h1>Workflow builder (React Flow)</h1>
      <button type="button" onClick={add}>Add reaction</button>
      <div style={{ width: 1150, height: 420, border: '1px solid #555' }}>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} />
      </div>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<App />);

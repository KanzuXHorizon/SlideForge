import type { VisualData } from '@slideforge/contracts';
import { useLocale } from './locale';

type Graph = NonNullable<VisualData['diagram']>;
type Node = Graph['nodes'][number];
type Edge = NonNullable<Graph['edges']>[number];
const roleLabels = [
  ['step', 'Process'], ['decision', 'Decision'], ['start', 'Start point'], ['end', 'End point'],
  ['hub', 'Hub'], ['spoke', 'Spoke'], ['person', 'Person'], ['service', 'Service'],
] as const;

export function FlowchartFields({ graph, change }: { graph: Graph; change: (next: Graph) => void }) {
  const { t } = useLocale();
  const { nodes, edges = [] } = graph;

  function updateNode(id: string, patch: Partial<Node>) {
    change({ ...graph, nodes: nodes.map((node) => node.id === id ? { ...node, ...patch } : node) });
  }

  function updateEdge(index: number, patch: Partial<Edge>) {
    change({ ...graph, edges: edges.map((edge, position) => position === index ? { ...edge, ...patch } : edge) });
  }

  function removeNode(id: string) {
    change({ nodes: nodes.filter((node) => node.id !== id), edges: edges.filter(({ from, to }) => from !== id && to !== id) });
  }

  function addEdge() {
    if (!nodes[0] || !nodes[1]) return;
    change({ ...graph, edges: [...edges, { from: nodes[0].id, to: nodes[1].id }] });
  }

  function nodeOptions(value: string) {
    return <>
      {!nodes.some(({ id }) => id === value) && <option value={value}>{t('Missing node')}</option>}
      {nodes.map(({ id, label }, index) => <option key={id} value={id}>
        {label.trim() || t('Node {number}', { number: index + 1 })}
      </option>)}
    </>;
  }

  return <details className="motion-details">
    <summary>{t('Flowchart data')}</summary>
    <div className="motion-fields">
      {nodes.map((node, index) => <fieldset className="flowchart-record" key={node.id}>
        <legend>{t('Node {number}', { number: index + 1 })}</legend>
        <label>{t('Label')}<input required maxLength={120} pattern=".*\S.*" value={node.label}
          onChange={(event) => updateNode(node.id, { label: event.target.value })} /></label>
        <label>{t('Role')}<select value={node.role ?? 'step'}
          onChange={(event) => updateNode(node.id, { role: roleLabels.find(([role]) => role === event.target.value)?.[0] })}>
          {roleLabels.map(([role, label]) => <option key={role} value={role}>{t(label)}</option>)}
        </select></label>
        <label>{t('Description')}<textarea rows={2} maxLength={400} value={node.sublabel ?? ''}
          onChange={(event) => updateNode(node.id, { sublabel: event.target.value })} /></label>
        <button type="button" className="secondary" onClick={() => removeNode(node.id)}>{t('Remove node')}</button>
      </fieldset>)}
      <button type="button" className="secondary" disabled={nodes.length >= 32}
        onClick={() => change({ ...graph, nodes: [...nodes, { id: crypto.randomUUID(), label: '', role: 'step' }] })}>
        {t('Add node')}
      </button>
      {edges.map((edge, index) => <fieldset className="flowchart-record" key={index}>
        <legend>{t('Connection {number}', { number: index + 1 })}</legend>
        <label>{t('From')}<select value={edge.from} onChange={(event) => updateEdge(index, { from: event.target.value })}>
          {nodeOptions(edge.from)}
        </select></label>
        <label>{t('To')}<select value={edge.to} onChange={(event) => updateEdge(index, { to: event.target.value })}>
          {nodeOptions(edge.to)}
        </select></label>
        <label>{t('Label')}<input maxLength={120} value={edge.label ?? ''}
          onChange={(event) => updateEdge(index, { label: event.target.value })} /></label>
        <button type="button" className="secondary" onClick={() => change({ ...graph, edges: edges.filter((_, i) => i !== index) })}>
          {t('Remove connection')}
        </button>
      </fieldset>)}
      {nodes.length >= 2 && <button type="button" className="secondary" disabled={edges.length >= 64} onClick={addEdge}>
        {t('Add connection')}
      </button>}
    </div>
  </details>;
}

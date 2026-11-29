export type Rect = { x: number; y: number; width: number; height: number };

export type Mark =
  | ({ kind: 'rect'; fill: string; radius?: number } & Rect)
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string }
  | { kind: 'text'; x: number; y: number; text: string; fill: string; size: number; weight?: number; align?: 'start' | 'middle' | 'end' };

export type Scene = { width: number; height: number; background: string; title: string; marks: Mark[] };
